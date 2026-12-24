"""Real installed Qwen through the same browser companion and authenticated route.
Synthetic screen only; no microphone, native actions or actual desktop access."""
import sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
from live_preview_server import make_server
from live_vision import VisionBrain,default_dir
model=VisionBrain(default_dir())
server=make_server(ROOT,vision=model)
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True)
        page=browser.new_page(viewport={"width":1280,"height":800})
        page.add_init_script("""Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:async()=>{const c=document.createElement('canvas');c.width=720;c.height=480;const d=c.getContext('2d');d.fillStyle='#f4f5fa';d.fillRect(0,0,720,480);d.fillStyle='#1979d8';d.fillRect(65,145,235,80);d.fillStyle='#d92c4a';d.fillRect(435,290,215,80);d.font='36px sans-serif';d.fillStyle='white';d.fillText('Open',135,195);d.fillText('Cancel',485,340);return c.captureStream(4);}});""")
        page.goto(server.origin+"/live-control.html")
        page.wait_for_function("document.getElementById('visionState').textContent.includes('ready')")
        page.locator("#share").click()
        page.wait_for_function("document.getElementById('screen').videoWidth>0")
        page.locator("#command").fill("Show me where the blue Open button is.")
        page.locator("#analyze").click()
        page.wait_for_function("document.getElementById('result').textContent.includes('Qwen proposal:')",timeout=320000)
        assert page.locator("#pointer").is_visible(),page.locator("#result").inner_text()
        x,y=page.locator("#pointer").evaluate("(e)=>[parseFloat(e.style.left)*7.2,parseFloat(e.style.top)*4.8]")
        assert 65<=x<=300 and 145<=y<=225,(x,y)
        print("Real Qwen browser screenshot grounding passed:",page.locator("#result").inner_text(),x,y,flush=True)
        page.locator("#stop").click()
        assert page.locator("#screen").is_hidden()
        browser.close()
finally:
    server.shutdown();server.server_close();thread.join();model.stop()
