"""Real Windows native consent and fixed Notepad launch through auto spoken route."""
import sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from pywinauto import Desktop
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from live_preview_server import make_server
from window_actions import Native
server=make_server(ROOT,allow=True)
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
desktop=Desktop(backend='uia');native=Native()
def notes():
    found={}
    for w in desktop.windows():
        try:
            if native.window(w.handle)[0][2]=='Notepad':found[w.handle]=w
        except Exception:pass
    return found
def native_consent(label):
    dialog=desktop.window(title="CORE AI Live — confirm action")
    dialog.wait("visible",timeout=20)
    dialog.child_window(title=label,control_type="Button").invoke()

baseline=set(notes());opened={}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True)
        page=browser.new_page(viewport={"width":1280,"height":800})
        page.add_init_script("""window.captures=0; window.recognizers=0; window.mockTracks=[];window.rec=null;
Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:async()=>{window.captures++;const c=document.createElement('canvas');c.width=120;c.height=80;c.getContext('2d').fillRect(0,0,120,80);const s=c.captureStream(4);window.mockTracks=s.getTracks();return s;}});
window.SpeechRecognition=class{static async available(o){if(o.processLocally!==true)throw Error('remote denied');return 'available';}constructor(){this.processLocally=false;}start(){if(!this.processLocally)throw Error('remote denied');window.recognizers++;window.rec=this;}abort(){if(window.rec===this)window.rec=null;}};
window.mockSpeech=(text)=>{const r=window.rec;const item=(t,final)=>Object.assign([{transcript:t}],{isFinal:final});r.onresult({resultIndex:0,results:[item(text.split(' ')[0],false)]});r.onresult({resultIndex:0,results:[item(text,false)]});r.onresult({resultIndex:0,results:[item(text,true)]});r.onresult({resultIndex:0,results:[item(text,true)]});r.onend();};
Object.defineProperty(window,'speechSynthesis',{value:{cancel(){},getVoices(){return [{localService:true,lang:navigator.language||'en-IN'}];},speak(u){window.spoken=u.text;setTimeout(()=>u.onend(),0);}}});window.SpeechSynthesisUtterance=class{constructor(t){this.text=t;}};""")
        page.goto(server.origin+"/live-control.html")
        expect(page.locator("#deviceState")).to_contain_text("Windows local controls available",timeout=10000)
        page.locator("#share").click()
        expect(page.locator("#sessionState")).to_contain_text("Listening",timeout=10000)
        page.evaluate("()=>window.mockSpeech('Open Notepad')")
        expect(page.locator("#proposal")).to_be_visible()
        assert set(notes())==baseline
        page.wait_for_timeout(1100)
        page.locator("#confirm").click()
        native_consent("No")
        expect(page.locator("#result")).to_contain_text("Declined")
        assert set(notes())==baseline
        print("Real native consent No: no Notepad launch",flush=True)
        expect(page.locator("#sessionState")).to_contain_text("Listening",timeout=10000)
        page.evaluate("()=>window.mockSpeech('Open Notepad')")
        expect(page.locator("#proposal")).to_be_visible()
        page.wait_for_timeout(1100)
        page.locator("#confirm").click()
        native_consent("Yes")
        expect(page.locator("#result")).to_contain_text("requested successfully")
        for _ in range(25):
            opened={h:w for h,w in notes().items() if h not in baseline}
            if opened:break
            time.sleep(.5)
        assert opened,"Approved actual Notepad not found"
        print("Real native approval Yes: known literal speech -> single supported proposal -> actual Notepad",flush=True)
        page.locator("#stop").click()
        assert page.locator("#screen").is_hidden()
        assert page.evaluate("()=>window.mockTracks.every(t=>t.readyState==='ended')&&!window.rec")
        browser.close()
finally:
    server.shutdown();server.server_close();thread.join()
    for w in opened.values():
        try:w.close()
        except Exception:pass
