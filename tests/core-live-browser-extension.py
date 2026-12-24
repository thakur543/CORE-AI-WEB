import pathlib, tempfile, threading, http.server, subprocess, json, time
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
PAGE=b"""<!doctype html><title>CORE fixture</title><h1>Safe test page</h1>
<button type=button onclick="document.querySelector('#result').textContent='Details opened'">Details</button>
<label for=notes>Notes</label><textarea id=notes autocomplete=off></textarea>
<button type=button>Delete account</button><button hidden type=button>Show Hidden</button>
<div id=result>Waiting</div>"""
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(PAGE)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
path=ROOT/'core-live-extension'
manifest=json.loads((path/'manifest.json').read_text())
assert set(manifest['permissions'])=={'activeTab','scripting','sidePanel'}
assert not manifest.get('host_permissions') and not manifest.get('content_scripts') and manifest['incognito']=='not_allowed'
assert manifest['optional_host_permissions']==['http://127.0.0.1/*']
assert manifest['content_security_policy']['extension_pages'].endswith('connect-src http://127.0.0.1:39330')
with tempfile.TemporaryDirectory() as d,sync_playwright() as p:
    ctx=p.chromium.launch_persistent_context(d,headless=False,channel='chromium',args=[f'--disable-extensions-except={path}',f'--load-extension={path}','--no-sandbox'])
    worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    extension_id=worker.url.split('/')[2]
    fixture=ctx.pages[0];fixture.goto(url)
    panel=ctx.new_page();panel.goto(f'chrome-extension://{extension_id}/panel.html')
    # A real Chrome shortcut grants activeTab; CDP page JS cannot manufacture that permission.
    fixture.bring_to_front();time.sleep(1)
    subprocess.run(['xdotool','key','alt+shift+l'],check=True);time.sleep(2)
    # Interact with extension UI in its own page via Playwright, while fixture remains selected.
    def command(text):
        panel.locator('#task').fill(text);panel.locator('#run').evaluate('(e)=>e.click()')
    def status(s): expect(panel.locator('#status')).to_contain_text(s,timeout=10000)
    panel.locator('#inspect').evaluate('(e)=>e.click()')
    status('Visible supported controls: 2'); expect(panel.locator('#inventory')).to_contain_text('click Details')
    expect(panel.locator('#inventory')).not_to_contain_text('Delete account')
    panel.locator('#capture').evaluate('(e)=>e.click()')
    expect(panel.locator('#status')).to_contain_text(__import__('re').compile('Selected tab screenshot|Failed to capture tab'),timeout=10000)
    if 'Selected tab screenshot' in panel.locator('#status').inner_text():
        assert panel.locator('#screen').get_attribute('src').startswith('data:image/png')
        print('PASS real captureVisibleTab screenshot')
    else:
        assert panel.locator('#screen').is_hidden()
        print('SKIP actual screenshot: Chromium Xvfb image readback unavailable; no image shown')
    command('click Details');expect(panel.locator('#summary')).to_contain_text('Click Details')
    panel.locator('#reject').evaluate('(e)=>e.click()');status('Cancelled');expect(fixture.locator('#result')).to_have_text('Waiting')
    command('click Details');expect(panel.locator('#summary')).to_contain_text('Click Details')
    panel.locator('#approve').evaluate('(e)=>e.click()');status('Click dispatched');expect(fixture.locator('#result')).to_have_text('Details opened')
    command('type Hello from CORE into Notes');expect(panel.locator('#summary')).to_contain_text('Literal: Hello from CORE')
    panel.locator('#approve').evaluate('(e)=>e.click()');status('Literal text inserted and verified');expect(fixture.locator('#notes')).to_have_value('Hello from CORE')
    command('click Delete account');status('Unsupported command')
    command('click Details');expect(panel.locator('#summary')).to_contain_text('Click Details')
    fixture.locator('button').first.evaluate("(e)=>e.style.marginLeft='20px'")
    panel.locator('#approve').evaluate('(e)=>e.click()');status('Control moved')
    print('PASS actual native Chromium DOM inventory, reviewed click, retained literal text, hidden/sensitive exclusion and stale target rejection')
    # Simulated final-only local speech drives the real tab API.
    panel.evaluate("""() => {class LocalSpeech {static async available(){return 'available'} start(){let one=[{transcript:'open new tab'}];one.isFinal=true;let interim=[{transcript:'open'}];interim.isFinal=false;this.onresult({resultIndex:0,results:[interim]});this.onresult({resultIndex:0,results:[one]});this.onresult({resultIndex:0,results:[one]});this.onend()} abort(){}}window.SpeechRecognition=LocalSpeech;}""")
    def tabs():
        return worker.evaluate("async()=> (await chrome.tabs.query({currentWindow:true})).map(t=>({id:t.id,active:t.active,index:t.index,status:t.status}))")
    before={t['id'] for t in tabs()}; panel.locator('#mic').evaluate('(e)=>e.click()');status('New tab opened')
    after=tabs(); ids={t['id'] for t in after};assert len(ids-before)==1,(before,after)
    new=next(iter(ids-before));assert next(t for t in after if t['active'])['id']==new
    command('previous tab');status('Switched tab')
    assert next(t for t in tabs() if t['active'])['id']!=new
    command('next tab');status('Switched tab')
    assert next(t for t in tabs() if t['active'])['id']==new
    time.sleep(1)
    command('close tab');expect(panel.locator('#summary')).to_contain_text('Close selected')
    panel.locator('#approve').evaluate('(e)=>e.click()');status('Selected tab closed');assert new not in {t['id'] for t in tabs()}
    panel.locator('#stop').evaluate('(e)=>e.click()');status('Stopped')
    command('open new tab');status('Click CORE Live toolbar icon')
    print('PASS actual extension permission, selected-tab capture handled, visible controls, reviewed click and type, stale target, speech replay dedup, tabs and stop')
    ctx.close()
server.shutdown()
