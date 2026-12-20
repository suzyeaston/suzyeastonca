"""Test plugin removal decisions without real SSH or WordPress."""
import importlib.util
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

if "paramiko" not in sys.modules:
    sys.modules["paramiko"] = SimpleNamespace(SSHException=RuntimeError)
spec = importlib.util.spec_from_file_location(
    "analytics", Path(__file__).resolve().parents[1] / "scripts" / "remove_site_analytics.py"
)
analytics = importlib.util.module_from_spec(spec)
spec.loader.exec_module(analytics)

class RemovalTest(unittest.TestCase):
    def test_active_or_inactive_plugin_removed(self):
        for state in ("active", "inactive"):
            with self.subTest(state=state), patch.object(analytics, "wp_state", side_effect=[state, "absent"]), patch.object(
                analytics, "wp", side_effect=[(0, "", ""), (0, analytics.REMOTE_ROOT + "/wp-content/plugins\n", ""), (0, "", "")]
            ) as wp, patch.object(analytics, "command", return_value=(0, "", "")):
                analytics.remove(None)
                self.assertEqual(wp.call_args_list[0].args[1:], ("plugin", "uninstall", "independent-analytics", "--deactivate"))

    def test_absent_is_idempotent(self):
        with patch.object(analytics, "wp_state", return_value="absent"), patch.object(
            analytics, "wp", side_effect=[(0, analytics.REMOTE_ROOT + "/wp-content/plugins\n", ""), (0, "", "")]
        ) as wp, patch.object(analytics, "command", return_value=(0, "", "")):
            analytics.remove(None)
        self.assertNotIn("uninstall", [call.args[2] for call in wp.call_args_list])

    def test_failed_uninstall_not_success(self):
        with patch.object(analytics, "wp_state", return_value="active"), patch.object(analytics, "wp", return_value=(1, "", "")):
            with self.assertRaisesRegex(RuntimeError, "uninstall exited"):
                analytics.remove(None)

    def test_unconfirmed_removal_not_success(self):
        with patch.object(analytics, "wp_state", return_value="inactive"), patch.object(analytics, "wp", return_value=(0, "", "")):
            with self.assertRaisesRegex(RuntimeError, "still installed"):
                analytics.remove(None)

    def test_remaining_directory_not_success(self):
        with patch.object(analytics, "wp_state", return_value="absent"), patch.object(analytics, "wp", return_value=(0, analytics.REMOTE_ROOT + "/wp-content/plugins\n", "")), patch.object(analytics, "command", return_value=(1, "", "")):
            with self.assertRaisesRegex(RuntimeError, "directory absence"):
                analytics.remove(None)

    def test_lookup_ignores_unrelated_plugins(self):
        with patch.object(analytics, "wp", return_value=(0, '[{"name":"wordfence","status":"active"}]', "")):
            self.assertEqual(analytics.wp_state(None), "absent")

    def test_invalid_lookup_fails_closed(self):
        with patch.object(analytics, "wp", return_value=(0, '[{"name":"independent-analytics","status":"active-network"}]', "")):
            with self.assertRaisesRegex(RuntimeError, "Unexpected"):
                analytics.wp_state(None)

if __name__ == "__main__":
    unittest.main()
