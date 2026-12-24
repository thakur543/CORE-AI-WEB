"""Real installed Qwen and auto final-only speech browser path.
Synthetic screen and microphone events only; no physical mic or private screen."""
import sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
from live_preview_server import make_server
from live_vision import VisionBrain,default_dir
class AuditBrain(VisionBrain):
    def propose(self,*args,**kwargs):
        try:return super().propose(*args,**kwargs)
        except Exception as exc:
            print("Real Qwen test-only diagnostic:",type(exc).__name__,str(exc)[:300],flush=True)
            raise
model=AuditBrain(default_dir())
server=make_server(ROOT,allow=True,vision=model)
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True)
        page=browser.new_page(viewport={"width":1280,"height":800})
        page.add_init_script("""window.captures=0; window.recognizers=0; window.mockTracks=[];window.rec=null;
Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:async()=>{window.captures++;const c=document.createElement('canvas');c.width=720;c.height=480;const d=c.getContext('2d');d.fillStyle='#f4f5fa';d.fillRect(0,0,720,480);d.fillStyle='#1979d8';d.fillRect(65,145,235,80);d.fillStyle='#d92c4a';d.fillRect(435,290,215,80);d.font='36px sans-serif';d.fillStyle='white';d.fillText('Open',135,195);d.fillText('Cancel',485,340);const s=c.captureStream(4);window.mockTracks=s.getTracks();return s;}});
window.SpeechRecognition=class{static async available(o){if(o.processLocally!==true)throw Error('remote denied');return 'available';}constructor(){this.processLocally=false;}start(){if(!this.processLocally)throw Error('remote denied');window.recognizers++;window.rec=this;}abort(){if(window.rec===this)window.rec=null;}};
window.mockSpeech=(text)=>{const r=window.rec;const item=(t,final)=>Object.assign([{transcript:t}],{isFinal:final});r.onresult({resultIndex:0,results:[item(text.split(' ')[0],false)]});r.onresult({resultIndex:0,results:[item(text,false)]});r.onresult({resultIndex:0,results:[item(text,true)]});r.onresult({resultIndex:0,results:[item(text,true)]});r.onend();};
Object.defineProperty(window,'speechSynthesis',{value:{cancel(){},getVoices(){return [{localService:true,lang:navigator.language||'en-IN'}];},speak(u){window.spoken=u.text;setTimeout(()=>u.onend(),0);}}});window.SpeechSynthesisUtterance=class{constructor(t){this.text=t;}};""")
        requests=[]
        page.on("request",lambda r: requests.append(r.url) if r.url.endswith('/live/vision') else None)
        page.goto(server.origin+"/live-control.html")
        expect(page.locator("#visionState")).to_contain_text("ready",timeout=10000)
        assert page.evaluate("()=>window.captures===0&&window.recognizers===0")
        page.locator("#share").click()
        expect(page.locator("#sessionState")).to_contain_text("Listening",timeout=15000)
        # Before sending, sample the actually decoded frame, not a canvas backing store.
        px=page.evaluate("""()=>{const v=document.querySelector('#screen');const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const x=c.getContext('2d');x.drawImage(v,0,0);return Array.from(x.getImageData(85,160,1,1).data);}""")
        assert px[2]>px[0]+80 and px[2]>px[1]+40,px
        print("Decoded synthetic video blue pixel:",px,flush=True)
        with page.expect_response(lambda r:r.url.endswith('/live/vision'),timeout=320000) as reply:
            page.evaluate("()=>window.mockSpeech('Show me where the blue Open button is.')")
        data=reply.value.json()
        assert data.get('status')=='proposal',data
        expect(page.locator("#result")).to_contain_text("Qwen:",timeout=10000)
        assert len(requests)==1,requests
        assert not page.locator("#details").evaluate("(e)=>e.open")
        page.locator("#details summary").click()
        assert page.locator("#pointer").is_visible(),page.locator("#result").inner_text()
        x,y=page.locator("#pointer").evaluate("(e)=>[parseFloat(e.style.left)*7.2,parseFloat(e.style.top)*4.8]")
        assert 65<=x<=300 and 145<=y<=225,(x,y)
        print("Real Qwen automatic final-only speech route (1 request), screenshot grounding passed:",page.locator("#result").inner_text(),x,y,flush=True)
        page.locator("#details summary").click()
        expect(page.locator("#sessionState")).to_contain_text("Listening",timeout=10000)
        page.locator("#stop").click()
        assert page.locator("#screen").is_hidden()
        assert page.evaluate("()=>window.mockTracks.every(t=>t.readyState==='ended')&&!window.rec")
        browser.close()
finally:
    server.shutdown();server.server_close();thread.join();model.stop()
