"""Actual Windows existing native shortcut migration + fixture version upgrades."""
import os,sys,subprocess,tempfile,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"));sys.path.insert(0,str(ROOT/"tests"))
from native_live_updater import *
from native_updater_fixture import make
ONE="1"*40;TWO="2"*40;BAD="3"*40;FAIL="4"*40
paths=shortcut_paths();assert not any(p.exists() for p in paths),"CI shortcut collision"
old_script=ROOT/"tools/core_live_native_launcher.py"
def old_install():
    r=subprocess.run([sys.executable,"-E",str(old_script),"--install"],input="y\n",text=True,capture_output=True,timeout=60)
    assert r.returncode==0,(r.stdout,r.stderr)
def wait(predicate,timeout=35):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        if predicate():return
        time.sleep(.1)
    raise AssertionError("Actual shortcut launch timed out")
with tempfile.TemporaryDirectory(dir=os.environ["LOCALAPPDATA"]) as d:
    root=Path(d)/"runtime";root.mkdir();fixture=Path(d)/"release-fixture"
    for sha,label in [(ONE,"one"),(TWO,"two"),(BAD,"bad"),(FAIL,"fail")]:make(fixture,sha,label,fail=sha==FAIL,corrupt=sha==BAD)
    bootstrap=root/"bootstrap";bootstrap.mkdir();script=bootstrap/"native_live_updater.py"
    # Test-only fixed wrapper: actual shortcut invokes production updater machinery
    # with a local deterministic Git tree/archive fixture, not a production override.
    script.write_text(f'import sys\nfrom pathlib import Path\nsys.path.insert(0,{str(ROOT/"tools")!r})\nsys.path.insert(0,{str(ROOT/"tests")!r})\nfrom native_live_updater import Updater\nfrom native_updater_fixture import Client\nroot=Path({str(root)!r})\ncode=Updater(root,Client({str(fixture)!r}),active=lambda:False).run()\nwith (root/"operations.log").open("a") as f:f.write(str(code)+"\\n")\n')
    old_install()
    try:
        _,gui=base.python_paths();migrate_shortcuts(root,gui,script)
        for p in paths:assert base.same_link(base.link_data(p),expected(record(gui,script)))
        def lines(p):return p.read_text().splitlines() if p.exists() else []
        def launch(sha,expected_label):
            (fixture/"latest.txt").write_text(sha)
            n=len(lines(root/"operations.log"));os.startfile(paths[0]);wait(lambda:len(lines(root/"operations.log"))==n+1)
            assert lines(root/"operations.log")[-1]=="0"
            assert lines(root/"result.log")[-1]==expected_label
        launch(ONE,"one");launch(TWO,"two")
        print("PASS actual migrated Windows Desktop shortcut launched two distinct exact verified fixture commits",flush=True)
        before=len(lines(fixture/"downloads.log"));launch(TWO,"two");assert len(lines(fixture/"downloads.log"))==before
        launch("offline","two");launch(BAD,"two");launch(FAIL,"two")
        s=Updater(root,active=lambda:False).state();assert s["current"]==TWO and s["failed"]==FAIL
        before=len(lines(fixture/"downloads.log"));launch(FAIL,"two");assert len(lines(fixture/"downloads.log"))==before
        print("PASS actual same shortcut no repeat download, offline, corrupt archive, failed-upgrade rollback and suppression",flush=True)
    finally:
        for p in paths:
            if p.exists():p.unlink()
        set_registration(None)
