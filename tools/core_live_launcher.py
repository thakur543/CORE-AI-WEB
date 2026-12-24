"""Opt-in Windows CORE Live launcher. No background startup or task transport."""
from __future__ import annotations

import ctypes
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
import uuid

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = Path(__file__).resolve()
SCHEME = "corelive://start"
REG_PATH = r"Software\Classes\corelive"
OWNER = "CORE AI Live reviewed source launcher v1"
ARGS = ("--allow-live", "--allow-qwen", "--allow-window-actions", "--open-browser")
PORT = 39329
START_TITLE = "CORE Live - launch request"
NOTICE_TITLE = "CORE Live - local launcher"
DESC = "Start the local CORE Live companion (no automatic actions)"


def python_paths():
    if os.name != "nt" or sys.version_info < (3, 11):
        raise RuntimeError("Windows Python 3.11 or newer is required.")
    parent = Path(sys.executable).resolve().parent
    cli, gui = parent / "python.exe", parent / "pythonw.exe"
    if not cli.is_file() or not gui.is_file():
        raise RuntimeError("Use your installed Windows Python, not a browser or WSL.")
    return cli, gui


def preflight():
    cli, gui = python_paths()
    for name in ("tools/live_preview_server.py", "live-control.html",
                 "window-actions.html", "START-CORE-LIVE-WINDOW-ACTIONS.bat"):
        path = ROOT / name
        if not path.is_file() or path.is_symlink() or ROOT not in path.resolve().parents:
            raise RuntimeError("Extract the complete reviewed CORE AI source, then run setup.")
    return cli, gui


def command(gui, script):
    return f'"{gui}" -E "{script}" "%1"'


def identity(gui, script):
    return {"": "URL:CORE AI Live", "URL Protocol": "",
            "CoreLiveOwner": OWNER, "CoreLivePython": str(gui),
            "CoreLiveScript": str(script)}


def expected_link(state):
    gui, script = state["CoreLivePython"], state["CoreLiveScript"]
    return {"target": gui, "args": f'-E "{script}" --desktop',
            "cwd": str(Path(script).parent.parent), "description": DESC}


def reg_info(root, path):
    import winreg
    with winreg.OpenKey(root, path, 0, winreg.KEY_READ) as key:
        subcount, valuecount, _ = winreg.QueryInfoKey(key)
        values = {}
        for i in range(valuecount):
            name, value, typ = winreg.EnumValue(key, i)
            if typ != winreg.REG_SZ:
                raise RuntimeError("CORE Live protocol has nonstandard values. No changes made.")
            values[name] = value
        return values, {winreg.EnumKey(key, i).casefold() for i in range(subcount)}


def existing_protocol():
    import winreg
    try:
        state, children = reg_info(winreg.HKEY_CURRENT_USER, REG_PATH)
    except FileNotFoundError:
        try:
            with winreg.OpenKey(winreg.HKEY_CLASSES_ROOT, "corelive"):
                pass
        except FileNotFoundError:
            return None
        raise RuntimeError("Another application owns the corelive protocol. No changes made.")
    try:
        old_gui, old_script = state["CoreLivePython"], state["CoreLiveScript"]
        if (state != identity(old_gui, old_script) or children != {"shell"}
                or not Path(old_gui).is_absolute() or not Path(old_script).is_absolute()
                or Path(old_gui).name.casefold() != "pythonw.exe"
                or Path(old_script).name.casefold() != SCRIPT.name.casefold()
                or reg_info(winreg.HKEY_CURRENT_USER, REG_PATH + r"\shell") != ({}, {"open"})
                or reg_info(winreg.HKEY_CURRENT_USER, REG_PATH + r"\shell\open") != ({}, {"command"})
                or reg_info(winreg.HKEY_CURRENT_USER, REG_PATH + r"\shell\open\command") !=
                    ({"": command(old_gui, old_script)}, set())):
            raise ValueError()
    except (KeyError, FileNotFoundError, ValueError):
        raise RuntimeError("Another or changed corelive registration was found. No changes made.") from None
    return state


def write_protocol(state):
    import winreg
    for path, values in ((REG_PATH, state),
                         (REG_PATH + r"\shell\open\command",
                          {"": command(state["CoreLivePython"], state["CoreLiveScript"])})):
        with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, path, 0, winreg.KEY_WRITE) as key:
            for name, value in values.items():
                winreg.SetValueEx(key, name, 0, winreg.REG_SZ, value)


def remove_protocol():
    import winreg
    for suffix in (r"\shell\open\command", r"\shell\open", r"\shell", ""):
        try:
            winreg.DeleteKey(winreg.HKEY_CURRENT_USER, REG_PATH + suffix)
        except FileNotFoundError:
            pass


def known_folder(folder_id):
    # Trusted Windows Known Folder API, including redirected Desktop folders.
    raw = (ctypes.c_ubyte * 16).from_buffer_copy(uuid.UUID(folder_id).bytes_le)
    pointer = ctypes.c_void_p()
    hr = ctypes.windll.shell32.SHGetKnownFolderPath(ctypes.byref(raw), 0, None,
                                                  ctypes.byref(pointer))
    if hr != 0 or not pointer.value:
        raise RuntimeError("Windows shortcuts folder unavailable.")
    try:
        return Path(ctypes.wstring_at(pointer))
    finally:
        ctypes.windll.ole32.CoTaskMemFree(pointer)


def shortcuts():
    return [
        known_folder("B4BFCC3A-DB2C-424C-B029-7FE99A87C641") / "CORE Live.lnk",
        known_folder("A77F5D77-2E2B-44C3-A6A2-ABA601054A51") / "CORE Live.lnk",
    ]


# Fixed PowerShell command; paths are data via environment, never embedded code.
# No policy bypass or elevation. Windows WScript.Shell creates/reads genuine .lnk.
LINK_PS = """
$ErrorActionPreference = 'Stop'
$s = New-Object -ComObject WScript.Shell
$l = $s.CreateShortcut($env:CORE_LIVE_LINK_PATH)
if ($env:CORE_LIVE_LINK_MODE -eq 'write') {
  $l.TargetPath = $env:CORE_LIVE_LINK_TARGET
  $l.Arguments = $env:CORE_LIVE_LINK_ARGS
  $l.WorkingDirectory = $env:CORE_LIVE_LINK_CWD
  $l.Description = $env:CORE_LIVE_LINK_DESCRIPTION
  $l.Save()
}
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
[ordered]@{target=$l.TargetPath;args=$l.Arguments;cwd=$l.WorkingDirectory;description=$l.Description} | ConvertTo-Json -Compress
"""


def link_data(path, values=None):
    powershell = Path(os.environ["SystemRoot"]) / "System32" / "WindowsPowerShell" / "v1.0" / "powershell.exe"
    if not powershell.is_file():
        raise RuntimeError("Windows shortcut tool unavailable.")
    env = dict(os.environ)
    env["CORE_LIVE_LINK_PATH"] = str(path)
    env["CORE_LIVE_LINK_MODE"] = "read" if values is None else "write"
    if values is not None:
        for k, v in values.items():
            env["CORE_LIVE_LINK_" + k.upper()] = v
    result = subprocess.run([str(powershell), "-NoProfile", "-NonInteractive",
                             "-Command", LINK_PS], shell=False, env=env,
                            capture_output=True, timeout=30, check=True)
    return json.loads(result.stdout.decode("utf-8-sig"))


def same_link(actual, expected):
    return (actual.get("args") == expected["args"]
            and actual.get("description") == expected["description"]
            and all(os.path.normcase(os.path.normpath(actual.get(k, ""))) ==
                    os.path.normcase(os.path.normpath(expected[k])) for k in ("target", "cwd")))


def check_links(paths, permitted):
    for path in paths:
        if path.is_symlink():
            raise RuntimeError("A different shortcut already exists. No changes made.")
        if path.exists():
            if not path.is_file() or not any(same_link(link_data(path), e) for e in permitted):
                raise RuntimeError("An unrelated CORE Live shortcut already exists. No changes made.")


def install():
    _, gui = preflight()
    old = existing_protocol()
    new = identity(gui, SCRIPT)
    paths = shortcuts()
    allowed_links = [expected_link(new)] + ([expected_link(old)] if old else [])
    check_links(paths, allowed_links)
    if not consent_console("Create/update per-user Desktop and Start menu shortcuts and the exact corelive://start handler?"):
        return 0
    snapshots = {p: p.read_bytes() if p.exists() else None for p in paths}
    changed_protocol = False
    temps = []
    try:
        for path in paths:
            path.parent.mkdir(parents=True, exist_ok=True)
            temp = path.parent / (".CORE-Live-" + uuid.uuid4().hex + ".lnk")
            temps.append(temp)
            if not same_link(link_data(temp, expected_link(new)), expected_link(new)):
                raise RuntimeError("Shortcut verification failed.")
            os.replace(temp, path)
        # A competing registration must not be overwritten.
        if existing_protocol() != old:
            raise RuntimeError("Protocol changed during setup. Retry after reviewing it.")
        changed_protocol = True
        write_protocol(new)
        if existing_protocol() != new:
            raise RuntimeError("Protocol verification failed.")
    except Exception:
        if changed_protocol:
            if old:
                write_protocol(old)
            else:
                remove_protocol()
        for path, previous in snapshots.items():
            if previous is None:
                path.unlink(missing_ok=True)
            else:
                path.write_bytes(previous)
        raise
    finally:
        for temp in temps:
            temp.unlink(missing_ok=True)
    print("Installed CORE Live desktop and Start menu shortcuts. The installed CORE AI app can request launch.")
    print("No background startup. Keep this reviewed source folder in place; reinstall if you move it.")
    return 0


def uninstall():
    _, gui = python_paths()
    state = existing_protocol()
    paths = shortcuts()
    allowed_links = [expected_link(state or identity(gui, SCRIPT))]
    check_links(paths, allowed_links)
    if not consent_console("Remove only the CORE Live launch shortcuts and local protocol registration?"):
        return 0
    if state:
        remove_protocol()
    for path in paths:
        path.unlink(missing_ok=True)
    print("Launch shortcuts removed. Model weights, chat data and source files are untouched.")
    return 0


def consent_console(question):
    try:
        return input(question + " [y/N] ").strip().casefold() == "y"
    except EOFError:
        return False


def message(text, title=NOTICE_TITLE, ask=False):
    # Yes/No defaults to No, and this is a visible local Windows dialog.
    flags = 0x00010000 | (0x00000100 | 0x24 if ask else 0x40)
    return ctypes.windll.user32.MessageBoxW(None, text, title, flags) == 6


def exclusive_start():
    from ctypes import wintypes
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateMutexW.argtypes = [ctypes.c_void_p, wintypes.BOOL, wintypes.LPCWSTR]
    kernel.CreateMutexW.restype = wintypes.HANDLE
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    kernel.CloseHandle.restype = wintypes.BOOL
    ctypes.set_last_error(0)
    handle = kernel.CreateMutexW(None, False, r"Local\CORE-AI-Live-launch-v1")
    already = ctypes.get_last_error() == 183
    if not handle:
        raise RuntimeError("Could not reserve the local launcher.")
    return kernel, handle, already


def port_is_free():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            s.bind(("127.0.0.1", PORT))
            return True
    except OSError:
        return False


def launch(from_uri):
    cli, _ = preflight()
    kernel, handle, already = exclusive_start()
    try:
        if already:
            message("CORE Live is already starting or running. Use the existing companion window. Close its server console to restart.")
            return 0
        if not port_is_free():
            message("Local port 39329 is occupied. No other program was stopped or opened. Use your existing CORE Live session, or resolve the port conflict yourself.")
            return 1
        if from_uri and not message(
            "A website requested CORE Live. Start the local companion using your installed source? "
            "No task text or screen data is accepted by this launcher. Windows actions still require approval.",
            START_TITLE, ask=True):
            return 0
        # Check again after consent; only this fixed local script and arguments.
        if not port_is_free():
            message("Local port 39329 became occupied. CORE Live was not started.")
            return 1
        started = time.monotonic()
        process = subprocess.Popen([str(cli), "-E", str(ROOT / "tools/live_preview_server.py"), *ARGS],
                                   cwd=ROOT, shell=False, creationflags=subprocess.CREATE_NEW_CONSOLE)
        code = process.wait()  # Hold the single-instance handle only while this child exists.
        if code and time.monotonic() - started < 15:
            message("CORE Live could not start. Run START-CORE-LIVE-WINDOW-ACTIONS.bat from the reviewed source for diagnostics.")
        return code
    finally:
        kernel.CloseHandle(handle)


def main(argv):
    if argv not in (["--install"], ["--uninstall"], ["--desktop"], [SCHEME]):
        return 2  # No URL suffix, query, fragment, text, arguments or other commands.
    setup = argv in (["--install"], ["--uninstall"])
    try:
        if argv == ["--install"]:
            return install()
        if argv == ["--uninstall"]:
            return uninstall()
        return launch(argv == [SCHEME])
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as exc:
        if setup or os.name != "nt":
            print("CORE Live:", exc, file=sys.stderr)
        else:
            message("CORE Live could not start. " + str(exc)[:300])
        return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
