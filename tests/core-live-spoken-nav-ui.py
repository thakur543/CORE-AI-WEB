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
 b=page.locator('#coreLiveDialog').bounding_box();assert b['width']<=309 and b['height']<=200,b
def share(page):
 assert page.evaluate('()=>calls.screen===0 && calls.voice===0')
 page.locator('#coreLiveScreenMode').click()
 page.locator('#coreLiveShare').click()
 page.locator('#coreLiveCollapse').click()
def confirm_voice(page):
 page.locator('#coreLiveQuickVoice').click()
 expect(page.locator('#coreLiveNavigate')).to_be_enabled()
 assert page.evaluate('()=>calls.popup===0')
 page.locator('#coreLiveNavigate').click()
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
    page.keyboard.press('Control+Shift+Space')
    share(page)
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Sharing')
    assert page.evaluate('()=>calls.voice===0')
    with ctx.expect_page(timeout=20000) as info:confirm_voice(page)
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
    page.keyboard.press('Control+Shift+Space');compact(page)
    share(page)
    expect(page.locator('#coreLiveActionMessage')).to_contain_text('Screen not shared')
    assert page.evaluate('() => window.calls.voice')==0
    confirm_voice(page)
    expect(page.locator('#coreLiveOpenFallback')).to_be_visible()
    expect(page.locator('#coreLiveDetails')).to_be_hidden()
    assert page.evaluate('() => window.calls.popup')==1 and seen==[] and len(ctx.pages)==1
    with ctx.expect_page(timeout=20000) as info:page.locator('#coreLiveOpenFallback').click()
    popup=info.value;target(popup)
    assert seen==['https://www.google.com/'] and len(ctx.pages)==2
    popup.close();page.bring_to_front()
    if page.locator('#coreLiveDialog').is_visible():page.locator('#coreLiveClose').click()
    print('PASS screen denial, explicit mic retry, popup blocked -> explicit exact Google link',flush=True)
   elif mode=='cancel-voice':
    page.evaluate("() => {window.voiceDelay=900;}")
    page.keyboard.press('Control+Shift+Space')
    share(page)
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Sharing')
    page.locator('#coreLiveQuickVoice').click()
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Listening')
    compact(page);page.locator('#coreLiveClose').click()
    expect(page.locator('#coreLiveDialog')).to_be_hidden()
    page.wait_for_timeout(1100)
    assert page.evaluate('() => window.calls.popup')==0 and seen==[]
    assert page.evaluate('() => window.mockStream.getTracks().every(t=>t.readyState==="ended")')
    print('PASS Stop cancels pending speech, stale finals and capture',flush=True)
   elif mode=='cancel-screen':
    page.evaluate("() => {window.screenMode='pending';}")
    page.keyboard.press('Control+Shift+Space');compact(page)
    share(page)
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Choose screen')
    page.locator('#coreLiveClose').click()
    page.evaluate('() => window.resolveScreen()')
    page.wait_for_function('() => window.mockStream.getTracks().every(t=>t.readyState==="ended")')
    assert page.evaluate('() => window.calls.voice')==0 and seen==[]
    print('PASS Stop releases late granted capture; no mic/action',flush=True)
   else:
    page.evaluate("() => {Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:undefined});window.finalTask='Open Notepad';}")
    page.keyboard.press('Control+Shift+Space');compact(page)
    expect(page.locator('#coreLiveShare')).to_be_disabled()
    expect(page.locator('#coreLiveStatus')).to_contain_text('unavailable')
    assert page.evaluate('() => window.calls.voice')==0
    page.locator('#coreLiveQuickVoice').click()
    expect(page.locator('#coreLiveActionMessage')).to_contain_text('public website address')
    expect(page.get_by_text('Native setup',exact=True)).to_have_count(0)
    expect(page.locator('#coreLiveDetails')).to_be_hidden()
    assert page.evaluate('() => window.calls.popup')==0 and seen==[]
    page.locator('#coreLiveClose').click()
    print('PASS unsupported screen and unsupported device task stay compact/manual',flush=True)
   ctx.close()
  for spoken,expected_url in [
   ('Open YouTube','https://www.youtube.com/'),('Open GitHub','https://github.com/'),
   ('यूट्यूब खोलो','https://www.youtube.com/'),('github kholo','https://github.com/'),('గూగుల్ తెరువు','https://www.google.com/'),
   ('Open Wikipedia','https://www.wikipedia.org/'),('Open example.com','https://example.com/'),
   ('Open https://example.com/Path?q=Mixed','https://example.com/Path?q=Mixed'),
   ('Open http://example.com/','http://example.com/'),
   ('Open localhost',None),('Open https://127.0.0.1/',None),('Open https://foo.local/',None),
   ('Open https://192.168.1.4/',None),('Open https://user:password@example.com/',None),
   ('Open javascript:alert(1)',None),('Open file:///C:/Windows',None),
   ('Open Notepad',None),('Open example.com and github.com',None)]:
   ctx=browser.new_context();seen=[]
   def exact_route(route):
    seen.append(route.request.url);route.fulfill(status=200,content_type='text/html',body='<h1>Fixture</h1>')
   if expected_url:ctx.route(expected_url,exact_route)
   page=setup(ctx)
   page.evaluate('(s)=>{window.finalTask=s;window.screenMode="deny"}',spoken)
   page.keyboard.press('Control+Shift+Space');compact(page)
   if expected_url:
    with ctx.expect_page(timeout=20000) as info:confirm_voice(page)
    popup=info.value;popup.wait_for_url(expected_url,timeout=20000)
    expect(popup.locator('h1')).to_have_text('Fixture')
    assert seen==[expected_url],seen
    assert page.evaluate('()=>calls.popup')==1
    print('PASS actual destination once',spoken,expected_url,flush=True)
   else:
    page.locator('#coreLiveQuickVoice').click()
    expect(page.locator('#coreLiveActionMessage')).to_contain_text('public website address')
    assert page.evaluate('()=>calls.popup')==0
    assert len(ctx.pages)==1
    compact(page);print('PASS rejected ambiguous/local/unsafe/unsupported command',spoken,flush=True)
   ctx.close()
  ctx=browser.new_context();seen=[]
  ctx.route('https://www.youtube.com/**',lambda route:(seen.append(route.request.url),route.fulfill(status=200,content_type='text/html',body='<h1>Fixture</h1>')))
  page=setup(ctx)
  page.evaluate('()=>{window.finalTask="Open YouTube";window.screenMode="deny";window.blockPopup=true}')
  page.keyboard.press('Control+Shift+Space');confirm_voice(page)
  expect(page.locator('#coreLiveOpenFallback')).to_have_attribute('href','https://www.youtube.com/')
  with ctx.expect_page(timeout=20000) as info:page.locator('#coreLiveOpenFallback').click()
  info.value.wait_for_url('https://www.youtube.com/')
  assert seen==['https://www.youtube.com/'];ctx.close()
  print('PASS dynamic explicit fallback opens exact requested destination',flush=True)
  # Real mobile browser navigation, mocked on-device speech only.
  for mode in ('typed','voice','blocked','reject'):
   ctx=browser.new_context(**p.devices['Pixel 7']);seen=[]
   ctx.route('https://www.youtube.com/**',lambda route:(seen.append(route.request.url),route.fulfill(status=200,content_type='text/html',body='<h1>Phone fixture</h1>')))
   page=setup(ctx);page.evaluate('()=>{window.finalTask="Open YouTube"}')
   page.locator('#navOpen').click();page.keyboard.press('Control+Shift+Space')
   expect(page.locator('#coreLiveDetails')).to_be_hidden()
   assert page.evaluate('()=>calls.screen===0 && calls.voice===0 && calls.popup===0')
   if mode!='voice':page.locator('#coreLiveTaskToggle').click()
   assert not page.locator('#coreLiveAdvanced').evaluate('(e)=>e.open')
   if mode=='reject':
    for invalid in ('Open Notepad','Open localhost','Open https://192.168.1.4/'):
     page.locator('#coreLiveTask').fill(invalid)
     expect(page.locator('#coreLiveNavigate')).to_be_disabled()
    assert len(ctx.pages)==1 and seen==[]
   else:
    if mode=='voice':
     page.locator('#coreLiveQuickVoice').click()
     expect(page.locator('#coreLiveTask')).to_have_value('Open YouTube')
    else:page.locator('#coreLiveTask').fill('Open YouTube')
    expect(page.locator('#coreLiveNavigate')).to_be_enabled()
    assert page.evaluate('()=>calls.popup')==0 and seen==[]
    if mode=='blocked':
     page.evaluate('()=>window.blockPopup=true')
     page.locator('#coreLiveNavigate').click()
     expect(page.locator('#coreLiveOpenFallback')).to_have_attribute('href','https://www.youtube.com/')
     with ctx.expect_page() as info:page.locator('#coreLiveOpenFallback').click()
    else:
     with ctx.expect_page() as info:page.locator('#coreLiveNavigate').click()
    popup=info.value;popup.wait_for_url('https://www.youtube.com/')
    expect(popup.locator('h1')).to_have_text('Phone fixture')
    assert seen==['https://www.youtube.com/'],seen
   print('PASS mobile',mode,'explicit website navigation with no capture/automatic popups',flush=True)
   ctx.close()
  browser.close()
finally:
 server.shutdown();server.server_close()
