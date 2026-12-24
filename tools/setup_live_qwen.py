"""One-time download of hash-pinned Qwen and official Windows CPU runtime, no API."""
import json, os, platform, shutil, stat, tempfile, zipfile
from pathlib import Path
from urllib import request
from live_vision import default_dir, sha256, WEIGHTS, REPO, REV, RUNTIME_RELEASE, verify_runtime
RUNTIMES={
    "amd64":("llama-b13501-bin-win-cpu-x64.zip","5188360f1abe8f3e32672388fb5593a179a688c85992f09f0e1d0df02e5895e6"),
    "arm64":("llama-b13501-bin-win-cpu-arm64.zip","3c54d17e48a27ec09fe189253494a46b44d6d875b44af573d85cdb4881e11d2d"),
}
def fetch(url,path,expected):
    if path.is_file() and not path.is_symlink() and sha256(path)==expected:
        print("Verified existing",path.name,flush=True);return
    temp=path.with_suffix(path.suffix+".part")
    print("Downloading",path.name,flush=True)
    try:
        with request.urlopen(url,timeout=90) as src,open(temp,"wb") as dest:
            count=0;last=0
            while True:
                b=src.read(1024*1024)
                if not b:break
                dest.write(b);count+=len(b)
                if count-last>=100_000_000:print(round(count/1e6),"MB",flush=True);last=count
        if sha256(temp)!=expected:raise ValueError("Download hash mismatch")
        os.replace(temp,path);print("Verified",path.name,flush=True)
    except BaseException:
        temp.unlink(missing_ok=True);raise
def main():
    if os.name!="nt":raise SystemExit("Windows setup only.")
    arch=platform.machine().lower();arch="amd64" if arch in ("x86_64","amd64") else arch
    if arch not in RUNTIMES:raise SystemExit("Unsupported CPU architecture")
    folder=default_dir();folder.mkdir(parents=True,exist_ok=True)
    if shutil.disk_usage(folder).free<4_000_000_000 and not all((folder/n).is_file() for n in WEIGHTS):
        raise SystemExit("At least 4 GB free disk space required.")
    for file,expected in WEIGHTS.items():
        fetch(f"https://huggingface.co/{REPO}/resolve/{REV}/{file}",folder/file,expected)
    file,expected=RUNTIMES[arch];archive=folder/file
    fetch(f"https://github.com/ggml-org/llama.cpp/releases/download/{RUNTIME_RELEASE}/{file}",archive,expected)
    base=folder/"runtime"
    if base.exists():
        try:verify_runtime(folder)
        except (OSError,ValueError,TypeError):raise SystemExit("Existing runtime not verified; move it manually before reinstalling.")
        print("Existing runtime verified. Start CORE Live Qwen preview.");return
    base.mkdir()
    # Extraction is confined to a fresh folder; reject symlinks/traversal/ADS.
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        root=Path(tmp).resolve()
        with zipfile.ZipFile(archive) as z:
            for info in z.infolist():
                p=root/info.filename
                if root not in p.resolve().parents or ":" in info.filename or "\\" in info.filename or stat.S_ISLNK(info.external_attr>>16):
                    raise ValueError("Unsafe archive entry")
            z.extractall(root)
        matches=list(root.rglob("llama-server.exe"))
        if len(matches)!=1:raise ValueError("Expected one runtime binary")
        for candidate in root.iterdir():
            target=base/candidate.name
            if target.exists():raise SystemExit("Existing runtime directory not overwritten. Keep it or move it manually before reinstalling.")
        for candidate in root.iterdir():shutil.move(str(candidate),base/candidate.name)
    manifest={"release":RUNTIME_RELEASE,"archive_sha256":expected,"files":{
        p.relative_to(base).as_posix():sha256(p) for p in base.rglob("*") if p.is_file()}}
    (folder/"runtime-manifest.json").write_text(json.dumps(manifest,sort_keys=True),"utf8")
    verify_runtime(folder)
    print("Qwen verified and ready. Start CORE Live Qwen preview; no monthly fee.")
if __name__=="__main__":main()
