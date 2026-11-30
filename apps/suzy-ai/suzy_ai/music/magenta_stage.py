"""Independent localhost MIDI-only stage UI for Magenta Jam / Logic AU.

Run: python -m suzy_ai.music.magenta_stage
No sounddevice, Qwen, audio capture, or model server is started.
"""
from __future__ import annotations

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hmac
import json
from pathlib import Path
import platform
import secrets
from urllib.parse import urlsplit

from .magenta_midi import MagentaMidiBridge
from .toaster_performance import ToasterPerformance
from .audio_routing import inspect_audio_routing
from .magenta_native_host import NativeMagentaHost, native_capture_wav
from .film_club_pyramid import FILM_PROMPTS, SKETCH_PROMPTS, render_film_club_page
from .composition import suggest, CompositionUnavailable

PAGE = Path(__file__).with_name("magenta_stage.html")
TOASTER_PAGE = Path(__file__).with_name("toaster_stage.html")
LIVE_PAGE = Path(__file__).with_name("toaster_live.html")
PLAY_PAGE = Path(__file__).with_name("toaster_play.html")
LOOP_RACK_SCRIPT = Path(__file__).with_name("toaster_loop_rack.js")
ARRANGEMENT_SCRIPT = Path(__file__).with_name("toaster_arrangement.js")
TRACK_VIEW_SCRIPT = Path(__file__).with_name("toaster_track_view.js")
VOCAL_CAPTURE_SCRIPT = Path(__file__).with_name("toaster_vocal_capture.js")
PERFORMANCE_TIMELINE_SCRIPT = Path(__file__).with_name("toaster_performance_timeline.js")
VOICE_FOLLOW_SCRIPT = Path(__file__).with_name("toaster_voice_follow.js")
FILM_CLUB_DIR = Path(__file__).resolve().parents[2] / "performance" / "film-club-2026"
# Serve the existing reviewed monorepo snapshot, never arbitrary files.
MOSAIC_DIR = FILM_CLUB_DIR.parents[3] / "assets" / "mosaic"
MOSAIC_FILES = {name: "text/javascript; charset=utf-8" for name in (
    "core.js", "effects.js", "patterns.js", "soundbank.js", "instruments.js",
    "timeline.js", "scenes.js", "audio-loops.js", "app.js",
)}
MOSAIC_FILES.update({"index.html": "text/html; charset=utf-8", "styles.css": "text/css; charset=utf-8"})

# Most control calls are tiny. Five UTF-8 MRT2 prompts can each contain
# 500 characters, however, so a 2 KiB JSON body cap rejects the full
# legitimate bank before validation in NativeMagentaHost.command().
# Keep the larger allowance strictly on prompt-writing endpoints.
CONTROL_JSON_MAX_BYTES = 2048
PROMPT_JSON_MAX_BYTES = 16384
PROMPT_BODY_ROUTES = frozenset((
    "/api/ai/reload-prompts",
    "/api/ai/configure-prompts",
    "/api/ai/start",
))



class MagentaStageHandler(BaseHTTPRequestHandler):
    bridge: MagentaMidiBridge | None = None
    token: str
    performance: ToasterPerformance | None = None
    sketch = False
    native_host: NativeMagentaHost | None = None

    def log_message(self, fmt, *args):
        pass

    def reply(self, status, body, content_type="application/json; charset=utf-8", *, mosaic=False):
        raw = body if isinstance(body, bytes) else json.dumps(body).encode("utf-8")
        self.send_response(status)
        for k, v in [
            ("Content-Type", content_type),
            ("Content-Length", str(len(raw))),
            ("Cache-Control", "no-store"),
            ("X-Frame-Options", "DENY"),
            ("X-Content-Type-Options", "nosniff"),
            ("Referrer-Policy", "no-referrer"),
            ("Content-Security-Policy", "default-src 'none'; style-src 'self' 'unsafe-inline'; "
             "script-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'"
             if not mosaic else "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
             "img-src 'self' blob: data:; media-src blob: data:; worker-src blob:; "
             "base-uri 'none'; form-action 'none'; frame-ancestors 'none'"),
        ]:
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        requested_path = urlsplit(self.path).path
        if requested_path == "/mosaic":
            self.send_response(302)
            self.send_header("Location", "/mosaic/")
            self.end_headers()
            return
        if requested_path.startswith("/mosaic/"):
            name = requested_path.removeprefix("/mosaic/") or "index.html"
            if name not in MOSAIC_FILES:
                return self.reply(404, {"error": "Unknown MOSAIC asset"})
            asset = MOSAIC_DIR / name
            if not asset.is_file():
                return self.reply(404, {"error": "MOSAIC snapshot unavailable; use the full monorepo checkout"})
            return self.reply(200, asset.read_bytes(), MOSAIC_FILES[name], mosaic=True)
        if self.path == "/":
            page = PAGE.read_text(encoding="utf8").replace("__MAGENTA_TOKEN__", self.token)
            return self.reply(200, page.encode("utf8"), "text/html; charset=utf-8")
        # Film Club inherits the REAL Pyramid looping page, including its
        # first loop, vocal, native Magenta and PCM pedal implementations.
        # Only the visible prompt text and film cue strip are specialized.
        # No prompt is automatically applied to the shared native host.
        if requested_path in ("/film-club/soft-reset", "/film-club/soft-reset/",
                         "/film-club/pyramid", "/film-club/pyramid/"):
            page = render_film_club_page(PLAY_PAGE.read_text(encoding="utf8"), self.token, sketch=self.sketch)
            return self.reply(200, page.encode("utf8"), "text/html; charset=utf-8")
        # Only named assets, not arbitrary filesystem paths.
        film_files = {
            "/film-club/soft-reset/score.js": ("score.js", "text/javascript; charset=utf-8"),
            "/film-club/soft-reset/audio.js": ("audio.js", "text/javascript; charset=utf-8"),
            "/film-club/soft-reset/app.js": ("app.js", "text/javascript; charset=utf-8"),
            "/film-club/soft-reset/style.css": ("style.css", "text/css; charset=utf-8"),
            "/film-club/soft-reset/film-club.js": ("film-club.js", "text/javascript; charset=utf-8"),
            "/film-club/soft-reset/audition.js": ("audition.js", "text/javascript; charset=utf-8"),
        }
        if requested_path in film_files:
            name, media_type = film_files[requested_path]
            file = FILM_CLUB_DIR / name
            if not file.is_file():
                return self.reply(404, {"error": "Film Club source not installed"})
            return self.reply(200, file.read_bytes(), media_type)
        if self.path == "/toaster":
            page = TOASTER_PAGE.read_text(encoding="utf8").replace("__MAGENTA_TOKEN__", self.token)
            return self.reply(200, page.encode("utf8"), "text/html; charset=utf-8")
        if self.path == "/toaster/live":
            page = PLAY_PAGE.read_text(encoding="utf8").replace("__MAGENTA_TOKEN__", self.token)
            return self.reply(200, page.encode("utf8"), "text/html; charset=utf-8")
        if self.path == "/toaster/studio":
            page = LIVE_PAGE.read_text(encoding="utf8").replace("__MAGENTA_TOKEN__", self.token)
            return self.reply(200, page.encode("utf8"), "text/html; charset=utf-8")
        if self.path in ("/toaster/voice-instrument.js", "/toaster/vocal-fx-worklet.js", "/toaster/performance-trace.js"):
            name = self.path.rsplit("/", 1)[1]
            return self.reply(200, PAGE.with_name(name).read_bytes(), "text/javascript; charset=utf-8")
        if self.path == "/toaster/composition.js":
            return self.reply(200, PAGE.with_name("toaster_composition.js").read_bytes(), "text/javascript; charset=utf-8")
        if self.path == "/toaster/loop-rack.js":
            return self.reply(200, LOOP_RACK_SCRIPT.read_bytes(), "text/javascript; charset=utf-8")
        if self.path == "/toaster/voice-follow.js":
            return self.reply(200, VOICE_FOLLOW_SCRIPT.read_bytes(), "text/javascript; charset=utf-8")
        if self.path == "/toaster/performance-timeline.js":
            return self.reply(200, PERFORMANCE_TIMELINE_SCRIPT.read_bytes(), "text/javascript; charset=utf-8")
        if self.path == "/toaster/track-view.js":
            return self.reply(200, TRACK_VIEW_SCRIPT.read_bytes(), "text/javascript; charset=utf-8")
        if self.path == "/toaster/arrangement.js":
            return self.reply(200, ARRANGEMENT_SCRIPT.read_bytes(), "text/javascript; charset=utf-8")
        if self.path == "/toaster/vocal-capture.js":
            return self.reply(200, VOCAL_CAPTURE_SCRIPT.read_bytes(), "text/javascript; charset=utf-8")
        if self.path.startswith("/api/ai/capture/"):
            # Same-origin ephemeral WAV download requires the local control token.
            if not hmac.compare_digest(self.headers.get("X-Suzy-Token", ""), self.token):
                return self.reply(403, {"error":"missing local control token"})
            try:
                return self.reply(200, native_capture_wav(self.path.removeprefix("/api/ai/capture/"), consume=True),
                                  "audio/wav")
            except (ValueError, FileNotFoundError) as exc:
                return self.reply(404, {"error": str(exc)})
        if self.path == "/api/ai/status":
            return self.reply(200, self.native_host.status() if self.native_host else {"phase":"not-configured"})
        if self.path == "/api/perform/status":
            return self.reply(200, self.performance.status()) if self.performance else self.reply(503, {"error":"performance unavailable"})
        if self.path == "/api/status":
            return self.reply(200, self.bridge.status() if self.bridge else {
                "enabled": False, "virtual_source": None, "gate_open": False,
                "magenta_connection": "not_observed", "ai_audio_muted": "not_observed",
                "message": "External MIDI disabled; native Magenta and browser instruments remain available.",
            })
        if self.path == "/api/inputs":
            return self.reply(200, {"inputs": self.bridge.inputs() if self.bridge else []})
        if self.path == "/api/audio-routing":
            return self.reply(200, inspect_audio_routing())
        return self.reply(404, {"error": "unknown route"})

    def do_POST(self):
        origin = self.headers.get("Origin")
        if origin and origin != f"http://127.0.0.1:{self.server.server_port}":
            return self.reply(403, {"error": "untrusted browser origin"})
        if not hmac.compare_digest(self.headers.get("X-Suzy-Token", ""), self.token):
            return self.reply(403, {"error": "missing local control token"})
        if self.headers.get("Content-Type", "").split(";")[0] != "application/json":
            return self.reply(415, {"error": "JSON body required"})
        length = self.headers.get("Content-Length", "")
        max_bytes = (PROMPT_JSON_MAX_BYTES if self.path in PROMPT_BODY_ROUTES
                     else CONTROL_JSON_MAX_BYTES)
        if not length.isdecimal() or not 0 <= int(length) <= max_bytes:
            self.close_connection = True
            return self.reply(413, {
                "error": f"JSON request body exceeds permitted size ({max_bytes} bytes)"
            })
        try:
            data = json.loads(self.rfile.read(int(length)))
            if not isinstance(data, dict):
                raise ValueError("JSON object expected")
            if self.path == "/api/composition/suggest":
                result = suggest(data)
            elif self.path.startswith("/api/ai/"):
                if self.native_host is None:
                    return self.reply(503, {"error": "native Magenta bridge not configured"})
                result = self.native_host.command(self.path.removeprefix("/api/ai/"), data)
            elif self.bridge is None:
                return self.reply(503, {"error": "External MIDI disabled; use native Magenta or browser instruments"})
            elif self.path in ("/api/collider/connect", "/api/collider/disconnect"):
                if data:
                    raise ValueError("Collider MIDI command takes no arguments")
                # Release TOASTER chord/groove before changing destination.
                if self.performance is not None:
                    self.performance.stop()
                if self.path == "/api/collider/connect":
                    self.bridge.connect_collider()
                else:
                    self.bridge.disconnect_collider()
                result = self.performance.status() if self.performance else self.bridge.status()
            elif self.path.startswith("/api/perform/"):
                perf = self.performance
                if perf is None:
                    return self.reply(503, {"error": "performance unavailable"})
                if self.path == "/api/perform/scene":
                    if set(data) != {"scene"}: raise ValueError("scene required")
                    result = perf.scene_change(data["scene"])
                elif self.path == "/api/perform/chord":
                    if set(data) != {"index"}: raise ValueError("index required")
                    result = perf.chord(data["index"])
                elif self.path == "/api/perform/release-chord":
                    if data: raise ValueError("release-chord takes no arguments")
                    result = perf.release_chord()
                elif self.path == "/api/perform/settings":
                    if set(data) != {"bpm","rhythm","intensity"}: raise ValueError("bpm, rhythm, intensity required")
                    result = perf.settings(**data)
                elif self.path == "/api/perform/start":
                    if data: raise ValueError("start takes no arguments")
                    result = perf.start()
                elif self.path == "/api/perform/stop":
                    if data: raise ValueError("stop takes no arguments")
                    result = perf.stop()
                else:
                    return self.reply(404, {"error": "unknown action"})
            elif self.path == "/api/select":
                if set(data) != {"input"}:
                    raise ValueError("input required")
                result = self.bridge.connect(data["input"])
            elif self.path == "/api/disconnect":
                if data:
                    raise ValueError("disconnect requires no arguments")
                result = self.bridge.disconnect()
            elif self.path == "/api/mode":
                if set(data) != {"mode"}:
                    raise ValueError("mode required")
                result = self.bridge.change_mode(data["mode"])
            elif self.path == "/api/gate":
                if set(data) != {"open"}:
                    raise ValueError("open flag required")
                if data["open"] is False and self.performance is not None:
                    self.performance.stop()
                result = self.bridge.set_gate(data["open"])
            elif self.path == "/api/release":
                if data:
                    raise ValueError("release requires no arguments")
                if self.performance is not None:
                    self.performance.stop()
                result = self.bridge.release()
            elif self.path == "/api/test":
                if data:
                    raise ValueError("test requires no arguments")
                result = self.bridge.test_chord()
            else:
                return self.reply(404, {"error": "unknown action"})
        except CompositionUnavailable:
            return self.reply(503, {"error": "Local composition model unavailable or invalid; use IDEA instead"})
        except RuntimeError as exc:
            return self.reply(503, {"error": str(exc)[:180]})
        except (ValueError, TypeError, KeyError) as exc:
            return self.reply(400, {"error": str(exc)[:180]})
        except Exception:
            # Do not leak OS/device internals to the browser.
            return self.reply(503, {"error": "MIDI device operation failed; use RELEASE or stop this server"})
        return self.reply(200, result)


def main(argv=None):
    parser = argparse.ArgumentParser(description="SUZY//AI virtual CoreMIDI performance steering")
    parser.add_argument("--port", type=int, default=7345)
    parser.add_argument("--bank", choices=("futureproof", "accelerando", "sketch"), default="futureproof",
                        help="Choose the native prompt bank before starting the AU")
    parser.add_argument("--no-midi", action="store_true",
                        help="Skip optional external CoreMIDI bridge; keep native AU and browser looper")
    args = parser.parse_args(argv)
    if not 1024 <= args.port <= 65535:
        parser.error("use a high localhost port")
    if platform.system() != "Darwin":
        parser.error("the stage MIDI bridge requires macOS CoreMIDI")
    bridge = None
    if not args.no_midi:
        try:
            import rtmidi
        except ImportError:
            parser.error('Install python-rtmidi or use --no-midi to bypass external MIDI')
        bridge = MagentaMidiBridge(rtmidi)
    class Handler(MagentaStageHandler):
        pass
    Handler.bridge = bridge
    Handler.performance = ToasterPerformance(bridge) if bridge is not None else None
    Handler.sketch = args.bank == "sketch"
    Handler.native_host = NativeMagentaHost(
        startup_prompts={"accelerando": FILM_PROMPTS, "sketch": SKETCH_PROMPTS}.get(args.bank),
        google_picker=args.bank != "futureproof",
    )
    Handler.token = secrets.token_urlsafe(32)
    try:
        with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
            server.daemon_threads = True
            if args.no_midi:
                print("External CoreMIDI bridge disabled; native Magenta and browser looper still enabled.", flush=True)
            print(f"SUZY//AI MAGENTA MIDI STAGE http://127.0.0.1:{args.port}/", flush=True)
            print(f"SUZY//TOAST SIMPLE PLAY http://127.0.0.1:{args.port}/toaster/live", flush=True)
            print("Magenta: starting native MRT2 Small automatically (one instance), browser synth remains independent.", flush=True)
            if args.bank in ("accelerando", "sketch"):
                print(f"ACCELERANDO http://127.0.0.1:{args.port}/film-club/pyramid/ · choose Google model once if needed.", flush=True)
            Handler.native_host.launch_async()
            print(f"SUZY//TOAST ADVANCED STUDIO http://127.0.0.1:{args.port}/toaster/studio", flush=True)
            print(f"SUZY//TOAST prototype http://127.0.0.1:{args.port}/toaster", flush=True)
            print("No Collider or Jam required. TOASTER will report model or device errors in the browser.", flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if Handler.performance is not None:
            Handler.performance.close()
        Handler.native_host.close()
        if bridge is not None:
            bridge.close()


if __name__ == "__main__":
    main()
