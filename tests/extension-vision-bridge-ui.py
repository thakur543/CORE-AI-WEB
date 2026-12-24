"""Actual unpacked Chromium extension origin and read-only local model route.
Test-only manifest and synthetic frame; not the released browser extension.
"""
import argparse,json,sys,tempfile,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from extension_vision_bridge import make_server,TOKEN_HEADER
from live_vision import VisionBrain,default_dir
class MockBrain:
    def propose(self,task,frame,flag):
        return {"action":"guide","summary":"Find blue","x":250,"y":350}
    def stop(self):pass
def main(real):
    brain=VisionBrain(default_dir()) if real else MockBrain()
    with tempfile.TemporaryDirectory() as d,sync_playwright() as p:
        root=Path(d);ext=root/"fixture";ext.mkdir()
        (ext/"manifest.json").write_text(json.dumps({"manifest_version":3,"name":"CORE extension bridge fixture","version":"1.0","background":{"service_worker":"worker.js"},"host_permissions":["http://127.0.0.1/*"],"content_security_policy":{"extension_pages":"script-src 'self'; object-src 'self'; connect-src http://127.0.0.1:39330"}}))
        (ext/"worker.js").write_text("chrome.runtime.onInstalled.addListener(()=>{});")
        (ext/"fixture.html").write_text("<!doctype html><meta charset=utf-8><title>CORE local extension fixture</title>")
        ctx=p.chromium.launch_persistent_context(str(root/"profile"),headless=False,channel="chromium",args=[f"--disable-extensions-except={ext}",f"--load-extension={ext}","--no-sandbox"])
        server=None
        try:
            worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker",timeout=20000)
            extension_id=worker.url.split("/")[2]
            server=make_server(extension_id,brain)
            token=server.session.token;th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
            panel=ctx.new_page();panel.goto("chrome-extension://"+extension_id+"/fixture.html")
            frame=panel.evaluate("""()=>{const c=document.createElement('canvas');c.width=720;c.height=480;const d=c.getContext('2d');d.fillStyle='#f4f5fa';d.fillRect(0,0,720,480);d.fillStyle='#1979d8';d.fillRect(65,145,235,80);d.fillStyle='#d92c4a';d.fillRect(435,290,215,80);d.font='36px sans-serif';d.fillStyle='white';d.fillText('Open',135,195);d.fillText('Cancel',485,340);return c.toDataURL('image/png');}""")
            def req(path,body,override=None):
                return worker.evaluate("""async ({path,body,token})=>{const r=await fetch('http://127.0.0.1:39330'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Core-Live-Extension-Token':token},body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error'});return {status:r.status,data:await r.json()};}""",{"path":path,"body":body,"token":token if override is None else override})
            denied=req("/pair",{"intent":"read-only-qwen"},"wrong-token")
            assert denied["status"]==403,denied
            paired=req("/pair",{"intent":"read-only-qwen"})
            assert paired["status"]==200,paired
            print("PASS actual unpacked Chromium service-worker exact origin, fixed port and local token",flush=True)
            started=req("/infer",{"id":"1"*32,"task":"Show me where the blue Open button is.","frame":frame})
            assert started["status"]==202,started
            for _ in range(300):
                data=req("/result",{"id":"1"*32})
                if data["status"]!=202:break
                time.sleep(1)
            assert data["status"]==200 and data["data"]["status"]=="proposal",data
            result=data["data"]["proposal"];assert result["action"]=="guide",result
            x,y=result["x"]*.72,result["y"]*.48
            assert 65<=x<=300 and 145<=y<=225,(x,y)
            print("PASS", "REAL Qwen" if real else "mock model", "read-only synthetic browser frame grounding",x,y,flush=True)
            assert req("/live/execute",{"command":"notepad"})["status"]==404
            assert req("/infer",{"id":"1"*32,"task":"repeat","frame":frame})["status"]==409
            assert req("/stop",{"intent":"stop"})["status"]==200
            assert req("/pair",{"intent":"read-only-qwen"})["status"]==403
            print("PASS actual service-worker no native route, replay refused and Stop revoked token",flush=True)
        finally:
            ctx.close()
            if server:
                server.session.stop();server.shutdown();server.server_close();th.join()
            else:brain.stop()
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--real",action="store_true");main(a.parse_args().real)
