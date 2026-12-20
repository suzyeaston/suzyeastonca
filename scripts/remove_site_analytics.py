#!/usr/bin/env python3
"""Remove Independent Analytics from production using the existing SSH connection."""
import json
import os
import shlex
import sys
import time
from pathlib import Path

import paramiko

REMOTE_HOME = "/home/uquklkik"
REMOTE_ROOT = REMOTE_HOME + "/public_html"
REMOTE_PHP = "/opt/cpanel/ea-php83/root/usr/bin/php"
SLUG = "independent-analytics"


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
    code, out, _ = wp(client, "plugin", "list", "--fields=name,status", "--format=json")
    if code:
        raise RuntimeError("WP-CLI plugin lookup exited " + str(code))
    plugins = json_output(out)
    if not isinstance(plugins, list) or any(
        not isinstance(row, dict) or not isinstance(row.get("name"), str)
        or not isinstance(row.get("status"), str) for row in plugins
    ):
        raise RuntimeError("WP-CLI returned an unexpected plugin list.")
    matches = [row for row in plugins if row["name"] == SLUG]
    if len(matches) > 1 or any(row["status"] not in ("active", "inactive") for row in matches):
        raise RuntimeError("Unexpected Independent Analytics plugin state.")
    state = matches[0]["status"] if matches else "absent"
    print("WordPress read-back: independent-analytics=" + state, flush=True)
    return state


def verify_directory(client):
    # WP-CLI's path command does not require eval to bootstrap the active theme.
    code, out, _ = wp(client, "plugin", "path")
    if code:
        raise RuntimeError("WP-CLI plugin path lookup failed (exit " + str(code) + ").")
    roots = [line.strip() for line in out.splitlines()
             if line.strip().startswith(REMOTE_ROOT + "/") and line.strip().endswith("/plugins")]
    if len(roots) != 1 or ".." in Path(roots[0]).parts:
        raise RuntimeError("Could not confirm the WordPress plugin directory path.")
    root = roots[0]
    target = root + "/" + SLUG
    code, _, _ = command(client,
        "test -d " + shlex.quote(root) + " && test ! -e " + shlex.quote(target)
        + " && test ! -L " + shlex.quote(target))
    if code:
        raise RuntimeError("Plugin directory absence not verified (filesystem check exit " + str(code) + ").")
    print("Filesystem read-back: plugin directory absent.", flush=True)


def remove(client):
    state = wp_state(client)
    if state != "absent":
        # Native uninstall is restricted to the requested plugin. Do not reset
        # analytics tables, delete other data manually, or alter any other plugin.
        code, _, _ = wp(client, "plugin", "uninstall", SLUG, "--deactivate")
        if code:
            raise RuntimeError("WP-CLI uninstall exited " + str(code))
    if wp_state(client) != "absent":
        raise RuntimeError("Independent Analytics is still installed after uninstall.")
    verify_directory(client)
    # Clear any stale cached HTML; do not enable or configure caching.
    code, _, _ = wp(client, "eval", "do_action('litespeed_purge_all');")
    if code:
        print("::warning::Plugin removed; cache purge could not be confirmed.", flush=True)
    print("VERIFIED: Independent Analytics uninstalled; plugin directory absent.", flush=True)


def main():
    client = connect()
    try:
        code, _, _ = command(client, wpcli_prefix() + "command -v wp")
        if code:
            raise RuntimeError("WP-CLI unavailable; no WordPress changes made.")
        remove(client)
    finally:
        client.close()


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        message = str(error) if isinstance(error, RuntimeError) else type(error).__name__
        print("::error::" + message, flush=True)
        sys.exit(1)
