"""Post-promotion smoke: actual production fixed stable ref, bootstrap and shortcut."""
import os,subprocess,sys,time
from pathlib import Path
from pywinauto import Desktop
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from native_live_updater import Updater,install_root,shortcut_paths,registration,OWNER,base
sha=os.environ["GITHUB_SHA"];root=install_root();paths=shortcut_paths()
assert not root.exists() and not any(p.exists() for p in paths),"Disposable CI must start clean"
script=ROOT/"tools/native_live_updater.py"
def command(flag):
    r=subprocess.run([sys.executable,"-E","-B",str(script),flag],input="y\n",text=True,capture_output=True,timeout=180)
    assert r.returncode==0,(r.stdout,r.stderr)
try:
    command("--install")
    u=Updater(root);assert u.state()["current"]==sha and u.valid(sha)
    assert registration(root)["CoreLiveOwner"]==OWNER
    assert all(p.is_file() for p in paths)
    os.startfile(paths[0])
    desktop=Desktop(backend="uia");window=desktop.window(title="CORE Live")
    window.wait("visible",timeout=60)
    print("PASS actual production stable GitHub ref -> verified source -> installed real native shortcut -> real CORE Live overlay",sha,flush=True)
    window.close();window.wait_not("visible",timeout=20);time.sleep(1)
    assert u.state()["current"]==sha and u.valid(sha)
    assert [p.name for p in u.versions.iterdir() if p.is_dir()]==[sha]
    print("PASS actual production current source preserved; no duplicate version/model download on launch",flush=True)
finally:
    if registration(root) is not None:command("--uninstall")
    assert not any(p.exists() for p in paths)
