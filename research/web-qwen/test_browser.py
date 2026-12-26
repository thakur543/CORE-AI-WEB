"""Actual browser preflight and conditional real Qwen synthetic frame test.
No GPU emulation flags; no paid runners. No model download if hardware is missing.
"""
import functools,re
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parent
class Quiet(SimpleHTTPRequestHandler):
    # Cross-platform MIME, avoiding Windows registry extension overrides.
    extensions_map={**SimpleHTTPRequestHandler.extensions_map, ".mjs":"application/javascript", ".js":"application/javascript", ".wasm":"application/wasm"}
    def log_message(self,*_):pass
server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
url="http://127.0.0.1:"+str(server.server_port)+"/"
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        context=browser.new_context()
        page=context.new_page()
        remote=[]
        page.on("request",lambda r: remote.append(r.url) if not r.url.startswith(url) else None)
        page.goto(url)
        expect(page.locator("body")).to_have_attribute("data-preflight",re.compile("eligible|blocked"),timeout=30_000)
        print("Actual browser preflight status:",page.locator("#status").inner_text(),flush=True)
        expect(page.locator("body")).to_have_attribute("data-runtime","ready",timeout=30_000)
        assert not remote,remote
        print("PASS exact local runtime and SHA-256 implementation imported; zero external requests before explicit model setup",flush=True)
        state=page.locator("#status").inner_text()
        print("Actual browser preflight:",state,flush=True)
        if page.locator("body").get_attribute("data-preflight")=="blocked":
            assert page.locator("#prepare").is_disabled()
            assert page.locator("#session").is_hidden()
            assert not remote
            print("BLOCKED ACTUAL 4B INFERENCE: no compatible hardware/storage on this runner. No model download, no fake inference. This is NOT a model-quality pass.",flush=True)
        else:
            page.locator("#prepare").click()
            page.locator("#session").wait_for(state="visible",timeout=720_000)
            assert "ready" in page.locator("#status").inner_text().lower()
            count=len(remote)
            page.locator("#fixture").click()
            page.locator("#ask").click()
            expect(page.locator("#answer")).to_contain_text("blue",ignore_case=True,timeout=300_000)
            assert len(remote)==count,remote[count:]
            print("PASS actual Qwen3.5-4B browser WebGPU synthetic blue frame:",page.locator("#answer").inner_text(),flush=True)
            page.locator("#stop").click()
            assert page.locator("#session").is_hidden()
            assert page.locator("#frame").is_hidden()
            print("PASS Stop terminates worker and clears selected frame",flush=True)
        browser.close()
finally:
    server.shutdown()
    server.server_close()
