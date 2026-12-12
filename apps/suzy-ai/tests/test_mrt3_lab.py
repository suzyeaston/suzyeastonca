import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock
import wave

from suzy_ai.music import mrt3_lab as lab


class MRT3LabTests(unittest.TestCase):
    def test_non_mac_check_never_runs_cli(self):
        with tempfile.TemporaryDirectory() as tmp:
            run = Mock()
            status = lab.inspect(system="Linux", machine="x86_64",
                                 venv=Path(tmp), model_root=Path(tmp), run=run)
            self.assertFalse(status["ready_for_offline_attempt"])
            self.assertEqual(status["performance_default"], "mrt2_small")
            self.assertFalse(status["live_audio_supported_by_lab"])
            run.assert_not_called()

    def test_complete_assets_and_exact_version(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in (*lab.REQUIRED, "bin/mrt", "bin/python"):
                p = root / name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.touch()
            run = Mock(return_value=SimpleNamespace(returncode=0, stdout="3.0.0\n"))
            status = lab.inspect(system="Darwin", machine="arm64", venv=root,
                                 model_root=root, run=run)
            self.assertTrue(status["ready_for_offline_attempt"])
            (root / lab.REQUIRED[0]).unlink()
            self.assertFalse(lab.inspect(system="Darwin", machine="arm64",
                venv=root, model_root=root, run=run)["ready_for_offline_attempt"])

    def test_cli_arguments_no_shell(self):
        cmd = lab.make_command(Path("/tmp/my bass.wav"), Path("/tmp/a.wav"),
                               "drums", "--untrusted; echo hi")
        self.assertIn("--model=mrt3_base", cmd)
        self.assertIn("/tmp/my bass.wav", cmd)
        self.assertIn("--prompt=--untrusted; echo hi", cmd)

    def test_short_wav_limit(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "bass.wav"
            for seconds in (2, 9):
                with wave.open(str(path), "wb") as w:
                    w.setparams((1, 2, 8000, 0, "NONE", "not compressed"))
                    w.writeframes(b"\0\0" * 8000 * seconds)
                if seconds == 2:
                    self.assertEqual(lab.validate_input(path), 2)
                else:
                    with self.assertRaises(ValueError):
                        lab.validate_input(path)

    def test_no_acknowledgement_no_inference(self):
        with self.assertRaisesRegex(ValueError, "ack-memory-risk"):
            lab.render(SimpleNamespace(input=Path("a.wav"), output=Path("b.wav"),
                                       ack_memory_risk=False))
