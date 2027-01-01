"""Browser smoke: desktop and Android emulated viewport, cached workspace offline."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import functools, threading, os
from playwright.sync_api import sync_playwright,expect

ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:' + str(server.server_port) + '/'
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=['--no-sandbox','--disable-dev-shm-usage'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
        for device in ['desktop','mobile']:
            options = {} if device == 'desktop' else p.devices['Pixel 7']
            ctx = browser.new_context(**options)
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(url, wait_until='domcontentloaded')
            page.get_by_role('button', name='Use as guest', exact=True).click()
            health = page.evaluate('async () => await window.BrowserLM.start()')
            assert health['chat_parameters'] == 3856154, health
            page.wait_for_function("() => !!navigator.serviceWorker.controller",timeout=60000)
            assert 'Offline app assets cached' in page.locator('#coreInstallStatus').text_content()
            session = ctx.new_cdp_session(page)
            manifest = session.send('Page.getAppManifest')
            assert not manifest.get('errors'), manifest
            assert 'CORE AI' in manifest['data']
            installability = session.send('Page.getInstallabilityErrors')
            # Headless browser may lack installation UI; check actual manifest/icon/worker eligibility.
            errors_for_assets = [e for e in installability.get('installabilityErrors',[]) if any(part in e['errorId'] for part in ('manifest','icon','service-worker'))]
            assert not errors_for_assets, installability
            page.locator('#coreInstallApp').count() == 1
            # Verify the same approved model after a fresh offline navigation.
            ctx.set_offline(True)
            page.reload(wait_until='domcontentloaded')
            page.get_by_role('button', name='Use as guest', exact=True).click()
            health = page.evaluate('async () => await window.BrowserLM.start()')
            assert health['chat_parameters'] == 3856154, health
            if device=='mobile':
                page.locator('#navOpen').click()
                page.locator('#navProfile').click()
                page.locator('#profileSettings').click()
            else:page.locator('.top-actions [data-page=settings]').click()
            page.locator('.response-preferences summary').click()
            page.locator('[data-mode=action]').click()
            page.locator('#responsePresetBack').click()
            page.locator('#promptInput').fill('Calculate 25 plus 37')
            page.locator('#sendButton').click()
            page.get_by_role('button',name='Run local calculator',exact=True).click()
            page.get_by_role('button',name='Calculation completed',exact=True).wait_for()
            assert '62' in page.locator('#messages .message.assistant').last.inner_text()
            page.evaluate("() => { Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:undefined}); }")
            if device=='mobile':page.locator('#navOpen').click()
            expect(page.locator('#startLiveNow')).to_have_count(1)
            assert page.locator('#startLiveNow img').evaluate('(img)=>img.complete && img.naturalWidth>0')
            page.keyboard.press('Control+Shift+Space')
            expect(page.locator('#coreLiveDialog')).to_be_visible()
            expect(page.locator('#coreLiveDetails')).to_be_hidden()
            page.locator('#coreLiveTaskToggle').click()
            expect(page.locator('#coreLiveTask')).to_be_visible()
            assert not page.locator('#coreLiveAdvanced').evaluate('(e)=>e.open')
            if device=='mobile':
                expect(page.locator('#coreLiveQuickScreenshot')).to_be_hidden()
                page.locator('#coreLiveAdvanced > summary').click()
                expect(page.locator('#coreLiveQuickScreenshot')).to_be_visible()
                page.locator('#coreLiveAdvanced > summary').click()
            assert page.locator('#startLiveNow img').get_attribute('src')=='./assets/core-live-mark.svg?v=glint2'
            page.locator('#coreLiveTask').fill('Calculate 25 plus 37')
            page.locator('#coreLiveAsk').click()
            expect(page.locator('#coreLiveReply')).to_contain_text('62',timeout=30000)
            page.locator('#coreLiveClose').click()
            assert not errors, errors
            print('PASS',device,'same approved model offline; calculator result 62; branded CORE Live entry and local answer offline',flush=True)
            ctx.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
