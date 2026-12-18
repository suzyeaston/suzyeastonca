import base64
import http.client
import hashlib
import contextlib
import io
import json
import threading
import unittest
from unittest.mock import Mock, patch
import wave

from suzy_ai.music import mrt3_stage as stage


def wav():
    f = io.BytesIO()
    with wave.open(f, "wb") as w:
        w.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
        w.writeframes(b"\0\0" * 4800)
    return f.getvalue()


def payload():
    return {"wav": base64.b64encode(wav()).decode(), "role": "drums",
            "prompt": "quiet percussion", "ack": True}


class StageTests(unittest.TestCase):
    def setUp(self):
        self.engine = stage.Accompaniment()
        self.engine.render = Mock(return_value=wav())
        self.server = stage.make_server(0, self.engine)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.thread.join, 2)
        self.addCleanup(self.server.shutdown)

    def request(self, method, path, data=None, *, valid=True, origin=True):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port)
        headers = {"X-Toast-Token": self.server.token if valid else "wrong"}
        if origin:
            headers["Origin"] = f"http://127.0.0.1:{self.server.server_port}"
        if data is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(data)
        conn.request(method, path, data, headers)
        r = conn.getresponse()
        result = r.status, r.read(), r.getheader("Content-Type")
        conn.close()
        return result

    def test_page_contains_real_controls(self):
        code, raw, mime = self.request("GET", "/toaster/mrt3")
        self.assertEqual(code, 200)
        self.assertIn(self.server.token.encode(), raw)
        self.assertNotIn(b"__TOAST_MRT3_TOKEN__", raw)
        for text in (b"GENERATE RESPONSE", b"RECORD DRY PHRASE", b"EXPORT MIX WAV", b"AI response"):
            self.assertIn(text, raw)
        self.assertIn("text/html", mime)

    def test_stage_device_policy_is_local_only(self):
        for path in ("/", "/toaster", "/toaster/", "/toaster/mrt3", "/toaster/mrt3/"):
            with self.subTest(path=path):
                conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port)
                try:
                    conn.request("GET", path)
                    response = conn.getresponse()
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.getheader("Permissions-Policy"),
                                     "microphone=(self), midi=(self), camera=(self)")
                    self.assertEqual(response.getheader("X-Frame-Options"), "DENY")
                    self.assertIn("frame-ancestors 'none'", response.getheader("Content-Security-Policy"))
                    response.read()
                finally:
                    conn.close()

    def test_camera_policy_denied_on_non_document_responses(self):
        for path, expected_status in (("/toaster/mrt3-mosaic.js", 200), ("/missing", 404)):
            with self.subTest(path=path):
                conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port)
                try:
                    conn.request("GET", path)
                    response = conn.getresponse()
                    self.assertEqual(response.status, expected_status)
                    self.assertIn("camera=()", response.getheader("Permissions-Policy"))
                    response.read()
                finally:
                    conn.close()

    def test_mosaic_uses_canonical_shared_gif_assets(self):
        for name, filename in (("harbour", "home-suzy-harbour.gif"),
                               ("gastown", "home-gastown-night.gif")):
            with self.subTest(name=name):
                code, raw, mime = self.request("GET", f"/toaster/mosaic-art/{name}.gif")
                self.assertEqual(code, 200)
                self.assertEqual(mime, "image/gif")
                self.assertTrue(raw.startswith(b"GIF"))
                self.assertEqual(raw, (stage.PAGE.parents[4] / "assets" / "brand" / filename).read_bytes())
        self.assertEqual(self.request("GET", "/toaster/mosaic-art/../mrt3_stage.py")[0], 404)
        _, raw, _ = self.request("GET", "/toaster/mrt3")
        for control in (b'mosaicLength', b'mosaicAddTile', b'mosaicClips', b'harbour-gif', b'gastown-gif'):
            self.assertIn(control, raw)
        self.assertIn(b'id="mosaicStage"><canvas id="mosaicCanvas"', raw)
        self.assertIn(b'</canvas><div id="mosaicClips"', raw)
        self.assertEqual(raw.count(b'id="mosaicCanvas"'), 1)
        self.assertIn(b'id="mosaicAudioTracks"', raw)
        self.assertIn(b'id="mosaicVoiceSource"><option value="dry" selected>', raw)
        self.assertIn(b'id="mosaicMaster"', raw)
        for field in ("mosaicLength", "loopSeconds", "sourceSeconds", "arrImportClock"):
            options = raw.split(f'<select id="{field}">'.encode(), 1)[1].split(b"</select>", 1)[0]
            for sec in range(2, 11):
                self.assertIn(f'value="{sec}"'.encode(), options)
        self.assertIn(b'id="aiWindowNotice"', raw)

    def test_toaster_route_aliases(self):
        for path in ("/", "/toaster", "/toaster/", "/toaster/mrt3/"):
            with self.subTest(path=path):
                code, raw, mime = self.request("GET", path)
                self.assertEqual(code, 200)
                self.assertIn(b"JAM LAB", raw)
                self.assertIn("text/html", mime)

    def test_vocal_worklets_served_locally(self):
        for path, expected in (("/toaster/mrt3-looper.js", b"nextBoundary"),
                               ("/toaster/mrt3-visuals.js", b"makeScene"),
                               ("/toaster/mrt3-mosaic.js", b"class Deck"),
                               ("/toaster/vocal-fx-worklet.js", b"suzy-voice-fx"),
                               ("/toaster/vocal-capture.js", b"suzy-vocal-capture")):
            with self.subTest(path=path):
                code, raw, mime = self.request("GET", path)
                self.assertEqual(code, 200)
                self.assertIn(expected, raw)
                self.assertIn("javascript", mime)
        _, raw, _ = self.request("GET", "/toaster/mrt3")
        for text in (b"RECORD FIRST LOOP", b"Four-voice choir", b"SUSPENDED CHAMBER", b"activeChord", b"voiceLayers", b"aiInput", b"aiLayers", b"NEW JAM", b"loopSeconds"):
            self.assertIn(text, raw)

    def test_stage_console_and_monitor_controls(self):
        code, raw, _ = self.request("GET", "/toaster/mrt3")
        self.assertEqual(code, 200)
        page = raw.decode()
        self.assertLess(page.index('class="panel transport"'), page.index('id="mixerPanel"'))
        self.assertLess(page.index('id="mixerPanel"'), page.index('id="voicePanel"'))
        self.assertLess(page.index('id="voiceLayers"'), page.index('id="voicePanel"'))
        for name in ("masterGain", "quickOverdub", "quickCancel", "clearSolo", "mixerStrips", "gainA", "aiLayers", "countClicks", "countBeat"):
            self.assertIn('id="'+name+'"', page)
        self.assertLess(page.index('id="voicePanel"'), page.index('id="role"'))
        for name in ("inputTrim", "monitorMode", "micDevice", "micMeter", "fxMeter",
                     "outMeter", "sourceSeconds", "sourceCaptureStatus", "monitorLabel", "voiceReverb", "reverbSpace", "reverbVal"):
            self.assertIn('id="'+name+'"', page)
        self.assertIn("ToastLooper.chordKeyIndex(e)", page)
        self.assertNotIn("16-band vocoder", page)
        self.assertNotIn("Noir jazz", page)
        self.assertNotIn("Active response", page)
        self.assertIn("ToastLooper.countInPlan", page)
        self.assertIn("GLASS PULSE", page)
        self.assertIn("SUB CURRENT", page)
        for control in ("harmonyKey", "pitchA", "BROKEN HALO", "GLASS ORBIT", "CLUB AFTERIMAGE", "chooseRole", "pitchShiftChannels"):
            self.assertIn(control, page)
        for control in ("liveTab", "arrTab", "arrGrid", "arrLength", "arrRepeat", "arrExport", "arrManifest", "arrPlay", "arrStop"):
            self.assertIn('id="'+control+'"', page)
        for control in ("prepareAI", "declickChannels", "CLEAN ON", "toggleAIClean", "MIX_CEILING"):
            self.assertIn(control, page)
        for control in ("instrumentRoute", "voiceRegister", "midiEnable", "midiDevice", "midiPads", "reverbPre"):
            self.assertIn('id="'+control+'"', page)
        for label in ("Chamber strings", "Solo violin", "Timpani / orchestral drums", "LAKE OF GLASS", "EARTH PULSE", "Frozen vault"):
            self.assertIn(label, page)
        for control in ("visualTab", "visualView", "visualCanvas", "visualPNG", "visualJSON", "visualAnimate", "visualPlay", "visualVideo", "visualCancelVideo", "visualScene", "visualGIF", "arrFilmCanvas", "arrFilmAdd", "arrFilmApply", "arrFilmDuplicate", "arrFilmRemove", "arrFilmExport", "visualAddToFilm", "arrImportFile", "arrImportOffset", "arrImportSlices", "arrImportGo", "arrImportClock", "visualMode", "visualCycle", "collectionName", "collectionSelect", "collectionSave", "collectionRestore", "collectionAddPage", "scoreNamedBank", "bankTab", "bankView", "bankA", "bankAuto", "bankSaveAll", "bankSearch", "bankFavorites", "bankList", "scoreTab", "scoreView", "scoreTitle", "scoreNotes", "scoreJson", "scoreTxt", "scoreEvents", "scoreText", "qaCapture", "qaLog", "qaClear", "qaHistory", "pianoInputTab", "padInputTab", "pianoPanel", "pianoKeys", "pianoOctDown", "pianoOctUp", "pianoClear"):
            self.assertIn('id="'+control+'"', page)
        self.assertIn("performanceKeyUp", page)
        self.assertIn("Dry input test", page)
        self.assertIn("v.trim.connect(v.dryGain).connect(v.monitorLimiter)", page)
        self.assertIn("v.monitor.gain.value=0", page)
        self.assertIn("fx=dryMosaic?voiceSession.mosaicDry:voiceSession.fxMeter", page)
        self.assertIn("v.trim.connect(v.mosaicDry)", page)
        self.assertIn("input.connect(v.reverb).connect(v.spaceWet).connect(v.limiter)", page)
        self.assertIn("const input=v.toneMix||v.fx", page)
        self.assertIn("v.echoGain.connect(v.limiter)", page)
        self.assertIn('id="mosaicDeck"', page)
        self.assertIn('id="voiceTone"', page)
        self.assertIn("v.limiter.connect(v.fxMeter)", page)

    def test_authorization(self):
        self.assertEqual(self.request("POST", "/api/render", payload(), valid=False)[0], 403)
        self.assertEqual(self.request("POST", "/api/render", payload(), origin=False)[0], 403)
        self.engine.render.assert_not_called()

    def test_render_returns_actual_bytes(self):
        code, content, mime = self.request("POST", "/api/render", payload())
        self.assertEqual((code, content, mime), (200, wav(), "audio/wav"))
        self.engine.render.assert_called_once_with(payload())

    def test_qa_hashes_actual_cli_input_and_raw_output(self):
        self.server.engine = stage.Accompaniment()
        # Different input and output WAV bytes, verified at the real CLI boundary.
        original = wav()
        generated = original[:-2] + b"\x01\x00"
        def popen(command, **kwargs):
            input_path = command[command.index("--input-audio") + 1]
            self.assertEqual(stage.Path(input_path).read_bytes(), original)
            stage.Path(command[command.index("-o") + 1]).write_bytes(generated)
            return Mock(wait=Mock(return_value=0))
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port)
        log = io.StringIO()
        with patch.object(stage, "live_stage_running", return_value=False), \
             patch.object(stage.mrt3_lab, "inspect", return_value={"ready_for_offline_attempt": True}), \
             patch.object(stage.subprocess, "Popen", side_effect=popen), contextlib.redirect_stdout(log):
            try:
                conn.request("POST", "/api/render", json.dumps(payload()), {
                    "X-Toast-Token": self.server.token, "Origin": f"http://127.0.0.1:{self.server.server_port}",
                    "Content-Type": "application/json", "X-Toast-QA": "qa-test-1"})
                r = conn.getresponse()
                self.assertEqual(r.status, 200)
                self.assertEqual(r.getheader("X-Toast-QA"), "qa-test-1")
                self.assertEqual(r.getheader("X-Toast-QA-Input-SHA256"), hashlib.sha256(original).hexdigest())
                self.assertEqual(r.getheader("X-Toast-QA-Output-SHA256"), hashlib.sha256(generated).hexdigest())
                self.assertGreaterEqual(int(r.getheader("X-Toast-QA-Server-Ms")), 0)
                self.assertEqual(r.read(), generated)
            finally:
                conn.close()
            # Handler may finish logging immediately after the body is received.
            self.server.shutdown()
        events = [json.loads(line.removeprefix("TOAST_QA ")) for line in log.getvalue().splitlines()]
        self.assertEqual([event["event"] for event in events], ["input", "complete"])
        self.assertTrue(all(event["id"] == "qa-test-1" for event in events))
        self.assertEqual(events[0]["input_channels"], 1)
        self.assertEqual(events[0]["input_seconds"], .1)
        self.assertEqual(events[1]["output_sha256"], hashlib.sha256(generated).hexdigest())
        self.assertNotIn("quiet percussion", log.getvalue())
        self.assertNotIn(payload()["wav"], log.getvalue())

    def test_invalid_qa_id_cannot_reach_model(self):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port)
        try:
            conn.request("POST", "/api/render", json.dumps(payload()), {
                "X-Toast-Token": self.server.token, "Origin": f"http://127.0.0.1:{self.server.server_port}",
                "Content-Type": "application/json", "X-Toast-QA": "not a valid ID"})
            r = conn.getresponse()
            self.assertEqual(r.status, 400)
            r.read()
            self.engine.render.assert_not_called()
        finally:
            conn.close()

    def test_status_reports_preflight(self):
        with patch.object(stage.mrt3_lab, "inspect", return_value={"ready_for_offline_attempt": True}), \
             patch.object(stage, "live_stage_running", return_value=False):
            code, raw, _ = self.request("GET", "/api/status")
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(raw), {"ready_for_offline_attempt": True,
                                          "native_stage_running": False, "rendering": False})


class EngineTests(unittest.TestCase):
    def test_ack_and_native_guard(self):
        engine = stage.Accompaniment()
        with self.assertRaisesRegex(ValueError, "Confirm"):
            engine.render(dict(payload(), ack=False))
        with patch.object(stage, "live_stage_running", return_value=True):
            with self.assertRaisesRegex(RuntimeError, "Stop the native"):
                engine.render(payload())
        self.assertFalse(engine.lock.locked())

    def test_model_guard_remains_eight_seconds_when_local_clock_expands(self):
        f = io.BytesIO()
        with wave.open(f, "wb") as w:
            w.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
            w.writeframes(b"\0\0" * 480000)
        data = {**payload(), "wav": base64.b64encode(f.getvalue()).decode()}
        with patch.object(stage, "live_stage_running", return_value=False), \
             patch.object(stage.mrt3_lab, "inspect", return_value={"ready_for_offline_attempt": True}), \
             patch.object(stage.subprocess, "Popen") as popen:
            with self.assertRaisesRegex(ValueError, "at most 8 seconds"):
                stage.Accompaniment().render(data)
            popen.assert_not_called()

    def test_busy_rejects_second_render(self):
        engine = stage.Accompaniment()
        engine.lock.acquire()
        try:
            with self.assertRaises(stage.RenderBusy):
                engine.render(payload())
        finally:
            engine.lock.release()

    def test_one_fake_subprocess_returns_wav(self):
        engine = stage.Accompaniment()

        def popen(command, **kwargs):
            output = command[command.index("-o") + 1]
            stage.Path(output).write_bytes(wav())
            return Mock(wait=Mock(return_value=0))

        with patch.object(stage, "live_stage_running", return_value=False), \
             patch.object(stage.mrt3_lab, "inspect", return_value={"ready_for_offline_attempt": True}), \
             patch.object(stage.subprocess, "Popen", side_effect=popen) as proc:
            self.assertEqual(engine.render(payload()), wav())
        self.assertEqual(proc.call_count, 1)
        self.assertFalse(engine.lock.locked())
