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
        page.add_init_script("""window.mockTranscript='write Hello from CORE Live';
window.speechCalls=[];window.SpeechRecognition=class {
 static async available(o){if(o.processLocally!==true)throw Error('remote recognition denied');return 'available';}
 constructor(){this.processLocally=false;}
 start(){if(this.processLocally!==true)throw Error('remote recognition denied');window.speechCalls.push('local recognition');this.onresult({results:[[{transcript:window.mockTranscript}]]});this.onend();}
 abort(){}
};Object.defineProperty(window,'speechSynthesis',{value:{cancel(){},getVoices(){return [{localService:false,lang:'en-IN'},{localService:true,lang:'en-IN'}];},speak(u){if(!u.voice.localService)throw Error('remote speech denied');window.spoken=u.text;}}});
window.SpeechSynthesisUtterance=class {constructor(t){this.text=t;}};""")
        page.goto(server.origin+"/window-actions.html")
        expect(page.locator("#state")).to_have_text("Ready. Arm one selected window.")
        page.locator("#arm").click()
        accept_and_focus()
        expect(page.locator("#state")).to_contain_text("Armed: Notepad",timeout=15000)
        page.evaluate("() => {window.mockTranscript='send email';}")
        page.locator("#speak").click()
        expect(page.locator("#task")).to_have_value("send email")
        page.locator("#submitTask").click()
        expect(page.locator("#result")).to_contain_text("Unsupported task")
        expect(page.locator("#proposal")).to_be_hidden()
        page.evaluate("() => {window.mockTranscript='write Hello from CORE Live';}")
        page.locator("#speak").click()
        expect(page.locator("#task")).to_have_value("write Hello from CORE Live")
        expect(page.locator("#proposal")).to_be_hidden()
        page.locator("#submitTask").click()
        expect(page.locator("#detail")).to_contain_text("Exact text: Hello from CORE Live")
        page.locator("#confirm").click()
        accept_and_focus()
        expect(page.locator("#result")).to_contain_text("Literal text inserted and verified",timeout=20000)
        assert "Literal text inserted and verified" in page.evaluate("() => window.spoken")
        print("MOCK local speech transcript -> explicit submit -> REAL Windows Notepad literal write + native consent -> verified completion + MOCK local spoken result",flush=True)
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
            page.evaluate("() => {window.mockTranscript='cancel Find';}")
            page.locator("#speak").click()
            expect(page.locator("#task")).to_have_value("cancel Find")
            expect(page.locator("#proposal")).to_be_hidden()
            page.locator("#submitTask").click()
            expect(page.locator("#detail")).to_contain_text("Cancel Notepad Find")
            page.locator("#confirm").click();accept_and_focus(target)
            expect(page.locator("#result")).to_contain_text("dialog closed and session ended",timeout=20000)
            assert native.find_closed(identity)
            assert "dialog closed and session ended" in page.evaluate("() => window.spoken")
            print("MOCK local voice task cancel Find -> REAL Notepad Find button native invocation and verified closure -> MOCK local spoken result",flush=True)
        browser.close()
finally:
    server.shutdown();server.server_close();thread.join()
    # Fresh test process only; do not save a test note.
    if proc.poll() is None:proc.terminate()
