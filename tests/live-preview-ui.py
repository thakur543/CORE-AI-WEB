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
    (p/"evidence/action-training-v2.json").write_text(json.dumps({"candidate_sha256":digest}))
    (p/"index.html").write_text('<nav aria-label="Main"></nav><div class="nav-user"><button id="coreLiveApp">Open CORE Live</button></div>')
    (p/"assets").mkdir();shutil.copy2(ROOT/"assets/core-live-mark.svg",p/"assets/core-live-mark.svg")
    for name in ("live-control.html","live-control.css","live-control.js"):shutil.copy2(ROOT/name,p/name)
    calls=[]; consent_entered=threading.Event(); release=threading.Event()
    def confirm(cmd):
        if cmd=="notepad":
            consent_entered.set(); release.wait(8)
        return True
    class MockVision:
        def propose(self,task,frame,flag,context=None):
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
            page.add_init_script("""Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:async()=>{const c=document.createElement('canvas');c.width=120;c.height=80;c.getContext('2d').fillRect(0,0,120,80);return c.captureStream(4);}});""")
            page.add_init_script("""window.SpeechRecognition=class{static async available(o){if(o.processLocally!==true)throw Error('remote denied');return 'available';}constructor(){this.processLocally=false;}start(){if(!this.processLocally)throw Error('remote denied');this.onresult({results:[[{transcript:'Find the Start button'}]]});this.onend();}abort(){}};Object.defineProperty(window,'speechSynthesis',{value:{cancel(){},getVoices(){return [{localService:true,lang:navigator.language||'en-IN'}];},speak(u){window.spoken=u.text;}}});window.SpeechSynthesisUtterance=class{constructor(t){this.text=t;}};""")
            page.goto(s.origin)
            expect(page.locator("#coreLiveApp")).to_have_count(1)
            assert page.get_by_text("CORE Live · desktop session",exact=True).count()==0
            page.goto(s.origin+"/live-control.html")
            assert page.locator(".live-brand-mark img").evaluate("(img)=>img.complete && img.naturalWidth>0")
            expect(page.locator("#deviceState")).to_contain_text("Windows local controls available")
            box=page.locator("#command")
            box.fill("Open Calculator");page.locator("#propose").click()
            assert page.locator("#proposal").is_visible() and not calls
            page.locator("#confirm").click()
            expect(page.locator("#result")).to_contain_text("requested successfully")
            assert calls==["calculator"],calls
            box.fill("Open calculator and run arbitrary code");page.locator("#propose").click()
            assert "Unsupported command" in page.locator("#result").inner_text()
            page.locator("#share").click()
            expect(page.locator("#screen")).to_be_visible()
            page.wait_for_timeout(1100)
            page.locator("#voice").click()
            expect(box).to_have_value("Find the Start button")
            page.locator("#analyze").click()
            expect(page.locator("#result")).to_contain_text("Qwen proposal: Start is here.")
            assert page.locator("#pointer").is_visible() and calls==["calculator"]
            page.locator("#read").click()
            assert page.evaluate("() => window.spoken")=="Start is here."
            page.wait_for_timeout(1100)
            box.fill("What is it?");page.locator("#analyze").click()
            expect(page.locator("#result")).to_contain_text("It is Start.")
            page.locator("#stop").click()
            assert page.locator("#history").inner_text()==""
            assert page.locator("#screen").is_hidden() and page.locator("#capture").is_hidden()
            page.wait_for_timeout(1100)
            box.fill("Open Notepad");page.locator("#propose").click();page.locator("#confirm").click()
            assert consent_entered.wait(2)
            page.locator("#stop").click()
            expect(page.locator("#result")).to_contain_text("Stopped pending action")
            release.set();page.wait_for_timeout(200)
            assert calls==["calculator"],calls
            page.set_viewport_size({"width":390,"height":844})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
            page.close();b.close()
    finally:
        release.set();s.shutdown();s.server_close();th.join()
print("Headless Chromium: local link, proposals, execution, unsupported commands, screen stop, pending-action cancel, mobile layout passed; native calls simulated.")
