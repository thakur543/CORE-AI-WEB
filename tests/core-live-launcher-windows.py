"""Real Windows user registration + .lnk and protocol launch of harmless fixture."""
import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import winreg

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import core_live_launcher as launcher

FIXTURE = """
import json, os, pathlib, socket, sys, time
root = pathlib.Path(__file__).resolve().parents[1]
with socket.socket() as s:
    s.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
    s.bind(('127.0.0.1', 39329))
    s.listen()
    (root / 'started').write_text(json.dumps({'args':sys.argv[1:],'cwd':os.getcwd()}))
    with (root / 'starts').open('a') as f: f.write('started\\n')
    while not (root / 'stop').exists(): time.sleep(0.05)
(root / 'stopped').touch()
"""


def wait_for(fn, seconds=25):
    limit = time.monotonic() + seconds
    while time.monotonic() < limit:
        value = fn()
        if value:
            return value
        time.sleep(.15)
    raise AssertionError("Timed out awaiting " + repr(fn))


def button(title, item_id):
    user = ctypes.windll.user32
    user.FindWindowW.argtypes = [wintypes.LPCWSTR, wintypes.LPCWSTR]
    user.FindWindowW.restype = wintypes.HWND
    user.GetDlgItem.argtypes = [wintypes.HWND, ctypes.c_int]
    user.GetDlgItem.restype = wintypes.HWND
    user.PostMessageW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
    user.IsWindow.argtypes = [wintypes.HWND]
    hwnd = wait_for(lambda: ctypes.windll.user32.FindWindowW("#32770", title))
    control = wait_for(lambda: user.GetDlgItem(hwnd, item_id))
    ctypes.windll.user32.PostMessageW(control, 0x00F5, 0, 0)  # Test user clicks the visible dialog button.
    wait_for(lambda: not ctypes.windll.user32.IsWindow(hwnd))


def setup(script, *args, answer="y\n", good=True):
    completed = subprocess.run([sys.executable, "-E", str(script), *args], input=answer,
                               text=True, capture_output=True, timeout=90)
    print(completed.stdout, completed.stderr, flush=True)
    if good:
        assert completed.returncode == 0, completed
    else:
        assert completed.returncode != 0, completed
    return completed


def create_fixture(root):
    (root / "tools").mkdir(parents=True)
    script = root / "tools" / "core_live_launcher.py"
    shutil.copy(ROOT / "tools" / script.name, script)
    (root / "tools" / "live_preview_server.py").write_text(FIXTURE)
    for name in ("live-control.html", "window-actions.html", "START-CORE-LIVE-WINDOW-ACTIONS.bat"):
        (root / name).touch()
    return script


def verify_run(root, starts_expected):
    observed = json.loads(wait_for(lambda: (root/"started").read_text() if (root/"started").is_file() else False))
    assert observed["args"] == list(launcher.ARGS), observed
    assert Path(observed["cwd"]).resolve() == root.resolve()
    wait_for(lambda: (root/"starts").exists() and len((root/"starts").read_text().splitlines()) == starts_expected)


def reset_fixture(root):
    (root/"stop").touch()
    wait_for(lambda: (root/"stopped").exists())
    wait_for(launcher.port_is_free)
    for name in ("stop", "stopped", "started"):
        (root/name).unlink(missing_ok=True)
    time.sleep(.8)


def verify_installed(root):
    state = launcher.existing_protocol()
    assert Path(state["CoreLiveScript"]).resolve() == (root / "tools" / "core_live_launcher.py").resolve(), state
    for path in launcher.shortcuts():
        assert path.is_file()
        assert launcher.same_link(launcher.link_data(path), launcher.expected_link(state)), path


def main():
    assert os.name == "nt"
    # A fresh Windows CI runner only; never overwrite external registrations/links.
    assert launcher.existing_protocol() is None
    assert all(not p.exists() for p in launcher.shortcuts())
    assert launcher.port_is_free()
    with tempfile.TemporaryDirectory(prefix="CORE Live fixture and spaces ", ignore_cleanup_errors=True) as tmp:
        root = Path(tmp) / "first & reviewed source"
        script = create_fixture(root)
        moved = Path(tmp) / "updated source"
        newer = create_fixture(moved)
        try:
            setup(script, "--install", answer="n\n")
            assert launcher.existing_protocol() is None
            assert all(not p.exists() for p in launcher.shortcuts())
            print("PASS opt-in decline made no changes", flush=True)
            with winreg.CreateKey(winreg.HKEY_CURRENT_USER, launcher.REG_PATH) as key:
                winreg.SetValueEx(key, "", 0, winreg.REG_SZ, "Unrelated fixture registration")
            setup(script, "--install", good=False)
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, launcher.REG_PATH) as key:
                assert winreg.QueryValueEx(key, "")[0] == "Unrelated fixture registration"
            winreg.DeleteKey(winreg.HKEY_CURRENT_USER, launcher.REG_PATH)
            print("PASS unrelated protocol registration left untouched", flush=True)
            setup(script, "--install")
            verify_installed(root)
            setup(script, "--install")
            verify_installed(root)
            print("PASS real per-user handler and both .lnk targets, idempotent reinstall", flush=True)
            bad = Path(tmp)/"incomplete"/"tools"
            bad.mkdir(parents=True)
            shutil.copy(script, bad/script.name)
            setup(bad/script.name, "--install", good=False)
            verify_installed(root)
            print("PASS missing source rejected, registration intact", flush=True)
            # Actual Explorer ShellExecute (.lnk), not an injected stub.
            os.startfile(str(launcher.shortcuts()[0]))
            verify_run(root, 1)
            # Duplicate Start menu shortcut must not start a second process.
            os.startfile(str(launcher.shortcuts()[1]))
            button(launcher.NOTICE_TITLE, 1)
            assert len((root/"starts").read_text().splitlines()) == 1
            reset_fixture(root)
            print("PASS real desktop shortcut launched exact fixed arguments; duplicate refused", flush=True)
            for bad_arg in ("corelive://start?command=notepad", "corelive://start/extra",
                            "corelive://start#fragment", "corelive://START", "--other"):
                setup(script, bad_arg, good=False)
            setup(script, launcher.SCHEME, "another argument", good=False)
            # ShellExecute follows the actual HKCU handler; unsafe URI must never launch.
            os.startfile("corelive://start?command=notepad")
            time.sleep(1)
            assert not (root/"started").exists()
            # Protocol confirmation: No then Yes through real native dialog.
            os.startfile(launcher.SCHEME)
            button(launcher.START_TITLE, 7)
            time.sleep(.8)
            assert not (root/"started").exists()
            os.startfile(launcher.SCHEME)
            button(launcher.START_TITLE, 6)
            verify_run(root, 2)
            reset_fixture(root)
            print("PASS actual registered URI rejected extra data; real No refused and Yes launched", flush=True)
            # Real occupied port; no process is terminated and no child launched.
            with socket.socket() as sock:
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
                sock.bind(("127.0.0.1", launcher.PORT))
                sock.listen()
                os.startfile(str(launcher.shortcuts()[0]))
                button(launcher.NOTICE_TITLE, 1)
                assert not (root/"started").exists()
                assert sock.getsockname()[1] == launcher.PORT
            print("PASS occupied port safely refused", flush=True)
            setup(newer, "--install")
            verify_installed(moved)
            os.startfile(str(launcher.shortcuts()[0]))
            verify_run(moved, 1)
            reset_fixture(moved)
            print("PASS moved source upgrades verified shortcut targets", flush=True)
            setup(newer, "--uninstall", answer="n\n")
            verify_installed(moved)
            setup(newer, "--uninstall")
            assert launcher.existing_protocol() is None
            assert all(not p.exists() for p in launcher.shortcuts())
            assert (root/"starts").exists() and (moved/"starts").exists()
            print("PASS consented uninstall removes registration and shortcuts, not source/data", flush=True)
        finally:
            for source in (root, moved):
                (source/"stop").touch()
            time.sleep(1.0)
            # If the test failed, clean only its own registration and links.
            try:
                state = launcher.existing_protocol()
                if state and Path(state["CoreLiveScript"]).resolve() in (script.resolve(), newer.resolve()):
                    setup(newer, "--uninstall")
            except Exception as exc:
                print("CI fixture cleanup failed:", exc, flush=True)


if __name__ == "__main__":
    main()
