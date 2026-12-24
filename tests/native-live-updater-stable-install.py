"""Post-promotion smoke: actual production fixed stable ref, bootstrap and shortcut."""
import os,subprocess,sys,time
from pathlib import Path
from pywinauto import Desktop
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from native_live_updater import Updater,install_root,shortcut_paths,registration,OWNER,base,BOOTSTRAP,blob_sha,migrate_shortcuts
sha=os.environ["GITHUB_SHA"];root=install_root();paths=shortcut_paths()
assert not root.exists() and not any(p.exists() for p in paths),"Disposable CI must start clean"
script=ROOT/"tools/native_live_updater.py"
def command(flag):
    r=subprocess.run([sys.executable,"-E","-B",str(script),flag],input="y\n",text=True,capture_output=True,timeout=180)
    assert r.returncode==0,(r.stdout,r.stderr)
try:
    # Simulate the actual already-installed previous stable version using its
    # real public archive and exact verified, unchanged bootstrap source.
    old="ea8a1c0ea890c4cfc5920d000fb4c2f6be486961"
    u=Updater(root);u.stage(old);assert u.valid(old)
    _,old_blobs=u.client.tree(old)
    bootstrap=root/"bootstrap";bootstrap.mkdir()
    for source,name in BOOTSTRAP.items():
        data=(ROOT/source).read_bytes();assert blob_sha(data)==old_blobs[source]["sha"] and len(data)==old_blobs[source]["size"]
        (bootstrap/name).write_bytes(data)
    state=u.state();state["current"]=old;u.write(state)
    _,gui=base.python_paths();migrate_shortcuts(root,gui,bootstrap/"native_live_updater.py")
    assert u.state()["current"]==old and not u.valid(sha)
    assert registration(root)["CoreLiveOwner"]==OWNER
    assert all(p.is_file() for p in paths)
    os.startfile(paths[0])
    desktop=Desktop(backend="uia")
    notice=desktop.window(title=base.NOTICE_TITLE);notice.wait("visible",timeout=150)
    assert "Verified CORE Live update ready" in " ".join(x.window_text() for x in notice.descendants())
    notice.child_window(title="OK",control_type="Button").invoke()
    window=desktop.window(title="CORE Live")
    window.wait("visible",timeout=60)
    print("PASS actual production stable GitHub ref -> verified source -> installed real native shortcut -> real CORE Live overlay",sha,flush=True)
    window.close();window.wait_not("visible",timeout=20);time.sleep(1)
    assert u.state()["current"]==sha and u.state()["previous"]==old and u.valid(sha) and u.valid(old)
    assert set(p.name for p in u.versions.iterdir() if p.is_dir())=={old,sha}
    assert (u.versions/sha/"tools/native_live_browser.py").is_file()
    print("PASS actual installed previous bootstrap and old verified runtime -> stable release migration; retained rollback, new browser module verified",flush=True)
finally:
    if registration(root) is not None:command("--uninstall")
    assert not any(p.exists() for p in paths)
