"""Test the actual hosted CORE Live UI dispatcher, with no external calls.
Uses synthetic speech events; no actual audio, native or extension control.
"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import functools,threading,os
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
try:
  with sync_playwright() as pw:
    opts=dict(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    if os.getenv('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
    browser=pw.chromium.launch(**opts)
    page=browser.new_page();page.set_default_timeout(12000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) and r.request.method=='GET' else r.abort())
    page.goto(url);page.get_by_role('button',name='Use as guest',exact=True).click()
    el=lambda n:page.locator('#'+n)
    active=lambda:page.locator('.page-view.active').get_attribute('id')
    def enter(q):
      el('coreLiveTask').fill(q);el('coreLiveAsk').click()
    page.keyboard.press('Control+Shift+Space');el('coreLiveTaskToggle').click()
    enter('Click Projects')
    expect(el('liveProgress')).to_contain_text('Review')
    page.evaluate('liveProceed.click()')
    page.wait_for_timeout(300)
    assert active()=='page-command'
    el('liveProceed').click()
    expect(el('liveProgress')).to_contain_text('Completed 1')
    assert active()=='page-projects'
    print('PASS synthetic approval denied; trusted review click works',flush=True)
    # Current policy is checked after every async boundary, even without event.
    enter('Open Assistant then Open Core Code')
    el('liveProceed').click()
    expect(el('liveSteps')).to_contain_text('Workspace opened')
    page.evaluate("liveReview.checked=true") # no change event; must still pause
    expect(el('liveProgress')).to_contain_text('Paused',timeout=6000)
    assert active()=='page-command'
    el('liveProceed').click()
    expect(el('liveProgress')).to_contain_text('Completed 2')
    assert active()=='page-code'
    print('PASS policy change invalidates old authorization before next action',flush=True)
    # Changing the rules during animated navigation must not activate target.
    page.evaluate("liveReview.checked=false; livePace.value='slow'")
    enter('Click Projects');el('liveProceed').click()
    page.wait_for_function("document.querySelector('[data-core-live-arrow]')!==null")
    page.evaluate("liveRules.value='Never open Projects';liveRules.dispatchEvent(new Event('input'))")
    expect(el('liveProgress')).to_contain_text('Paused')
    page.wait_for_timeout(1000);assert active()=='page-code'
    el('liveProceed').click();expect(el('liveSteps')).to_contain_text('block')
    assert active()=='page-code'
    print('PASS rule change mid-animation cancels and blocks retry',flush=True)
    # Typed Stop must retire plan, even if it can otherwise be interpreted as a question.
    enter('Stop');expect(el('liveMission')).to_be_hidden()
    expect(el('coreLiveActionMessage')).to_contain_text('Stopped')
    assert active()=='page-code'
    print('PASS typed Stop clears task and plan',flush=True)
    page.evaluate('''()=>{class LocalSpeech {
      static async available(o){if(!o.processLocally)throw Error('remote');return 'available'}
      start(){window.mic=this;this.onstart()}
      abort(){this.aborted=true}
    }
    LocalSpeech.prototype.processLocally=false;window.SpeechRecognition=LocalSpeech;
    window.open=()=>{throw Error('Unexpected popup')};
    }''')
    el('coreLiveQuickVoice').click()
    page.wait_for_function("window.mic && coreLiveDialog.dataset.sessionState==='listening'")
    page.evaluate('''()=>{
      const old=window.mic;const r=(transcript,isFinal)=>Object.assign([{transcript}],{isFinal});
      old.onresult({resultIndex:0,results:[r('Stop',false),r('Open Projects',true)]});
      // Recognition may deliver queued final events even after abort.
      old.onresult({resultIndex:0,results:[r('Open Projects',true)]});old.onend();
    }''')
    expect(el('coreLiveActionMessage')).to_contain_text('Stopped')
    page.wait_for_timeout(1300)
    assert page.evaluate("mic.aborted && !coreLiveTask.value && !liveAnswer.textContent")
    assert active()=='page-code'
    print('PASS partial Stop aborts mic and rejects same-event/late final',flush=True)
    # Direct confirmed action must be bound to the visible real approval button.
    page.evaluate("liveReview.checked=true")
    el('coreLiveQuickVoice').click()
    page.wait_for_function("window.mic && !mic.aborted && coreLiveDialog.dataset.sessionState==='listening'")
    page.evaluate("()=>{const m=mic;m.onresult({resultIndex:0,results:[Object.assign([{transcript:'Open Projects'}],{isFinal:true})]});m.onend()}")
    expect(el('liveConfirm')).to_be_visible()
    page.evaluate("()=>{liveConfirm.click();void CoreLiveGuide.direct(null,false,true)}")
    page.wait_for_timeout(400);assert active()=='page-code'
    el('liveConfirm').click();expect(el('page-projects')).to_be_visible()
    print('PASS explicit review requires real approval; stale/direct bypass denied',flush=True)
    assert not errors,errors
    browser.close()
finally:server.shutdown()
