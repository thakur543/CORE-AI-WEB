"""Fixed per-user native overlay shortcut; no autorun or arbitrary arguments."""
from __future__ import annotations
import ctypes,os,sys
from pathlib import Path
import core_live_launcher as base

ROOT=Path(__file__).resolve().parents[1];SCRIPT=Path(__file__).resolve()
base.REG_PATH=r"Software\CORE AI Live\NativeOverlay"
base.OWNER="CORE AI Live reviewed native overlay v1"
base.SCRIPT=SCRIPT;base.DESC="Start CORE Live floating native overlay (no automatic screen or mic access)"
def shortcuts():
    return [base.known_folder("B4BFCC3A-DB2C-424C-B029-7FE99A87C641")/"CORE Live Native.lnk",
            base.known_folder("A77F5D77-2E2B-44C3-A6A2-ABA601054A51")/"CORE Live Native.lnk"]
def preflight():
    cli,gui=base.python_paths()
    for name in ("tools/core_live_native_launcher.py","tools/core_live_overlay.py","tools/native_live_capture.py","tools/native_live_voice.py","tools/installed_apps.py","tools/native_notepad_adapter.py","tools/live_vision.py"):
        p=ROOT/name
        if not p.is_file() or p.is_symlink() or ROOT not in p.resolve().parents:raise RuntimeError("Extract the complete reviewed CORE AI source.")
    return cli,gui
base.shortcuts=shortcuts;base.preflight=preflight
def launch():
    preflight()
    kernel,handle,already=base.exclusive_start() # same reviewed mutex as regular Qwen companion
    try:
        if already or not base.port_is_free():
            base.message("CORE Live is already running, or the local companion port is occupied. Close existing CORE Live before starting the native overlay.")
            return 1
        from core_live_overlay import main
        return main()
    finally:kernel.CloseHandle(handle)
def main(argv):
    if argv not in (["--install"],["--uninstall"],["--desktop"]):return 2
    try:
        if argv==["--install"]:return base.install()
        if argv==["--uninstall"]:return base.uninstall()
        return launch()
    except (OSError,RuntimeError,ValueError,ImportError):
        if argv==["--desktop"]:base.message("Native CORE Live could not start. Check Windows Python and the extracted source folder.")
        else:print("Native CORE Live setup could not complete safely.")
        return 1
if __name__=="__main__":raise SystemExit(main(sys.argv[1:]))
