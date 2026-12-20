#!/usr/bin/env python3
"""Analytics-only production maintenance. No theme uploads or new credentials."""
import json
import os
import re
import shlex
import sys
import time
import uuid
from pathlib import Path

import paramiko

ROOT = Path(__file__).resolve().parent.parent
REMOTE_HOME = "/home/uquklkik"
REMOTE_ROOT = REMOTE_HOME + "/public_html"
REMOTE_PHP = "/opt/cpanel/ea-php83/root/usr/bin/php"
LOCAL_SCRIPT = ROOT / "scripts" / "wp_ensure_analytics.php"
SLUG = "independent-analytics"
PLUGIN = SLUG + "/iawp.php"
MARKER_OPTION = "se_independent_analytics_provisioned"


def connect():
    required = ("LOUSY_SSH_HOST", "LOUSY_SSH_USER", "LOUSY_SSH_PASSWORD")
    if any(not os.getenv(name) for name in required):
        raise RuntimeError("Existing SSH deployment secrets are not configured.")
    for attempt in (1, 2):
        client = paramiko.SSHClient()
        client.load_system_host_keys()
        # Same host-key policy as the existing production deploy.
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        print(f"SSH connection attempt {attempt}/2", flush=True)
        try:
            client.connect(
                hostname=os.environ["LOUSY_SSH_HOST"],
                port=int(os.getenv("LOUSY_SSH_PORT") or "22"),
                username=os.environ["LOUSY_SSH_USER"],
                password=os.environ["LOUSY_SSH_PASSWORD"],
                timeout=25, banner_timeout=20, auth_timeout=20,
                look_for_keys=False, allow_agent=False,
            )
            print("SSH authentication succeeded.", flush=True)
            return client
        except paramiko.AuthenticationException:
            client.close()
            raise RuntimeError("SSH authentication was rejected. No credential values were logged.") from None
        except paramiko.BadHostKeyException:
            client.close()
            raise RuntimeError("SSH host key did not match; refusing to proceed.") from None
        except (OSError, paramiko.SSHException) as error:
            client.close()
            print("SSH connection failed: " + type(error).__name__, flush=True)
            if attempt == 2:
                raise RuntimeError("Unable to establish SSH session; WordPress was not reached.") from None
            time.sleep(5)


def command(client, cmd, timeout=180):
    # Drain both streams while the command runs, to avoid blocking on a full
    # remote channel. Never forward arbitrary output or private information.
    channel = client.get_transport().open_session(timeout=20)
    out, err = bytearray(), bytearray()
    try:
        channel.exec_command(cmd)
        deadline = time.monotonic() + timeout
        while True:
            while channel.recv_ready():
                chunk = channel.recv(32768)
                if len(out) < 1048576:
                    out.extend(chunk)
            while channel.recv_stderr_ready():
                chunk = channel.recv_stderr(32768)
                if len(err) < 1048576:
                    err.extend(chunk)
            if channel.exit_status_ready() and not (channel.recv_ready() or channel.recv_stderr_ready()):
                return channel.recv_exit_status(), out.decode("utf-8", "replace"), err.decode("utf-8", "replace")
            if time.monotonic() > deadline:
                raise RuntimeError("Remote command timed out; do not assume it completed.")
            time.sleep(0.05)
    finally:
        channel.close()


def json_output(output):
    # WP-CLI prints JSON when --format=json is used. Ignore unrelated notices
    # but do not emit them into the public Actions log.
    try:
        return json.loads(output.strip())
    except ValueError:
        for line in reversed(output.splitlines()):
            try:
                return json.loads(line)
            except ValueError:
                continue
    raise RuntimeError("WordPress command did not return valid JSON.")


def wpcli_prefix():
    return (
        "export PATH=" + shlex.quote(str(Path(REMOTE_PHP).parent)) + ":$PATH; "
        "export WP_CLI_PHP=" + shlex.quote(REMOTE_PHP) + "; "
    )


def wp(client, *args):
    cmd = wpcli_prefix() + shlex.join(["wp", "--path=" + REMOTE_ROOT, *args])
    return command(client, cmd)


def wp_state(client):
    code, out, _ = wp(client, "plugin", "list", "--fields=name,status,version", "--format=json")
    if code:
        raise RuntimeError("WP-CLI plugin lookup exited " + str(code))
    plugins = json_output(out)
    if not isinstance(plugins, list) or any(not isinstance(row, dict) for row in plugins):
        raise RuntimeError("WP-CLI returned an unexpected plugin list.")
    matches = [row for row in plugins if row.get("name") == SLUG]
    if len(matches) > 1 or any(row.get("status") not in ("active", "inactive") for row in matches):
        raise RuntimeError("Unexpected Independent Analytics plugin state.")
    code, out, _ = wp(client, "option", "list", "--search=" + MARKER_OPTION, "--fields=option_name,option_value", "--format=json")
    if code:
        raise RuntimeError("WP-CLI option lookup exited " + str(code))
    options = json_output(out)
    if not isinstance(options, list) or any(not isinstance(row, dict) for row in options):
        raise RuntimeError("Unexpected provisioning marker state.")
    provisioned = any(row.get("option_name") == MARKER_OPTION and str(row.get("option_value")) not in ("", "0", "False", "None") for row in options)
    return {"installed": bool(matches), "active": bool(matches and matches[0]["status"] == "active"), "provisioned": provisioned}


def validate_state(state):
    if not all(type(state.get(key)) is bool for key in ("installed", "active", "provisioned")):
        raise RuntimeError("WordPress returned an invalid analytics state.")
    if state["active"] and not state["installed"]:
        raise RuntimeError("WordPress reported an active plugin without installation.")
    return state


def report_state(state):
    print(
        "WordPress read-back: installed=" + str(state["installed"]).lower()
        + ", active=" + str(state["active"]).lower()
        + ", provisioned=" + str(state["provisioned"]).lower(), flush=True,
    )


def provision_with_wpcli(client, state):
    state = validate_state(state)
    report_state(state)
    if state["provisioned"] and not state["active"]:
        print("Independent Analytics is owner-disabled; no change.", flush=True)
        return
    if not state["active"]:
        args = ["plugin", "activate" if state["installed"] else "install", SLUG]
        if not state["installed"]:
            args.append("--activate")
        print("WP-CLI " + args[1] + " from the WordPress plugin directory.", flush=True)
        code, _, _ = wp(client, *args)
        print("WP-CLI management command exit: " + str(code), flush=True)
        state = validate_state(wp_state(client))
        report_state(state)
        if not state["active"]:
            raise RuntimeError("Independent Analytics is not active after the WP-CLI operation.")
    if not state["provisioned"]:
        code, _, _ = wp(client, "option", "update", MARKER_OPTION, "1", "--autoload=no")
        if code:
            raise RuntimeError("Analytics activated but its provisioning marker was not saved.")
        # Clear LiteSpeed HTML cache so anonymous pages load the plugin.
        cache_code, _, _ = wp(client, "eval", "do_action('litespeed_purge_all');")
        if cache_code:
            print("::warning::Analytics active; cache purge could not be confirmed.", flush=True)
    final = validate_state(wp_state(client))
    report_state(final)
    if not (final["active"] and final["installed"] and final["provisioned"]):
        raise RuntimeError("Final WordPress read-back did not confirm analytics activation.")
    print("VERIFIED: Independent Analytics active via WP-CLI.", flush=True)


def php_result(output, code):
    stages = re.findall(r"(?m)^SUZY_ANALYTICS_STAGE:([a-z_]+)\s*$", output)
    if stages:
        print("PHP phases: " + " > ".join(stages), flush=True)
    markers = re.findall(r"(?m)^SUZY_WP_ANALYTICS:(\{[^\r\n]*\})\s*$", output)
    if len(markers) != 1:
        raise RuntimeError("PHP WordPress command returned no unique analytics confirmation (exit " + str(code) + ").")
    state = json.loads(markers[0])
    if not isinstance(state, dict):
        raise RuntimeError("PHP analytics confirmation was invalid.")
    if state.get("status") in ("error", "aborted"):
        detail = str(state.get("code") or state.get("phase") or "unknown")
        if not re.fullmatch(r"[a-z0-9_\-]+", detail):
            detail = "unknown"
        raise RuntimeError("PHP analytics stopped at: " + detail + " (exit " + str(code) + ").")
    if code or state.get("plugin") != PLUGIN:
        raise RuntimeError("PHP analytics command returned a failed or unexpected result.")
    return validate_state(state)


def provision_with_php(client):
    stage = REMOTE_HOME + "/tmp/suzy-analytics-" + uuid.uuid4().hex + ".php"
    try:
        with client.open_sftp() as sftp:
            sftp.put(str(LOCAL_SCRIPT), stage)
            sftp.chmod(stage, 0o600)
        print("Analytics CLI staged outside document root.", flush=True)
        def run(mode):
            cmd = "cd " + shlex.quote(REMOTE_ROOT) + " && " + shlex.join([REMOTE_PHP, stage, REMOTE_ROOT, mode])
            code, out, _ = command(client, cmd, timeout=240)
            return php_result(out, code)

        initial = run("status")
        report_state(initial)
        if initial["provisioned"] and not initial["active"]:
            print("Independent Analytics is owner-disabled; no change.", flush=True)
            return
        try:
            run("provision")
        except RuntimeError as exc:
            # An activation hook may exit early. Always perform a fresh
            # independent read-back before deciding whether activation worked.
            print("Provisioning did not confirm: " + str(exc), flush=True)
        final = run("status")
        report_state(final)
        if not (final["active"] and final["installed"]):
            raise RuntimeError("Final WordPress read-back did not confirm analytics activation.")
        if not final["provisioned"]:
            # Finalize only after confirming active; does not reinstall anything.
            run("provision")
            final = run("status")
        if not (final["active"] and final["installed"] and final["provisioned"]):
            raise RuntimeError("Final WordPress read-back did not confirm activation and marker.")
        print("VERIFIED: Independent Analytics active via WordPress PHP.", flush=True)
    finally:
        try:
            command(client, "rm -f " + shlex.quote(stage), timeout=15)
        except (RuntimeError, OSError, paramiko.SSHException):
            print("::warning::Could not confirm cleanup of temporary CLI file.", flush=True)


def main():
    client = connect()
    try:
        # Only test the actual SSH account's installed executable. No guessed
        # binary path, no downloading an additional CLI tool.
        code, _, _ = command(client, wpcli_prefix() + "command -v wp >/dev/null", timeout=15)
        if code == 0:
            print("Host WP-CLI executable found.", flush=True)
            try:
                state = wp_state(client)
            except (RuntimeError, ValueError) as exc:
                print("WP-CLI preflight inconclusive: " + str(exc) + "; trying WordPress PHP CLI.", flush=True)
            else:
                provision_with_wpcli(client, state)
                return 0
        else:
            print("Host WP-CLI not found; using existing WordPress PHP interpreter.", flush=True)
        provision_with_php(client)
        return 0
    finally:
        client.close()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, RuntimeError, paramiko.SSHException) as error:
        # All RuntimeError diagnostics above are fixed, non-secret messages.
        print("ERROR: " + (str(error) if isinstance(error, RuntimeError) else type(error).__name__), file=sys.stderr)
        sys.exit(1)
