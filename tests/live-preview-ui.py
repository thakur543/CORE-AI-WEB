"""Headless real Chromium UI; model pin fixture, native actions and screen picker mocked."""
import hashlib,json,os,shutil,tempfile,threading,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
from live_preview_server import make_server
with tempfile.TemporaryDirectory() as d:
    p=Path(d);(p/"evidence").mkdir()
    raw=b"UI test fixture";digest=hashlib.sha256(raw).hexdigest()
    (p/"core-lm.json").write_bytes(raw);(p/"engine.js").write_text("const checkpoint='"+digest+"'")
    prior=hashlib.sha256(b"earlier action model fixture").hexdigest()
    (p/"evidence/action-training-v2.json").write_text(json.dumps({"candidate_sha256":prior}))
    (p/"evidence/active-model.json").write_text(json.dumps({"base_sha256":prior,"candidate_sha256":digest}))
    (p/"index.html").write_text('<nav aria-label="Main"></nav><div class="nav-user"><button id="coreLiveApp">Open CORE Live</button></div>')
    (p/"assets").mkdir();shutil.copy2(ROOT/"assets/core-live-mark.svg",p/"assets/core-live-mark.svg")
    for name in ("live-control.html","live-control.css","live-control.js"):shutil.copy2(ROOT/name,p/name)
    calls=[]; tasks=[]; consent_entered=threading.Event(); release=threading.Event()
    def confirm(cmd):
        if cmd=="notepad":
            consent_entered.set(); release.wait(8)
        return True
    class MockVision:
        def propose(self,task,frame,flag,context=None):
            tasks.append(task)
            if task=='Check the view':
                return {'action':'notepad','summary':'Check the heading.','x':None,'y':None}
            if task=='What is it?':
                assert context=={'task':'Find the Start button','answer':'Start is here.'} and frame.startswith('data:image/png;base64,')
                return {'action':'none','summary':'It is Start.','x':None,'y':None}
            assert task=="Find the Start button" and frame.startswith("data:image/png;base64,")
            return {"action":"guide","summary":"Start is here.","x":250,"y":750}
        def stop(self):pass
    s=make_server(p,port=39329,allow=True,available=True,consent=confirm,launch=calls.append,vision=MockVision())
    th=threading.Thread(target=s.serve_forever,daemon=True);th.start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),headless=True,args=["--no-sandbox"])
            page=b.new_page(viewport={"width":1280,"height":800})
            page.add_init_script("""window.captures=0; window.recognizers=0; window.mockTracks=[];window.rec=null;
Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:async()=>{window.captures++;const c=document.createElement('canvas');c.width=120;c.height=80;window.demoCanvas=c;c.getContext('2d').fillRect(0,0,120,80);const s=c.captureStream(4);window.mockTracks=s.getTracks();return s;}});
window.SpeechRecognition=class{static async available(o){if(o.processLocally!==true)throw Error('remote denied');return 'available';}constructor(){this.processLocally=false;}start(){if(!this.processLocally)throw Error('remote denied');window.recognizers++;window.rec=this;}abort(){if(window.rec===this)window.rec=null;}};
window.mockSpeech=(text)=>{const r=window.rec;const item=(t,final)=>Object.assign([{transcript:t}],{isFinal:final});r.onresult({resultIndex:0,results:[item(text.split(' ')[0],false)]});r.onresult({resultIndex:0,results:[item(text,false)]});r.onresult({resultIndex:0,results:[item(text,true)]});r.onresult({resultIndex:0,results:[item(text,true)]});r.onend();};
Object.defineProperty(window,'speechSynthesis',{value:{cancel(){},getVoices(){return [{localService:true,lang:navigator.language||'en-IN'}];},speak(u){window.spoken=u.text;setTimeout(()=>u.onend(),0);}}});window.SpeechSynthesisUtterance=class{constructor(t){this.text=t;}};""")
            page.goto(s.origin)
            expect(page.locator("#coreLiveApp")).to_have_count(1)
            page.goto(s.origin+"/live-control.html")
            assert page.locator(".live-brand-mark img").get_attribute("src")=="./assets/core-live-mark.svg?v=glint2"
            assert page.locator(".live-brand-mark img").evaluate("(img)=>img.complete && img.naturalWidth>0")
            expect(page.locator("#deviceState")).to_contain_text("Windows local controls available")
            assert page.evaluate("()=>window.captures===0&&window.recognizers===0")
            assert not page.locator("#details").evaluate("(e)=>e.open")
            page.locator("#share").click()
            expect(page.locator("#sessionState")).to_contain_text("Listening",timeout=10000)
            assert page.evaluate("()=>window.captures===1&&window.recognizers===1")
            page.evaluate("()=>window.mockSpeech('Find the Start button')")
            expect(page.locator("#result")).to_contain_text("Qwen: Start is here.")
            assert tasks==["Find the Start button"] and calls==[],(tasks,calls)
            assert not page.locator("#details").evaluate("(e)=>e.open")
            page.locator("#details summary").click()
            assert page.locator("#pointer").is_visible()
            expect(page.locator("#sessionState")).to_contain_text("Listening")
            assert page.evaluate("()=>window.spoken")=="Start is here."
            page.locator("#details summary").click()
            page.wait_for_timeout(1100)
            page.evaluate("()=>window.mockSpeech('What is it?')")
            expect(page.locator("#result")).to_contain_text("It is Start.")
            assert tasks==["Find the Start button","What is it?"],tasks
            expect(page.locator("#sessionState")).to_contain_text("Listening")
            page.evaluate("()=>window.mockSpeech('Open Calculator')")
            expect(page.locator("#proposal")).to_be_visible()
            assert not calls
            page.wait_for_timeout(1100)
            page.locator("#confirm").click()
            expect(page.locator("#result")).to_contain_text("requested successfully")
            assert calls==["calculator"],calls
            expect(page.locator("#sessionState")).to_contain_text("Listening")
            page.evaluate("()=>window.mockSpeech('Open Notepad')")
            expect(page.locator("#proposal")).to_be_visible()
            page.wait_for_timeout(1100)
            page.locator("#confirm").click()
            assert consent_entered.wait(2)
            page.locator("#stop").click()
            expect(page.locator("#result")).to_contain_text("Stopped pending action")
            release.set();page.wait_for_timeout(500)
            assert calls==["calculator"],calls
            assert page.locator("#history").inner_text()==""
            assert page.locator("#screen").is_hidden() and page.locator("#capture").is_hidden()
            assert page.evaluate("()=>window.mockTracks.every(t=>t.readyState==='ended')&&!window.rec")
            expect(page.locator("#share")).to_be_enabled()
            page.locator("#share").click()
            expect(page.locator("#sessionState")).to_contain_text("Listening")
            page.locator("#command").fill("Check the view")
            page.locator("#followScreen").click()
            expect(page.locator("#followState")).to_contain_text("1 reading",timeout=10000)
            page.wait_for_timeout(3000)
            assert tasks.count("Check the view")==1
            page.evaluate("()=>{const c=demoCanvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,120,80);}")
            expect(page.locator("#followState")).to_contain_text("2 readings",timeout=10000)
            assert tasks.count("Check the view")==2
            expect(page.locator("#proposal")).to_be_hidden()
            assert calls==["calculator"]
            page.keyboard.press("Escape")
            expect(page.locator("#guideControls")).to_be_hidden()
            assert page.evaluate("()=>window.mockTracks.every(t=>t.readyState==='ended')&&!window.rec")
            print("PASS changed frames only, vision suggestion cannot initiate a desktop action and Escape releases capture")
            page.set_viewport_size({"width":390,"height":844})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
            page.close();b.close()
    finally:
        release.set();s.shutdown();s.server_close();th.join()
print("Actual Chromium: explicit Start screen picker, local recognition, interim/repeated final dedup, automatic screen/Qwen route once, collapsed details, reply, follow-up, reviewed action, pending cancel and mobile layout passed. Synthetic screen/speech and native calls mocked.")
