#!/usr/bin/env python3
"""Use existing GitHub Actions SSH credentials to provision WordPress pages and analytics.

This does not upload or change public web files. It runs CLI-only PHP provisioners against the deployed WordPress installation,
validates their read-back JSON and deletes staged PHP files on every outcome.
"""
import json
import os
import shlex
import sys
import uuid
from pathlib import Path

import paramiko

ROOT = Path(__file__).resolve().parent.parent
LOCAL_SCRIPT = ROOT / "scripts" / "wp_ensure_public_pages.php"
ANALYTICS_SCRIPT = ROOT / "scripts" / "wp_ensure_analytics.php"
REMOTE_HOME = "/home/uquklkik"
REMOTE_ROOT = REMOTE_HOME + "/public_html"
REMOTE_PHP = "/opt/cpanel/ea-php83/root/usr/bin/php"
MARKER = "SUZY_WP_PAGE:"


def run_staged_php(client, local_script: Path, marker: str, *args: str, allow_exit: bool = False) -> dict:
    """Stage one CLI script outside public_html and always remove it."""
    if not local_script.is_file():
        raise RuntimeError("WordPress provisioning script is missing: " + local_script.name)
    stage = REMOTE_HOME + "/tmp/suzy-wp-" + uuid.uuid4().hex + ".php"
    try:
        sftp = client.open_sftp()
        try:
            sftp.put(str(local_script), stage)
            sftp.chmod(stage, 0o600)
        finally:
            sftp.close()

        command = "cd " + shlex.quote(REMOTE_ROOT) + " && " + " ".join(
            map(shlex.quote, (REMOTE_PHP, stage, REMOTE_ROOT, *args))
        )
        _, stdout, stderr = client.exec_command(command, timeout=300)
        code = stdout.channel.recv_exit_status()
        output = stdout.read().decode("utf-8", errors="replace")
        errors = stderr.read().decode("utf-8", errors="replace")
        if code:
            raise RuntimeError(local_script.name + " failed: " + (errors or output)[-1000:])
        lines = [line[len(marker):] for line in output.splitlines() if line.startswith(marker)]
        if not lines and allow_exit:
            # Some plugin management hooks redirect or exit before returning.
            # Report only predefined stage names; do not print arbitrary HTML.
            stages = [line for line in output.splitlines() if line.startswith("SUZY_WP_ANALYTICS_STAGE:")]
            print("Analytics installer exited before read-back; " + (", ".join(stages) or "no stage reported"))
            return {}
        if len(lines) != 1:
            raise RuntimeError(local_script.name + " did not return a verified confirmation.")
        result = json.loads(lines[0])
        if not isinstance(result, dict):
            raise RuntimeError(local_script.name + " returned an invalid confirmation.")
        return result
    finally:
        client.exec_command("rm -f " + shlex.quote(stage), timeout=20)


def analytics_state(client) -> dict:
    state = run_staged_php(client, ANALYTICS_SCRIPT, "SUZY_WP_ANALYTICS:", "status")
    if state.get("plugin") != "independent-analytics/iawp.php":
        raise RuntimeError("Unexpected analytics plugin confirmation.")
    return state


def provision_analytics(client) -> None:
    state = analytics_state(client)
    status = state.get("status")
    if status == "owner_disabled" and state.get("active") is False:
        print("Independent Analytics remains disabled by the site owner.")
        return
    if status == "already_active" and state.get("active") is True:
        print("Verified Independent Analytics activation: already_active")
        return
    if status not in ("needs_install", "needs_activation") or state.get("active") is not False:
        raise RuntimeError("Unexpected analytics preflight confirmation.")

    # Prefer the host's supported WP-CLI command when installed; its activation
    # context avoids plugins mistaking a CLI activation for an admin web request.
    prefix = "export PATH=" + shlex.quote(str(Path(REMOTE_PHP).parent)) + ':$PATH; '
    _, stdout, stderr = client.exec_command(prefix + "command -v wp", timeout=20)
    available = stdout.channel.recv_exit_status() == 0
    stdout.read()
    stderr.read()
    if available:
        # The fixed slug is resolved by WP-CLI from the official WordPress directory.
        args = ["wp", "--path=" + REMOTE_ROOT, "plugin",
                "install" if status == "needs_install" else "activate", "independent-analytics"]
        if status == "needs_install":
            args.append("--activate")
        command = prefix + "WP_CLI_PHP=" + shlex.quote(REMOTE_PHP) + " " + " ".join(map(shlex.quote, args))
        _, stdout, stderr = client.exec_command(command, timeout=300)
        code = stdout.channel.recv_exit_status()
        stdout.read()
        stderr.read()
        if code:
            print("WP-CLI returned exit " + str(code) + "; verifying plugin state.")
            # A command failure may follow successful activation. Don't retry until
            # WordPress read-back has checked that the plugin is still inactive.
        state = analytics_state(client)
        if state.get("status") == "already_active" and state.get("active") is True:
            print("Verified Independent Analytics activation via WP-CLI.")
            return
        if state.get("status") not in ("needs_install", "needs_activation"):
            raise RuntimeError("Unexpected plugin state after WP-CLI.")
    if state.get("status") in ("needs_install", "needs_activation"):
        try:
            run_staged_php(client, ANALYTICS_SCRIPT, "SUZY_WP_ANALYTICS:", allow_exit=True)
        except RuntimeError as exc:
            print("Analytics PHP provisioner reported an error; checking WordPress state: " + str(exc))

    state = analytics_state(client)
    if state.get("status") != "already_active" or state.get("active") is not True:
        raise RuntimeError("Independent Analytics is not active after provisioning (state: " + str(state.get("status")) + ").")
    print("Verified Independent Analytics activation and read-back.")


def main() -> int:
    required = ("LOUSY_SSH_HOST", "LOUSY_SSH_USER", "LOUSY_SSH_PASSWORD")
    missing = [name for name in required if not os.getenv(name)]
    if missing:
        raise RuntimeError("Missing SSH deployment secrets: " + ", ".join(missing))
    if not LOCAL_SCRIPT.is_file():
        raise RuntimeError("WordPress page importer not found in the repository.")

    client = paramiko.SSHClient()
    client.load_system_host_keys()
    # Same SSH trust policy as the established production theme deploy script.
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(
        hostname=os.environ["LOUSY_SSH_HOST"],
        port=int(os.getenv("LOUSY_SSH_PORT") or "22"),
        username=os.environ["LOUSY_SSH_USER"],
        password=os.environ["LOUSY_SSH_PASSWORD"],
        timeout=60,
        look_for_keys=False,
        allow_agent=False,
    )
    try:
        result = run_staged_php(client, LOCAL_SCRIPT, MARKER)
        if (result.get("slug") != "vancouver-events"
            or result.get("status") != "publish"
            or result.get("template") != "page-vancouver-events.php"
            or not str(result.get("url", "")).rstrip("/").endswith("/vancouver-events")
            or not isinstance(result.get("id"), int) or result["id"] <= 0):
            raise RuntimeError("Unexpected WordPress Page read-back values: " + repr(result))
        print(
            "Verified WordPress Page: "
            + str(result["id"]) + " / " + result["action"] + " / " + result["url"]
            + " (template=" + result["template"] + ")"
        )
        provision_analytics(client)
        return 0
    finally:
        client.close()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, RuntimeError, paramiko.SSHException) as exc:
        print("ERROR: " + str(exc), file=sys.stderr)
        sys.exit(1)
