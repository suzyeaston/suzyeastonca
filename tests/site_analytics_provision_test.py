"""Exercise decisions without SSH or real WordPress."""
import importlib.util
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

# No dependency installation or network is needed to test orchestration.
if "paramiko" not in sys.modules:
    sys.modules["paramiko"] = SimpleNamespace(SSHException=RuntimeError)
spec = importlib.util.spec_from_file_location(
    "analytics", Path(__file__).resolve().parents[1] / "scripts" / "provision_site_analytics.py"
)
analytics = importlib.util.module_from_spec(spec)
spec.loader.exec_module(analytics)

ACTIVE = {"installed": True, "active": True, "provisioned": True}
NEW = {"installed": False, "active": False, "provisioned": False}


class AnalyticsTest(unittest.TestCase):
    def test_owner_deactivation_is_respected(self):
        state = {"installed": True, "active": False, "provisioned": True}
        with patch.object(analytics, "wp") as wp, patch.object(analytics, "wp_state") as lookup:
            analytics.provision_with_wpcli(None, state)
        wp.assert_not_called()
        lookup.assert_not_called()

    def test_new_install_reads_back_and_finalizes(self):
        active_unmarked = {**ACTIVE, "provisioned": False}
        with patch.object(analytics, "wp", return_value=(0, "", "")) as wp, patch.object(
            analytics, "wp_state", side_effect=[active_unmarked, ACTIVE]
        ) as lookup:
            analytics.provision_with_wpcli(None, NEW)
        self.assertEqual(wp.call_args_list[0].args[1:], ("plugin", "install", "independent-analytics", "--activate"))
        self.assertEqual(lookup.call_count, 2)
        self.assertEqual(wp.call_args_list[1].args[1:3], ("option", "update"))

    def test_unconfirmed_activation_is_not_success(self):
        with patch.object(analytics, "wp", return_value=(0, "", "")), patch.object(analytics, "wp_state", return_value=NEW):
            with self.assertRaisesRegex(RuntimeError, "not active"):
                analytics.provision_with_wpcli(None, NEW)

    def test_existing_active_never_reinstalled(self):
        with patch.object(analytics, "wp") as wp, patch.object(analytics, "wp_state", return_value=ACTIVE):
            analytics.provision_with_wpcli(None, ACTIVE)
        wp.assert_not_called()

    def test_php_status_parser(self):
        record = '{"status":"status","plugin":"independent-analytics/iawp.php","installed":true,"active":true,"provisioned":true}'
        self.assertEqual(analytics.php_result("SUZY_WP_ANALYTICS:" + record + "\n", 0)["active"], True)
        with self.assertRaisesRegex(RuntimeError, "before_bootstrap"):
            analytics.php_result('SUZY_WP_ANALYTICS:{"status":"aborted","phase":"before_bootstrap"}\n', 0)
        with self.assertRaisesRegex(RuntimeError, "no unique"):
            analytics.php_result("unrelated output", 0)

    def test_malformed_state_is_rejected(self):
        with self.assertRaises(RuntimeError):
            analytics.validate_state({"active": "true", "installed": True, "provisioned": True})
        with self.assertRaises(RuntimeError):
            analytics.validate_state({"active": True, "installed": False, "provisioned": False})


if __name__ == "__main__":
    unittest.main()
