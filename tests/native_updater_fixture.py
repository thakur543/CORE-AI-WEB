"""Fixture client for actual updater tests; never part of released runtime."""
import json,shutil,zipfile
from pathlib import Path
from native_live_updater import REQUIRED,ENTRY,MANIFEST,blob_sha,REPO,REF

def make(root,sha,label,fail=False,corrupt=False,extra=None):
    root=Path(root);root.mkdir(parents=True,exist_ok=True)
    files={p:b"# harmless test fixture\n" for p in REQUIRED}
    files[ENTRY]=(f'from pathlib import Path\nimport sys\nroot=Path(__file__).resolve().parents[3]\n'+("raise SystemExit(1)\n" if fail else f'with (root/"result.log").open("a") as f:f.write({label!r}+"\\n")\n')).encode()
    files[MANIFEST]=json.dumps({"schema":1,"entrypoint":ENTRY,"files":sorted(REQUIRED)}).encode()
    files["docs/ignored.bin"]=b"not extracted"
    blobs={p:{"sha":blob_sha(b),"size":len(b)} for p,b in files.items()}
    (root/(sha+".json")).write_text(json.dumps(blobs))
    prefix="CORE-AI-WEB-"+sha+"/"
    with zipfile.ZipFile(root/(sha+".zip"),"w",zipfile.ZIP_DEFLATED) as z:
        z.writestr(prefix,b"");z.writestr(prefix+"tools/",b"");z.writestr(prefix+"docs/",b"")
        for p,b in files.items():z.writestr(prefix+p,b"changed" if corrupt and p==ENTRY else b)
        if extra:z.writestr(prefix+extra,b"bad")
class Client:
    def __init__(self,fixture):self.fixture=Path(fixture)
    def latest(self):
        sha=(self.fixture/"latest.txt").read_text().strip()
        if sha=="offline":raise OSError("Offline fixture")
        return sha
    def tree(self,sha):return sha,json.loads((self.fixture/(sha+".json")).read_text())
    def archive(self,sha,path):
        with (self.fixture/"downloads.log").open("a") as f:f.write(sha+"\n")
        shutil.copyfile(self.fixture/(sha+".zip"),path)
