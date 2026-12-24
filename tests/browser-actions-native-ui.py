"""Actual installed Windows Chrome, native permission and tab verification.
The production standard-user/elevation guard is unchanged. Runner failure
to provide such a browser is a blocker, not a skipped safety check.
"""
import os, pathlib, subprocess, sys, threading, time, tempfile, concurrent.futures, http.server
from pywinauto import Desktop
ROOT=pathlib.Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from browser_actions import BrowserNative,BrowserSession,Rejected,browser_path
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200);self.send_header("Content-Type","text/html");self.end_headers();self.wfile.write(b"<!doctype html><title>CORE native tab fixture</title><h1>Harmless local tab test</h1>")
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
exe=next((p for b in [os.environ.get("ProgramFiles"),os.environ.get("ProgramFiles(x86)")] if b for p in [pathlib.Path(b)/"Google/Chrome/Application/chrome.exe",pathlib.Path(b)/"Microsoft/Edge/Application/msedge.exe"] if p.is_file()),None)
assert exe,"Installed Chrome/Edge unavailable"
native=BrowserNative();desktop=Desktop(backend="uia")
profile=tempfile.TemporaryDirectory(prefix="core-live-browser-fixture-")
proc=None
def spawn():
    global proc
    # Fresh profile, no existing user browser/work. Production inspects the actual
    # resulting browser token; never assume it is standard user.
    proc=subprocess.Popen([str(exe),"--user-data-dir="+profile.name,"--no-first-run","--no-default-browser-check","--disable-default-apps","--new-window",url],shell=False)
def find_window():
    last="No fixture window"
    for _ in range(40):
        for win in desktop.windows():
            try:
                if "CORE native tab fixture" not in win.window_text():continue
                ident,state=native.inspect(win.handle)
                if ident[1]!=proc.pid:continue
                return win,ident,state
            except Exception as e:last=str(e)
        time.sleep(.5)
    raise AssertionError("Standard-user browser could not be armed: "+last)
def click_yes_and_focus(win,yes=True):
    d=desktop.window(title="CORE Live · bounded window action")
    d.wait("visible",timeout=15)
    d.child_window(title="Yes" if yes else "No",control_type="Button").invoke()
    if yes:
        win.set_focus()
        for _ in range(30):
            if native.foreground()==win.handle:return
            time.sleep(.1)
        raise AssertionError("Could not focus exact selected browser")
try:
    spawn();win,ident,state=find_window()
    print("PASS real installed browser is standard user, native tab strip and selection observable",flush=True)
    session=BrowserSession(native,delay=4)
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        future=pool.submit(session.arm);click_yes_and_focus(win);assert future.result(timeout=20)["status"]=="armed"
        # Native reject is actual No dialog, no action.
        p=session.prepare("open new tab");f=pool.submit(session.confirm,p["proposal"]);click_yes_and_focus(win,False)
        try:f.result(timeout=20);raise AssertionError("Decline unexpectedly executed")
        except Rejected:pass
        assert native.inspect(win.handle)[1]==state
        for task in ("open new tab","next tab","previous tab","close tab"):
            p=session.prepare(task);f=pool.submit(session.confirm,p["proposal"]);click_yes_and_focus(win)
            result=f.result(timeout=25);assert result["status"]=="completed";print("PASS real Windows",result["detail"],flush=True)
        session.reset()
        try:session.prepare("open new tab");raise AssertionError("Stopped session accepted action")
        except Rejected:pass
        print("PASS native consent decline and Stop",flush=True)
finally:
    if proc is not None:
        subprocess.run(["taskkill","/PID",str(proc.pid),"/T","/F"],capture_output=True)
    profile.cleanup()
    server.shutdown()
