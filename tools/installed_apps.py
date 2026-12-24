"""Local Start-menu app discovery. No shell commands, arbitrary args or URLs."""
from __future__ import annotations
import ctypes,hashlib,os,re,struct,subprocess,uuid
from dataclasses import dataclass
from pathlib import Path
from core_live_launcher import known_folder
from ctypes import wintypes as W

BLOCK=re.compile(r"(?:powershell|pwsh|cmd(?:\.exe)?|command prompt|terminal|regedit|registry|taskmgr|task manager|control panel|settings|security|defender|credential|password|wallet|bank|payment|installer|uninstall|setup|update|administrator|elevat|runas|services|event viewer|disk management|device manager|mmc|rundll32|regsvr32|mshta|wscript|cscript|python(?:w)?\.exe|node\.exe|script host|remote desktop|mstsc|winrm|nslookup|bitsadmin|certutil|schtasks|msiexec|explorer\.exe|git.bash|\b(?:bash|zsh|wsl|sh|ruby|perl|php|java|javac|dotnet|ssh|putty|vnc)\b|keepass|bitwarden|lastpass|dashlane|authenticator|teamviewer|anydesk|remote access|task scheduler|wireshark|fiddler)",re.I)
SYSTEM_ALLOWED={"notepad.exe","mspaint.exe","calc.exe"}
LINK_CLSID=uuid.UUID("00021401-0000-0000-c000-000000000046").bytes_le
def norm(v):return " ".join(str(v).casefold().split())
def requested_name(text):
    m=re.fullmatch(r"(?is)\s*open\s+([^\r\n]{1,100})\s*",str(text))
    if not m:return None
    name=m.group(1).strip().rstrip(".!?").strip()
    if not name or any(c in name for c in "\\/:;|<>") or any(ord(c)<32 for c in name):return ""
    return name
def fingerprint(p,limit):
    s=p.stat()
    if s.st_size<1 or s.st_size>limit:raise ValueError("Item too large")
    h=hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda:f.read(1024*1024),b""):h.update(b)
    end=p.stat()
    if (s.st_size,s.st_mtime_ns)!=(end.st_size,end.st_mtime_ns):raise ValueError("Item changed")
    return (s.st_size,s.st_mtime_ns,h.hexdigest())
def regular(p):
    if not p.is_absolute() or str(p).startswith("\\\\"):return False
    try:
        return not any(getattr(x.stat(follow_symlinks=False),"st_file_attributes",0)&0x400 or x.is_symlink() for x in (p,*p.parents)) and p.is_file()
    except OSError:return False
def folder(id):
    try:return known_folder(id)
    except (OSError,RuntimeError):return None
def roots():
    ids=["A77F5D77-2E2B-44C3-A6A2-ABA601054A51","0139D44E-6AFE-49F2-8690-3DAFCAE6FFB8"]
    return tuple(x for x in (folder(i) for i in ids) if x and x.is_dir())
def install_roots():
    ids=["905E63B6-C1BF-494E-B29C-65B732D3D21A","7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E"]
    out=[x for x in (folder(i) for i in ids) if x]
    local=folder("F1B32785-6FBA-4FCF-9D55-7B8E7F157091")
    if local:out.append(local/"Programs")
    return tuple(out)
def system_dir():
    buf=ctypes.create_unicode_buffer(32768)
    n=ctypes.windll.kernel32.GetSystemDirectoryW(buf,len(buf))
    if not 0<n<len(buf):raise OSError("System directory unavailable")
    return Path(buf.value)
def target_allowed(p,label):
    if not regular(p) or p.suffix.casefold()!=".exe" or BLOCK.search(label) or BLOCK.search(p.name) or BLOCK.search(str(p)):return False
    if p.parent==system_dir():return p.name.casefold() in SYSTEM_ALLOWED
    return any(p.is_relative_to(r) for r in install_roots())
def requires_privilege(p):
    # Read embedded manifest as data only; never load or execute target code.
    k=ctypes.WinDLL("kernel32",use_last_error=True);H=ctypes.c_void_p
    k.LoadLibraryExW.argtypes=[W.LPCWSTR,H,W.DWORD];k.LoadLibraryExW.restype=H
    k.FindResourceW.argtypes=[H,H,H];k.FindResourceW.restype=H
    k.SizeofResource.argtypes=[H,H];k.SizeofResource.restype=W.DWORD
    k.LoadResource.argtypes=[H,H];k.LoadResource.restype=H
    k.LockResource.argtypes=[H];k.LockResource.restype=H
    k.FreeLibrary.argtypes=[H];k.FreeLibrary.restype=W.BOOL
    module=k.LoadLibraryExW(str(p),None,0x22)
    if not module:return True
    try:
        res=k.FindResourceW(module,ctypes.c_void_p(1),ctypes.c_void_p(24))
        if not res:return False # CreateProcess never requests elevation; fails if required.
        n=k.SizeofResource(module,res);data=k.LoadResource(module,res);addr=k.LockResource(data) if data else None
        if not addr or not 0<n<=1024*1024:return True
        raw=ctypes.string_at(addr,n).replace(b"\0",b"").lower()
        return any(x in raw for x in (b"requireadministrator",b"highestavailable")) or bool(re.search(rb"uiaccess\s*=\s*[\"\']true|autoelevate\s*>\s*true",raw))
    finally:k.FreeLibrary(module)

@dataclass(frozen=True)
class App:
    label:str
    shortcut:Path
    target:Path
    link_stamp:tuple
    target_stamp:tuple
    @property
    def identity(self):return str(self.target)+"\nRegistered shortcut: "+str(self.shortcut)

def inspect_link(path,shell):
    if not regular(path) or path.suffix.casefold()!=".lnk" or not any(path.is_relative_to(r) for r in roots()):return None
    try:
        if not 76<=path.stat().st_size<=1024*1024:return None
        raw=path.read_bytes()
        if not 76<=len(raw)<=1024*1024 or raw[:4]!=b"L\0\0\0" or raw[4:20]!=LINK_CLSID:return None
        flags=struct.unpack_from("<I",raw,20)[0]
        if flags&(0x20|0x2000):return None # HasArguments, RunAsUser
        link=shell.CreateShortcut(str(path))
        if str(link.Arguments).strip():return None
        target=Path(str(link.TargetPath))
        if not target_allowed(target,path.stem) or requires_privilege(target):return None
        return App(path.stem,path,target,fingerprint(path,1024*1024),fingerprint(target,512*1024*1024))
    except Exception:return None

class Catalog:
    def find(self,label,cancel=None):
        if os.name!="nt" or not label or BLOCK.search(label):return []
        import pythoncom
        from win32com import client
        pythoncom.CoInitialize()
        try:
            shell=client.Dispatch("WScript.Shell");found=[];count=0
            for start in roots():
                for directory,dirs,files in os.walk(start,followlinks=False):
                    if cancel and cancel.is_set():return []
                    safe=[]
                    for d in dirs:
                        try:
                            if not (getattr((Path(directory)/d).stat(follow_symlinks=False),"st_file_attributes",0)&0x400):safe.append(d)
                        except OSError:pass
                    dirs[:]=safe
                    for name in files:
                        count+=1
                        if count>10000:raise ValueError("Start menu catalog limit")
                        p=Path(directory)/name
                        if p.suffix.casefold()!=".lnk" or norm(p.stem)!=norm(label):continue
                        a=inspect_link(p,shell)
                        if a and all(x.shortcut!=a.shortcut for x in found):found.append(a)
                        if len(found)>10:raise ValueError("Too many matching apps")
            return found
        finally:pythoncom.CoUninitialize()
    def revalidate(self,app):
        import pythoncom
        from win32com import client
        pythoncom.CoInitialize()
        try:return inspect_link(app.shortcut,client.Dispatch("WScript.Shell"))==app
        finally:pythoncom.CoUninitialize()
    def confirm(self,app):
        box=ctypes.WinDLL("user32",use_last_error=True).MessageBoxW
        box.argtypes=[W.HWND,W.LPCWSTR,W.LPCWSTR,W.UINT];box.restype=ctypes.c_int
        return box(None,f"Open the installed app {app.label} once?\n\n{app.identity}\n\nNo arguments, shell, URL, or other actions. Default is No.","CORE AI Live — confirm app launch",0x4|0x100|0x40000|0x40)==6
    def launch(self,app):
        # Recheck exact registered item immediately before invoking the verified EXE.
        if not self.revalidate(app):raise ValueError("Registered app changed")
        return subprocess.Popen([str(app.target)],cwd=str(app.target.parent),shell=False,close_fds=True)
