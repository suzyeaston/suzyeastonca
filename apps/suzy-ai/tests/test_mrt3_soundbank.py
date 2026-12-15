"""Durability, HTTP boundary, catalogue and PCM identity tests."""
import base64
import hashlib
import http.client
import io
import json
from pathlib import Path
import tempfile
import threading
import unittest
import wave

from suzy_ai.music import mrt3_stage, mrt3_soundbank


def wav(channels=2, rate=48000, frames=4800, width=2):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as w:
        w.setparams((channels, width, rate, 0, "NONE", "not compressed"))
        w.writeframes(b"\x01" * frames * channels * width)
    return buffer.getvalue()


def metadata(revision=1, name="Chamber strings", kind="ai"):
    return {"name": name, "kind": kind, "session_id": "session-1",
            "take_uid": "session-1:M1", "revision": revision,
            "provenance": {"render": {"role": "other", "prompt": "Spare cello", "tracks": [{"uid": "session-1:V1"}]}}}


class SoundbankTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name) / "TOAST"
        self.bank = mrt3_soundbank.Soundbank(self.root)

    def test_save_restart_idempotence_revisions_and_search(self):
        raw = wav()
        a = self.bank.save(raw, metadata())
        self.assertEqual(a["sha256"], hashlib.sha256(raw).hexdigest())
        self.assertEqual((self.root / "Soundbank" / a["filename"]).read_bytes(), raw)
        self.bank.favorite(a["id"], True)
        reopened = mrt3_soundbank.Soundbank(self.root)
        self.assertEqual(reopened.read(a["id"]), raw)
        self.assertTrue(reopened.save(raw, metadata())["favorite"])
        self.assertEqual(reopened.details(a["id"])["metadata"], metadata())
        self.assertEqual(reopened.list("cello", True)["count"], 1)
        b = reopened.save(raw, metadata(revision=2))
        self.assertNotEqual(a["id"], b["id"])
        self.assertEqual(reopened.list(kind="ai")["count"], 2)
        self.assertEqual(reopened.list(kind="human")["count"], 0)
        self.assertEqual(len(list((self.root / "Soundbank").glob("*.wav"))), 2)

    def test_bad_audio_metadata_and_paths_are_rejected(self):
        for raw in (b"not wav", wav(rate=44100), wav(channels=3), wav(width=1), wav(frames=8*48000+1), wav()[:-2]):
            with self.subTest(length=len(raw)):
                with self.assertRaises((ValueError, wave.Error, EOFError)):
                    self.bank.save(raw, metadata())
        with self.assertRaises(ValueError):
            self.bank.save(wav(), {**metadata(), "take_uid": "wrong:M1"})
        with self.assertRaises(ValueError):
            self.bank.save(wav(), {**metadata(), "revision": True})
        a = self.bank.save(wav(), metadata(name="../../evil"))
        self.assertNotIn("/", a["filename"])
        with self.assertRaises(ValueError):
            self.bank.read("../secret")
        with self.assertRaises(FileNotFoundError):
            self.bank.read("0"*64)

    def test_corruption_detected_and_resave_recovers(self):
        raw = wav()
        a = self.bank.save(raw, metadata())
        path = self.root / "Soundbank" / a["filename"]
        path.write_bytes(raw[:-1]+b"\x02")
        with self.assertRaises(ValueError):
            self.bank.read(a["id"])
        self.bank.save(raw, metadata())
        self.assertEqual(self.bank.read(a["id"]), raw)

    def test_catalogue_is_paged_and_does_not_load_audio(self):
        for i in range(42):
            self.bank.save(wav(frames=2), metadata(revision=i+1))
        page = self.bank.list()
        self.assertEqual((page["count"], len(page["samples"]), page["next_offset"]), (42, 40, 40))
        second = self.bank.list(offset=40)
        self.assertEqual(len(second["samples"]), 2)
        self.assertIsNone(second["next_offset"])
        self.assertFalse(set(s["id"] for s in page["samples"]) & set(s["id"] for s in second["samples"]))
        self.assertNotIn("metadata", page["samples"][0])


class SoundbankHTTPTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.server = mrt3_stage.make_server(0, soundbank_root=Path(self.tmp.name) / "TOAST")
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.thread.join, 2)
        self.addCleanup(self.server.shutdown)

    def request(self, method, path, data=None, token=True, origin=True):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port)
        headers = {"X-Toast-Token": self.server.token if token else "wrong"}
        if origin:
            headers["Origin"] = f"http://127.0.0.1:{self.server.server_port}"
        if data is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(data)
        try:
            conn.request(method, path, data, headers)
            r = conn.getresponse()
            return r.status, r.read()
        finally:
            conn.close()

    def test_local_authorization_and_end_to_end(self):
        path = "/api/soundbank"
        data = {"wav": base64.b64encode(wav()).decode(), "metadata": metadata()}
        self.assertEqual(self.request("GET", path, token=False)[0], 403)
        self.assertEqual(self.request("POST", path, data, origin=False)[0], 403)
        self.assertEqual(self.request("POST", path, data, token=False)[0], 403)
        self.assertEqual(self.request("POST", path, {"wav": "bad!", "metadata": metadata()})[0], 400)
        code, raw = self.request("POST", path, data)
        self.assertEqual(code, 200)
        a = json.loads(raw)
        base = path + "/" + a["id"]
        self.assertEqual(self.request("GET", base+"/wav", token=False)[0], 403)
        self.assertEqual(self.request("GET", base+"/wav"), (200, wav()))
        self.assertEqual(json.loads(self.request("GET", base)[1])["metadata"], metadata())
        self.assertEqual(self.request("POST", base+"/favorite", {"favorite": True})[0], 200)
        self.assertEqual(json.loads(self.request("GET", path+"?favorites=1&q=cello")[1])["count"], 1)
        self.assertEqual(self.request("GET", path+"/../soundbank.sqlite3")[0], 404)
        self.assertEqual(self.request("GET", path+"?offset=-1")[0], 400)
