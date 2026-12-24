"""Actual registered local app launches through native overlay. Disposable CI only."""
import os,sys,subprocess,time,threading,importlib.util,tkinter as tk,shutil
from pathlib import Path
from pywinauto import Desktop
from win32com import client
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from installed_apps import Catalog,requested_name,roots,install_roots
from native_live_capture import NativeCapture
from core_live_overlay import Overlay
spec=importlib.util.spec_from_file_location("fixture",ROOT/"tests/native-live-overlay-ui.py");mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
base_dir=Path(os.environ["LOCALAPPDATA"])/"Programs"/"CORE-CI-App-Fixture"
start_dir=roots()[0]/"CORE CI App Fixture"
assert not base_dir.exists() and not start_dir.exists()
base_dir.mkdir(parents=True);start_dir.mkdir(parents=True)
shell=client.Dispatch("WScript.Shell")
def link(path,target,args=""):
    p=shell.CreateShortcut(str(path));p.TargetPath=str(target);p.Arguments=args;p.Save()
def build(name,title):
    source=base_dir/(name+".cs");exe=base_dir/(name+".exe")
    source.write_text('using System.Windows.Forms; class A { [System.STAThread] static void Main(){ MessageBox.Show("CORE harmless fixture","'+title+'"); } }')
    csc=Path(os.environ["SystemRoot"])/"Microsoft.NET"/"Framework64"/"v4.0.30319"/"csc.exe"
    subprocess.run([str(csc),"/nologo","/target:winexe","/reference:System.Windows.Forms.dll","/out:"+str(exe),str(source)],check=True)
    return exe
alpha=build("Alpha","CORE Fixture Alpha Window");beta=build("Beta","CORE Fixture Beta Window")
a=start_dir/"CORE Fixture Alpha.lnk";b=start_dir/"CORE Fixture Beta.lnk";link(a,alpha);link(b,beta)
link(start_dir/"CORE Fixture With Args.lnk",alpha,"--unsafe")
link(start_dir/"CORE Fixture Password Manager.lnk",alpha)
admin=start_dir/"CORE Fixture RunAs.lnk";link(admin,alpha)
raw=bytearray(admin.read_bytes());raw[20:24]=(int.from_bytes(raw[20:24],"little")|0x2000).to_bytes(4,"little");admin.write_bytes(raw)
(start_dir/"Other").mkdir();link(start_dir/"CORE Duplicate.lnk",alpha);link(start_dir/"Other"/"CORE Duplicate.lnk",beta)
assert requested_name("Open CORE Fixture Alpha!")=="CORE Fixture Alpha"
assert requested_name("Open C:\\temp\\anything.exe")==""
catalog=Catalog()
assert len(catalog.find("CORE Fixture Alpha"))==1
assert len(catalog.find("CORE Duplicate"))==2
assert not catalog.find("CORE Fixture With Args")
assert not catalog.find("CORE Fixture Password Manager")
assert not catalog.find("CORE Fixture RunAs")
NativeCapture.dpi_aware();capture=NativeCapture();root,monitor=mod.fixture(capture);win=tk.Toplevel(root);voice=mod.Voice();cap=mod.CountCapture(capture)
clock=[1000.0];app=Overlay(win,cap,voice,lambda:(_ for _ in ()).throw(AssertionError("No model for direct app launch")),clock=lambda:clock[0],consent=lambda monitors:monitor)
desktop=Desktop(backend="uia");opened=[]
def prompt():
    d=desktop.window(title="CORE AI Live — confirm app launch")
    mod.spin(root,lambda:d.exists(timeout=.1) and d.is_visible(),timeout=20);return d
def finish(expected):
    mod.spin(root,lambda:app.summary.get()==expected and not app.busy,timeout=15)
def speak(text):
    old=voice.final;voice.emit(text)
    mod.spin(root,lambda:app.busy or voice.final is not old,timeout=15)
try:
    root.update();app.start_button.invoke();mod.spin(root,lambda:voice.final is not None)
    speak("Open unknown fixture");finish("No unique supported Start menu app. Nothing executed.")
    speak("Open CORE Fixture With Args");finish("No unique supported Start menu app. Nothing executed.")
    speak("Open CORE Duplicate");mod.spin(root,lambda:app.app_dialog is not None)
    assert not desktop.window(title="CORE AI Live — confirm app launch").exists(timeout=.1)
    # Explicit collision UI, no default selection, cancel.
    mod.click_dialog(app.app_dialog,"Cancel");finish("Cancelled. Nothing executed.")
    speak("Open CORE Duplicate");mod.spin(root,lambda:app.app_dialog is not None)
    radios=[x for x in app.app_dialog.winfo_children() if isinstance(x,tk.Radiobutton)];assert len(radios)==2
    radios[1].invoke();mod.click_dialog(app.app_dialog,"Review selected app");d=prompt();d.child_window(title="No",control_type="Button").invoke();finish("Declined. Nothing executed.")
    speak("Open CORE Fixture Alpha");d=prompt();d.child_window(title="No",control_type="Button").invoke();finish("Declined. Nothing executed.")
    assert not desktop.window(title="CORE Fixture Alpha Window").exists(timeout=.1)
    speak("Open CORE Fixture Alpha");d=prompt();link(a,beta);d.child_window(title="Yes",control_type="Button").invoke();finish("App launch unavailable. Nothing executed.")
    assert not desktop.window(title="CORE Fixture Alpha Window").exists(timeout=.1) and not desktop.window(title="CORE Fixture Beta Window").exists(timeout=.1)
    link(a,alpha)
    print("PASS unknown/arg rejected, ambiguity choice, native No, stale registered link revalidation",flush=True)
    for label,title in [("CORE Fixture Alpha","CORE Fixture Alpha Window"),("CORE Fixture Beta","CORE Fixture Beta Window")]:
        speak("Open "+label);d=prompt();d.child_window(title="Yes",control_type="Button").invoke();finish(label+" launch requested successfully.")
        target=desktop.window(title=title);mod.spin(root,lambda:target.exists(timeout=.1) and target.is_visible(),timeout=20);opened.append(target)
        print("PASS actual non-hardcoded registered app launched:",label,flush=True)
        target.close();target.wait_not("visible",timeout=10)
    speak("Open CORE Fixture Alpha");d=prompt();app.stop_button.invoke();d.child_window(title="Yes",control_type="Button").invoke();mod.spin(root,lambda:not app.stopping)
    assert not desktop.window(title="CORE Fixture Alpha Window").exists(timeout=.2)
    app.start_button.invoke();speak("Open CORE Fixture Beta");d=prompt();clock[0]+=301;mod.spin(root,lambda:app.session is None);d.child_window(title="Yes",control_type="Button").invoke();mod.spin(root,lambda:not app.stopping)
    assert not desktop.window(title="CORE Fixture Beta Window").exists(timeout=.2) and cap.calls==0
    print("PASS Stop/timeout late Yes blocked; zero screenshots for app launches; duplicate final events routed once",flush=True)
finally:
    if app.session:app.stop()
    root.destroy()
    for w in opened:
        try:w.close()
        except Exception:pass
    shutil.rmtree(start_dir,ignore_errors=True);shutil.rmtree(base_dir,ignore_errors=True)
