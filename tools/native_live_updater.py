"""Opt-in launch-time updater for CORE Live Native. Fixed trusted GitHub release ref."""
from __future__ import annotations
import ctypes,hashlib,json,os,re,shutil,stat,subprocess,sys,tempfile,time,uuid,zipfile
from pathlib import Path,PurePosixPath
from urllib import request,error
import core_live_launcher as base

REPO="thakur543/CORE-AI-WEB"
REF="core-ai/native-live-stable"
API="https://api.github.com/repos/"+REPO
ARCHIVE="https://codeload.github.com/"+REPO+"/zip/"
MANIFEST="native-live-release.json"
ENTRY="tools/core_live_native_launcher.py"
REQUIRED={ENTRY,"tools/core_live_launcher.py","tools/core_live_overlay.py","tools/native_live_capture.py","tools/native_live_voice.py","tools/installed_apps.py","tools/native_notepad_adapter.py","tools/live_vision.py","tools/live_control.py","tools/desktop_observer.py","tools/window_actions.py"}
BOOTSTRAP={"tools/native_live_updater.py":"native_live_updater.py","tools/core_live_launcher.py":"core_live_launcher.py"}
SHA=re.compile(r"[0-9a-f]{40}\Z")
SOURCE=re.compile(r"tools/[a-zA-Z0-9_]{1,100}\.py\Z")
MAX_ZIP=128*1024*1024
MAX_TREE=8*1024*1024
MAX_EXPANDED=256*1024*1024
MAX_FILES=15000
MAX_SOURCE=2*1024*1024
OWNER="CORE Live Native trusted updater v1"
OLD_OWNER="CORE AI Live reviewed native overlay v1"
REG=r"Software\CORE AI Live\NativeOverlay"
class Rejected(ValueError):pass

def strict_json(raw):
    def fields(items):
        out={}
        for k,v in items:
            if k in out:raise Rejected("Duplicate metadata key")
            out[k]=v
        return out
    return json.loads(raw,object_pairs_hook=fields)
def sha_ok(v):return isinstance(v,str) and SHA.fullmatch(v) is not None
def blob_sha(raw):return hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()
def safe_name(name):
    if not isinstance(name,str) or not 1<=len(name)<=300 or "\\" in name or ":" in name or any(ord(c)<32 for c in name):raise Rejected("Unsafe archive path")
    parts=name.split("/")
    if any(not p or p in (".","..") or p.endswith(("."," ")) or len(p)>120 or re.fullmatch(r"(?i)(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?",p) for p in parts):raise Rejected("Unsafe archive path")
    if any(c in name for c in '<>|?*"'):raise Rejected("Unsafe archive path")
    return name
def no_link(p):
    if p.is_symlink():raise Rejected("Linked update path")
    try:
        if getattr(p.stat(follow_symlinks=False),"st_file_attributes",0)&0x400:raise Rejected("Reparse update path")
    except FileNotFoundError:pass
def safe_root(root):
    root=Path(root)
    if not root.is_absolute():raise Rejected("Update root must be absolute")
    for p in (root,*root.parents):no_link(p)
    root.mkdir(parents=True,exist_ok=True);no_link(root)
    return root
def atomic_json(path,obj):
    no_link(path);temp=path.parent/(".state-"+uuid.uuid4().hex)
    try:
        with temp.open("xb") as f:
            f.write(json.dumps(obj,separators=(",",":"),sort_keys=True).encode());f.flush();os.fsync(f.fileno())
        os.replace(temp,path)
    finally:temp.unlink(missing_ok=True)

class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self,*a,**k):raise Rejected("Update redirect refused")
class ReleaseClient:
    def __init__(self):
        self.opener=request.build_opener(request.ProxyHandler({}),NoRedirect())
    def get(self,url,limit,target=None):
        # URLs originate only from fixed methods below, never API response URLs.
        req=request.Request(url,headers={"User-Agent":"CORE-Live-Native-Updater/1","Accept":"application/vnd.github+json" if url.startswith(API) else "application/zip"})
        started=time.monotonic()
        with self.opener.open(req,timeout=15) as r:
            if r.url!=url or r.status!=200:raise Rejected("Unexpected update endpoint")
            length=r.headers.get("Content-Length")
            if length and (not length.isdigit() or int(length)>limit):raise Rejected("Update size rejected")
            total=0;chunks=[]
            f=target.open("xb") if target else None
            try:
                while True:
                    if time.monotonic()-started>90:raise Rejected("Update time limit")
                    b=r.read(256*1024)
                    if not b:break
                    total+=len(b)
                    if total>limit:raise Rejected("Update size limit")
                    if f:f.write(b)
                    else:chunks.append(b)
                if f:f.flush();os.fsync(f.fileno())
            finally:
                if f:f.close()
            return b"".join(chunks) if not target else None
    def latest(self):
        data=strict_json(self.get(API+"/git/ref/heads/"+REF,1024*1024))
        if data.get("ref")!="refs/heads/"+REF or data.get("object",{}).get("type")!="commit":raise Rejected("Unexpected stable release ref")
        sha=data["object"].get("sha")
        if not sha_ok(sha):raise Rejected("Invalid release commit")
        return sha
    def tree(self,sha):
        if not sha_ok(sha):raise Rejected("Invalid commit")
        data=strict_json(self.get(API+"/git/commits/"+sha,1024*1024))
        tree=data.get("tree",{}).get("sha")
        if data.get("sha")!=sha or not sha_ok(tree):raise Rejected("Unexpected commit tree")
        raw=strict_json(self.get(API+"/git/trees/"+tree+"?recursive=1",MAX_TREE))
        if raw.get("sha")!=tree or raw.get("truncated") is not False:raise Rejected("Incomplete release tree")
        return tree,tree_blobs(raw.get("tree"))
    def archive(self,sha,path):
        if not sha_ok(sha):raise Rejected("Invalid commit")
        self.get(ARCHIVE+sha,MAX_ZIP,path)

def tree_blobs(rows):
    if not isinstance(rows,list) or len(rows)>MAX_FILES:raise Rejected("Invalid tree")
    files={};seen=set();total=0
    for row in rows:
        if not isinstance(row,dict):raise Rejected("Invalid tree entry")
        path=safe_name(row.get("path"));lower=path.casefold()
        if lower in seen:raise Rejected("Duplicate tree path")
        seen.add(lower)
        mode=row.get("mode");kind=row.get("type")
        if kind=="tree" and mode=="040000":continue
        size=row.get("size");sha=row.get("sha")
        if kind!="blob" or mode not in ("100644","100755") or not sha_ok(sha) or type(size) is not int or not 0<=size<=MAX_EXPANDED:
            raise Rejected("Non-ordinary repository entry")
        total+=size
        if total>MAX_EXPANDED:raise Rejected("Expanded release limit")
        files[path]={"sha":sha,"size":size}
    if MANIFEST not in files:raise Rejected("Missing release manifest")
    return files
def manifest_paths(raw):
    obj=strict_json(raw)
    if not isinstance(obj,dict) or set(obj)!={"schema","entrypoint","files"} or obj["schema"]!=1 or obj["entrypoint"]!=ENTRY or not isinstance(obj["files"],list):raise Rejected("Unsupported native release manifest")
    files=obj["files"]
    if not 1<=len(files)<=80 or any(not isinstance(x,str) or not SOURCE.fullmatch(x) or x=="tools/native_live_updater.py" for x in files) or len(set(files))!=len(files) or not REQUIRED.issubset(files):raise Rejected("Invalid native source list")
    return set(files)
def read_verified(z,info,record,collect=False):
    if info.file_size!=record["size"]:raise Rejected("Archive size mismatch")
    digest=hashlib.sha1(b"blob "+str(record["size"]).encode()+b"\0");total=0;chunks=[]
    with z.open(info) as f:
        while True:
            data=f.read(256*1024)
            if not data:break
            total+=len(data)
            if total>record["size"]:raise Rejected("Archive size mismatch")
            digest.update(data)
            if collect:chunks.append(data)
    if total!=record["size"] or digest.hexdigest()!=record["sha"]:raise Rejected("Archive blob hash mismatch")
    return b"".join(chunks) if collect else None
def verify_archive(archive,sha,tree,blobs,stage):
    prefix="CORE-AI-WEB-"+sha+"/";entries={};seen=set();directories=set();root_seen=False
    if archive.stat().st_size>MAX_ZIP:raise Rejected("Archive too large")
    with zipfile.ZipFile(archive) as z:
        if len(z.infolist())>MAX_FILES:raise Rejected("Archive entry limit")
        for info in z.infolist():
            name=info.filename
            if info.orig_filename!=name or not name.startswith(prefix):raise Rejected("Unexpected archive root")
            relative=name[len(prefix):]
            mode=stat.S_IFMT(info.external_attr>>16)
            if info.is_dir():
                if mode not in (0,stat.S_IFDIR) or info.file_size:raise Rejected("Invalid archive directory")
                if relative:
                    d=safe_name(relative[:-1]);key=d.casefold()
                    if key in directories or key in seen or not any(x.startswith(d+"/") for x in blobs):raise Rejected("Unknown/duplicate archive directory")
                    directories.add(key)
                else:
                    if root_seen:raise Rejected("Duplicate archive root")
                    root_seen=True
                continue
            path=safe_name(relative)
            if mode not in (0,stat.S_IFREG) or info.flag_bits&1 or (path.casefold() in seen or path.casefold() in directories):raise Rejected("Unsafe/duplicate archive entry")
            seen.add(path.casefold())
            if path not in blobs:raise Rejected("Untracked archive file")
            entries[path]=info
        if set(entries)!=set(blobs):raise Rejected("Archive missing tracked files")
        for path,record in blobs.items():read_verified(z,entries[path],record)
        if blobs[MANIFEST]["size"]>32768:raise Rejected("Manifest too large")
        selected=manifest_paths(read_verified(z,entries[MANIFEST],blobs[MANIFEST],True))
        verified={}
        for path in sorted(selected):
            if path not in blobs or not 1<=blobs[path]["size"]<=MAX_SOURCE:raise Rejected("Source missing or too large")
            data=read_verified(z,entries[path],blobs[path],True)
            try:data.decode("utf-8")
            except UnicodeError:raise Rejected("Native runtime must be UTF-8 source")
            target=stage/path;target.parent.mkdir(parents=True,exist_ok=True)
            with target.open("xb") as f:f.write(data);f.flush();os.fsync(f.fileno())
            verified[path]=blobs[path]
        atomic_json(stage/"version.json",{"schema":1,"repo":REPO,"ref":REF,"commit":sha,"tree":tree,"files":verified})
    return stage

class Updater:
    def __init__(self,root,client=None,active=None,launch=None,notice=None):
        self.root=safe_root(root);self.versions=safe_root(self.root/"versions");self.client=client or ReleaseClient()
        self.active=active or native_active;self.launch=launch or launch_runtime;self.notice=notice or (lambda x:None)
    def state(self):
        path=self.root/"state.json";no_link(path)
        if not path.exists():return {"schema":1,"repo":REPO,"ref":REF,"current":None,"previous":None,"failed":None}
        if path.stat().st_size>4096:raise Rejected("Invalid updater state")
        s=strict_json(path.read_bytes())
        if set(s)!={"schema","repo","ref","current","previous","failed"} or s["schema"]!=1 or s["repo"]!=REPO or s["ref"]!=REF or any(s[k] is not None and not sha_ok(s[k]) for k in ("current","previous","failed")):raise Rejected("Wrong updater state")
        return s
    def valid(self,sha):
        if not sha_ok(sha):return False
        p=self.versions/sha
        try:
            no_link(p);marker=p/"version.json";no_link(marker)
            if not p.is_dir() or marker.stat().st_size>32768:return False
            m=strict_json(marker.read_bytes())
            if set(m)!={"schema","repo","ref","commit","tree","files"} or m["schema"]!=1 or m["repo"]!=REPO or m["ref"]!=REF or m["commit"]!=sha or not sha_ok(m["tree"]):return False
            files=m["files"]
            if not isinstance(files,dict) or not REQUIRED.issubset(files) or len(files)>80:return False
            tools=p/"tools";no_link(tools)
            if set(x.name for x in p.iterdir())!={"tools","version.json"}:return False
            if set("tools/"+x.name for x in tools.iterdir())!=set(files):return False
            for path,r in files.items():
                if not SOURCE.fullmatch(path) or path=="tools/native_live_updater.py" or set(r)!={"sha","size"} or not sha_ok(r["sha"]) or type(r["size"]) is not int or not 1<=r["size"]<=MAX_SOURCE:return False
                f=p/path;no_link(f)
                if not f.is_file() or f.stat().st_size!=r["size"] or blob_sha(f.read_bytes())!=r["sha"]:return False
            return True
        except (OSError,ValueError,TypeError,KeyError,AttributeError):return False
    def write(self,s):atomic_json(self.root/"state.json",s)
    def stage(self,sha):
        if not sha_ok(sha):raise Rejected("Invalid release")
        p=self.versions/sha;no_link(p)
        if self.valid(sha):return
        if p.exists():raise Rejected("Existing version is corrupt; manual review required")
        stage=self.versions/(".stage-"+uuid.uuid4().hex);stage.mkdir()
        archive=self.root/(".download-"+uuid.uuid4().hex+".zip")
        try:
            tree,blobs=self.client.tree(sha)
            if not sha_ok(tree):raise Rejected("Invalid tree")
            self.client.archive(sha,archive)
            verify_archive(archive,sha,tree,blobs,stage)
            if self.active():raise Rejected("CORE Live became active; update deferred")
            os.replace(stage,p)
            if not self.valid(sha):raise Rejected("Staged source verification failed")
        finally:
            archive.unlink(missing_ok=True)
            if stage.exists():shutil.rmtree(stage)
    def prepare(self):
        if self.active():raise Rejected("CORE Live is already active; no update")
        s=self.state();current=s["current"] if self.valid(s["current"]) else s["previous"] if self.valid(s["previous"]) else None
        if current!=s["current"]:
            s.update(current=current,previous=None);self.write(s)
        try:
            latest=self.client.latest()
            if not sha_ok(latest):raise Rejected("Invalid stable commit")
            if latest==current:return current,False
            if latest==s["failed"] and current:return current,False
            self.stage(latest)
            if self.active():raise Rejected("CORE Live became active; update deferred")
            s.update(current=latest,previous=current,failed=None);self.write(s)
            return latest,True
        except (OSError,ValueError,TypeError,KeyError,AttributeError,zipfile.BadZipFile,error.URLError,RuntimeError):
            if self.active():raise Rejected("CORE Live is already active; no update")
            if current and self.valid(current):
                self.notice("Update unavailable or not verified. Starting last good local CORE Live.")
                return current,False
            raise Rejected("No verified local version. Connect to GitHub and run setup once.")
    def run(self):
        sha,updated=self.prepare()
        if not self.valid(sha) or self.active():raise Rejected("Verified local launch unavailable")
        if updated:self.notice("Verified CORE Live update ready: "+sha[:8])
        try:code=self.launch(self.versions/sha)
        except (OSError,ValueError):code=1
        if code:
            s=self.state();previous=s["previous"]
            if s["current"]==sha and self.valid(previous) and not self.active():
                s.update(current=previous,previous=None,failed=sha);self.write(s)
                self.notice("Update could not start. Restored the verified previous version.")
                return self.launch(self.versions/previous)
        return code

def native_active():
    kernel,handle,already=base.exclusive_start()
    try:return already or not base.port_is_free()
    finally:kernel.CloseHandle(handle)
def launch_runtime(version):
    _,gui=base.python_paths()
    # Fixed verified entry point; no shell or user arguments. -B keeps immutable versions clean.
    return subprocess.Popen([str(gui),"-E","-B",str(version/ENTRY),"--desktop"],cwd=str(version),shell=False).wait()
def install_root():
    return base.known_folder("F1B32785-6FBA-4FCF-9D55-7B8E7F157091")/"CORE AI Live Native Updater"
def shortcut_paths():
    return [base.known_folder("B4BFCC3A-DB2C-424C-B029-7FE99A87C641")/"CORE Live Native.lnk",base.known_folder("A77F5D77-2E2B-44C3-A6A2-ABA601054A51")/"CORE Live Native.lnk"]
def record(gui,script):return {"CoreLiveOwner":OWNER,"CoreLivePython":str(gui),"CoreLiveScript":str(script)}
def expected(s):
    script=Path(s["CoreLiveScript"]);old=s["CoreLiveOwner"]==OLD_OWNER
    return {"target":s["CoreLivePython"],"args":f'-E "{script}" --desktop' if old else f'-E -B "{script}" --desktop',"cwd":str(script.parent.parent if old else script.parent),"description":"Start CORE Live floating native overlay (no automatic screen or mic access)" if old else "Start CORE Live Native from verified stable releases"}
def registration(root):
    import winreg
    try:s,children=base.reg_info(winreg.HKEY_CURRENT_USER,REG)
    except FileNotFoundError:return None
    if set(s)!={"CoreLiveOwner","CoreLivePython","CoreLiveScript"} or children or s["CoreLiveOwner"] not in (OWNER,OLD_OWNER):raise Rejected("Unexpected shortcut owner")
    script=Path(s["CoreLiveScript"]);gui=Path(s["CoreLivePython"])
    if not script.is_absolute() or not gui.is_absolute() or gui.name.casefold()!="pythonw.exe":raise Rejected("Unexpected shortcut target")
    if s["CoreLiveOwner"]==OWNER and script!=root/"bootstrap/native_live_updater.py":raise Rejected("Unexpected updater path")
    if s["CoreLiveOwner"]==OLD_OWNER and script.name!="core_live_native_launcher.py":raise Rejected("Unexpected old launcher")
    return s
def set_registration(s):
    base.REG_PATH=REG
    if s:base.write_registration(s)
    else:base.remove_registration()
def migrate_shortcuts(root,gui,script):
    old=registration(root);new=record(gui,script);paths=shortcut_paths()
    allowed=[expected(new)]+([expected(old)] if old else [])
    base.check_links(paths,allowed);snapshots={p:p.read_bytes() if p.exists() else None for p in paths};temps=[];changed=False
    try:
        for p in paths:
            p.parent.mkdir(parents=True,exist_ok=True);tmp=p.parent/(".CORE-Live-"+uuid.uuid4().hex+".lnk");temps.append(tmp)
            if not base.same_link(base.link_data(tmp,expected(new)),expected(new)):raise Rejected("Shortcut verification failed")
            os.replace(tmp,p)
        if registration(root)!=old:raise Rejected("Shortcut registration changed")
        changed=True;set_registration(new)
        if registration(root)!=new:raise Rejected("Shortcut record verification failed")
    except Exception:
        if changed:set_registration(old)
        for p,previous in snapshots.items():
            if previous is None:p.unlink(missing_ok=True)
            else:p.write_bytes(previous)
        raise
    finally:
        for tmp in temps:tmp.unlink(missing_ok=True)
def setup():
    _,gui=base.python_paths();root=safe_root(install_root())
    if not base.consent_console("Trust only thakur543/CORE-AI-WEB verified native stable releases and automatically check/update when launching CORE Live (never background)?"):return 0
    updater=Updater(root,notice=print)
    sha,_=updater.prepare()
    tree,blobs=updater.client.tree(sha)
    source=Path(__file__).resolve().parent.parent
    bootstrap=root/"bootstrap";no_link(bootstrap);files={}
    for repo_path,filename in BOOTSTRAP.items():
        p=source/repo_path;no_link(p);data=p.read_bytes()
        if repo_path not in blobs or len(data)!=blobs[repo_path]["size"] or blob_sha(data)!=blobs[repo_path]["sha"]:raise Rejected("Setup source differs from verified stable release; use latest trusted ZIP")
        files[filename]=data
    if bootstrap.exists():
        if not bootstrap.is_dir() or set(x.name for x in bootstrap.iterdir())!=set(files):raise Rejected("Existing updater bootstrap changed")
        for name,data in files.items():
            p=bootstrap/name;no_link(p)
            if not p.is_file() or p.read_bytes()!=data:raise Rejected("Existing updater bootstrap changed; manual review required")
    else:
        stage=root/(".bootstrap-"+uuid.uuid4().hex);stage.mkdir()
        try:
            for name,data in files.items():
                with (stage/name).open("xb") as f:f.write(data);f.flush();os.fsync(f.fileno())
            os.replace(stage,bootstrap)
        finally:
            if stage.exists():shutil.rmtree(stage)
    if native_active():raise Rejected("Close existing CORE Live first")
    migrate_shortcuts(root,gui,bootstrap/"native_live_updater.py")
    print("CORE Live Native automatic updates installed. Use existing Desktop/Start shortcut. No background startup or model download.")
    return 0
def uninstall():
    root=safe_root(install_root());old=registration(root)
    if old is None:return 0
    if old["CoreLiveOwner"]!=OWNER:raise Rejected("Not an updater shortcut record")
    paths=shortcut_paths();base.check_links(paths,[expected(old)])
    if not base.consent_console("Remove only the CORE Live auto-update shortcuts? Model, source and local versions stay untouched."):return 0
    for p in paths:p.unlink(missing_ok=True)
    set_registration(None);return 0
def desktop():
    root=safe_root(install_root());bootstrap=root/"bootstrap";no_link(bootstrap)
    if Path(__file__).resolve()!=bootstrap/"native_live_updater.py":raise Rejected("Run one-time auto-update setup first")
    if set(x.name for x in bootstrap.iterdir())!=set(BOOTSTRAP.values()):raise Rejected("Unexpected bootstrap files")
    for name in BOOTSTRAP.values():no_link(bootstrap/name)
    return Updater(root,notice=base.message).run()
def exclusive(fn):
    k=ctypes.WinDLL("kernel32",use_last_error=True);k.CreateMutexW.argtypes=[ctypes.c_void_p,ctypes.c_int,ctypes.c_wchar_p];k.CreateMutexW.restype=ctypes.c_void_p
    k.CloseHandle.argtypes=[ctypes.c_void_p];k.CloseHandle.restype=ctypes.c_int
    ctypes.set_last_error(0);handle=k.CreateMutexW(None,False,r"Local\CORE-AI-Live-native-updater-v1");already=ctypes.get_last_error()==183
    if not handle:raise Rejected("Cannot reserve updater")
    try:
        if already:base.message("CORE Live is already starting or running.");return 0
        return fn()
    finally:k.CloseHandle(handle)
def main(argv):
    if argv not in (["--install"],["--desktop"],["--uninstall"]):return 2
    try:
        if argv==["--install"]:return exclusive(setup)
        if argv==["--uninstall"]:return exclusive(uninstall)
        return exclusive(desktop)
    except (OSError,ValueError,TypeError,KeyError,AttributeError,zipfile.BadZipFile,error.URLError,RuntimeError) as exc:
        msg="CORE Live update stopped safely. "+str(exc)[:180]
        if argv==["--desktop"]:base.message(msg)
        else:print(msg)
        return 1
if __name__=="__main__":raise SystemExit(main(sys.argv[1:]))
