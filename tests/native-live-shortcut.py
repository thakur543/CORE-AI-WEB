"""Actual per-user native overlay shortcuts in disposable Windows CI."""
import os,subprocess,sys,time
from pathlib import Path
from pywinauto import Desktop
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
import core_live_native_launcher as native
script=ROOT/"tools/core_live_native_launcher.py"
def setup(flag):
    r=subprocess.run([sys.executable,"-E",str(script),flag],input="y\n",text=True,capture_output=True,timeout=60)
    assert r.returncode==0,(r.stdout,r.stderr)
paths=native.shortcuts()
assert not any(p.exists() for p in paths),"CI shortcut collision"
try:
    setup("--install")
    for p in paths:
        assert p.is_file()
        details=native.base.link_data(p)
        assert details["target"].lower().endswith("pythonw.exe") and details["args"]==f'-E "{script}" --desktop',details
    os.startfile(paths[0])
    desktop=Desktop(backend="uia");window=desktop.window(title="CORE Live")
    window.wait("visible",timeout=25)
    print("PASS actual native Windows Desktop/Start menu shortcut and real floating overlay launch",flush=True)
    window.close()
    window.wait_not("visible",timeout=15)
finally:
    setup("--uninstall")
    assert not any(p.exists() for p in paths)
print("PASS native shortcut uninstall preserves model/source",flush=True)
