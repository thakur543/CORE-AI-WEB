"""Explicit selected-window UIA discovery and low-risk expand/collapse adapter.
No arbitrary click/type/selection. No document values, screenshots, file or network operations.
"""
from __future__ import annotations
import ctypes, hashlib, os, re, secrets, threading, time
from ctypes import wintypes
from pathlib import PureWindowsPath
from window_actions import Native,Rejected

TYPES={"Button","ComboBox","CheckBox","RadioButton","TabItem","MenuItem","TreeItem","Hyperlink","Slider","ListItem"}
DENIED=re.compile(r"(?i)(password|passcode|credential|security|sign[ -]?in|log[ -]?in|payment|checkout|purchase|bank|credit|card|otp|token|secret|delete|remove|send|submit|transfer|publish|share|install|uninstall|admin|permission|account|user name|email|phone|https?://|@|\d{7,})")
BLOCKED_APP=re.compile(r"(?i)(consent|credential|lsass|winlogon|logonui|taskmgr|regedit|msiexec|powershell|cmd|terminal|secpol|mmc|control|systemsettings|securityhealth|defender|bank|wallet|auth|password)")
MAX_CONTROLS=48
MAX_NODES=160
MAX_AGE=480
MAX_PROPOSAL=60

def safe_label(label):
    if not isinstance(label,str):return None
    label=label.strip()
    if not 1<=len(label)<=80 or any(ord(x)<32 for x in label) or DENIED.search(label):return None
    return label

def visible_in(bounds,root):
    return root[0]<=bounds[0]<bounds[2]<=root[2] and root[1]<=bounds[1]<bounds[3]<=root[3]

class DiscoverNative(Native):
    def __init__(self):
        super().__init__()
        import win32security
        self.security=win32security
    def desktop_safe(self):
        u=ctypes.WinDLL("user32",use_last_error=True)
        u.OpenInputDesktop.argtypes=[wintypes.DWORD,wintypes.BOOL,wintypes.DWORD]
        u.OpenInputDesktop.restype=wintypes.HANDLE
        u.GetUserObjectInformationW.argtypes=[wintypes.HANDLE,ctypes.c_int,wintypes.LPVOID,wintypes.DWORD,ctypes.POINTER(wintypes.DWORD)]
        u.GetUserObjectInformationW.restype=wintypes.BOOL
        u.CloseDesktop.argtypes=[wintypes.HANDLE];u.CloseDesktop.restype=wintypes.BOOL
        h=u.OpenInputDesktop(0,False,0x0001)
        if not h:raise Rejected("Input desktop unavailable or secure")
        try:
            buf=ctypes.create_unicode_buffer(128);needed=wintypes.DWORD()
            if not u.GetUserObjectInformationW(h,2,buf,ctypes.sizeof(buf),ctypes.byref(needed)) or buf.value.lower()!="default":raise Rejected("Secure or non-default desktop")
        finally:u.CloseDesktop(h)
    def process_identity(self,pid):
        h=self.api.OpenProcess(0x1000,False,pid)
        try:
            t=self.security.OpenProcessToken(h,0x0008)
            try:
                sid,_=self.security.GetTokenInformation(t,self.security.TokenIntegrityLevel)
                level=sid.GetSubAuthority(sid.GetSubAuthorityCount()-1)
                elevated=self.security.GetTokenInformation(t,self.security.TokenElevation)
                if level>=0x3000:raise Rejected("Elevated or protected app; manual use only")
                # A genuinely restricted medium token can retain TokenElevation from
                # its source token. Require a restricting SID list, no effective
                # administrator membership and no enabled privileges except traverse.
                # No normal elevated/admin token passes this condition.
                if elevated:
                    if not self.security.IsTokenRestricted(t):raise Rejected("Elevated or protected app; manual use only")
                    imp=self.security.DuplicateToken(t,2)
                    try:
                        admins=self.security.ConvertStringSidToSid("S-1-5-32-544")
                        if self.security.CheckTokenMembership(imp,admins):raise Rejected("Elevated or protected app; manual use only")
                    finally:imp.Close()
                    enabled={self.security.LookupPrivilegeName(None,luid) for luid,attrs in self.security.GetTokenInformation(t,self.security.TokenPrivileges) if attrs&2}
                    if enabled-{"SeChangeNotifyPrivilege"}:raise Rejected("Elevated or protected app; manual use only")
            finally:t.Close()
            created=str(self.proc.GetProcessTimes(h)["CreationTime"])
            path=self.process_path(pid)
            app=PureWindowsPath(path).name
            if BLOCKED_APP.search(app):raise Rejected("Sensitive/system app; manual use only")
            return (path.lower(),created,app)
        finally:h.Close()
    def identity(self,hwnd):
        self.desktop_safe()
        if not hwnd or not self.gui.IsWindow(hwnd) or not self.gui.IsWindowVisible(hwnd) or self.gui.IsIconic(hwnd):raise Rejected("Selected window unavailable")
        if self.gui.GetAncestor(hwnd,2)!=hwnd:raise Rejected("Select a top-level window")
        _,pid=self.proc.GetWindowThreadProcessId(hwnd)
        process=self.process_identity(pid)
        root=self.Desktop(backend="uia").window(handle=hwnd).wrapper_object()
        if int(root.element_info.process_id)!=pid:raise Rejected("Hosted or cross-process root; use screen guidance")
        rect=tuple(self.gui.GetWindowRect(hwnd));runtime=tuple(root.element_info.runtime_id)
        if rect[2]<=rect[0] or rect[3]<=rect[1] or not runtime:raise Rejected("No stable window bounds or runtime ID")
        return (int(hwnd),int(pid),process,runtime,rect),root
    def inspect(self,hwnd,salt):
        identity,root=self.identity(hwnd)
        found={};nodes=0;queue=[(x,1) for x in root.children()[:MAX_NODES]]
        while queue and nodes<MAX_NODES and len(found)<MAX_CONTROLS:
            item,depth=queue.pop(0);nodes+=1
            try:
                e=item.element_info
                if int(e.process_id)!=identity[1] or e.element.CurrentIsPassword:continue
                # Never traverse into a text/document/edit control or read value/content.
                typ=e.control_type
                if typ not in ("Edit","Document","Text","Pane") and depth<5:
                    queue.extend((x,depth+1) for x in item.children()[:max(0,MAX_NODES-nodes-len(queue))])
                elif typ=="Pane" and depth<5:
                    queue.extend((x,depth+1) for x in item.children()[:max(0,MAX_NODES-nodes-len(queue))])
                if typ not in TYPES or not item.is_visible() or not item.is_enabled():continue
                label=safe_label(e.name)
                bounds=self.rect(item)
                rid=tuple(e.runtime_id)
                if label is None or not rid or not visible_in(bounds,identity[4]):continue
                key=hashlib.sha256((salt+str(rid)).encode()).hexdigest()[:16]
                if key in found:continue
                verb=None;state=None;control_hwnd=0;cls=""
                if typ=="ComboBox":
                    try:
                        control_hwnd=int(item.handle or 0);cls=self.gui.GetClassName(control_hwnd)
                        _,cpid=self.proc.GetWindowThreadProcessId(control_hwnd)
                        parent=self.gui.GetAncestor(control_hwnd,2)
                        # Only a genuine standard native combobox, not browser/custom-canvas content.
                        if cpid==identity[1] and parent==identity[0] and (cls=="ComboBox" or cls.startswith("WindowsForms10.COMBOBOX.")) and e.framework_id in ("Win32","WinForm"):
                            state=int(item.iface_expand_collapse.CurrentExpandCollapseState)
                            if state in (0,1):verb="expand" if state==0 else "collapse"
                    except Exception:verb=None;state=None
                found[key]={"id":key,"label":label,"type":typ,"verb":verb,"state":state,"runtime":rid,"bounds":bounds,"hwnd":control_hwnd,"class":cls,"wrapper":item}
            except Exception:continue
        if not found:raise Rejected("No safely discoverable accessible controls. Use screen guidance/manual input.")
        return identity,found
    def execute(self,identity,target,verb,cancel):
        if cancel.is_set() or self.foreground()!=identity[0] or self.identity(identity[0])[0]!=identity:raise Rejected("Window, foreground or permission changed")
        item=target["wrapper"];e=item.element_info
        if e.element.CurrentIsPassword or tuple(e.runtime_id)!=target["runtime"] or self.rect(item)!=target["bounds"] or safe_label(e.name)!=target["label"]:raise Rejected("Target changed")
        h=int(item.handle or 0);_,pid=self.proc.GetWindowThreadProcessId(h)
        if not h or h!=target["hwnd"] or pid!=identity[1] or self.gui.GetAncestor(h,2)!=identity[0] or self.gui.GetClassName(h)!=target["class"]:raise Rejected("Native control identity changed")
        p=item.iface_expand_collapse
        expected=0 if verb=="expand" else 1
        if target["verb"]!=verb or int(p.CurrentExpandCollapseState)!=expected or cancel.is_set() or self.foreground()!=identity[0]:raise Rejected("Control state changed; nothing invoked")
        if verb=="expand":p.Expand()
        elif verb=="collapse":p.Collapse()
        else:raise Rejected("Unsupported action")
        for _ in range(15):
            if int(p.CurrentExpandCollapseState)==1-expected:return
            time.sleep(.1)
        raise Rejected("Control state change not verified; check app manually")

def stripped(found):return {k:{a:v for a,v in x.items() if a!="wrapper"} for k,x in found.items()}
def public(found):return [{k:r[k] for k in ("id","label","type","verb","state")} for r in found.values()]
def stamp(r):return tuple(r[k] for k in ("label","type","verb","state","runtime","bounds","hwnd","class"))

class Discovery:
    def __init__(self,native=None,delay=5):
        self.native=native or DiscoverNative();self.delay=delay;self.lock=threading.RLock();self.cancel=threading.Event();self.reset()
    def reset(self):
        self.cancel.set()
        with self.lock:self.selected=None;self.catalog={};self.pending=None;self.deadline=0;self.salt=""
    def _active(self):
        if self.cancel.is_set() or self.selected is None or time.monotonic()>self.deadline:raise Rejected("Select a fresh window")
    def snapshot(self):
        self._active()
        identity,found=self.native.inspect(self.selected[0],self.salt)
        if identity!=self.selected:raise Rejected("Selected window changed; re-arm")
        return found
    def state(self):return {"app":self.selected[2][2],"controls":public(self.catalog),"expires_seconds":max(0,int(self.deadline-time.monotonic()))}
    def arm(self,flag):
        self.reset()
        with self.lock:
            self.cancel=threading.Event();self.salt=secrets.token_hex(16)
            if flag.is_set() or not self.native.consent("Discover accessible labels in one selected window? No text values, files or password fields will be read. After Yes, focus that window within five seconds. Only standard dropdown expand/collapse actions may be separately proposed."):raise Rejected("Declined or stopped")
            if self.cancel.wait(self.delay) or flag.is_set():raise Rejected("Stopped")
            h=self.native.foreground();identity,found=self.native.inspect(h,self.salt)
            if self.native.foreground()!=h or self.cancel.is_set() or flag.is_set():raise Rejected("Focus changed; retry")
            self.selected=identity;self.catalog=stripped(found);self.deadline=time.monotonic()+MAX_AGE
            return {"status":"armed",**self.state()}
    def refresh(self):
        with self.lock:
            self.catalog=stripped(self.snapshot());self.pending=None
            return {"status":"observed",**self.state()}
    def guide(self,brain,task,flag):
        if not isinstance(task,str) or not 1<=len(task.strip())<=350:raise Rejected("Enter a short guidance question")
        with self.lock:
            self.catalog=stripped(self.snapshot());state=self.state()
            self.pending=None
            answer=brain.guide_app(task,state,flag)
            if flag.is_set() or self.cancel.is_set():raise Rejected("Stopped")
            # Guide is read-only, never prepares or executes an action.
            now=self.snapshot()
            if answer["target"]!="none" and (answer["target"] not in now or stamp(now[answer["target"]])!=stamp(self.catalog[answer["target"]])):raise Rejected("Target changed; refresh guidance")
            return {"status":"guidance",**state,"guidance":answer}
    def prepare(self,key,verb):
        with self.lock:
            self.pending=None
            if not isinstance(key,str) or verb not in ("expand","collapse"):raise Rejected("Only expand/collapse permitted")
            found=self.snapshot()
            if key not in found or key not in self.catalog or stamp(found[key])!=stamp(self.catalog[key]) or found[key]["verb"]!=verb:raise Rejected("Target changed or unsupported; refresh")
            ident=secrets.token_hex(16);self.pending=(ident,key,verb,stamp(found[key]),time.monotonic())
            return {"status":"proposal","proposal":ident,"target":found[key]["label"],"verb":verb}
    def confirm(self,ident):
        with self.lock:
            self._active();p=self.pending;self.pending=None
            if not p or p[0]!=ident or time.monotonic()-p[4]>MAX_PROPOSAL:raise Rejected("Proposal expired or already used")
            _,key,verb,signature,_=p
            found=self.snapshot()
            if key not in found or stamp(found[key])!=signature:raise Rejected("Target changed")
            if not self.native.consent(f"Allow one {verb} action on {found[key]['label']} in {self.selected[2][2]}? No item selection or text entry. After Yes, refocus your selected window within five seconds."):raise Rejected("Declined")
            if self.cancel.wait(self.delay):raise Rejected("Stopped")
            final=self.snapshot()
            if key not in final or stamp(final[key])!=signature or self.native.foreground()!=self.selected[0] or self.cancel.is_set():raise Rejected("Focus, target or state changed; nothing invoked")
            self.native.execute(self.selected,final[key],verb,self.cancel)
            try:self.catalog=stripped(self.snapshot())
            except Rejected:self.reset();return {"status":"completed","detail":"Dropdown state verified; refresh or re-arm."}
            return {"status":"completed","detail":"Dropdown state change verified.",**self.state()}
