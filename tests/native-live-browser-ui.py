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
assert parse("tap on the Next page button please.")==("click","Next page",None)
for name in ("Next page","More","Details","Zoom in","Help","Contents"):
    for template in ("press the button labeled {}","click the button that says {}",
                     "tap the icon called {}","tap on the button named {}",
                     "press the tab marked “{}”.",'click the link for "{}"',"tap this button named {}",
                     "click on the one called {}","go ahead and click on {}","click on the button with the text {}"):
        assert parse(template.format(name))==("click",name,None)
assert parse("click the button named that") is None
assert parse("Details pe click karo")==("click","Details",None)
assert parse("Details पर क्लिक करो")==("click","Details",None)
assert parse("Details పై క్లిక్ చేయండి")==("click","Details",None)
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
    task("Click Details","Voice clicks")
    assert not holder and not app.foreground_click
    # Native Win32 controls on the real desktop. The voice adapter intentionally
    # replays each final utterance to catch duplicate invocations.
    import win32api as api, win32con as con, win32gui as gui
    hits=[]
    def handler(wnd,msg,wp,lp):
        if msg==con.WM_COMMAND and lp:
            hits.append(wp & 65535)
            return 0
        return gui.DefWindowProc(wnd,msg,wp,lp)
    wc=gui.WNDCLASS();wc.hInstance=api.GetModuleHandle(None)
    wc.lpszClassName="CoreNavigationFixture";wc.lpfnWndProc=handler
    gui.RegisterClass(wc)
    testwin=gui.CreateWindow(wc.lpszClassName,"Navigation fixture",con.WS_OVERLAPPEDWINDOW|con.WS_VISIBLE,
                             monitor.left+80,monitor.top+260,440,230,0,0,wc.hInstance,None)
    def button(n):
        return gui.CreateWindow("Button","Details",con.WS_CHILD|con.WS_VISIBLE|con.BS_PUSHBUTTON,
                                18,20+55*n,160,45,testwin,110+n,wc.hInstance,None)
    try:
        first=button(0)
        gui.SetForegroundWindow(testwin)
        mod.spin(root,lambda:gui.GetForegroundWindow()==testwin)
        app.foreground_click=True
        task("Click Delete account","Manual review")
        second=button(1)
        task("Tap Details","one visible")
        gui.DestroyWindow(second)
        assert not hits and not holder
        api.SetCursorPos((monitor.left+50,monitor.top+190))
        task("Please click on the button that says Details.","Click dispatched")
        mod.spin(root,lambda:hits==[110])
        x,y=api.GetCursorPos()
        left,top,right,bottom=gui.GetWindowRect(first)
        assert left<=x<right and top<=y<bottom
        # Simulate takeover while the pointer is moving.
        app.speed="Quiet"
        start=(monitor.left+40,monitor.top+100)
        api.SetCursorPos(start)
        voice.emit("click details")
        mod.spin(root,lambda:api.GetCursorPos()!=start)
        api.SetCursorPos((monitor.left+30,monitor.top+140))
        mod.spin(root,lambda:not app.busy and 'interrupted' in app.summary.get())
        assert hits==[110] and not holder and not cap.calls
        print("PASS real foreground UIA, cursor, one replay-safe click, duplicate, takeover and sensitive refusal",flush=True)
        second=button(1)
        gui.SetWindowText(second,"Zoom in")
        class Rank:
            def suggest_navigation(self,question,names,cancel):
                assert names==["details","zoom in"],names
                return "zoom in"
            def stop(self):pass
        app.brain=Rank()
        task("Which button makes the writing bigger?", "Suggested button")
        assert app.suggestion.name=="zoom in" and hits==[110]
        gui.MoveWindow(second,32,75,160,45,True)
        task("click that","changed")
        assert hits==[110] and not app.suggestion
        task("Click that","Ask which button first")
        task("Find the button to enlarge this", "Suggested button")
        task("Click that", "Click dispatched")
        mod.spin(root,lambda:hits==[110,111])
        assert not cap.calls and not app.suggestion and not holder
        task("Which button would approve a payment?", "No clear navigation")
        assert not app.suggestion and hits==[110,111]
        print("PASS actual Windows UIA suggestion, separate confirmation, stale rejection and no screenshot",flush=True)
    except Exception:
        print("Foreground status",app.summary.get(),hits,flush=True)
        raise
    finally:
        gui.DestroyWindow(testwin)
    app.stop();mod.spin(root,lambda:not app.stopping)
    assert not app.foreground_click
    app.start_button.invoke()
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
