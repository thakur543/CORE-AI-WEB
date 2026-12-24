"""Actual native Windows fixed Notepad action through floating overlay voice UI.
Real native consent and launch; synthetic final speech, no arbitrary commands."""
import sys,time,tkinter as tk,importlib.util
from pathlib import Path
from pywinauto import Desktop
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from native_live_capture import NativeCapture
from core_live_overlay import Overlay
import live_control
from window_actions import Native
spec=importlib.util.spec_from_file_location("fixture",ROOT/"tests/native-live-overlay-ui.py");mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
class NoCatalog:
    def find(self,name,cancel):return []
NativeCapture.dpi_aware();base=NativeCapture();root,monitor=mod.fixture(base);win=tk.Toplevel(root);cap=mod.CountCapture(base);voice=mod.Voice()
app=Overlay(win,cap,voice,lambda:(_ for _ in ()).throw(AssertionError("Qwen should not run for fixed launch")),consent=lambda monitors:monitor,app_catalog=NoCatalog())
desktop=Desktop(backend="uia");native=Native();calls=[];real_launch=live_control.launch_builtin
def launch(cmd):calls.append(cmd);return real_launch(cmd)
live_control.launch_builtin=launch
def notes():
    found={}
    for w in desktop.windows():
        try:
            if native.window(w.handle)[0][2]=="Notepad":found[w.handle]=w
        except Exception:pass
    return found
baseline=set(notes());opened={}
def dialog():
    d=desktop.window(title="CORE AI Live — confirm action")
    mod.spin(root,lambda:d.exists(timeout=.1) and d.is_visible(),timeout=20)
    return d
try:
    root.update();app.start_button.invoke();mod.spin(root,lambda:voice.final is not None)
    voice.emit("Open Notepad");d=dialog();assert cap.calls==0 and not calls
    d.child_window(title="No",control_type="Button").invoke()
    mod.spin(root,lambda:app.summary.get()=="Declined. Nothing executed.")
    assert not calls and set(notes())==baseline
    print("PASS native floating overlay final voice -> actual native No -> no launch/frame",flush=True)
    voice.emit("Open Notepad");d=dialog();d.child_window(title="Yes",control_type="Button").invoke()
    mod.spin(root,lambda:app.summary.get()=="Notepad (Windows built-in) launch requested successfully.")
    for _ in range(30):
        opened={h:w for h,w in notes().items() if h not in baseline}
        if opened:break
        root.update();time.sleep(.5)
    assert opened and calls==["notepad"] and cap.calls==0,(opened,calls)
    print("PASS native floating overlay final voice -> real native Yes -> actual Notepad window, one fixed launch",flush=True)
    assert app.selected_note is not None,"Fresh Notepad identity not observed"
    target=next(iter(opened.values()))
    voice.emit("Write Hello from CORE Live")
    bounded=desktop.window(title="CORE Live · bounded window action")
    mod.spin(root,lambda:bounded.exists(timeout=.1) and bounded.is_visible(),timeout=20)
    bounded.child_window(title="Yes",control_type="Button").invoke();target.set_focus()
    bounded.wait_not("visible",timeout=3)
    mod.spin(root,lambda:bounded.exists(timeout=.1) and bounded.is_visible(),timeout=20)
    bounded.child_window(title="Yes",control_type="Button").invoke();target.set_focus()
    mod.spin(root,lambda:app.summary.get()=="Literal text inserted and verified; note session ended.",timeout=20)
    print("PASS freshly opened Notepad -> final literal write -> two real native approvals/refocus -> actual verified text",flush=True)
    # CI itself opens Find on its fresh scratch note; production never sends Ctrl+F.
    target.set_focus();target.type_keys("^f")
    find=desktop.window(title="Find",process=target.process_id())
    try:
        find.wait("visible",timeout=3);find_target=find.wrapper_object()
    except Exception:find_target=target
    identity,controls=native.inspect(find_target.handle)
    assert "findCancel" in controls,"Actual supported Find Cancel unavailable"
    voice.emit("Cancel Find")
    mod.spin(root,lambda:bounded.exists(timeout=.1) and bounded.is_visible(),timeout=20)
    bounded.child_window(title="Yes",control_type="Button").invoke();find_target.set_focus()
    bounded.wait_not("visible",timeout=3)
    mod.spin(root,lambda:bounded.exists(timeout=.1) and bounded.is_visible(),timeout=20)
    bounded.child_window(title="Yes",control_type="Button").invoke();find_target.set_focus()
    mod.spin(root,lambda:app.summary.get()=="Notepad Find Cancel button invoked; dialog closed and session ended.",timeout=20)
    assert native.find_closed(identity)
    print("PASS freshly opened Notepad -> actual Find Cancel native invocation and verified closure",flush=True)


    voice.emit("Open Notepad");d=dialog();app.stop_button.invoke()
    assert app.session is None
    d.child_window(title="Yes",control_type="Button").invoke()
    mod.spin(root,lambda:not app.stopping)
    assert calls==["notepad"] and cap.calls==0
    print("PASS Stop before late native Yes prevented second launch",flush=True)
finally:
    if app.session:app.stop()
    live_control.launch_builtin=real_launch
    root.destroy()
    for w in opened.values():
        try:w.close()
        except Exception:pass
