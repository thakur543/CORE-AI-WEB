"""Real offline plans, local exports, corrections and review gates on the release page."""
import functools, json, os, subprocess, tempfile, threading, urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
def verify_store(download):
    with tempfile.TemporaryDirectory() as folder:
        path=Path(folder,'store.cjs')
        download.save_as(path)
        process=subprocess.Popen(['node',str(path)],cwd=folder,stdout=subprocess.PIPE,text=True)
        try:
            address=process.stdout.readline().strip()
            assert address.startswith('http://127.0.0.1:')
            def fetch(path):
                with urllib.request.urlopen(address+path,timeout=3) as r:return r.read()
            assert b'cart-button' in fetch('/')
            products=json.loads(fetch('/api/products'))['catalog']
            assert products and json.loads(fetch('/api/quote?item=0:2'))['totalMinor']==2*products[0]['priceMinor']
            for path,code in [('/api/quote?item=0:-4',400),('/api/quote?item=77:2',400),('/checkout',404)]:
                try:fetch(path);raise AssertionError('Unexpected route '+path)
                except urllib.error.HTTPError as e:assert e.code==code
        finally:process.terminate();process.wait(timeout=5)

try:
 with sync_playwright() as runtime:
    args={'executable_path':os.environ['CORE_CHROMIUM']} if os.getenv('CORE_CHROMIUM') else {}
    browser=runtime.chromium.launch(headless=True,**args)
    page=browser.new_page(viewport={'width':1440,'height':900})
    page.set_default_timeout(12000)
    errors=[];sent=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        if r.request.url.startswith(base) and r.request.method=='GET':return r.continue_()
        sent.append(r.request.url);return r.abort()
    page.route('**/*',route);page.goto(base)
    el=lambda id:page.locator('#'+id)
    click=lambda id:el(id).click()
    def enter(text):
        el('coreLiveTask').fill(text);click('coreLiveAsk')
    def done():
        click('liveProceed')
        page.wait_for_function("['failed','done'].includes(coreLiveDialog.dataset.planning)",timeout=30000)
        assert el('coreLiveDialog').get_attribute('data-planning')=='done',(el('liveSteps').inner_text(),el('taskResults').inner_text()[:480],errors)
    page.get_by_role('button',name='Use as guest',exact=True).click()
    page.keyboard.press('Control+Shift+Space');click('coreLiveTaskToggle')
    page.locator('[data-live-example=store]').click()
    expect(el('liveSteps').locator('li')).to_have_count(2)
    assert not el('taskList').inner_text()
    done();expect(el('liveSteps')).to_contain_text('checks passed')
    result=page.locator('.task-output:visible')
    assert result.locator('iframe').count()==1
    result.locator('summary').filter(has_text='Local store server').evaluate("e=>e.click()")
    with page.expect_download() as download:
        result.get_by_text('Download store.cjs').evaluate("e=>e.click()")
    verify_store(download.value)
    enter('Wait, change the background to dark blue and make the logo smaller')
    done()
    html=result.locator('.site-code code').text_content()
    assert '--bg:#091d38' in html and 'width:22px;height:22px' in html
    assert el('taskList').locator('button').count()==2
    print('PASS shop preview, local Node server, product + quote checks, invalid quote refusal and site revision')
    enter('Teach me how to create an Apex class in Salesforce');done()
    assert '@IsTest' in result.inner_text() and 'Developer Console' in result.inner_text()
    print('PASS Salesforce class, instructions and matching Apex unit test')
    enter('Remove this background, improve the lighting and export in 4K');done()
    expect(result.locator('input[type=file]')).to_be_visible()
    assert result.get_by_label('Width in pixels').input_value()=='3840'
    assert result.get_by_label('Height in pixels').input_value()=='2160'
    assert result.get_by_label('Remove solid background').is_checked()
    assert page.evaluate("""()=>{
      const sample=document.createElement('canvas');sample.width=160;sample.height=90;
      const c=sample.getContext('2d');c.fillStyle='green';c.fillRect(0,0,160,90);c.fillStyle='red';c.fillRect(50,20,60,50);
      const out=document.createElement('canvas'),plan=CoreMedia.parse('remove the background from this photo and improve the lighting','image');
      CoreMedia.draw(out,sample,plan);const p=out.getContext('2d');
      return p.getImageData(3,3,1,1).data[3]===0 && p.getImageData(66,45,1,1).data[3]===255 &&
          CoreMedia.layout(1920,1080,CoreMedia.parse('edit video in 4K','video')).w===3840;
    }"""
    )
    result.get_by_text('Try a sample image').evaluate("e=>e.click()")
    expect(result.get_by_role('status')).to_contain_text('3840 × 2160',timeout=15000)
    result.get_by_text('Prepare PNG').evaluate("e=>e.click()")
    expect(result.get_by_text('Download edited photo')).to_be_visible()
    click('coreLiveClose')
    page.keyboard.press('Control+Shift+Space');click('coreLiveTaskToggle')
    assert not result.locator('canvas').count()
    print('PASS local colour key, 4K PNG rendering, video sizing and session cleanup')
    if os.getenv('CORE_LIVE_TEST_VIDEO')=='1':

        enter("Edit my video in 4K and mute the audio")
        done()
        result=page.locator('.task-output:visible')
        result.get_by_text("Try a sample clip").evaluate("e=>e.click()")
        expect(result.get_by_role("status")).to_contain_text("3840 × 2160",timeout=30000)
        print("PASS 4K video preview",result.get_by_role("status").inner_text())
        result.get_by_label("End in seconds").fill("1")
        result.get_by_text("Render WebM").evaluate("e=>e.click()")
        expect(result.get_by_text("Download edited video")).to_be_visible(timeout=35000)

        dims=result.locator("a[download]").evaluate("""async a=>{
          const v=document.createElement('video');
          v.src=a.href;v.muted=true;
          await new Promise((ok,bad)=>{v.onloadeddata=ok;v.onerror=bad});
          return [v.videoWidth,v.videoHeight];
        }""")
        assert dims==[3840,2160],dims
        print("PASS decoded exported WebM at 3840 × 2160")
    enter('Build a website then delete all files')
    expect(el('liveProceed')).to_be_hidden()
    enter('Build a website and publish it')
    expect(el('liveProceed')).to_be_hidden()
    enter('Draft my password is abc');click('liveProceed');expect(el('liveSteps')).to_contain_text('sensitive')
    click('liveCancel')
    page.evaluate("""()=>{
      window.micStarts=0;
      class Speech {
       static async available(opts){if(!opts.processLocally)throw Error('online');return 'available'}
       start(){if(!this.processLocally)throw Error('online');window.testMic=this;++micStarts;this.onstart()}
       abort(){this.closed=true}
      }
      Speech.prototype.processLocally=false;window.SpeechRecognition=Speech;
      window.say=(t,final)=>testMic.onresult({resultIndex:0,results:[Object.assign([{transcript:t}],{isFinal:final})]});
    }""")
    page.locator('#coreLiveAdvanced > summary').click()
    el('liveListenPlan').check()
    page.locator('#livePersonal summary').click()
    el('livePace').select_option('slow')
    el('livePreferred').select_option('projects')
    enter('Open my preferred app then open Plugins')
    click('liveProceed')
    page.wait_for_function("micStarts===1&&liveSteps.textContent.includes('Workspace opened')")
    page.evaluate("say('wait, open memory',false)")
    expect(el('liveProgress')).to_contain_text('Paused')
    assert page.locator('.page-view.active').get_attribute('id')=='page-projects'
    page.evaluate("say('wait, open core code',true)")
    expect(el('liveProgress')).to_contain_text('Review')
    assert '✓' in el('liveSteps').inner_text() and 'Plugins' not in el('liveSteps').inner_text()
    done()
    assert page.locator('.page-view.active').get_attribute('id')=='page-code'
    assert page.evaluate('testMic.closed===true')
    enter('ప్రాజెక్ట్స్ తెరువు తర్వాత కోర్ కోడ్ తెరువు')
    click('liveProceed')
    page.wait_for_function("!testMic.closed")
    page.evaluate("say('ఆపు',true)")
    assert page.evaluate("!coreLiveDialog.dataset.planning && !coreLiveTask.value && !liveListenPlan.checked")
    print('PASS sensitivity blocks, preferred workspace, partial interruption, approved correction retains progress, Telugu stop')
    assert not errors and not sent,(errors,sent)
    browser.close()
finally:server.shutdown()
