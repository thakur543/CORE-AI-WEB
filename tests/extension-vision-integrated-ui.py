"""Actual released extension source + paired read-only local Qwen guide.
Test-only copy grants the optional loopback host permission to simulate the
user allowing it; production manifest has no required host permissions.
No protected or private content, synthetic page only.
"""
import argparse,json,sys,tempfile,threading,subprocess,time,os,shutil,http.server
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from extension_vision_bridge import make_server
from live_vision import VisionBrain,default_dir
PAGE=b'''<!doctype html><title>CORE fixture</title><style>html,body{margin:0;background:#f4f5fa;width:100%;height:100%;overflow:hidden}button{position:absolute;border:0;color:white;font:36px sans-serif;cursor:pointer}#blue{left:9%;top:30%;width:33%;height:17%;background:#1979d8}#red{left:60%;top:60%;width:30%;height:17%;background:#d92c4a}#out{position:absolute;bottom:0}</style><button id=blue type=button onclick="document.querySelector('#out').textContent='Executed'">Open</button><button id=red type=button>Cancel</button><div id=out>Not executed</div>'''
class Page(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        self.send_response(200);self.send_header("Content-Type","text/html");self.end_headers();self.wfile.write(PAGE)
class MockBrain:
    def __init__(self):self.calls=0
    def propose(self,task,frame,flag):
        self.calls+=1
        return {"action":"guide","summary":"Find blue","x":250,"y":350}
    def stop(self):pass
def toolbar(fixture):
    fixture.bring_to_front();time.sleep(1)
    if os.name=="nt":
        from pywinauto import Desktop,keyboard
        Desktop(backend="uia").window(title_re=".*CORE fixture.*").set_focus()
        keyboard.send_keys("%+l")
    else:subprocess.run(["xdotool","key","alt+shift+l"],check=True)
    time.sleep(2)
def main(real):
    brain=VisionBrain(default_dir()) if real else MockBrain()
    web=http.server.ThreadingHTTPServer(("127.0.0.1",0),Page);threading.Thread(target=web.serve_forever,daemon=True).start()
    with tempfile.TemporaryDirectory() as d,sync_playwright() as p:
        root=Path(d);ext=root/"extension";shutil.copytree(ROOT/"core-live-extension",ext)
        manifest=json.loads((ext/"manifest.json").read_text())
        assert not manifest.get("host_permissions") and manifest["optional_host_permissions"]==["http://127.0.0.1/*"]
        # Simulate user's explicit permission approval in CI only, retaining all actual source JS.
        manifest["host_permissions"]=manifest["optional_host_permissions"];(ext/"manifest.json").write_text(json.dumps(manifest))
        ctx=p.chromium.launch_persistent_context(str(root/"profile"),headless=False,channel="chromium",args=[f"--disable-extensions-except={ext}",f"--load-extension={ext}","--no-sandbox"],viewport={"width":960,"height":640})
        server=None
        try:
            worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker",timeout=20000)
            eid=worker.url.split("/")[2];server=make_server(eid,brain);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            fixture=ctx.pages[0];fixture.goto(f"http://127.0.0.1:{web.server_port}/")
            panel=ctx.new_page();panel.goto("chrome-extension://"+eid+"/panel.html")
            toolbar(fixture)
            panel.locator("#qwenBox summary").evaluate("(e)=>e.click()")
            panel.locator("#pairToken").fill(server.session.token)
            panel.locator("#pair").evaluate("(e)=>e.click()")
            expect(panel.locator("#pairState")).to_contain_text("Paired",timeout=10000)
            assert panel.locator("#pairToken").input_value()==""
            # Confirm actual selected-tab screen is capturable (no mock screenshot).
            panel.locator("#capture").evaluate("(e)=>e.click()")
            expect(panel.locator("#status")).to_contain_text("Selected tab screenshot",timeout=15000)
            pixel=panel.locator("#screen").evaluate("""async (img)=>{await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d');x.drawImage(img,0,0);return Array.from(x.getImageData(Math.round(c.width*.15),Math.round(c.height*.34),1,1).data);}""")
            assert pixel[2]>pixel[0]+80 and pixel[2]>pixel[1]+40,pixel
            print("PASS actual selected Chromium tab capture blue pixel:",pixel,flush=True)
            # Mock only speech recognition events; actual panel, extension, capture, bridge, model.
            panel.evaluate("""()=>{window.SpeechRecognition=class{static async available(o){if(o.processLocally!==true)throw Error('remote');return 'available';}constructor(){this.processLocally=false;}start(){if(!this.processLocally)throw Error('remote');const f=Object.assign([{transcript:'Show me where the blue Open button is.'}],{isFinal:true});const i=Object.assign([{transcript:'Show me'}],{isFinal:false});this.onresult({resultIndex:0,results:[i]});this.onresult({resultIndex:0,results:[f]});this.onresult({resultIndex:0,results:[f]});this.onend();}abort(){}};}""")
            panel.locator("#qwenMic").evaluate("(e)=>e.click()")
            expect(panel.locator("#status")).to_contain_text("Local Qwen suggestion only",timeout=310000)
            assert panel.locator("#guidePointer").is_visible()
            x,y=panel.locator("#guidePointer").evaluate("(e)=>[parseFloat(e.style.left)/100,parseFloat(e.style.top)/100]")
            assert .09<=x<=.42 and .30<=y<=.47,(x,y)
            assert len(server.session.seen)==1,server.session.seen
            assert fixture.locator("#out").inner_text()=="Not executed"
            print("PASS actual extension final-only speech, selected screenshot,","REAL Qwen" if real else "mock Qwen","guide pointer",x,y,"and no inferred click",flush=True)
            panel.locator("#stop").evaluate("(e)=>e.click()")
            expect(panel.locator("#status")).to_contain_text("Stopped",timeout=15000)
            assert server.session.revoked and panel.locator("#screen").is_hidden()
            print("PASS actual extension Stop revoked bridge and cleared frame",flush=True)
        finally:
            ctx.close();web.shutdown();web.server_close()
            if server:server.session.stop();server.shutdown();server.server_close();thread.join()
            else:brain.stop()
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--real",action="store_true");main(a.parse_args().real)
