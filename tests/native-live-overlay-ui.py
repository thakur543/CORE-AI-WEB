"""Actual Windows Tk/GDI overlay UI; synthetic display, mock speech/model."""
import ctypes,sys,threading,time,tkinter as tk,base64,struct,zlib
from ctypes import wintypes as W
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from native_live_capture import NativeCapture
from core_live_overlay import Overlay,SESSION_SECONDS

class CountCapture:
    def __init__(self,base):self.base=base;self.ok=True;self.calls=0
    def secure_ok(self):return self.ok and self.base.secure_ok()
    def monitors(self):return self.base.monitors()
    def sample(self,monitor,rectangle):return self.base.sample(monitor,rectangle)
    def capture(self,monitor):
        self.calls+=1;frame,w,h=self.base.capture(monitor)
        raw=base64.b64decode(frame.split(",",1)[1]);i=8;parts=[]
        while i+12<=len(raw):
            n=struct.unpack(">I",raw[i:i+4])[0];kind=raw[i+4:i+8]
            if kind==b"IDAT":parts.append(raw[i+8:i+8+n])
            i+=12+n
        pixels=zlib.decompress(b"".join(parts));x,y=int(w*.15),int(h*.34);stride=1+w*3
        color=pixels[y*stride+1+x*3:y*stride+4+x*3]
        print("CAPTURE actual decoded pixel",list(color),flush=True)
        assert len(color)==3 and color[2]>color[0]+80 and color[2]>color[1]+40,color
        return frame,w,h
class Voice:
    def __init__(self):self.final=None;self.stops=0
    def listen(self,final,status):self.final=final;status("Listening · mock local microphone")
    def stop_listening(self):self.stops+=1
    def stop(self):self.stops+=1
    def speak(self,text,done):done()
    def emit(self,text):
        f=self.final;f(text);f(text)
class Brain:
    def __init__(self):self.enter=threading.Event();self.stopped=0;self.calls=0
    def answer_text(self,task,flag,context=None):
        assert task=="Why is ice less dense than water?"
        assert len(context)==4 and context[-1]==("calculate 72 divided by 8","9") and context[-2][1]=="35"
        return "Ice has an open crystal lattice."
    def propose(self,task,frame,flag):
        self.calls+=1;self.enter.set();flag.wait(8)
        return {"action":"guide","summary":"Blue Open","x":250,"y":350}
    def stop(self):self.stopped+=1

def spin(root,predicate,timeout=10):
    until=time.monotonic()+timeout
    while time.monotonic()<until:
        root.update()
        if predicate():return
        time.sleep(.02)
    raise AssertionError("UI predicate timed out")
def fixture(base):
    root=tk.Tk();root.title("Synthetic CORE display")
    m=base.monitors()[0];w,h=m.right-m.left,m.bottom-m.top
    root.overrideredirect(True);root.geometry(f"{w}x{h}{m.left:+d}{m.top:+d}")
    c=tk.Canvas(root,bg="#f4f5fa",highlightthickness=0);c.pack(fill="both",expand=True)
    c.create_rectangle(w*.09,h*.30,w*.42,h*.47,fill="#1979d8",outline="#1979d8")
    c.create_text(w*.255,h*.385,text="Open",font=("Segoe UI",28,"bold"),fill="white")
    c.create_rectangle(w*.60,h*.60,w*.90,h*.77,fill="#d92c4a",outline="#d92c4a")
    c.create_text(w*.75,h*.685,text="Cancel",font=("Segoe UI",28,"bold"),fill="white")
    root.update();return root,m
def click_dialog(root,label):
    # Simulates the user's explicit native dialog selection, not a production bypass.
    def visit(parent):
        for x in parent.winfo_children():
            try:
                if isinstance(x,tk.Button) and x.cget("text")==label:x.invoke();return True
            except tk.TclError:pass
            if visit(x):return True
        return False
    if not visit(root):raise AssertionError("Native consent button not found: "+label)
def main():
    NativeCapture.dpi_aware();base=NativeCapture();assert base.secure_ok(),"Runner not on unlocked default desktop"
    root,monitor=fixture(base);win=tk.Toplevel(root);voice=Voice();brain=Brain();cap=CountCapture(base);clock=[1000.0]
    app=Overlay(win,cap,voice,lambda:brain,clock=lambda:clock[0])
    try:
        root.update();assert win.winfo_width()<=318 and win.winfo_height()<=145
        app.toggle_glass()
        assert float(win.attributes("-alpha"))>=.99
        app.toggle_glass()
        assert .80<=float(win.attributes("-alpha"))<.99
        def descendants(widget):
            for child in widget.winfo_children():
                yield child
                yield from descendants(child)
        brand=[c for c in descendants(win) if isinstance(c,tk.Canvas) and c.find_withtag("core-live-glint")]
        assert len(brand)==1 and brand[0]._glint_image.width()==26 and brand[0]._glint_image.height()==26
        for button in (app.start_button,app.stop_button,app.type_button,app.detail_button):
            assert button.winfo_ismapped() and button.winfo_width()>20 and button.winfo_height()>20
            assert button.winfo_rootx()+button.winfo_width()<=win.winfo_rootx()+win.winfo_width()
            assert button.winfo_rooty()+button.winfo_height()<=win.winfo_rooty()+win.winfo_height()
        u=ctypes.WinDLL("user32")
        u.GetAncestor.argtypes=[ctypes.c_void_p,ctypes.c_uint];u.GetAncestor.restype=ctypes.c_void_p
        hwnd=u.GetAncestor(win.winfo_id(),2)
        get=getattr(u,"GetWindowLongPtrW",u.GetWindowLongW);get.argtypes=[ctypes.c_void_p,ctypes.c_int];get.restype=ctypes.c_ssize_t
        assert get(hwnd,-20)&8,"Native window not actually topmost"
        root.lift();root.update();assert get(hwnd,-20)&8
        u.GetWindowRect.argtypes=[ctypes.c_void_p,ctypes.POINTER(W.RECT)];u.GetWindowRect.restype=W.BOOL
        u.WindowFromPoint.argtypes=[W.POINT];u.WindowFromPoint.restype=ctypes.c_void_p
        rect=W.RECT();assert u.GetWindowRect(hwnd,ctypes.byref(rect))
        found=u.WindowFromPoint(W.POINT(rect.left+40,rect.top+45));assert u.GetAncestor(found,2)==hwnd,"Overlay not visible above another native window"
        assert cap.calls==0 and voice.final is None
        print("PASS actual native Windows topmost overlay, no capture/mic before consent",flush=True)
        root.after(200,lambda:click_dialog(win,"Cancel"));app.start_button.invoke();assert app.session is None and cap.calls==0
        root.after(200,lambda:click_dialog(win,"Allow selected screen + mic"));app.start_button.invoke()
        assert app.session and app.session["deadline"]-clock[0]==SESSION_SECONDS==300
        spin(root,lambda:voice.final is not None);assert cap.calls==0
        for words,result in (("what time is it in Tokyo","Tokyo"),("what is 18 percent of 250","45"),
                ("calculate twenty seven plus eight","35"),("calculate 72 divided by 8","9"),
                ("Why is ice less dense than water?","lattice"),("repeat that","lattice"),
                ("what does ngl mean","not gonna lie"),("use it in a sentence","Ngl"),
                ("im so boredd rn","riddle"),("I have a chemistry exam","chemistry"),("yes please","practice")):
            old=voice.final;voice.emit(words)
            spin(root,lambda:voice.final is not old and result in app.summary.get())
            assert not app.frame and not app.type_dialog and cap.calls==0 and brain.calls==0
        assert len(app.text_history)==6
        voice.emit("clear live memory")
        spin(root,lambda:not app.text_history and app.text_turn is None)
        assert app.previous is None and not app.visual_history
        print("PASS native spoken local answers, follow-up and repeat with display permission but zero frames",flush=True)
        clock[0]+=299;root.update();assert app.session
        clock[0]+=1;spin(root,lambda:app.session is None and not app.stopping)
        assert cap.calls==0 and app.frame is None and voice.stops
        print("PASS actual consent cancel/allow, exact 300-second deadline and timed-out mic/screen stop",flush=True)
        class SlowAnswer:
            def __init__(self):self.enter=threading.Event()
            def answer_text(self,prompt,cancel,context=None):
                self.enter.set()
                cancel.wait(8)
                return "obsolete result"
            def stop(self):pass
        delayed=SlowAnswer();app.brain=delayed
        root.after(200,lambda:click_dialog(win,"Allow selected screen + mic"));app.start_button.invoke()
        for correction,result in [("actually what is 16 plus 29","45"),("wait","cancelled"),("instead click Next","cancelled")]:
            delayed.enter.clear()
            voice.emit("Explain a lunar eclipse")
            spin(root,delayed.enter.is_set)
            old=voice.final
            voice.emit(correction)
            spin(root,lambda:not app.busy and result in app.summary.get() and voice.final is not old)
            assert app.read_job is None and app.text_turn[1]=="45" and cap.calls==0
            assert app.browser_session is None and not app.action_pending and not app.type_dialog
        delayed.enter.clear()
        voice.emit("Why is the sky blue?")
        spin(root,delayed.enter.is_set)
        voice.emit("stop")
        spin(root,lambda:not app.session and not app.stopping)
        assert app.read_job is None and not app.text_history and cap.calls==0
        print("PASS in-flight local inference cancellation, text revision, no action escalation and voice Stop",flush=True)
        app.brain=brain
        root.after(200,lambda:click_dialog(win,"Allow selected screen + mic"));app.start_button.invoke()
        voice.emit("Find blue Open")
        spin(root,brain.enter.is_set);assert cap.calls==1 and brain.calls==1
        app.stop_button.invoke();assert app.session is None and app.frame is None
        spin(root,lambda:not app.stopping);assert brain.stopped
        print("PASS actual display capture once per duplicate final, immediate Stop clears/cancels pending local model",flush=True)
        root.after(200,lambda:click_dialog(win,"Allow selected screen + mic"));app.start_button.invoke()
        cap.ok=False;clock[0]+=.5
        spin(root,lambda:app.session is None and not app.stopping)
        assert cap.calls==1
        print("PASS lock/inaccessible-desktop signal stops session before any new capture (simulated lock)",flush=True)
        cap.ok=True;root.after(200,lambda:click_dialog(win,"Allow selected screen + mic"));app.start_button.invoke()
        win.iconify();spin(root,lambda:app.session is None and not app.stopping)
        assert cap.calls==1
        print("PASS actual minimized/hidden overlay stops screen and mic session",flush=True)
        win.deiconify()
        spin(root,app.visible)
        root.after(200,lambda:click_dialog(win,"Mic + typing only"));app.start_button.invoke()
        assert not app.allow_screen and not app.auto_click
        original=(app.mic_button,app.stop_button,win.winfo_width(),win.winfo_height())
        root.lift();root.focus_force();root.update()
        spin(root,lambda:app.visible() and app.stop_button.winfo_viewable())
        assert get(hwnd,-20)&8 and app.session
        assert original==(app.mic_button,app.stop_button,win.winfo_width(),win.winfo_height())
        voice.emit("what is 34 times 3")
        spin(root,lambda:app.summary.get()=="102")
        assert not app.type_dialog and cap.calls==1
        app.stop_button.invoke();spin(root,lambda:not app.stopping)
        assert app.text_turn is None and app.session is None
        print("PASS one unchanged topmost microphone bar across focus changes, no capture",flush=True)
        root.after(200,lambda:click_dialog(win,"Screen + typing only"));app.start_button.invoke()
        assert app.muted and app.session and app.allow_screen
        class LocalGuide:
            def propose(self,question,frame,cancel,context=None):
                return dict(action="guide",x=210,y=350,summary="Open button")
            def stop(self):pass
        app.brain=LocalGuide()
        app.toggle_follow()
        assert app.type_dialog and cap.calls==1
        click_dialog(app.type_dialog,"Allow Follow")
        spin(root,lambda:app.answer is not None,timeout=15)
        assert app.following and app.answer["summary"]=="Open button" and cap.calls>=2
        app.toggle_follow()
        spin(root,lambda:not app.following)
        assert app.frame is None and app.answer is None and app.previous
        app.stop()
        spin(root,lambda:not app.stopping)
        assert app.previous is None
        print("PASS typed screen-only mode, opt-in Follow on real display, Pause, Stop clears context",flush=True)
        root.after(200,lambda:click_dialog(win,"Allow selected screen + mic"));app.start_button.invoke()
        voice.emit("Follow my screen")
        spin(root,lambda:app.following is not None and app.follow_mic)
        assert app.type_dialog is None
        spin(root,lambda:app.answer is not None,timeout=15)
        old_job=app.following
        voice.emit("Actually, compare the two visible panels")
        spin(root,lambda:app.following is not None and app.following is not old_job and app.follow_mic,timeout=15)
        assert old_job.is_set() and app.visual_prompt=="compare the two visible panels"
        assert not app.type_dialog and not app.action_pending and app.previous
        print("PASS Follow revised a visual question directly and retired the previous job",flush=True)
        voice.emit("Open Notepad")
        spin(root,lambda:app.type_dialog is not None)
        assert not app.action_pending and app.visual_prompt=="Open Notepad" and not app.following
        assert not any(isinstance(x,tk.Entry) for x in app.type_dialog.winfo_children())
        click_dialog(app.type_dialog,"Edit question")
        mod_entry=next(x for x in app.type_dialog.winfo_children() if isinstance(x,tk.Entry))
        assert mod_entry.get()=="Open Notepad"
        app.stop();spin(root,lambda:not app.stopping)
        print("PASS Follow voice correction returned for review without dispatching an app command",flush=True)
        root.after(200,lambda:click_dialog(win,"Screen + typing only"));app.start_button.invoke()
        before=cap.calls
        app.type_task();click_dialog(app.type_dialog,"Mark screen · take one still")
        spin(root,lambda:app.detail and app.detail.winfo_viewable())
        panel=app.detail;editor=panel._marks
        assert cap.calls==before+1 and app.muted
        for name in ("Arrow","Box","Pen","Circle","Note"):
            editor.tool.set(name)
            if name=="Note":editor.note.insert(0,"Open here")
            editor.canvas.event_generate("<ButtonPress-1>",x=35,y=45)
            editor.canvas.event_generate("<B1-Motion>",x=120,y=100)
            editor.canvas.event_generate("<ButtonRelease-1>",x=160,y=150)
            root.update()
        assert len(editor.history)==5 and len(editor.canvas.find_withtag("user"))==6
        editor.undo();assert len(editor.history)==4
        click_dialog(panel,"Show on display · 5 s");root.update()
        assert app.marker and app.marker.winfo_viewable() and not app.detail
        assert cap.calls==before+1 and not app.action_pending
        app.stop();spin(root,lambda:not app.stopping)
        assert not app.marker and not app.frame
        print("PASS still markup, four shapes, note, undo, projected marks, no new capture, Stop clears",flush=True)
    finally:
        if app.session:app.stop()
        root.destroy()
if __name__=="__main__":main()
