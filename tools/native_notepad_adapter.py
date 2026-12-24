"""Only freshly opened Notepad, using existing reviewed empty-editor/Find adapter."""
from __future__ import annotations
import ctypes,re,time
from ctypes import wintypes as W
from window_actions import Native,Session,Rejected,supported_path,check_text

def parse(text):
    m=re.fullmatch(r"(?is)\s*write\s+(.{1,500})\s*",text)
    if m:return ("write",m.group(1).strip())
    if re.fullmatch(r"(?i)\s*cancel\s+find[.!?]?\s*",text):return ("findCancel",None)
    return None
def creation(native,pid):
    h=native.api.OpenProcess(0x1000,False,pid)
    try:
        k=ctypes.WinDLL("kernel32",use_last_error=True);f=k.GetProcessTimes
        f.argtypes=[W.HANDLE,*([ctypes.POINTER(W.FILETIME)]*4)];f.restype=W.BOOL
        a,b,c,d=(W.FILETIME() for _ in range(4))
        if not f(int(h),ctypes.byref(a),ctypes.byref(b),ctypes.byref(c),ctypes.byref(d)):raise Rejected("Unverifiable Notepad process")
        return (a.dwHighDateTime,a.dwLowDateTime)
    finally:h.Close()
def window_ids(native):
    found={}
    def each(h,_):
        try:
            if not native.gui.IsWindowVisible(h) or native.gui.IsIconic(h):return True
            _,pid=native.proc.GetWindowThreadProcessId(h)
            if supported_path(native.process_path(pid))!="Notepad" or native.gui.GetClassName(h)=="#32770":return True
            found[int(h)]=(int(pid),creation(native,pid))
        except Exception:pass
        return True
    native.gui.EnumWindows(each,None)
    return found
def baseline():
    # Only local process/window identity, not title, text, screen or editor contents.
    return window_ids(Native())
def newly_opened(before,cancel,timeout=5):
    native=Native();until=time.monotonic()+timeout
    while not cancel.is_set() and time.monotonic()<until:
        current=window_ids(native);new=[(h,*v) for h,v in current.items() if h not in before or before[h]!=v]
        if len(new)==1:return new[0]
        if len(new)>1:return None
        cancel.wait(.15)
    return None
def matches(native,identity,selected,kind):
    h,pid,app,_=identity;opened,expected_pid,stamp=selected
    if pid!=expected_pid or creation(native,pid)!=stamp or app not in ("Notepad","Notepad Find"):return False
    if h==opened:return True
    if kind!="findCancel" or app!="Notepad Find":return False
    # Only the actual Find dialog belonging to the freshly opened Notepad.
    owner=h
    for _ in range(8):
        owner=native.gui.GetWindow(owner,4) # GW_OWNER
        if owner==opened:return True
        if not owner:break
    return False
def execute(selected,command,external,on_session):
    if not selected or external.is_set():raise Rejected("Open a fresh Notepad first")
    kind,text=command
    if kind=="write":check_text(text)
    import comtypes
    comtypes.CoInitializeEx(0)
    session=None
    try:
        native=Native();session=Session(native);on_session(session)
        if external.is_set():raise Rejected("Stopped")
        session.arm(external)
        if external.is_set() or not matches(native,session.identity,selected,kind):raise Rejected("Select the exact newly opened Notepad window")
        controls=session._snapshot()
        if kind=="write":
            keys=[k for k,v in controls.items() if v["kind"]=="write"]
            if len(keys)!=1:raise Rejected("A unique empty editor is required")
            key=keys[0]
        else:
            if "findCancel" not in controls:raise Rejected("Open Find in the selected Notepad first")
            key="findCancel"
        proposal=session.prepare(key,text)
        if external.is_set():raise Rejected("Stopped")
        return session.confirm(proposal["proposal"])
    finally:
        if session:session.reset()
        on_session(None)
        comtypes.CoUninitialize()
