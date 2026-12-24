"""Actual browser popup destination; browser screen/mic events mocked, no external request."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import functools,threading
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
mock="""() => {
 const originalOpen=window.open.bind(window);
 window.calls={screen:0,voice:0,popup:0};window.screenMode='grant';window.voiceDelay=150;window.blockPopup=false;window.finalTask='Open Google';
 window.open=(...args)=>{window.calls.popup++;return window.blockPopup?null:originalOpen(...args)};
 function stream(){const c=document.createElement('canvas');c.width=180;c.height=100;c.getContext('2d').fillRect(0,0,180,100);window.mockStream=c.captureStream(4);return window.mockStream;}
 Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:opts=>{
   if(opts.audio!==false)throw Error('audio capture forbidden');
   window.calls.screen++;
   if(navigator.userActivation&&!navigator.userActivation.isActive)throw Error('no user activation');
   if(window.screenMode==='deny')return Promise.reject(new DOMException('Denied','NotAllowedError'));
   if(window.screenMode==='pending')return new Promise(resolve=>{window.resolveScreen=()=>resolve(stream())});
   return Promise.resolve(stream());
 }});
 class LocalSpeech {
   static async available(o){if(!o.processLocally)throw Error('Remote speech forbidden');return 'available';}
   start(){
     if(!this.processLocally)throw Error('Remote speech forbidden');
     window.calls.voice++;this.onstart?.();
     const result=(transcript,isFinal)=>Object.assign([{transcript}],{isFinal});
     // Deliberately emit cumulative interim events, replay a final and repeat
     // the same final at a second index. Only one exact utterance may execute.
     setTimeout(()=>{
       this.onresult?.({resultIndex:0,results:[result('Open',false)]});
       this.onresult?.({resultIndex:0,results:[result('Open Google',false)]});
       this.onresult?.({resultIndex:0,results:[result(window.finalTask,true)]});
       this.onresult?.({resultIndex:0,results:[result(window.finalTask,true)]});
       this.onresult?.({resultIndex:1,results:[result(window.finalTask,true),result(window.finalTask,true)]});
       this.onend?.();
       // Stale duplicate event after completion must not execute.
       this.onresult?.({resultIndex:0,results:[result(window.finalTask,true)]});this.onend?.();
     },window.voiceDelay);
   }
   abort(){} // deliberately does not cancel scheduled replay: app token must reject it.
 }
 LocalSpeech.prototype.processLocally=false;window.SpeechRecognition=LocalSpeech;
}"""
def setup(ctx):
 page=ctx.new_page();page.goto(url)
 page.get_by_role('button',name='Use as guest',exact=True).click()
 page.evaluate(mock)
 return page
def compact(page):
 expect(page.locator('#coreLiveDialog')).to_be_visible()
 expect(page.locator('#coreLiveDetails')).to_be_hidden()
 b=page.locator('#coreLiveDialog').bounding_box();assert b['width']<=281 and b['height']<=200,b
def target(popup):
 popup.wait_for_url('https://www.google.com/',timeout=20000)
 expect(popup.locator('h1')).to_have_text('Controlled Google navigation fixture')
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  for mode in ('grant','blocked','cancel-voice','cancel-screen','unsupported'):
   ctx=browser.new_context()
   seen=[]
   def intercept(route):
    seen.append(route.request.url)
    route.fulfill(status=200,content_type='text/html',body='<html><h1>Controlled Google navigation fixture</h1></html>')
   ctx.route('https://www.google.com/**',intercept)
   page=setup(ctx)
   if mode=='grant':
    with page.expect_popup(timeout=20000) as info:page.locator('#coreLiveApp').click()
    popup=info.value;target(popup)
    assert seen==['https://www.google.com/'],seen
    assert len(ctx.pages)==2
    assert page.evaluate('() => window.calls')=={'screen':1,'voice':1,'popup':1}
    expect(page.locator('#coreLiveDetails')).to_be_hidden()
    popup.close();page.bring_to_front()
    if page.locator('#coreLiveDialog').is_visible():page.locator('#coreLiveClose').click()
    assert page.evaluate('() => window.mockStream.getTracks().every(t=>t.readyState==="ended")')
    print('PASS actual Google tab opened exactly once from cumulative/replayed mock voice finals, screen grant and compact UI',flush=True)
   elif mode=='blocked':
    page.evaluate("() => {window.screenMode='deny';window.blockPopup=true;}")
    page.locator('#coreLiveApp').click();compact(page)
    expect(page.locator('#coreLiveActionMessage')).to_contain_text('Screen not shared')
    assert page.evaluate('() => window.calls.voice')==0
    page.locator('#coreLiveQuickVoice').click()
    expect(page.locator('#coreLiveOpenFallback')).to_be_visible()
    expect(page.locator('#coreLiveDetails')).to_be_hidden()
    assert page.evaluate('() => window.calls.popup')==1 and seen==[] and len(ctx.pages)==1
    with page.expect_popup(timeout=20000) as info:page.locator('#coreLiveOpenFallback').click()
    popup=info.value;target(popup)
    assert seen==['https://www.google.com/'] and len(ctx.pages)==2
    popup.close();page.bring_to_front()
    if page.locator('#coreLiveDialog').is_visible():page.locator('#coreLiveClose').click()
    print('PASS screen denial, explicit mic retry, popup blocked -> explicit exact Google link',flush=True)
   elif mode=='cancel-voice':
    page.evaluate("() => {window.voiceDelay=900;}")
    page.locator('#coreLiveApp').click()
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Listening')
    compact(page);page.locator('#coreLiveClose').click()
    expect(page.locator('#coreLiveDialog')).to_be_hidden()
    page.wait_for_timeout(1100)
    assert page.evaluate('() => window.calls.popup')==0 and seen==[]
    assert page.evaluate('() => window.mockStream.getTracks().every(t=>t.readyState==="ended")')
    print('PASS Stop cancels pending speech, stale finals and capture',flush=True)
   elif mode=='cancel-screen':
    page.evaluate("() => {window.screenMode='pending';}")
    page.locator('#coreLiveApp').click();compact(page)
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Choose screen')
    page.locator('#coreLiveClose').click()
    page.evaluate('() => window.resolveScreen()')
    page.wait_for_function('() => window.mockStream.getTracks().every(t=>t.readyState==="ended")')
    assert page.evaluate('() => window.calls.voice')==0 and seen==[]
    print('PASS Stop releases late granted capture; no mic/action',flush=True)
   else:
    page.evaluate("() => {Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:undefined});window.finalTask='Open Notepad';}")
    page.locator('#coreLiveApp').click();compact(page)
    expect(page.locator('#coreLiveActionMessage')).to_contain_text('Screen unavailable')
    assert page.evaluate('() => window.calls.voice')==0
    page.locator('#coreLiveQuickVoice').click()
    expect(page.locator('#coreLiveActionMessage')).to_contain_text('Other device tasks require the Windows companion')
    expect(page.locator('#coreLiveCompanionFallback')).to_be_visible()
    expect(page.locator('#coreLiveDetails')).to_be_hidden()
    assert page.evaluate('() => window.calls.popup')==0 and seen==[]
    page.locator('#coreLiveClose').click()
    print('PASS unsupported screen and unsupported device task stay compact/manual',flush=True)
   ctx.close()
  browser.close()
finally:
 server.shutdown();server.server_close()
