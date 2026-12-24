"""Actual native WinForms fixture, selected dynamically through browser.
CI user drives real native approval dialogs; production guards not disabled.
"""
import os,sys,subprocess,tempfile,threading,time,ctypes
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from pywinauto import Desktop
import win32api,win32process,win32security
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from app_discovery import DiscoverNative,Discovery,Rejected
from live_preview_server import make_server
from live_vision import VisionBrain,default_dir
native=DiscoverNative();desktop=Desktop(backend="uia")
def low_fixture(exe):
    # The runner may be elevated. Launch only our synthetic fixture with a
    # genuinely restricted medium-integrity token. Never disable the guard.
    t=win32security.OpenProcessToken(win32api.GetCurrentProcess(),0x000F01FF)
    try:
        admins=win32security.ConvertStringSidToSid("S-1-5-32-544")
        world=win32security.ConvertStringSidToSid("S-1-1-0")
        user,_=win32security.GetTokenInformation(t,win32security.TokenUser)
        restricted=win32security.CreateRestrictedToken(t,1,[(admins,0)],None,[(world,0),(user,0)])
        try:
            medium=win32security.ConvertStringSidToSid("S-1-16-8192")
            win32security.SetTokenInformation(restricted,win32security.TokenIntegrityLevel,(medium,0x20))
            h,th,pid,tid=win32process.CreateProcessAsUser(restricted,str(exe),None,None,None,False,0,None,str(exe.parent),win32process.STARTUPINFO())
            th.Close();return h,pid
        finally:restricted.Close()
    finally:t.Close()
with tempfile.TemporaryDirectory() as d:
    exe=Path(d)/"CoreDiscoveryFixture.exe"
    csc=Path(os.environ["SystemRoot"])/"Microsoft.NET"/"Framework64"/"v4.0.30319"/"csc.exe"
    subprocess.run([str(csc),"/nologo","/target:winexe","/r:System.Windows.Forms.dll","/r:System.Drawing.dll",f"/out:{exe}",str(ROOT/"tests/app-discovery-fixture.cs")],check=True)
    proc=subprocess.Popen([str(exe)],shell=False);handle=None;pid=proc.pid
    try:
        time.sleep(1)
        try:native.process_identity(pid)
        except Rejected as exc:
            if "Elevated" not in str(exc):raise
            proc.terminate();proc.wait(timeout=5);handle,pid=low_fixture(exe)
            native.process_identity(pid)
            print("CI fixture launched with real restricted medium token; production elevation guard retained.",flush=True)
        win=desktop.window(title="CORE Discovery Test Fixture",process=pid)
        win.wait("visible",timeout=20);target=win.wrapper_object()
        identity,inventory=native.inspect(target.handle,"diagnostic-only")
        print("Native fixture discovery:",[(x["label"],x["type"],x["verb"]) for x in inventory.values()],flush=True)
        labels={x["label"]:x for x in inventory.values()}
        assert labels["Color options"]["verb"]=="expand" and labels["Layout choice"]["verb"]=="expand",labels.keys()
        assert "Send message" not in labels and "Password" not in labels
        brain=VisionBrain(default_dir())
        server=make_server(ROOT,vision=brain,discovery_session=Discovery(native))
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        def yes_focus():
            dialog=desktop.window(title="CORE Live · bounded window action")
            dialog.wait("visible",timeout=20);dialog.child_window(title="Yes",control_type="Button").invoke()
            target.set_focus()
            for _ in range(20):
                if native.foreground()==target.handle:return
                time.sleep(.1)
            raise AssertionError("Cannot focus synthetic native fixture")
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(headless=True)
                page=browser.new_page()
                page.goto(server.origin+"/live-control.html")
                expect(page.locator("#appDiscoveryLink")).to_be_visible()
                page.locator("#appDiscoveryLink a").click()
                expect(page.locator("#state")).to_contain_text("Ready.")
                page.locator("#arm").click();yes_focus()
                expect(page.locator("#state")).to_contain_text("Selected: CoreDiscoveryFixture.exe",timeout=15000)
                expect(page.locator("#catalog")).to_contain_text("Color options")
                expect(page.locator("#catalog")).not_to_contain_text("Password")
                expect(page.locator("#catalog")).not_to_contain_text("Send message")
                page.locator("#task").fill("Which control opens the color options?")
                page.locator("#guide").click()
                expect(page.locator("#result")).to_contain_text("Read-only guidance",timeout=240000)
                expect(page.locator("#guidance")).not_to_be_empty()
                print("Real Qwen selected-app guidance:",page.locator("#guidance").inner_text(),flush=True)
                for label in ("expand Color options","collapse Color options","expand Layout choice"):
                    page.locator("#control").select_option(label=label);page.locator("#prepare").click()
                    expect(page.locator("#detail")).to_contain_text(label.split(" ",1)[1])
                    page.locator("#confirm").click();yes_focus()
                    expect(page.locator("#result")).to_contain_text("Dropdown state change verified",timeout=20000)
                print("REAL dynamic selected-app fixture: Color options expanded/collapsed and Layout choice expanded through actual browser + native consent; state verified.",flush=True)
                page.locator("#stop").click();browser.close()
        finally:
            server.shutdown();server.server_close();thread.join();brain.stop()
    finally:
        if proc.poll() is None:proc.terminate()
        if handle:
            try:win32api.TerminateProcess(handle,0)
            except Exception:pass
            handle.Close()
