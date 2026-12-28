"""Mock final voice drives real locally controlled installed Chrome + visible DOM/actions.
No live website request, credentials, profile or extension. Native Yes/No dialogs are genuine.
"""
import sys,time,tkinter as tk,importlib.util, threading
from pathlib import Path
from pywinauto import Desktop
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from native_live_capture import NativeCapture
from core_live_overlay import Overlay
from native_live_browser import Browser,parse,url_candidate,public_url,consent
spec=importlib.util.spec_from_file_location("fixture",ROOT/"tests/native-live-overlay-ui.py");mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
BODY="""<!doctype html><title>CORE browser fixture</title><button type=button onclick="document.getElementById('result').textContent='Expanded';this.setAttribute('aria-expanded','true')" aria-expanded=false>Explore Colors</button><button type=button onclick="document.getElementById('result').textContent='Details revealed'">Details</button><div id=result>Waiting</div><label for=notes>Scratch Notes</label><textarea id=notes autocomplete=off></textarea><button type=button>Delete account</button><button hidden type=button>Hidden</button><button id=stale type=button>Stale target</button><div style="height:4000px"></div>"""
class FixtureBrowser(Browser):
    def __init__(self):
        self.data=[];super().__init__(approve=self.review,validator=lambda url:url.startswith("https://example.com/"),dependency=lambda a,c:True)
    def review(self,message):
        if message.startswith('Click Stale target'):
            self.page.locator('#stale').evaluate("e=>{const copy=e.cloneNode(true);e.replaceWith(copy)}")
        return consent(message)
    def start(self,c):
        fresh=self.context is None;super().start(c)
        if fresh:self.context.route("https://example.com/**",lambda route:route.fulfill(status=200,content_type="text/html",body=BODY))
    def action(self,cmd,c):
        result=super().action(cmd,c)
        self.data.append((cmd[0],len(self.context.pages),self.page.url,self.page.locator("#result").inner_text() if self.page.url.startswith("https://example.com/") else "",self.page.locator("#notes").input_value() if self.page.url.startswith("https://example.com/") else ""))
        return result
for value in ("http://127.0.0.1","https://a.local","https://x:y@example.com","file:///x","https://192.168.0.1","example.com and github.com"):
    assert url_candidate(value) is None,value
assert parse("Open YouTube")[1]=="https://www.youtube.com/"
assert parse("Open example.com")[1]=="https://example.com"
NativeCapture.dpi_aware();base=NativeCapture();root,monitor=mod.fixture(base);win=tk.Toplevel(root);voice=mod.Voice();cap=mod.CountCapture(base)
holder=[]
def factory():b=FixtureBrowser();holder.append(b);return b
app=Overlay(win,cap,voice,lambda:(_ for _ in ()).throw(AssertionError("Browser command shouldn't use Qwen")),consent=lambda m:monitor,browser_factory=factory)
desktop=Desktop(backend="uia")
def confirm(yes=True):
    d=desktop.window(title="CORE Live · dedicated browser")
    mod.spin(root,lambda:d.exists(timeout=.1) and d.is_visible(),timeout=25)
    d.child_window(title="Yes" if yes else "No",control_type="Button").invoke()
def task(text,result,review=False,yes=True):
    mod.spin(root,lambda:voice.final is not None and not app.busy)
    turn=voice.final
    voice.emit(text)
    if review:confirm(yes)
    mod.spin(root,lambda:voice.final is not turn and result in app.summary.get() and not app.busy,timeout=40)
try:
    root.update();app.start_button.invoke()
    task("Open https://example.com/","Opened example.com",True)
    b=holder[0];assert b.data[-1][1:]==(1,"https://example.com/","Waiting","")
    task("Highlight Explore Colors","Highlighted the visible control",True)
    assert b.data[-1][3]=="Waiting"
    voice.emit("Scroll down then scroll to top")
    mod.spin(root,lambda:app.step_window is not None)
    assert app.chain_index==0 and b.data[-1][0]=="highlight"
    mod.click_dialog(app.step_window,"Run this step");confirm()
    mod.spin(root,lambda:app.step_window is not None and app.chain_index==1)
    assert b.data[-1][0]=="scroll"
    mod.click_dialog(app.step_window,"Run this step");confirm()
    mod.spin(root,lambda:app.summary.get()=="Verified all 2 steps.")
    print("PASS real highlight, two-step reviewed plan and checked Chrome scroll positions",flush=True)
    task("Click Explore Colors","Declined",True,False)
    assert b.data[-1][3]=="Waiting"
    task("Click Explore Colors","visible page change observed",True)
    assert b.data[-1][3]=="Expanded"
    # Explicit session opt-in, then a final voice turn with no per-click dialog.
    b.auto_click=True
    task("Click on the Details button","visible page change observed")
    assert b.data[-1][3]=="Details revealed"
    print("PASS visible animated direct click on an opted-in navigation button",flush=True)
    task("Type Hello CORE into Scratch Notes","Literal text inserted and verified",True)
    assert b.data[-1][4]=="Hello CORE"
    task("Click Delete account","Sensitive or unsupported target")
    task("Click Hidden","unique visible accessible target")
    task("Click Stale target","Control changed",True)
    task("Open new tab","New dedicated browser tab opened");assert b.data[-1][1]==2
    task("Previous tab","Selected previous tab");assert b.data[-1][2]=="https://example.com/"
    task("Next tab","Selected next tab");assert b.data[-1][2]=="about:blank"
    task("Close tab","Selected tab closed and verified",True);assert b.data[-1][1]==1
    assert cap.calls==0
    print("PASS real dedicated Chrome/Edge open, semantic click, literal field entry, next/previous/new/close, decline, hidden/sensitive refusal; mock final speech via actual overlay",flush=True)
    app.stop_button.invoke();mod.spin(root,lambda:not app.stopping);assert b.closed.is_set() and not b.worker.is_alive()
    print("PASS Stop closes only owned isolated browser session",flush=True)
    app.start_button.invoke();task("Open browser","New dedicated browser tab opened",True)
    b2=holder[-1];app.session["deadline"]=app.clock()-1;mod.spin(root,lambda:not app.stopping and app.session is None)
    assert b2.closed.is_set() and not b2.worker.is_alive()
    print("PASS 5-minute expiry closes dedicated browser without background control",flush=True)
finally:
    if app.session:app.stop()
    root.destroy()
