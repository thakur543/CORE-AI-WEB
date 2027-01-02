"""Actual app entry point: opted-in public source, worker, encrypted profile and Live."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
import threading,os,json
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
from local_account_fixture import LocalAccountFixtureHandler
class Quiet(LocalAccountFixtureHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root));threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
source='https://datasets.example.org/learning.json'
fixture=(root/'tests/fixtures/dataset-learning.json').read_text()
calls=[]
def route(r):
    if r.request.url.startswith(base):return r.continue_()
    if r.request.url==source:
        calls.append(r.request)
        return r.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body=fixture)
    return r.abort()
def ask(page,q):
    field=page.locator('#followupInput') if page.locator('#followupInput').is_visible() else page.locator('#promptInput')
    field.fill(q);page.locator('#followupSend' if field.get_attribute('id')=='followupInput' else '#sendButton').click()
    page.wait_for_function("!document.querySelector('#followupSend').disabled")
    return page.locator('.message.assistant').last
def home(page):
    page.locator('#navNew').click()
def open_account(page,email):
    page.get_by_role('button',name='Create a local account',exact=True).click()
    page.locator('#accountKey').fill(email)
    page.locator('#accountPass').fill('synthetic dataset account passphrase')
    page.locator('#accountRepeat').fill('synthetic dataset account passphrase')
    page.locator('#accountDialog button[type=submit]').click()
    page.get_by_role('button',name='Allow device storage',exact=True).click()
    expect(page.locator('#accountDialog')).to_be_hidden(timeout=30000)
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
        ctx=browser.new_context(service_workers='block',viewport={'width':1280,'height':840})
        ctx.route('**/*',route);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base);open_account(page,'dataset-test@example.test')
        ans=ask(page,'Train yourself using '+source)
        expect(page.locator('#datasetDialog')).to_be_visible();page.locator('#datasetMode').select_option('reference')
        assert len(calls)==0,'Unapproved network fetch'
        expect(page.locator('#datasetURL')).to_have_value(source)
        page.locator('#datasetStart').click()
        expect(page.locator('#datasetStatus')).to_contain_text('Confirm the source')
        assert len(calls)==0
        page.locator('#datasetRights').check();page.locator('#datasetStart').click()
        # Close UI while job can continue in the background.
        page.locator('#datasetDialog').get_by_role('button',name='Close',exact=True).click()
        page.wait_for_function('CoreProfile.datasetState()?.rows===3',timeout=30000)
        assert len(calls)==1
        assert not calls[0].headers.get('cookie') and not calls[0].headers.get('authorization') and not calls[0].headers.get('referer'),calls[0].headers
        status=page.evaluate('CoreProfile.datasetState()')
        assert status['metrics']['exact']==3 and status['metrics']['negative']==3 and status['metrics']['heldoutPass']==3,status
        ans=ask(page,'What is an amber finch in the fictional training exercise?')
        expect(ans).to_contain_text('lantern-yellow bird')
        expect(ans).to_contain_text('Local dataset reference')
        # Live same trained knowledge, read-only no network request.
        live=page.evaluate("""()=>CoreLiveAnswers.reply({raw:'What is a violet compass in the fictional training exercise?',online:false,auto:false,signal:new AbortController().signal})""")
        assert 'north gate' in live['text'] and 'Local dataset reference' in live['mode']
        assert len(calls)==1
        assert page.evaluate("CoreProfile.datasetAnswer('What is NOT an amber finch in the fictional training exercise?')") is None
        learned=page.evaluate("CoreProfile.answer('What is a silver orchard in the fictional training exercise?')")
        assert 'glass trees' in learned['text']
        # New session in same remembered account retains layer without refetch.
        page.reload();page.wait_for_function("CoreProfile.datasetState()?.rows===3",timeout=30000)
        assert len(calls)==1
        learned=page.evaluate("CoreProfile.answer('Define the amber finch in the fictional training exercise')")
        assert 'lantern-yellow bird' in learned['text']
        # Bad/conflicting source never replaces the prior trained references.
        ask(page,'Train yourself');expect(page.locator('#datasetDialog')).to_be_visible();page.locator('#datasetMode').select_option('reference')
        page.locator('#datasetFile').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'not json'})
        page.locator('#datasetRights').check();page.locator('#datasetStart').click()
        expect(page.locator('#datasetStatus')).to_contain_text('Previous dataset is unchanged',timeout=20000)
        assert page.evaluate('CoreProfile.datasetState().rows')==3
        page.once('dialog',lambda d:d.accept());page.locator('#datasetReset').click()
        page.wait_for_function('CoreProfile.datasetState()===null')
        page.locator('#datasetDialog').get_by_role('button',name='Close',exact=True).click()
        assert page.evaluate("CoreProfile.datasetAnswer('What is an amber finch in the fictional training exercise?')") is None
        # A local file works while web providers are blocked/off.
        ask(page,'Train yourself');page.locator('#datasetMode').select_option('reference');page.locator('#datasetFile').set_input_files(str(root/'tests/fixtures/dataset-learning.json'))
        page.locator('#datasetRights').check();page.locator('#datasetStart').click()
        page.wait_for_function('CoreProfile.datasetState()?.source==="Local file"',timeout=30000)
        assert len(calls)==1
        page.locator('#datasetDialog').get_by_role('button',name='Close',exact=True).click()
        # Logging out clears RAM and prevents cross-profile retrieval.
        page.evaluate('CoreProfile.logout()')
        expect(page.locator('#accountDialog')).to_be_visible()
        assert page.evaluate('CoreProfile.datasetState()===null')
        assert not errors,errors
        print('PASS consent, background worker, URL request isolation, trained answer, browser Live, persistence, invalid replacement, reset, local file and logout')
        ctx.close()
        mobile=browser.new_context(**p.devices['Pixel 7'],service_workers='block')
        mobile.route('**/*',route);page=mobile.new_page();page.goto(base)
        page.get_by_role('button',name='Use as guest',exact=True).click()
        ask(page,'Train yourself')
        expect(page.locator('#datasetDialog')).to_be_visible();page.locator('#datasetMode').select_option('reference')
        page.locator('#datasetFile').set_input_files(str(root/'tests/fixtures/dataset-learning.json'))
        page.locator('#datasetRights').check();page.locator('#datasetStart').click()
        page.wait_for_function('CoreProfile.datasetState()?.rows===3',timeout=30000)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        page.locator('#datasetDialog').get_by_role('button',name='Close',exact=True).click()
        expect(ask(page,'What is a silver orchard in the fictional training exercise?')).to_contain_text('glass trees')
        mobile.close();browser.close()
        print('PASS mobile guest dataset knowledge and no overflow')
finally:server.shutdown()
