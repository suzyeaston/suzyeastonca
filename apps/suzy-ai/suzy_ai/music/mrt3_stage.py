"""Standalone TOAST accompaniment deck; never starts MRT2 or live AI audio."""
from __future__ import annotations

import argparse
import base64
import binascii
import hashlib
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import secrets
import sqlite3
import socket
import subprocess
import tempfile
import threading
import time
import wave
from urllib.parse import urlsplit, parse_qs

from . import mrt3_lab, mrt3_soundbank

PAGE = Path(__file__).with_name("mrt3_stage.html")
MAX_BODY = 3 * 1024 * 1024
MAX_OUTPUT = 8 * 1024 * 1024


def live_stage_running():
    # Default native TOAST port: conservative guard, not a process/memory scan.
    with socket.socket() as sock:
        sock.settimeout(.3)
        return sock.connect_ex(("127.0.0.1", 7345)) == 0


class RenderBusy(RuntimeError):
    pass


class Accompaniment:
    def __init__(self):
        self.lock = threading.Lock()
        self.state_lock = threading.Lock()
        self.process = None
        self.cancelled = False

    def cancel(self):
        with self.state_lock:
            if not self.lock.locked():
                return False
            self.cancelled = True
            if self.process is not None and self.process.poll() is None:
                self.process.terminate()
            return True

    def render(self, data, *, trace=None):
        if not isinstance(data, dict) or set(data) != {"wav", "role", "prompt", "ack"}:
            raise ValueError("Expected audio, role, prompt and memory confirmation.")
        role, prompt = data["role"], data["prompt"]
        if data["ack"] is not True:
            raise ValueError("Confirm all other models are closed before rendering.")
        if role not in mrt3_lab.ROLES or not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 500:
            raise ValueError("Choose a supported role and a nonempty prompt (max 500 characters).")
        if not isinstance(data["wav"], str):
            raise ValueError("Expected WAV audio.")
        try:
            wav = base64.b64decode(data["wav"], validate=True)
        except (ValueError, binascii.Error) as exc:
            raise ValueError("Invalid audio encoding.") from exc
        with self.state_lock:
            if not self.lock.acquire(blocking=False):
                raise RenderBusy("One MRT3 render already running.")
            self.cancelled = False
        try:
            if live_stage_running():
                raise RuntimeError("Stop the native TOAST server on port 7345 first to free memory.")
            if not mrt3_lab.inspect()["ready_for_offline_attempt"]:
                raise RuntimeError("MRT3 preflight incomplete. Follow docs/mrt3-local-lab.md.")
            with tempfile.TemporaryDirectory(prefix="toast-mrt3-") as tmp:
                source = Path(tmp) / "input.wav"
                output = Path(tmp) / "response.wav"
                source.write_bytes(wav)
                mrt3_lab.validate_input(source)
                with wave.open(str(source), "rb") as w:
                    if w.getsampwidth() != 2 or w.getframerate() != 48000:
                        raise ValueError("Expected 48 kHz, 16-bit PCM audio.")
                    if len(w.readframes(w.getnframes())) != w.getnframes() * w.getnchannels() * 2:
                        raise ValueError("Incomplete WAV audio.")
                    input_seconds = w.getnframes() / w.getframerate()
                    input_channels = w.getnchannels()
                if trace is not None:
                    # Identify the actual validated file supplied to the local CLI.
                    trace.update(input_sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
                                 input_bytes=len(wav), input_seconds=input_seconds,
                                 input_channels=input_channels, role=role, model="mrt3_base")
                    print("TOAST_QA " + json.dumps({**trace, "event": "input"}), flush=True)
                with self.state_lock:
                    if self.cancelled:
                        raise RuntimeError("Render cancelled.")
                    self.process = subprocess.Popen(
                        mrt3_lab.make_command(source, output, role, prompt.strip()),
                        stdin=subprocess.DEVNULL,
                    )
                try:
                    code = self.process.wait(timeout=600)
                except subprocess.TimeoutExpired:
                    self.process.kill()
                    self.process.wait()
                    raise RuntimeError("Render exceeded ten minutes and was stopped.")
                if self.cancelled:
                    raise RuntimeError("Render cancelled.")
                if code != 0:
                    raise RuntimeError("MRT3 exited unsuccessfully; see the Terminal for diagnostics.")
                if not output.is_file() or not 44 < output.stat().st_size <= MAX_OUTPUT:
                    raise RuntimeError("No valid bounded audio output was produced.")
                result = output.read_bytes()
                if trace is not None:
                    trace.update(output_sha256=hashlib.sha256(result).hexdigest(), output_bytes=len(result))
                return result
        finally:
            with self.state_lock:
                self.process = None
                self.lock.release()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def reply(self, code, payload, mime="application/json; charset=utf-8", extra_headers=None):
        raw = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
        self.send_response(code)
        # Only the local stage document may ask for camera consent (MOSAIC).
        # Other responses retain the deny default; framing remains blocked.
        camera_policy = "(self)" if code == 200 and mime.startswith("text/html") else "()"
        for key, value in {
            "Content-Type": mime, "Content-Length": str(len(raw)),
            "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'none'; script-src 'self' 'unsafe-inline'; worker-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; media-src blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
            "Permissions-Policy": f"microphone=(self), midi=(self), camera={camera_policy}",
        }.items():
            self.send_header(key, value)
        for key, value in (extra_headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        try:
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def valid_host(self):
        return self.headers.get("Host") == f"127.0.0.1:{self.server.server_port}"

    def authorized(self):
        return self.valid_host() and hmac.compare_digest(
            self.headers.get("X-Toast-Token", ""), self.server.token)

    def do_GET(self):
        if not self.valid_host():
            return self.reply(403, {"error": "Use the printed localhost URL."})
        if self.path in ("/", "/toaster", "/toaster/", "/toaster/mrt3", "/toaster/mrt3/"):
            page = PAGE.read_text(encoding="utf-8").replace("__TOAST_MRT3_TOKEN__", self.server.token)
            return self.reply(200, page.encode(), "text/html; charset=utf-8")
        assets = {"/toaster/mrt3-looper.js": "mrt3_looper.js",
                  "/toaster/mrt3-visuals.js": "mrt3_visuals.js",
                  "/toaster/mrt3-mosaic.js": "mrt3_mosaic.js",
                  "/toaster/vocal-fx-worklet.js": "vocal-fx-worklet.js",
                  "/toaster/vocal-capture.js": "toaster_vocal_capture.js"}
        if self.path in assets:
            return self.reply(200, PAGE.with_name(assets[self.path]).read_bytes(), "text/javascript; charset=utf-8")
        mosaic_art = {"/toaster/mosaic-art/harbour.gif": "home-suzy-harbour.gif",
                      "/toaster/mosaic-art/gastown.gif": "home-gastown-night.gif"}
        if self.path in mosaic_art:
            # Serve only the two canonical shared GIFs, never arbitrary files.
            artwork = PAGE.parents[4] / "assets" / "brand" / mosaic_art[self.path]
            try:
                return self.reply(200, artwork.read_bytes(), "image/gif")
            except FileNotFoundError:
                return self.reply(404, {"error": "Local shared artwork unavailable."})
        if self.path.startswith("/api/soundbank"):
            if not self.authorized():
                return self.reply(403, {"error": "Local session authorization required."})
            return self.soundbank_get()
        if self.path == "/api/status" and self.authorized():
            status = mrt3_lab.inspect()
            status["native_stage_running"] = live_stage_running()
            status["rendering"] = self.server.engine.lock.locked()
            return self.reply(200, status)
        return self.reply(404, {"error": "Unknown route."})

    def do_POST(self):
        if not self.authorized() or self.headers.get("Origin") != f"http://127.0.0.1:{self.server.server_port}":
            return self.reply(403, {"error": "Local session authorization required."})
        if self.path == "/api/cancel":
            return self.reply(200, {"cancelled": self.server.engine.cancel()})
        if self.path.startswith("/api/soundbank"):
            return self.soundbank_post()
        if self.path != "/api/render":
            return self.reply(404, {"error": "Unknown action."})
        qa_id = self.headers.get("X-Toast-QA", "")
        if qa_id and not re.fullmatch(r"[a-zA-Z0-9-]{1,64}", qa_id):
            return self.reply(400, {"error": "Invalid QA request ID."})
        trace = {"id": qa_id} if qa_id else None
        started = time.monotonic()
        status = "rejected"
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_BODY or self.headers.get_content_type() != "application/json":
                return self.reply(413, {"error": "Use short WAV audio, under 3 MiB encoded."})
            self.connection.settimeout(20)
            data = json.loads(self.rfile.read(size))
            self.connection.settimeout(None)
            result = self.server.engine.render(data, trace=trace) if trace is not None else self.server.engine.render(data)
            status = "complete"
            extra = {}
            if trace is not None:
                extra["X-Toast-QA"] = qa_id
                extra["X-Toast-QA-Input-SHA256"] = trace.get("input_sha256", "")
                extra["X-Toast-QA-Output-SHA256"] = trace.get("output_sha256", "")
                extra["X-Toast-QA-Server-Ms"] = str(round((time.monotonic() - started) * 1000))
            return self.reply(200, result, "audio/wav", extra)
        except RenderBusy as exc:
            status = "busy"
            return self.reply(409, {"error": str(exc)})
        except (ValueError, TypeError, EOFError, wave.Error, UnicodeError) as exc:
            return self.reply(400, {"error": str(exc)[:240]})
        except (RuntimeError, OSError) as exc:
            status = "failed"
            return self.reply(503, {"error": str(exc)[:240]})
        finally:
            if trace is not None:
                print("TOAST_QA " + json.dumps({**trace, "event": status,
                                              "elapsed_seconds": round(time.monotonic() - started, 3)}), flush=True)

    def soundbank_error(self, exc):
        if isinstance(exc, FileNotFoundError):
            return self.reply(404, {"error": str(exc)[:240]})
        if isinstance(exc, (ValueError, TypeError, EOFError, wave.Error, UnicodeError)):
            return self.reply(400, {"error": str(exc)[:240]})
        return self.reply(503, {"error": "Soundbank storage unavailable: " + str(exc)[:180]})

    def soundbank_get(self):
        try:
            url = urlsplit(self.path)
            if url.path == "/api/soundbank":
                q = parse_qs(url.query, max_num_fields=8)
                return self.reply(200, self.server.soundbank.list(
                    q.get("q", [""])[0], q.get("favorites", ["0"])[0] == "1",
                    q.get("kind", [""])[0], int(q.get("offset", ["0"])[0]), q.get("collection", [""])[0]))
            if url.path == "/api/soundbank/collections":
                q = parse_qs(url.query,max_num_fields=4)
                return self.reply(200,self.server.soundbank.collections(q.get("q",[""])[0],int(q.get("offset",["0"])[0])))
            collection = re.fullmatch(r"/api/soundbank/collections/([0-9a-f]{64})",url.path)
            if collection:
                return self.reply(200,self.server.soundbank.collection(collection[1]))
            match = re.fullmatch(r"/api/soundbank/([0-9a-f]{64})(/wav)?", url.path)
            if match:
                sid, audio = match.groups()
                if audio:
                    return self.reply(200, self.server.soundbank.read(sid), "audio/wav")
                return self.reply(200, self.server.soundbank.details(sid))
            return self.reply(404, {"error": "Unknown soundbank route."})
        except (ValueError, TypeError, EOFError, wave.Error, UnicodeError, OSError, sqlite3.Error) as exc:
            return self.soundbank_error(exc)

    def soundbank_post(self):
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_BODY or self.headers.get_content_type() != "application/json":
                return self.reply(413, {"error": "Use short WAV audio under 3 MiB encoded."})
            self.connection.settimeout(20)
            data = json.loads(self.rfile.read(size))
            if self.path == "/api/soundbank" and isinstance(data, dict) and set(data) == {"wav", "metadata"}:
                raw = base64.b64decode(data["wav"], validate=True)
                return self.reply(200, self.server.soundbank.save(raw, data["metadata"]))
            if self.path == "/api/soundbank/collections" and isinstance(data,dict) and set(data)=={"name"}:
                return self.reply(200,self.server.soundbank.create_collection(data["name"]))
            collection = re.fullmatch(r"/api/soundbank/collections/([0-9a-f]{64})/(add|remove)",self.path)
            if collection and isinstance(data,dict):
                cid,operation=collection.groups()
                if operation=="add" and set(data) in ({"sample_ids"},{"sample_ids","snapshot"}):
                    return self.reply(200,self.server.soundbank.add_to_collection(cid,data["sample_ids"],data.get("snapshot")))
                if operation=="remove" and set(data)=={"sample_id"}:
                    return self.reply(200,self.server.soundbank.remove_from_collection(cid,data["sample_id"]))
            match = re.fullmatch(r"/api/soundbank/([0-9a-f]{64})/favorite", self.path)
            if match and isinstance(data, dict) and set(data) == {"favorite"}:
                return self.reply(200, self.server.soundbank.favorite(match[1], data["favorite"]))
            return self.reply(400, {"error": "Invalid soundbank action."})
        except (ValueError, TypeError, EOFError, wave.Error, UnicodeError, OSError, sqlite3.Error) as exc:
            return self.soundbank_error(exc)
        finally:
            self.connection.settimeout(None)


def make_server(port=7346, engine=None, soundbank_root=None):
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.token = secrets.token_urlsafe(32)
    server.engine = Accompaniment() if engine is None else engine
    server.soundbank = mrt3_soundbank.Soundbank(soundbank_root)
    return server


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=7346)
    parser.add_argument("--soundbank-root", type=Path, default=mrt3_soundbank.DEFAULT_ROOT, help="Local folder for soundbank WAVs and catalogue")
    args = parser.parse_args(argv)
    if not 1024 <= args.port <= 65535 or args.port == 7345:
        parser.error("Choose a high localhost port other than native TOAST's 7345.")
    with make_server(args.port, soundbank_root=args.soundbank_root) as server:
        print(f"SUZY//TOAST · JAM LAB http://127.0.0.1:{args.port}/toaster/mrt3", flush=True)
        print(f"Soundbank: {server.soundbank.root}", flush=True)
        print("Offline MRT3, one render at a time. Close other model hosts first.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            server.engine.cancel()


if __name__ == "__main__":
    main()

