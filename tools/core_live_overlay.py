"""Compact, explicit-consent, local Windows CORE Live overlay."""
from __future__ import annotations
import ctypes,os,queue,re,threading,time,tkinter as tk
from tkinter import messagebox
from native_live_capture import NativeCapture
from native_live_voice import LocalVoice
from live_vision import VisionBrain,default_dir,validate_reply
import live_control
from installed_apps import Catalog,requested_name,norm
import native_notepad_adapter as note
import native_live_browser as web

SESSION_SECONDS=300
BG="#151515";FG="#f5f5f5";SUB="#d3d3d3";ACC="#696969"
GLASS="#303030";GLASS_EDGE="#a8a8a8";GLASS_BUTTON="#494949"
# The approved Glint vector rendered at 26px with transparent pixels.
GLINT_PNG="iVBORw0KGgoAAAANSUhEUgAAABoAAAAaCAYAAACpSkzOAAACQklEQVR42u2WPWhTURTHz0tCEpOlSJc6WxPapbhoSKRRlMTdDLpUVBx0dSmOzi4V6qrtIgYcBCc7uNjg5KCkYip9TTuY94hDm1fePR/3ujTl8Xymrf1AwQOHe4dz+N37P4dzr2WMgeOwGByT/b0gx3EKjuMUjhTkum4NABYBYNF13WtHBtJan4na78US+wlOp9OzSqnTxhiTSqVm95NrHWZ7dzqdbK/Xy2cymaWRkZGtPYNs205ns9nrInKBiDQRvW+32/PlcpnDsaurq7e11jMikhGRTWa+Oz4+/mJX0MbGxqhS6g0RjTIzBPwDAFweGxvrBSAXtdYLIhITERARICI0xuQmJibs3zbD+vr6Cd/3oyCAiOc8z3vcj11eXk5prZ+GIMDMSUSsDOy6ZDI5xcxREEBEUEpN1ev1JABAIpGYFpFcHxKKNwO7jpmrwQQiAiLaASHi12azySsrK1e01tNa618gzAxKqXcDa7S2ttYgovPbEgAi9mHPfN+fGxoa+jY8PPyAme+JSDwg187BmPnj5OTk2YE3IiI3CNkGvSyVSrds284BQIOZT0XJ1c8TkZldJwMivgpBvliWdQcAjGVZT0QkEhLwT91ud35XUD6ff46IjxBxCRHnPc+7VCwWNwEgJiKlMCQoGzP7zHyzVqvJQSaD1Wq1tpg5HaxLYGUiulGtVusHfSYMM78OF3/bvzPz1SjIH71H8Xj8PjO/Dcj2mYgeKqVylUpl4dCHaqPROAkAUCgUfhz79P7/Ofm3QT8BiqhQLDMxyHsAAAAASUVORK5CYII="

def default_brain():return VisionBrain(default_dir())

class Overlay:
    def __init__(self,root,capture=None,voice=None,brain_factory=default_brain,clock=time.monotonic,consent=None,app_catalog=None,browser_factory=web.Browser):
        self.root=root;self.capture=capture or NativeCapture();self.voice=voice or LocalVoice();self.brain_factory=brain_factory;self.clock=clock;self.consent=consent;self.app_catalog=app_catalog or Catalog()
        self.browser_factory=browser_factory;self.browser_session=None
        self.events=queue.SimpleQueue();self.brain=None;self.brain_lock=threading.Lock()
        self.session=None;self.generation=0;self.voice_generation=0;self.busy=False;self.worker=None;self.stopping=False;self.closing=False;self.action_pending=False;self.selected_note=None;self.note_session=None
        self.frame=None;self.answer=None;self.detail=None;self.type_dialog=None;self.app_dialog=None;self.last_secure=0;self.capture_count=0
        self.status=tk.StringVar(value="Ready · screen access is off");self.timer=tk.StringVar(value="05:00");self.summary=tk.StringVar(value="Start Live to choose a display.")
        root.title("CORE Live");root.configure(bg=BG);root.resizable(False,False);root.attributes("-topmost",True)
        # Tk supports whole-window transparency. Keep all consent windows
        # separate and opaque, and raise contrast throughout active capture.
        self._glass=True
        self._opacity=1.0
        self._fade=None
        root.bind("<F8>",self.toggle_glass,add="+")
        root.bind("<Enter>",lambda event:self._tint(True) if event.widget is root else None,add="+")
        root.bind("<Leave>",lambda event:self._tint(False) if event.widget is root else None,add="+")
        root.geometry(f"318x145+{max(10,root.winfo_screenwidth()-342)}+24");root.protocol("WM_DELETE_WINDOW",self.close)
        shell=tk.Frame(root,bg=GLASS,highlightthickness=1,highlightbackground=GLASS_EDGE,highlightcolor=GLASS_EDGE);shell.pack(fill="both",expand=True,padx=3,pady=3)
        top=tk.Frame(shell,bg=GLASS);top.pack(fill="x",padx=8,pady=(4,1))
        logo=tk.Canvas(top,width=32,height=32,bg=GLASS,highlightthickness=0);logo.pack(side="left",padx=(0,5));self.brand(logo)
        tk.Label(top,text="CORE Live",font=("Segoe UI",12,"bold"),bg=GLASS,fg=FG).pack(side="left")
        tk.Label(top,textvariable=self.timer,font=("Segoe UI",10,"bold"),bg=GLASS,fg="#f4f4f4").pack(side="right")
        # Keep the action row above the variable status/summary, so Stop is
        # always visible even if a device uses a larger text scale.
        row=tk.Frame(shell,bg=GLASS);row.pack(fill="x",padx=8,pady=(0,3))
        def button(text,cmd,color=GLASS_BUTTON):return tk.Button(row,text=text,command=cmd,bg=color,fg=FG,activebackground=ACC,activeforeground=FG,relief="flat",highlightthickness=1,highlightbackground=GLASS_EDGE,padx=7,pady=3,font=("Segoe UI",9,"bold"),disabledforeground="#c4c4c4")
        self.start_button=button("Start Live",self.start,"#626262");self.start_button.pack(side="left",padx=(0,3))
        self.stop_button=button("Stop",self.stop,"#4e4e4e");self.stop_button.pack(side="left",padx=(0,3))
        self.type_button=button("Type",self.type_task);self.type_button.pack(side="left",padx=(0,3))
        self.detail_button=button("Details",self.show_details);self.detail_button.pack(side="left")
        tk.Label(shell,textvariable=self.status,bg=GLASS,fg="#f4f4f4",font=("Segoe UI",9,"bold"),wraplength=286,justify="left",anchor="w").pack(fill="x",padx=8)
        tk.Label(shell,textvariable=self.summary,bg=GLASS,fg=SUB,font=("Segoe UI",9),wraplength=286,justify="left",anchor="nw").pack(fill="both",expand=True,padx=8,pady=(1,3))
        self.paint();root.after(80,self.tick)
        root.after_idle(lambda:self._tint(False))

    def toggle_glass(self,event=None):
        self._glass=not self._glass
        self._tint(False)
        return "break"

    def _tint(self,emphasis):
        if self.closing:return
        if self._fade is not None:
            self.root.after_cancel(self._fade)
            self._fade=None
        goal=1.0 if not self._glass or self.session is not None or self.action_pending else (.96 if emphasis else .83)
        def step():
            self._fade=None
            if self.closing:return
            delta=goal-self._opacity
            self._opacity=goal if goal==1.0 or abs(delta)<.006 else self._opacity+.32*delta
            try:self.root.attributes("-alpha",self._opacity)
            except tk.TclError:
                self._glass=False
                return
            if self._opacity!=goal:self._fade=self.root.after(16,step)
        step()

    @staticmethod
    def brand(c):
        # Exact selected Glint mark (no external files or image dependency).
        c.create_oval(1,1,31,31,fill="#626262",outline="#c9c9c9",width=1)
        c.create_oval(3,3,29,29,fill="#3d3d3d",outline="#838383",width=1)
        c._glint_image=tk.PhotoImage(master=c,data=GLINT_PNG,format="png")
        c.create_image(16,16,image=c._glint_image,tags=("core-live-glint",))
    def paint(self):
        active=self.session is not None
        if active and (self._opacity<1 or self._fade is not None):self._tint(True)
        self.start_button.configure(state="normal" if not active and not self.stopping and not self.closing else "disabled")
        self.stop_button.configure(state="normal" if active else "disabled")
        self.type_button.configure(state="normal" if active and not self.busy else "disabled")
        self.detail_button.configure(state="normal" if active and self.answer else "disabled")
        if active:
            remaining=max(0,int(self.session["deadline"]-self.clock()+.999))
            self.timer.set(f"{remaining//60:02d}:{remaining%60:02d}")
        elif not self.stopping:self.timer.set("05:00")
    def ask_consent(self,monitors):
        dialog=tk.Toplevel(self.root);dialog.title("Allow CORE Live");dialog.configure(bg=BG);dialog.transient(self.root);dialog.attributes("-topmost",True);dialog.resizable(False,False)
        result=[];choice=tk.IntVar(value=0)
        tk.Label(dialog,text="Allow local screen + microphone?",bg=BG,fg=FG,font=("Segoe UI",13,"bold")).pack(anchor="w",padx=18,pady=(15,5))
        tk.Label(dialog,text="Choose one full display. CORE Live sees one frame only when you finish speaking or type a task. The mic session lasts up to 5 minutes. Everything stays on this computer. Stop at any time; do not share private or password screens.",bg=BG,fg=SUB,wraplength=390,justify="left").pack(anchor="w",padx=18)
        for i,m in enumerate(monitors):
            text=f"{m.device} · {m.right-m.left} × {m.bottom-m.top}"+(" · primary" if m.primary else "")
            tk.Radiobutton(dialog,text=text,variable=choice,value=i,bg=BG,fg=FG,selectcolor="#363636",activebackground=BG,activeforeground=FG).pack(anchor="w",padx=18,pady=3)
        row=tk.Frame(dialog,bg=BG);row.pack(fill="x",padx=18,pady=14)
        def allow():result.append(monitors[choice.get()]);dialog.destroy()
        tk.Button(row,text="Allow selected screen + mic",command=allow,bg="#5a5a5a",fg=FG,relief="flat",padx=10,pady=6).pack(side="left")
        tk.Button(row,text="Cancel",command=dialog.destroy,bg="#363636",fg=FG,relief="flat",padx=10,pady=6).pack(side="right")
        dialog.protocol("WM_DELETE_WINDOW",dialog.destroy);dialog.grab_set();dialog.wait_window()
        return result[0] if result else None
    def visible(self):
        try:
            if self.root.state() not in ("normal","zoomed"):return False
            if os.name!="nt":return False
            u=ctypes.WinDLL("user32");H=ctypes.c_void_p
            u.GetAncestor.argtypes=[H,ctypes.c_uint];u.GetAncestor.restype=H
            u.IsWindowVisible.argtypes=[H];u.IsWindowVisible.restype=ctypes.c_int
            u.IsIconic.argtypes=[H];u.IsIconic.restype=ctypes.c_int
            hwnd=u.GetAncestor(self.root.winfo_id(),2)
            if not hwnd or not u.IsWindowVisible(hwnd) or u.IsIconic(hwnd):return False
            try:
                cloak=ctypes.c_uint();d=ctypes.WinDLL("dwmapi");f=d.DwmGetWindowAttribute
                f.argtypes=[H,ctypes.c_uint,ctypes.c_void_p,ctypes.c_uint];f.restype=ctypes.c_long
                if f(hwnd,14,ctypes.byref(cloak),ctypes.sizeof(cloak))==0 and cloak.value:return False
            except (OSError,AttributeError):pass
            return True
        except (tk.TclError,OSError):return False
    def start(self):
        if self.session or self.stopping or self.closing:return
        try:
            if not self.capture.secure_ok() or not self.visible():raise OSError("Normal unlocked desktop required")
            monitors=self.capture.monitors()
            if not monitors:raise OSError("No display available")
            monitor=(self.consent or self.ask_consent)(monitors)
            if monitor is None:self.status.set("Ready · permission not granted");return
            if not self.capture.secure_ok() or monitor not in self.capture.monitors():raise OSError("Selected display changed")
        except (OSError,ValueError):
            self.status.set("Screen access unavailable · unlocked desktop required");return
        self.generation+=1;self.session={"id":self.generation,"monitor":monitor,"deadline":self.clock()+SESSION_SECONDS,"cancel":threading.Event(),"launch_lock":threading.Lock()}
        self.frame=None;self.answer=None;self.busy=False;self.last_secure=self.clock()
        self.summary.set("Selected display allowed · one frame per final task.")
        self.status.set("Ready · starting local microphone");self.paint();self.listen()
    def listen(self):
        if not self.session or self.busy or self.clock()>=self.session["deadline"]:return
        sid=self.session["id"];self.voice_generation+=1;vg=self.voice_generation
        self.status.set("Screen allowed · preparing local microphone")
        def final(text):self.events.put(("final",sid,vg,text))
        def state(text):self.events.put(("voice",sid,vg,text))
        self.voice.listen(final,state)
    def task(self,text,sid=None,vg=None):
        s=self.session
        if not s or self.busy or not self.visible() or self.clock()>=s["deadline"] or (sid is not None and sid!=s["id"]) or (vg is not None and vg!=self.voice_generation):return
        text=str(text).strip()
        if not text or len(text)>500:return
        self.voice_generation+=1;self.voice.stop();self.busy=True;self.frame=None;self.answer=None
        browser_command=web.parse(text)
        if browser_command:
            self.run_browser(browser_command,s);return
        command=note.parse(text)
        if command:
            self.run_note(command,s);return
        name=requested_name(text)
        if name is not None:
            self.selected_note=None
            self.action_pending=True;self.status.set("Looking for installed app");self.summary.set("Exact Start menu name only. No screen frame needed.");self.paint()
            def discover():
                try:
                    if s["cancel"].is_set() or not self.capture.secure_ok():return
                    apps=self.app_catalog.find(name,s["cancel"])
                    if not s["cancel"].is_set():self.events.put(("apps",s["id"],0,(name,apps)))
                except Exception:
                    if not s["cancel"].is_set():
                        if norm(name)=="notepad":self.events.put(("apps",s["id"],0,(name,[])))
                        else:self.events.put(("action",s["id"],0,"App catalog unavailable. Nothing executed."))
            self.worker=threading.Thread(target=discover,daemon=True);self.worker.start();return
        self.status.set("Working · selected screen, local Qwen");self.summary.set(text[:110]);self.paint()
        def work():
            try:
                if s["cancel"].is_set() or not self.capture.secure_ok():raise OSError("Desktop inaccessible")
                frame,w,h=self.capture.capture(s["monitor"])
                if s["cancel"].is_set():return
                self.capture_count+=1
                with self.brain_lock:
                    if self.brain is None:self.brain=self.brain_factory()
                    brain=self.brain
                if s["cancel"].is_set():return
                answer=validate_reply(brain.propose(text,frame,s["cancel"]))
                if s["cancel"].is_set() or not self.capture.secure_ok():return
                self.events.put(("answer",s["id"],0,(answer,frame,w,h)))
            except Exception:
                if not s["cancel"].is_set():self.events.put(("error",s["id"],0,"Local Qwen or selected screen unavailable. No action executed."))
            finally:self.events.put(("done",s["id"],0,None))
        self.worker=threading.Thread(target=work,daemon=True);self.worker.start()
    def run_browser(self,command,s):
        self.action_pending=True;self.status.set("Dedicated browser · review");self.summary.set("Separate local browser, no extension. Stop closes it.");self.paint()
        def action():
            reply="Browser command unavailable."
            try:
                if not s["cancel"].is_set() and self.capture.secure_ok():
                    if self.browser_session is None:self.browser_session=self.browser_factory()
                    reply=self.browser_session.perform(command,s["cancel"])
            except web.Rejected as e:reply=str(e)[:180]
            except Exception:pass
            finally:
                if not s["cancel"].is_set():self.events.put(("action",s["id"],0,reply))
        self.worker=threading.Thread(target=action,daemon=True);self.worker.start()
    def app_choices(self,name,apps,s):
        if not self.session or self.session is not s or s["cancel"].is_set():return
        if not apps:
            if norm(name)=="notepad":
                # Prior explicitly reviewed Windows built-in fallback; not a discovered app.
                self.confirm_app(None,s);return
            self.events.put(("action",s["id"],0,"No unique supported Start menu app. Nothing executed."));return
        if len(apps)==1:self.confirm_app(apps[0],s);return
        d=tk.Toplevel(self.root);self.app_dialog=d;d.title("Choose installed app");d.transient(self.root);d.attributes("-topmost",True);d.configure(bg=BG)
        tk.Label(d,text="Multiple registered apps have this name. Choose the exact identity.",bg=BG,fg=FG,wraplength=580).pack(padx=12,pady=8)
        choice=tk.IntVar(value=-1)
        for i,app in enumerate(apps):
            tk.Radiobutton(d,text=app.label+"\n"+app.identity,variable=choice,value=i,bg=BG,fg=FG,selectcolor="#363636",wraplength=580,justify="left").pack(anchor="w",padx=12,pady=4)
        def done(select=False):
            i=choice.get()
            if select and not 0<=i<len(apps):return
            self.app_dialog=None;d.destroy()
            if self.session is not s or s["cancel"].is_set():return
            if select:self.confirm_app(apps[i],s)
            else:self.events.put(("action",s["id"],0,"Cancelled. Nothing executed."))
        tk.Button(d,text="Review selected app",command=lambda:done(True)).pack(pady=5)
        tk.Button(d,text="Cancel",command=done).pack(pady=5);d.protocol("WM_DELETE_WINDOW",done)
    def confirm_app(self,app,s):
        if self.session is not s or s["cancel"].is_set():return
        label=app.label if app else "Notepad (Windows built-in)"
        self.status.set("Review native app launch");self.summary.set(label+" · awaiting confirmation.")
        def action():
            reply="App launch unavailable. Nothing executed.";before=None
            try:
                if s["cancel"].is_set() or not self.capture.secure_ok() or self.clock()>=s["deadline"]:return
                if app is not None and not self.app_catalog.revalidate(app):raise ValueError("Registered app changed")
                approved=self.app_catalog.confirm(app) if app is not None else live_control.ask_launch("notepad")
                if not approved:reply="Declined. Nothing executed."
                else:
                    with s["launch_lock"]:
                        if not s["cancel"].is_set() and self.capture.secure_ok() and self.clock()<s["deadline"]:
                            before=None
                            if app is None or app.target.name.casefold()=="notepad.exe":
                                try:before=note.baseline()
                                except Exception:pass
                            if app is None:live_control.launch_builtin("notepad")
                            else:self.app_catalog.launch(app)
                            reply=label+" launch requested successfully."
                        else:reply="Stopped. Nothing executed."
                    if before is not None and not s["cancel"].is_set():
                        try:selected=note.newly_opened(before,s["cancel"])
                        except Exception:selected=None
                        if selected:self.events.put(("launched_note",s["id"],0,selected))
            except Exception:pass
            finally:
                if not s["cancel"].is_set():self.events.put(("action",s["id"],0,reply))
        self.worker=threading.Thread(target=action,daemon=True);self.worker.start()
    def run_note(self,command,s):
        selected=self.selected_note
        if not selected:
            self.events.put(("action",s["id"],0,"Open a fresh Notepad with CORE Live first. Nothing executed."));return
        self.action_pending=True;self.status.set("Review selected Notepad action");self.summary.set("Refocus the exact newly opened Notepad after native consent.");self.paint()
        def action():
            reply="Selected Notepad action unavailable. Nothing executed."
            try:
                if not s["cancel"].is_set() and self.capture.secure_ok():
                    result=note.execute(selected,command,s["cancel"],lambda session:setattr(self,"note_session",session))
                    if result.get("status")=="completed":reply=result["detail"]
            except note.Rejected as e:reply=str(e)[:180]+". Nothing further executed."
            except Exception:pass
            finally:
                if not s["cancel"].is_set():self.events.put(("action",s["id"],0,reply))
        self.worker=threading.Thread(target=action,daemon=True);self.worker.start()
    def type_task(self):
        if not self.session or self.busy or self.type_dialog:return
        self.voice.stop();self.voice_generation+=1
        d=tk.Toplevel(self.root);self.type_dialog=d;d.title("Type local task");d.transient(self.root);d.attributes("-topmost",True);d.configure(bg=BG)
        tk.Label(d,text="Open a public website, click a visible label, type into a field, or ask Qwen.",bg=BG,fg=FG).pack(padx=12,pady=8)
        field=tk.Entry(d,width=42);field.pack(padx=12,pady=8);field.focus_set()
        def done(send=False):
            text=field.get()[:500];self.type_dialog=None;d.destroy()
            if send and text.strip():self.task(text)
            else:self.listen()
        field.bind("<Return>",lambda e:done(True));d.protocol("WM_DELETE_WINDOW",done)
        tk.Button(d,text="Run task",command=lambda:done(True)).pack(pady=8)
    def show_details(self):
        if not self.answer or not self.frame or not self.session:return
        if self.detail:
            try:self.detail.destroy()
            except tk.TclError:pass
        d=tk.Toplevel(self.root);self.detail=d;d.title("CORE Live · last selected frame");d.transient(self.root);d.configure(bg=BG);d.attributes("-topmost",True)
        tk.Label(d,text=self.answer["summary"],bg=BG,fg=FG,wraplength=600,justify="left").pack(padx=10,pady=6)
        data,w,h=self.frame;img=tk.PhotoImage(data=data.split(",",1)[1],format="png");d._image=img
        canvas=tk.Canvas(d,width=w,height=h,bg=BG,highlightthickness=0);canvas.pack()
        canvas.create_image(0,0,image=img,anchor="nw")
        if self.answer["action"]=="guide":
            x=self.answer["x"]*w/1000;y=self.answer["y"]*h/1000
            canvas.create_oval(x-9,y-9,x+9,y+9,fill="#e63b48",outline="#ffffff",width=2)
        tk.Label(d,text="Still image · suggested location only, no action executed",bg=BG,fg=SUB).pack(pady=5)
        def close():self.detail=None;d.destroy()
        d.protocol("WM_DELETE_WINDOW",close)
    def stop(self,reason="Stopped · screen + microphone off"):
        old=self.session
        if not old:return
        self.session=None;self.generation+=1;self.voice_generation+=1
        with old["launch_lock"]:old["cancel"].set()
        if self.note_session:self.note_session.cancel.set()
        self.selected_note=None
        self.voice.stop();self.busy=False;self.frame=None;self.answer=None
        for attr in ("detail","type_dialog","app_dialog"):
            d=getattr(self,attr);setattr(self,attr,None)
            if d:
                try:d.destroy()
                except tk.TclError:pass
        self.status.set(reason);self.summary.set("No screen or microphone access. Choose No if native confirmation is still visible." if self.action_pending else "No screen or microphone access.");self.action_pending=False;self.timer.set("00:00")
        self.stopping=True;self.paint();self._tint(False)
        def finish():
            with self.brain_lock:brain=self.brain
            if brain is not None:
                try:brain.stop()
                except Exception:pass
            worker=self.worker
            if worker and worker.is_alive():worker.join()
            browser=self.browser_session;self.browser_session=None
            if browser is not None:
                try:browser.close()
                except Exception:pass
            with self.brain_lock:brain=self.brain
            if brain is not None:
                try:brain.stop()
                except Exception:pass
            self.events.put(("stopped",0,0,None))
        threading.Thread(target=finish,daemon=True).start()
    def close(self):
        self.closing=True
        if self.session:self.stop("Closing · screen + microphone off")
        elif not self.stopping:self.root.destroy()
    def tick(self):
        if self.closing and not self.stopping:
            try:self.root.destroy()
            except tk.TclError:pass
            return
        now=self.clock()
        if self.session:
            if now>=self.session["deadline"]:self.stop("5-minute session ended · screen + mic off")
            elif not self.visible():self.stop("Overlay hidden · screen + microphone off")
            elif now-self.last_secure>=.25:
                self.last_secure=now
                try:ok=self.capture.secure_ok()
                except Exception:ok=False
                if not ok:self.stop("Desktop locked or inaccessible · session stopped")
        while True:
            try:kind,sid,vg,data=self.events.get_nowait()
            except queue.Empty:break
            if kind=="stopped":
                self.stopping=False;self.paint();continue
            s=self.session
            if not s or s["id"]!=sid:continue
            if kind=="final":self.task(data,sid,vg)
            elif kind=="voice" and vg==self.voice_generation and not self.busy:self.status.set(data+" · screen allowed")
            elif kind=="answer":
                self.answer,frame,w,h=data;self.frame=(frame,w,h);self.summary.set(self.answer["summary"][:116])
                self.status.set("Qwen suggestion · no action executed");self.busy=False;self.paint()
                self.voice_generation+=1;tag=self.voice_generation
                self.voice.speak(self.answer["summary"],lambda:self.events.put(("spoken",sid,tag,None)))
            elif kind=="apps":self.app_choices(data[0],data[1],s)
            elif kind=="launched_note":self.selected_note=data
            elif kind=="action":
                self.action_pending=False;self.busy=False;self.status.set(data);self.summary.set(data);self.paint()
                self.voice_generation+=1;tag=self.voice_generation
                self.voice.speak(data,lambda:self.events.put(("spoken",sid,tag,None)))
            elif kind=="spoken" and vg==self.voice_generation:self.listen()
            elif kind=="error":
                self.busy=False;self.status.set(data);self.summary.set(data[:116]);self.paint();self.listen()
            elif kind=="done":pass
        self.paint()
        if self.closing and not self.stopping:self.root.destroy();return
        self.root.after(80,self.tick)

def main():
    NativeCapture.dpi_aware()
    root=tk.Tk()
    try:Overlay(root)
    except OSError:
        messagebox.showerror("CORE Live","This native overlay requires Windows and an unlocked desktop.")
        root.destroy();return 1
    root.mainloop();return 0
if __name__=="__main__":raise SystemExit(main())
