"""Safe archive, source integrity, fixed endpoint and atomic fallback contracts."""
import json,sys,tempfile,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"));sys.path.insert(0,str(ROOT/"tests"))
from native_live_updater import *
from native_updater_fixture import Client,make
# An update must keep both ends of local voice Q&A in the verified archive.
release=json.loads((ROOT/"native-live-release.json").read_text(encoding="utf-8"))
for source in ("tools/core_live_overlay.py","tools/live_vision.py","tools/native_live_voice.py"):
    assert source in REQUIRED and source in release["files"] and (ROOT/source).is_file()
from export_dialogue import render
import native_live_dialogue as dialogue
assert {"tools/native_live_dialogue.py","tools/native_live_dialogue_data.py"} <= set(release["files"])
assert render() == (ROOT/"tools/native_live_dialogue_data.py").read_text("utf8")
assert dialogue.classify("im so boredd rn")[0]=="bored"
assert dialogue.reply("click that sus button") is None
assert dialogue.reply("what did i ask",("my password is secret","hidden")) is None
assert dialogue.reply("use it in a sentence") is None
ONE="1"*40;TWO="2"*40;BAD="3"*40;FAIL="4"*40
with tempfile.TemporaryDirectory() as d:
    f=Path(d)/"fixture";root=Path(d)/"runtime";make(f,ONE,"one");make(f,TWO,"two");make(f,BAD,"bad",corrupt=True);make(f,FAIL,"fail",fail=True)
    def latest(sha):(f/"latest.txt").write_text(sha)
    launches=[]
    def launch(p):
        launches.append(p.name)
        return 1 if p.name==FAIL else 0
    u=Updater(root,Client(f),active=lambda:False,launch=launch)
    latest(ONE);assert u.run()==0 and u.state()["current"]==ONE
    assert not (u.versions/ONE/"docs").exists()
    latest(TWO);assert u.run()==0 and u.state()["current"]==TWO and u.state()["previous"]==ONE
    n=len((f/"downloads.log").read_text().splitlines());assert u.run()==0 and len((f/"downloads.log").read_text().splitlines())==n
    latest("offline");assert u.run()==0 and launches[-1]==TWO
    latest(BAD);assert u.run()==0 and u.state()["current"]==TWO and launches[-1]==TWO
    latest(FAIL);assert u.run()==0 and u.state()["current"]==TWO and u.state()["failed"]==FAIL and launches[-2:]==[FAIL,TWO]
    n=len((f/"downloads.log").read_text().splitlines());assert u.run()==0 and len((f/"downloads.log").read_text().splitlines())==n
    # Reject unknown repo state and prevent unverified source execution.
    s=u.state();bad=dict(s,repo="other/repo");atomic_json(root/"state.json",bad)
    try:u.run();raise AssertionError("Wrong repository accepted")
    except Rejected:pass
    atomic_json(root/"state.json",s)
    (u.versions/TWO/ENTRY).write_text("tampered")
    latest("offline")
    try:u.run();raise AssertionError("Tampered runtime executed")
    except Rejected:pass
    print("PASS exact blob source update, no repeat download, offline, corrupt, rollback, failed-version suppression, wrong repo and tamper refusal")
    # Untrusted paths, symlink mode, mismatched tree.
    for p in ("../evil","tools/../../evil","C:/evil","tools\\evil","tools/NUL.py"):
        try:safe_name(p);raise AssertionError(p)
        except Rejected:pass
    EVIL="5"*40;make(f,EVIL,"evil",extra="../outside")
    c=Client(f);tree,blobs=c.tree(EVIL)
    stage=Path(d)/"stage";stage.mkdir()
    try:verify_archive(f/(EVIL+".zip"),EVIL,tree,blobs,stage);raise AssertionError("Traversal accepted")
    except Rejected:pass
    assert not list(stage.iterdir()) and not (Path(d)/"outside").exists()
    for mode,kind in [("120000","blob"),("160000","commit")]:
        try:tree_blobs([{"path":"tools/evil.py","mode":mode,"type":kind,"sha":ONE,"size":1}]);raise AssertionError("Nonordinary tree accepted")
        except Rejected:pass
    # An update may not start while a companion is active.
    active=Updater(Path(d)/"active",Client(f),active=lambda:True,launch=lambda _:(_ for _ in ()).throw(AssertionError("launched")))
    try:active.prepare();raise AssertionError("Active session changed")
    except Rejected:pass
    print("PASS traversal/symlink/submodule/active-session boundaries")
class Wrong(ReleaseClient):
    def get(self,url,limit,target=None):
        assert url==API+"/git/ref/heads/"+REF
        return b'{"ref":"refs/heads/main","object":{"type":"commit","sha":"1111111111111111111111111111111111111111"}}'
try:Wrong().latest();raise AssertionError("Wrong branch accepted")
except Rejected:pass
try:ReleaseClient().archive("https://evil.example",Path("never"));raise AssertionError("External URL accepted")
except Rejected:pass
print("PASS fixed public repository and stable ref, no arbitrary URL")

# The guide must be loadable with only the source files allowed by the updater.
import ast
release=manifest_paths((ROOT/MANIFEST).read_bytes())
assert {'tools/native_live_browser.py','tools/core_live_overlay.py','tools/native_live_voice.py',
        'tools/native_live_foreground.py','tools/live_vision.py',
        'tools/native_live_follow.py','tools/native_live_capture.py'}.issubset(release)
# The stable archive must contain every runtime adapter needed for voice dispatch.
for adapter in release:
    assert (ROOT/adapter).is_file() and (ROOT/adapter).stat().st_size,adapter
for name in sorted(release):
    module=ast.parse((ROOT/name).read_bytes(),filename=name)
    for node in ast.walk(module):
        if isinstance(node,ast.Import):names=[alias.name for alias in node.names]
        elif isinstance(node,ast.ImportFrom):names=[node.module or ""]
        else:continue
        for dependency in names:
            rel="tools/"+dependency.split(".")[0]+".py"
            if (ROOT/rel).is_file():
                assert rel in release,(name,rel)
print("PASS approved release includes the dedicated browser and all local Python imports")

# Verify the stable payload actually contains the single-bar controller and
# the scoped click handler tested by the Windows UI job.
overlay=(ROOT/"tools/core_live_overlay.py").read_text(encoding="utf-8")
browser=(ROOT/"tools/native_live_browser.py").read_text(encoding="utf-8")
assert "self.mini_shell" not in overlay and 'root.attributes("-topmost",True)' in overlay
assert "self.auto_click=False" in browser and "coreArrow" in browser
print("PASS single topmost bar and scoped pointer in the stable payload")
