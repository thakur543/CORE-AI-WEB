"""Actual installed Windows Chrome, native permission and tab verification.
CI launches an isolated standard-user browser rather than weakening target elevation guard.
If Windows CI cannot expose a standard user browser on its input desktop, record failure.
"""
import ctypes, os, pathlib, subprocess, sys, threading, time, secrets, concurrent.futures, http.server
from ctypes import wintypes
from pywinauto import Desktop
ROOT=pathlib.Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from browser_actions import BrowserNative,BrowserSession,Rejected,browser_path
class SI(ctypes.Structure):
    _fields_=[("cb",wintypes.DWORD),("reserved",wintypes.LPWSTR),("desktop",wintypes.LPWSTR),("title",wintypes.LPWSTR),("x",wintypes.DWORD),("y",wintypes.DWORD),("xs",wintypes.DWORD),("ys",wintypes.DWORD),("xc",wintypes.DWORD),("yc",wintypes.DWORD),("fill",wintypes.DWORD),("flags",wintypes.DWORD),("show",wintypes.WORD),("reserved2len",wintypes.WORD),("reserved2",ctypes.POINTER(ctypes.c_byte)),("stdin",wintypes.HANDLE),("stdout",wintypes.HANDLE),("stderr",wintypes.HANDLE)]
class PI(ctypes.Structure):
    _fields_=[("proc",wintypes.HANDLE),("thread",wintypes.HANDLE),("pid",wintypes.DWORD),("tid",wintypes.DWORD)]
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200);self.send_header("Content-Type","text/html");self.end_headers();self.wfile.write(b"<!doctype html><title>CORE native tab fixture</title><h1>Harmless local tab test</h1>")
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
exe=next((p for b in [os.environ.get("ProgramFiles"),os.environ.get("ProgramFiles(x86)")] if b for p in [pathlib.Path(b)/"Google/Chrome/Application/chrome.exe",pathlib.Path(b)/"Microsoft/Edge/Application/msedge.exe"] if p.is_file()),None)
assert exe,"Installed Chrome/Edge unavailable"
native=BrowserNative();desktop=Desktop(backend="uia")
user="corelive"+secrets.token_hex(4);password="A2!"+secrets.token_urlsafe(20)
pi=PI();created=False
def spawn():
    global created
    # Ephemeral CI runner account; never run on user computer. Standard Users only.
    subprocess.run(["net","user",user,password,"/add"],check=True,capture_output=True)
    created=True
    fn=ctypes.WinDLL("advapi32",use_last_error=True).CreateProcessWithLogonW
    fn.argtypes=[wintypes.LPCWSTR,wintypes.LPCWSTR,wintypes.LPCWSTR,wintypes.DWORD,wintypes.LPCWSTR,wintypes.LPWSTR,wintypes.DWORD,wintypes.LPVOID,wintypes.LPCWSTR,ctypes.POINTER(SI),ctypes.POINTER(PI)]
    fn.restype=wintypes.BOOL
    si=SI();si.cb=ctypes.sizeof(si);si.desktop="winsta0\\default"
    args=ctypes.create_unicode_buffer(subprocess.list2cmdline([str(exe),"--no-first-run","--no-default-browser-check","--disable-default-apps","--new-window",url]))
    if not fn(user,".",password,1,str(exe),args,0,None,str(exe.parent),ctypes.byref(si),ctypes.byref(pi)):raise ctypes.WinError(ctypes.get_last_error())
def find_window():
    last="No fixture window"
    for _ in range(40):
        for win in desktop.windows():
            try:
                if "CORE native tab fixture" not in win.window_text():continue
                ident,state=native.inspect(win.handle)
                if ident[1]!=pi.pid:continue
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
    if pi.pid:
        subprocess.run(["taskkill","/PID",str(pi.pid),"/T","/F"],capture_output=True)
    k=ctypes.WinDLL("kernel32")
    if pi.proc:k.CloseHandle(pi.proc)
    if pi.thread:k.CloseHandle(pi.thread)
    if created:subprocess.run(["net","user",user,"/delete"],capture_output=True)
    server.shutdown()
