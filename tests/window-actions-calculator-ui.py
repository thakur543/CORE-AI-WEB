"""Actual installed Calculator, if present on the Windows CI desktop.
Uses production UIA gates and real native prompts; no fallback to fake controls.
"""
import sys, os, subprocess, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from pywinauto import Desktop
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from window_actions import Native,Session,Rejected
from live_preview_server import make_server
from live_vision import VisionBrain,default_dir
native=Native()
exe=Path(os.environ["SystemRoot"])/"System32"/"calc.exe"
if not exe.exists():
    print("SKIPPED actual Calculator: Windows runner has no calc.exe. No native click claim.",flush=True);sys.exit(0)
proc=subprocess.Popen([str(exe)],shell=False);desktop=Desktop(backend="uia");calc=None;candidate=False
for _ in range(20):
    for w in desktop.windows():
        try:
            if native.window(w.handle)[0][2]=="Calculator":
                candidate=True
                identity,controls=native.inspect(w.handle)
                if {"num2Button","plusButton","num3Button","equalButton"}<=set(controls):
                    calc=w;break
        except Exception:pass
    if calc:break
    time.sleep(1)
if calc is None:
    print("SKIPPED actual Calculator: no supported Calculator UIA controls on Windows CI. No native click claim.",flush=True)
    if proc.poll() is None:proc.terminate()
    sys.exit(0)
print("Real Calculator window selected",calc.handle,flush=True)
brain=VisionBrain(default_dir())
server=make_server(ROOT,window_session=Session(native),vision=brain)
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
def accept_and_focus():
    dialog=desktop.window(title="CORE Live · bounded window action")
    dialog.wait("visible",timeout=20)
    dialog.child_window(title="Yes",control_type="Button").invoke()
    calc.set_focus()
    for _ in range(20):
        if native.foreground()==calc.handle:return
        time.sleep(.1)
    raise AssertionError("Cannot focus selected Calculator after approval")
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True);page=browser.new_page()
        page.goto(server.origin+"/window-actions.html")
        expect(page.locator("#state")).to_have_text("Ready. Arm one selected window.")
        page.locator("#arm").click();accept_and_focus()
        expect(page.locator("#state")).to_contain_text("Armed: Calculator",timeout=15000)
        page.locator("#task").fill("Press the digit 2")
        page.locator("#plan").click()
        expect(page.locator("#detail")).to_contain_text("invoke → 2",timeout=240000)
        page.locator("#confirm").click();accept_and_focus()
        expect(page.locator("#display")).to_contain_text("Calculator display: 2",timeout=15000)
        page.locator("#task").fill("Calculate 2 + 3")
        page.locator("#expression").click()
        for i in range(5):
            if i:page.locator("#next").click()
            expect(page.locator("#proposal")).to_be_visible()
            page.locator("#confirm").click();accept_and_focus()
            expect(page.locator("#result")).to_contain_text("Action completed",timeout=15000)
        expect(page.locator("#display")).to_contain_text("Calculator display: 5",timeout=15000)
        print("REAL Calculator 2+3=5: one actual Qwen-selected control plus five planned and individually approved UIA invocations",flush=True)
        page.locator("#stop").click();browser.close()
finally:
    server.shutdown();server.server_close();thread.join();brain.stop()
    if proc.poll() is None:proc.terminate()
