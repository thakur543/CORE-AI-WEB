"""Local, explicitly armed Windows Chrome or Edge tab actions.
No extension, URLs, arbitrary keys, page DOM, clipboard, credentials or background capture.
Only four fixed browser shortcuts after native review and fresh tab evidence.
"""
from __future__ import annotations
import ctypes, os, re, secrets, threading, time
from ctypes import wintypes
from pathlib import PureWindowsPath
from window_actions import Native, Rejected

MAX_AGE=300
MAX_PROPOSAL=30
MAX_STEPS=12
COMMANDS={"open new tab":"new","new tab":"new","next tab":"next","previous tab":"previous","close tab":"close"}
DESCRIPTIONS={"new":"Open one new browser tab","next":"Switch to the next tab","previous":"Switch to the previous tab","close":"Close the selected tab (save any unsaved work first)"}
def browser_path(path):
    p=str(PureWindowsPath(path)).lower()
    for field,default in (("ProgramFiles",r"C:\Program Files"),("ProgramFiles(x86)",r"C:\Program Files (x86)")):
        root=os.environ.get(field,default).lower().rstrip("\\")
        if p==root+r"\google\chrome\application\chrome.exe":return "Chrome"
        if p==root+r"\microsoft\edge\application\msedge.exe":return "Edge"
    return None

def selected(ids,active):
    if not 1<=len(ids)<=40 or len(set(ids))!=len(ids) or active not in ids:raise Rejected("Browser tabs not reliably observable")
    return (tuple(ids),active)
def expected(before,action):
    ids,active=before;i=ids.index(active)
    if action in ("next","previous"):
        if len(ids)<2:raise Rejected("Need at least two tabs")
        return ids[(i+(1 if action=="next" else -1))%len(ids)]
    if action=="close" and len(ids)<2:raise Rejected("Last tab stays open; close manually")
    return None
def verified(before,after,action):
    ids,active=before;new_ids,new_active=after
    if action in ("next","previous"):return new_ids==ids and new_active==expected(before,action)
    if action=="new":return len(new_ids)==len(ids)+1 and set(ids).issubset(new_ids) and new_active not in ids
    if action=="close":return set(new_ids)==set(ids)-{active} and len(new_ids)==len(ids)-1 and new_active in new_ids
    return False

class BrowserNative(Native):
    def __init__(self):
        super().__init__()
        import win32security
        self.security=win32security
    def desktop_safe(self):
        u=ctypes.WinDLL("user32",use_last_error=True)
        u.OpenInputDesktop.argtypes=[wintypes.DWORD,wintypes.BOOL,wintypes.DWORD];u.OpenInputDesktop.restype=wintypes.HANDLE
        u.GetUserObjectInformationW.argtypes=[wintypes.HANDLE,ctypes.c_int,wintypes.LPVOID,wintypes.DWORD,ctypes.POINTER(wintypes.DWORD)];u.GetUserObjectInformationW.restype=wintypes.BOOL
        u.CloseDesktop.argtypes=[wintypes.HANDLE];u.CloseDesktop.restype=wintypes.BOOL
        h=u.OpenInputDesktop(0,False,0x0001)
        if not h:raise Rejected("Input desktop unavailable or secure")
        try:
            buf=ctypes.create_unicode_buffer(128);needed=wintypes.DWORD()
            if not u.GetUserObjectInformationW(h,2,buf,ctypes.sizeof(buf),ctypes.byref(needed)) or buf.value.lower()!="default":raise Rejected("Secure desktop; manual only")
        finally:u.CloseDesktop(h)
    def process(self,pid):
        h=self.api.OpenProcess(0x1000,False,pid)
        try:
            tok=self.security.OpenProcessToken(h,0x0008)
            try:
                sid,_=self.security.GetTokenInformation(tok,self.security.TokenIntegrityLevel)
                level=sid.GetSubAuthority(sid.GetSubAuthorityCount()-1)
                if self.security.GetTokenInformation(tok,self.security.TokenElevation) or level>=0x3000:raise Rejected("Elevated/protected browser; manual only")
            finally:tok.Close()
            path=self.process_path(pid)
            app=browser_path(path)
            if not app:raise Rejected("Only installed Chrome or Edge in Program Files")
            return (path.lower(),str(self.proc.GetProcessTimes(h)["CreationTime"]),app)
        finally:h.Close()
    def identity(self,hwnd):
        self.desktop_safe()
        if not hwnd or not self.gui.IsWindow(hwnd) or not self.gui.IsWindowVisible(hwnd) or self.gui.IsIconic(hwnd) or self.gui.GetAncestor(hwnd,2)!=hwnd:raise Rejected("Select a visible top-level browser window")
        if self.gui.GetClassName(hwnd)!="Chrome_WidgetWin_1":raise Rejected("Unsupported browser window")
        _,pid=self.proc.GetWindowThreadProcessId(hwnd)
        process=self.process(pid)
        root=self.Desktop(backend="uia").window(handle=hwnd).wrapper_object()
        e=root.element_info
        if int(e.process_id)!=pid:raise Rejected("Unverifiable browser UIA root")
        if re.search(r"(?i)\b(incognito|inprivate|private browsing)\b",str(e.name)):raise Rejected("Private browser window; manual only")
        runtime=tuple(e.runtime_id);rect=tuple(self.gui.GetWindowRect(hwnd))
        if not runtime or rect[2]<=rect[0] or rect[3]<=rect[1]:raise Rejected("Browser bounds unavailable")
        return (int(hwnd),int(pid),process,runtime,rect),root
    def tab_state(self,identity,root):
        # Do not traverse web Documents, text inputs, or content-provider processes.
        # A named browser-native TabStrip/Tab strip is required. Unknown layouts are manual.
        queue=[(x,1) for x in root.children()[:120]];strips=[];visited=0
        while queue and visited<180:
            item,depth=queue.pop(0);visited+=1
            try:
                e=item.element_info;typ=e.control_type
                if int(e.process_id)!=identity[1] or e.element.CurrentIsPassword:continue
                if typ in ("Document","Edit","Text","Hyperlink","List","DataGrid","Table"):continue
                if typ=="Tab" and (str(e.class_name).lower()=="tabstrip" or str(e.name).strip().lower() in ("tab strip","tabstrip")):
                    if item.is_visible() and item.is_enabled():strips.append(item)
                    continue
                if depth<7 and typ not in ("TabItem","Button","MenuItem"):
                    queue.extend((x,depth+1) for x in item.children()[:max(0,180-visited-len(queue))])
            except Exception:continue
        if len(strips)!=1:raise Rejected("Native browser tab strip not uniquely visible")
        strip=strips[0];bounds=self.rect(strip);outer=identity[4]
        if not (outer[0]<=bounds[0]<bounds[2]<=outer[2] and outer[1]<=bounds[1]<bounds[3]<=outer[3]):raise Rejected("Tab strip outside selected window")
        items=strip.children(control_type="TabItem")
        if not items:items=strip.descendants(control_type="TabItem")
        if not 1<=len(items)<=40:raise Rejected("Tab inventory unavailable")
        ids=[];current=[]
        for it in items:
            e=it.element_info;r=self.rect(it);rid=tuple(e.runtime_id)
            if int(e.process_id)!=identity[1] or not rid or e.element.CurrentIsPassword or not it.is_visible() or not it.is_enabled() or not (bounds[0]<=r[0]<r[2]<=bounds[2] and bounds[1]<=r[1]<r[3]<=bounds[3]):raise Rejected("A native tab is hidden or ambiguous")
            ids.append(rid)
            if it.iface_selection_item.CurrentIsSelected:current.append(rid)
        if len(current)!=1:raise Rejected("Exactly one selected tab could not be verified")
        return selected(ids,current[0])
    def inspect(self,hwnd):
        ident,root=self.identity(hwnd)
        return ident,self.tab_state(ident,root)
    def fixed_shortcut(self,hwnd,action,cancel,external):
        # SendInput inserts this fixed bounded batch serially, not interspersed
        # with other input events. Never pass a dictated key sequence.
        class K(ctypes.Structure):
            _fields_=[("vk",wintypes.WORD),("scan",wintypes.WORD),("flags",wintypes.DWORD),("time",wintypes.DWORD),("extra",ctypes.c_size_t)]
        class M(ctypes.Structure):
            _fields_=[("dx",wintypes.LONG),("dy",wintypes.LONG),("data",wintypes.DWORD),("flags",wintypes.DWORD),("time",wintypes.DWORD),("extra",ctypes.c_size_t)]
        class H(ctypes.Structure):
            _fields_=[("msg",wintypes.UINT),("lo",wintypes.WORD),("hi",wintypes.WORD)]
        class U(ctypes.Union):
            _fields_=[("ki",K),("mi",M),("hi",H)]
        class I(ctypes.Structure):
            _fields_=[("type",wintypes.DWORD),("u",U)]
        u=ctypes.WinDLL("user32",use_last_error=True)
        u.GetAsyncKeyState.argtypes=[ctypes.c_int];u.GetAsyncKeyState.restype=ctypes.c_short
        u.SendInput.argtypes=[wintypes.UINT,ctypes.POINTER(I),ctypes.c_int];u.SendInput.restype=wintypes.UINT
        # Never interfere with a user's currently held shortcut/modifier.
        if any(u.GetAsyncKeyState(k)&0x8000 for k in (0x10,0x11,0x12,0x5b,0x5c)):raise Rejected("Release held modifier keys first")
        key={"new":0x54,"next":9,"previous":9,"close":0x57}[action]
        mods=[0x11,0x10] if action=="previous" else [0x11]
        seq=[*( (k,0) for k in mods),(key,0),(key,2),*((k,2) for k in reversed(mods))]
        batch=(I*len(seq))()
        for i,(key,flags) in enumerate(seq):
            batch[i].type=1;batch[i].u.ki=K(key,0,flags,0,0)
        if self.foreground()!=hwnd or cancel.is_set() or external.is_set():raise Rejected("Focus or session changed; no shortcut sent")
        if u.SendInput(len(batch),batch,ctypes.sizeof(I))!=len(batch):raise Rejected("Browser shortcut not fully accepted; inspect manually")
    def act(self,identity,before,action,cancel,external):
        if action not in DESCRIPTIONS:raise Rejected("Unsupported browser action")
        if cancel.is_set() or external.is_set() or self.foreground()!=identity[0]:raise Rejected("Browser focus or session changed")
        now,state=self.inspect(identity[0])
        if now!=identity or state!=before or self.foreground()!=identity[0] or cancel.is_set() or external.is_set():raise Rejected("Browser tabs changed; nothing performed")
        # A complete fixed shortcut only; no user strings or arbitrary keys.
        # Keep the window foreground and reject stale UI state before injection.
        self.fixed_shortcut(identity[0],action,cancel,external)
        for _ in range(20):
            if cancel.is_set() or external.is_set() or self.foreground()!=identity[0]:raise Rejected("Action outcome not verified: stopped or focus changed")
            try:
                nxt,after=self.inspect(identity[0])
                if nxt!=identity:raise Rejected("Browser identity changed")
                if verified(before,after,action):return after
            except Rejected:pass
            time.sleep(.15)
        raise Rejected("Browser action may have occurred, but tab outcome was not verified. Inspect manually.")

class BrowserSession:
    def __init__(self,native=None,delay=5):
        self.native=native or BrowserNative();self.delay=delay;self.lock=threading.RLock();self.cancel=threading.Event();self.reset()
    def reset(self):
        self.cancel.set()
        with self.lock:
            self.identity=None;self.pending=None;self.deadline=0;self.steps=0
    def _active(self):
        if self.identity is None or self.cancel.is_set() or time.monotonic()>self.deadline:raise Rejected("Arm a fresh browser window")
    def _snapshot(self):
        self._active();identity,state=self.native.inspect(self.identity[0])
        if identity!=self.identity:raise Rejected("Browser window changed; re-arm")
        return state
    def arm(self,external_cancel=None):
        ext=external_cancel or threading.Event();self.reset()
        with self.lock:
            self.cancel=threading.Event()
            if ext.is_set() or not self.native.consent("Arm one installed Chrome/Edge window for tab commands? After Yes, focus that window within five seconds. Only browser tab actions are permitted; every action needs separate confirmation."):raise Rejected("Declined or stopped")
            if self.cancel.wait(self.delay) or ext.is_set():raise Rejected("Stopped")
            hwnd=self.native.foreground();identity,before=self.native.inspect(hwnd)
            if self.native.foreground()!=hwnd or self.cancel.is_set() or ext.is_set():raise Rejected("Focus changed")
            self.identity=identity;self.deadline=time.monotonic()+MAX_AGE
            return {"status":"armed","browser":identity[2][2],"tab_count":len(before[0])}
    def status(self):
        with self.lock:
            before=self._snapshot()
            return {"status":"armed","browser":self.identity[2][2],"tab_count":len(before[0]),"remaining":MAX_STEPS-self.steps}
    def prepare(self,task):
        with self.lock:
            self.pending=None;self._active()
            if self.steps>=MAX_STEPS:raise Rejected("Session action limit; re-arm")
            action=COMMANDS.get(re.sub(r"\s+"," ",str(task).strip().lower()))
            if not action:raise Rejected("Supports new/next/previous/close tab only; use manual page controls")
            before=self._snapshot();expected(before,action)
            token=secrets.token_hex(16);self.pending=(token,action,before,time.monotonic())
            return {"status":"proposal","proposal":token,"action":action,"summary":DESCRIPTIONS[action],"tab_count":len(before[0])}
    def confirm(self,token,external_cancel=None):
        ext=external_cancel or threading.Event()
        with self.lock:
            self._active();p=self.pending;self.pending=None
            if not p or p[0]!=token or time.monotonic()-p[3]>MAX_PROPOSAL:raise Rejected("Review expired or consumed")
            _,action,before,_=p
            if ext.is_set() or self._snapshot()!=before:raise Rejected("Stopped or tabs changed")
            if not self.native.consent(DESCRIPTIONS[action]+" in the armed "+self.identity[2][2]+" window? After Yes, focus it within five seconds."):raise Rejected("Declined")
            if self.cancel.wait(self.delay) or ext.is_set():raise Rejected("Stopped")
            if self._snapshot()!=before or self.native.foreground()!=self.identity[0] or self.cancel.is_set():raise Rejected("Focus or tabs changed; nothing performed")
            after=self.native.act(self.identity,before,action,self.cancel,ext)
            if not verified(before,after,action):raise Rejected("Browser action not verified")
            self.steps+=1
            return {"status":"completed","detail":{"new":"New tab opened and verified.","next":"Next tab selected and verified.","previous":"Previous tab selected and verified.","close":"Selected tab closed and verified."}[action],"tab_count":len(after[0])}
    def run_task(self,task,external_cancel=None):
        ext=external_cancel or threading.Event()
        if ext.is_set():raise Rejected("Stopped")
        return self.confirm(self.prepare(task)["proposal"],ext)
