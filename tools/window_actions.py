"""Bounded native UI Automation for explicitly selected Windows Calculator/Notepad.
No coordinates, mouse injection, clipboard, arbitrary keyboard input, shell or file actions.
"""
from __future__ import annotations
import ctypes, os, re, secrets, threading, time
from pathlib import Path
from ctypes import wintypes

CALC={**{f"num{i}Button":str(i) for i in range(10)},"plusButton":"+","minusButton":"-","multiplyButton":"×","divideButton":"÷","equalButton":"=","decimalSeparatorButton":".","clearButton":"Clear"}
EDIT_IDS={"15","TextEditor","TextBox","Editor","RichEditD2DPT"}
MAX_STEPS=24
MAX_AGE=600
MAX_PROPOSAL_AGE=90
class Rejected(ValueError): pass

def supported_path(path):
    """Accept only installed OS app locations, not a same-named user program."""
    p=str(path).replace("/","\\").lower()
    windir=str(os.environ.get("SystemRoot",r"C:\Windows")).lower().rstrip("\\")
    system={windir+r"\system32\notepad.exe":"Notepad",windir+r"\notepad.exe":"Notepad",windir+r"\system32\calc.exe":"Calculator"}
    if p in system:return system[p]
    pf=str(os.environ.get("ProgramFiles",r"C:\Program Files")).lower().rstrip("\\")
    if re.fullmatch(re.escape(pf)+r"\\windowsapps\\microsoft\.windowsnotepad_[^\\]+\\(?:notepad\\)?notepad\.exe",p):return "Notepad"
    if re.fullmatch(re.escape(pf)+r"\\windowsapps\\microsoft\.windowscalculator_[^\\]+\\calculatorapp\.exe",p):return "Calculator"
    return None

class Native:
    def __init__(self):
        if os.name!="nt":raise Rejected("Windows only")
        from pywinauto import Desktop
        import win32gui,win32process,win32api,win32con
        self.Desktop=Desktop;self.gui=win32gui;self.proc=win32process;self.api=win32api;self.con=win32con
    def foreground(self):return int(self.gui.GetForegroundWindow())
    def process_path(self,pid):
        h=self.api.OpenProcess(0x1000,False,pid)
        try:
            # QueryFullProcessImageNameW works without requiring VM_READ.
            fn=ctypes.WinDLL("kernel32",use_last_error=True).QueryFullProcessImageNameW
            fn.argtypes=[wintypes.HANDLE,wintypes.DWORD,wintypes.LPWSTR,ctypes.POINTER(wintypes.DWORD)]
            fn.restype=wintypes.BOOL
            buf=ctypes.create_unicode_buffer(32768);n=wintypes.DWORD(len(buf))
            if not fn(int(h),0,buf,ctypes.byref(n)):raise Rejected("Unverifiable process")
            return buf.value
        finally:h.Close()
    def window(self,hwnd):
        if not hwnd or not self.gui.IsWindow(hwnd) or not self.gui.IsWindowVisible(hwnd) or self.gui.IsIconic(hwnd):raise Rejected("Window unavailable")
        _,pid=self.proc.GetWindowThreadProcessId(hwnd)
        root=self.Desktop(backend="uia").window(handle=hwnd).wrapper_object()
        app=supported_path(self.process_path(pid))
        # A Windows Calculator UWP frame may be hosted by ApplicationFrameHost.
        # Validate the actual control's process below; accept no other hosted app.
        if not app:
            p=self.process_path(pid).lower().replace("/","\\")
            if p!=str(Path(os.environ.get("SystemRoot",r"C:\Windows"))/"System32"/"ApplicationFrameHost.exe").lower():raise Rejected("Only installed Calculator and Notepad are supported")
            app="Calculator"
        if app=="Notepad" and self.gui.GetClassName(hwnd)=="#32770":
            if self.gui.GetWindowText(hwnd)!="Find":raise Rejected("Only the Notepad Find dialog is supported")
            app="Notepad Find"
        rect=tuple(self.gui.GetWindowRect(hwnd))
        if rect[2]<=rect[0] or rect[3]<=rect[1]:raise Rejected("Window has no usable bounds")
        return (int(hwnd),int(pid),app,rect),root
    @staticmethod
    def rect(wrapper):
        r=wrapper.rectangle();return (r.left,r.top,r.right,r.bottom)
    def classic_message(self,hwnd,msg,wparam=0,lparam=0):
        fn=ctypes.WinDLL("user32",use_last_error=True).SendMessageTimeoutW
        fn.argtypes=[wintypes.HWND,wintypes.UINT,wintypes.WPARAM,wintypes.LPARAM,wintypes.UINT,wintypes.UINT,ctypes.POINTER(ctypes.c_size_t)]
        fn.restype=wintypes.LPARAM;result=ctypes.c_size_t()
        if not fn(hwnd,msg,wparam,lparam,2,2000,ctypes.byref(result)):raise Rejected("Editor did not respond")
        return result.value
    def classic_edit(self,item,identity):
        h=int(item.handle or 0)
        if not h or self.gui.GetClassName(h)!="Edit" or self.gui.GetAncestor(h,2)!=identity[0]:return None
        _,pid=self.proc.GetWindowThreadProcessId(h)
        if pid!=identity[1] or supported_path(self.process_path(pid))!="Notepad":return None
        if self.gui.GetWindowLong(h,-16)&0x0820: return None # ES_READONLY or ES_PASSWORD
        return h if self.classic_message(h,0x000E)==0 else None
    def find_cancel(self,item):
        e=item.element_info
        if e.automation_id!="2" or e.name!="Cancel":return False
        parent=item.parent();p=parent.element_info
        if supported_path(self.process_path(p.process_id))!="Notepad":return False
        if p.class_name!="#32770" and p.name!="Find":return False
        return any(b.element_info.automation_id=="1" and b.element_info.name=="Find Next" for b in parent.descendants(control_type="Button"))
    def find_closed(self,identity):
        if not self.gui.IsWindow(identity[0]):return True
        current,root=self.window(identity[0])
        if current!=identity:raise Rejected("Selected Notepad changed; closure unverified")
        return not any(self.find_cancel(b) and b.is_visible() for b in root.descendants(control_type="Button"))
    def controls(self,identity,root):
        hwnd,pid,app,rect=identity;found={};display=None
        if app=="Calculator":
            for x in root.descendants(control_type="Text"):
                try:
                    if x.element_info.automation_id=="CalculatorResults" and supported_path(self.process_path(x.element_info.process_id))==app:
                        m=re.fullmatch(r"(?:Display is )?([-0-9., eE+]{1,60})",x.element_info.name)
                        if m:display=m.group(1).strip();break
                except Exception:continue
            if display is None:raise Rejected("Calculator display not safely observable")
        items=root.descendants(control_type="Button") if app=="Calculator" else root.descendants(control_type="Button")+root.descendants(control_type="Edit")+root.descendants(control_type="Document")
        for item in items:
            try:
                e=item.element_info;key=str(e.automation_id);classic=None
                if supported_path(self.process_path(e.process_id))!=("Notepad" if app=="Notepad Find" else app):continue
                if not item.is_visible() or not item.is_enabled() or e.element.CurrentIsPassword:continue
                bounds=self.rect(item)
                if not (rect[0]<=bounds[0]<bounds[2]<=rect[2] and rect[1]<=bounds[1]<bounds[3]<=rect[3]):continue
                runtime=tuple(e.runtime_id)
                if app in ("Notepad","Notepad Find") and e.control_type=="Button":
                    if not self.find_cancel(item):continue
                    item.iface_invoke;label="Cancel Notepad Find";kind="invoke";key="findCancel"
                elif app=="Calculator":
                    if key not in CALC:continue
                    # A supported InvokePattern is required.
                    item.iface_invoke
                    label=CALC[key];kind="invoke"
                else:
                    if app=="Notepad Find":continue
                    classic=self.classic_edit(item,identity)
                    if classic is None:
                        if key not in EDIT_IDS:continue
                        value=item.iface_value
                        if value.CurrentIsReadOnly or value.CurrentValue!="":continue
                    else:key="classicEdit"
                    label="Empty note editor";kind="write"
                if key in found:raise Rejected("Ambiguous duplicated control")
                found[key]={"id":key,"label":label,"kind":kind,"runtime":runtime,"bounds":bounds,"wrapper":item,"state":display,"classic":classic,"owner":identity}
            except Rejected:raise
            except Exception:continue
        if "findCancel" in found:return {"findCancel":found["findCancel"]}
        if not found:raise Rejected("No supported, enabled controls in this window")
        return found
    def inspect(self,hwnd):
        identity,root=self.window(hwnd)
        return identity,self.controls(identity,root)
    def consent(self,message):
        box=ctypes.WinDLL("user32",use_last_error=True).MessageBoxW
        box.argtypes=[wintypes.HWND,wintypes.LPCWSTR,wintypes.LPCWSTR,wintypes.UINT];box.restype=ctypes.c_int
        return box(None,message,"CORE Live · bounded window action",0x4|0x100|0x40000|0x40)==6
    def run(self,target,text,cancel):
        # Pattern-based control invocation avoids sending physical mouse/keyboard events
        # to a different window. Type-like input is exact text to an empty ValuePattern.
        w=target["wrapper"];identity=target["owner"]
        if cancel.is_set() or self.foreground()!=identity[0] or self.window(identity[0])[0]!=identity or tuple(w.element_info.runtime_id)!=target["runtime"] or self.rect(w)!=target["bounds"] or supported_path(self.process_path(w.element_info.process_id))!=("Notepad" if identity[2]=="Notepad Find" else identity[2]):raise Rejected("Native target changed")
        if cancel.is_set() or self.foreground()!=identity[0]:raise Rejected("Stopped or focus changed")
        if target["kind"]=="invoke":w.iface_invoke.Invoke()
        elif target.get("classic"):
            h=target["classic"]
            if self.classic_edit(w,identity)!=h or cancel.is_set() or self.foreground()!=identity[0]:raise Rejected("Editor target changed")
            if self.classic_message(h,0x000E)!=0:raise Rejected("Editor is no longer empty")
            buf=ctypes.create_unicode_buffer(text)
            if not self.classic_message(h,0x000C,0,ctypes.addressof(buf)):raise Rejected("Editor rejected text")
            read=ctypes.create_unicode_buffer(len(text)+4)
            self.classic_message(h,0x000D,len(read),ctypes.addressof(read))
            if read.value.replace("\r\n","\n")!=text:raise Rejected("Text verification failed")
        else:
            v=w.iface_value
            if v.CurrentIsReadOnly or v.CurrentValue!="":raise Rejected("Editor is no longer empty")
            if cancel.is_set() or self.foreground()!=identity[0]:raise Rejected("Stopped or focus changed")
            v.SetValue(text)
            if v.CurrentValue!=text:raise Rejected("Text verification failed")

def saved(controls):return {k:{a:v for a,v in x.items() if a!='wrapper'} for k,x in controls.items()}
def public(controls):return [{k:c[k] for k in ("id","label","kind")} for c in controls.values()]
def signature(controls):
    return {k:(x["runtime"],x["bounds"],x["kind"],x["state"]) for k,x in controls.items()}
def check_text(text):
    if not isinstance(text,str) or not 1<=len(text)<=500 or any(ord(c)<32 and c not in "\n" for c in text):raise Rejected("Literal text only, 1–500 characters")
    if re.search(r"(?i)\b(password|passcode|otp|secret key|credit card|cvv|bank account|api.key)\b",text):raise Rejected("Sensitive text is not supported")
    return text

class Session:
    def __init__(self,native=None,delay=5):
        self.native=native or Native();self.delay=delay;self.lock=threading.RLock();self.cancel=threading.Event();self.reset()
    def reset(self):
        self.cancel.set()
        with self.lock:
            self.identity=None;self.controls={};self.pending=None;self.history=[];self.queue=[];self.queue_signature=None;self.deadline=0
    def _active(self):
        if self.identity is None or self.cancel.is_set() or time.monotonic()>self.deadline:raise Rejected("Arm a fresh selected window")
    def _snapshot(self):
        self._active()
        current,controls=self.native.inspect(self.identity[0])
        if current!=self.identity:raise Rejected("Selected window changed; re-arm")
        return controls
    def arm(self,external=None):
        self.reset()
        with self.lock:
            self.cancel=threading.Event()
            if external is not None and external.is_set():raise Rejected("Stopped")
            if not self.native.consent("Select one installed Calculator, empty Notepad editor, or Notepad Find dialog. After Yes, focus that window within five seconds. No other application can be controlled."):raise Rejected("Declined")
            if self.cancel.wait(self.delay) or (external is not None and external.is_set()):raise Rejected("Stopped")
            h=self.native.foreground();identity,controls=self.native.inspect(h)
            if self.cancel.is_set() or self.native.foreground()!=h:raise Rejected("Focus changed; retry")
            self.identity=identity;self.controls=saved(controls);self.deadline=time.monotonic()+MAX_AGE
            return self.status()
    def status(self):
        self._active()
        return {"app":self.identity[2],"controls":public(self.controls),"history":list(self.history),"remaining":MAX_STEPS-len(self.history),"display":next(iter(self.controls.values()))["state"],"queued":len(self.queue)}
    def plan(self,brain,task,flag):
        if not isinstance(task,str) or not 1<=len(task.strip())<=400:raise Rejected("Provide a short Calculator task")
        with self.lock:
            self._active()
            self.queue=[];self.queue_signature=None
            if self.identity[2]!="Calculator":raise Rejected("Qwen planning supports Calculator only; enter explicit literal text for Notepad")
            fresh=self._snapshot();before=signature(fresh);self.controls=saved(fresh)
            answer=brain.plan_window(task,self.status(),flag)
            if flag.is_set() or self.cancel.is_set():raise Rejected("Stopped")
            if signature(self._snapshot())!=before:raise Rejected("Calculator changed while planning; retry")
            if answer=="done":return {"status":"done",**self.status()}
            return {"status":"proposal",**self.prepare(answer)}
    def expression(self,task=None):
        """Deterministic simple expression planner; every button still separately confirmed."""
        with self.lock:
            self._active()
            if self.identity[2]!="Calculator":raise Rejected("Calculator only")
            if task is not None:
                if not isinstance(task,str):raise Rejected("Enter a simple arithmetic expression")
                m=re.fullmatch(r"(?i)\s*(?:calculate\s+)?(\d{1,6}(?:\.\d{1,3})?)\s*([+*/-])\s*(\d{1,6}(?:\.\d{1,3})?)\s*",task)
                if not m:raise Rejected("Use a simple expression such as 2 + 3")
                def digits(n):return ["decimalSeparatorButton" if ch=="." else f"num{ch}Button" for ch in n]
                op={"+":"plusButton","-":"minusButton","*":"multiplyButton","/":"divideButton"}[m.group(2)]
                self.queue=["clearButton",*digits(m.group(1)),op,*digits(m.group(3)),"equalButton"]
                if len(self.queue)+len(self.history)>MAX_STEPS:self.queue=[];raise Rejected("Expression exceeds action limit")
            if not self.queue:raise Rejected("No remaining expression steps")
            fresh=self._snapshot()
            if task is None and self.queue_signature!=signature(fresh):self.queue=[];raise Rejected("Calculator changed between steps; start a new expression")
            self.queue_signature=signature(fresh)
            if any(k not in fresh for k in self.queue):self.queue=[];raise Rejected("Calculator controls unavailable")
            return {"status":"proposal","queued":len(self.queue),**self.prepare(self.queue[0],queued=True)}
    def prepare(self,control,text=None,queued=False):
        with self.lock:
            self._active()
            if not queued:self.queue=[];self.queue_signature=None
            if len(self.history)>=MAX_STEPS:raise Rejected("Session action limit")
            fresh=self._snapshot()
            if control not in fresh:raise Rejected("Target is not available")
            target=fresh[control]
            if target["kind"]=="write":check_text(text)
            elif text is not None:raise Rejected("Calculator accepts button only")
            self.controls=saved(fresh)
            tid=secrets.token_hex(16)
            self.pending=(tid,control,text,signature(fresh),time.monotonic())
            return {"proposal":tid,"target":target["label"],"kind":target["kind"],"text":text}
    def confirm(self,tid):
        with self.lock:
            self._active()
            p=self.pending;self.pending=None
            if not p or p[0]!=tid or time.monotonic()-p[4]>MAX_PROPOSAL_AGE:raise Rejected("Proposal expired or already used")
            _,control,text,old,_=p
            fresh=self._snapshot()
            if signature(fresh)!=old:raise Rejected("Controls changed; prepare again")
            target=fresh[control]
            literal="" if text is None else "\n\nExact literal text:\n"+text
            msg=f"Allow one {target['kind']} in selected {self.identity[2]}: {target['label']}?{literal}\n\nAfter Yes, refocus the selected window within five seconds. Stop or switch away to cancel."
            if not self.native.consent(msg):raise Rejected("Declined")
            if self.cancel.wait(self.delay):raise Rejected("Stopped")
            final=self._snapshot()
            if signature(final)!=old or self.native.foreground()!=self.identity[0] or self.cancel.is_set():raise Rejected("Focus or target changed; nothing executed")
            self.native.run(final[control],text,self.cancel)
            self.history.append(target["label"])
            if self.queue and self.queue[0]==control:self.queue.pop(0)
            # A write consumes the empty note; don't read or overwrite its contents.
            if target["kind"]=="write":
                self.reset()
                return {"status":"completed","detail":"Literal text inserted and verified; note session ended."}
            # UIA Invoke can return before the provider refreshes its numeric display.
            time.sleep(.25)
            if control=="findCancel":
                for _ in range(10):
                    if self.native.find_closed(self.identity):break
                    time.sleep(.1)
                else:raise Rejected("Find dialog closure not verified; check Notepad")
                self.reset();return {"status":"completed","detail":"Notepad Find Cancel button invoked; dialog closed and session ended."}
            try:
                observed=self._snapshot();self.controls=saved(observed)
                if self.queue:self.queue_signature=signature(observed)
            except Rejected:self.reset();return {"status":"completed","detail":"Button invoked; selected controls changed, re-arm."}
            return {"status":"completed",**self.status()}
