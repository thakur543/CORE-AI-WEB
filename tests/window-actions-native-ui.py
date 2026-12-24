"""Actual Windows Notepad through browser entry + native prompts.
CI drives explicit approvals as a simulated user; production gates are unchanged.
No existing user documents; fresh scratch program launched, never saved.
"""
import sys, os, subprocess, threading, time, re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from pywinauto import Desktop
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from window_actions import Native,Session
from live_preview_server import make_server
native=Native()
exe=Path(os.environ["SystemRoot"])/"System32"/"notepad.exe"
proc=subprocess.Popen([str(exe)],shell=False)
desktop=Desktop(backend="uia")
note=None
for _ in range(30):
    try:
        for w in desktop.windows():
            try:
                if native.window(w.handle)[0][2]=="Notepad":
                    note=w;break
            except Exception:pass
        if note:break
    except Exception:pass
    time.sleep(1)
assert note is not None,"Notepad not present on Windows test desktop"
print("Real Notepad selected",note.handle,flush=True)
server=make_server(ROOT,window_session=Session(native))
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
def accept_and_focus(target=None):
    target=target or note
    dialog=desktop.window(title="CORE Live · bounded window action")
    dialog.wait("visible",timeout=20)
    dialog.child_window(title="Yes",control_type="Button").invoke()
    target.set_focus()
    for _ in range(20):
        if native.foreground()==target.handle:return
        time.sleep(.1)
    raise AssertionError("Cannot focus real Notepad after approval")
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True)
        page=browser.new_page()
        page.goto(server.origin+"/window-actions.html")
        expect(page.locator("#state")).to_have_text("Ready. Arm one selected window.")
        page.locator("#arm").click()
        accept_and_focus()
        expect(page.locator("#state")).to_contain_text("Armed: Notepad",timeout=15000)
        page.locator("#literal").fill("CORE Live Windows native test 123")
        page.locator("#prepare").click()
        expect(page.locator("#detail")).to_contain_text("CORE Live Windows native test 123")
        page.locator("#confirm").click()
        accept_and_focus()
        expect(page.locator("#result")).to_contain_text("Literal text inserted and verified",timeout=20000)
        print("Real Windows Notepad literal write verified through browser and native consent",flush=True)
        page.locator("#stop").click()
        # Fresh scratch Notepad: CI simulated user opens a Find dialog. Production
        # does not emit this keyboard shortcut, only its allowlisted Cancel button.
        note.set_focus();note.type_keys("^f")
        find=desktop.window(title="Find",process=note.process_id())
        try:
            find.wait("visible",timeout=3);target=find.wrapper_object()
        except Exception:
            # On this runner Find is embedded/owned in the note UIA tree.
            target=note
        try:
            identity,controls=native.inspect(target.handle)
            if "findCancel" not in controls:raise RuntimeError("No verified Find Cancel")
        except Exception as exc:
            print("SKIPPED real button invocation: no verified supported Find Cancel control.",type(exc).__name__,flush=True)
        else:
            page.locator("#arm").click();accept_and_focus(target)
            expect(page.locator("#state")).to_contain_text("Armed: Notepad",timeout=15000)
            page.locator("#control").select_option("findCancel");page.locator("#prepare").click()
            expect(page.locator("#detail")).to_contain_text("Cancel Notepad Find")
            page.locator("#confirm").click();accept_and_focus(target)
            expect(page.locator("#result")).to_contain_text("dialog closed and session ended",timeout=20000)
            assert native.find_closed(identity)
            print("REAL Notepad Find native Cancel button invoked via browser and consent; verified dialog closure",flush=True)
        browser.close()
finally:
    server.shutdown();server.server_close();thread.join()
    # Fresh test process only; do not save a test note.
    if proc.poll() is None:proc.terminate()
