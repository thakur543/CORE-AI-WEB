"""Real app-entry smoke with synthetic capture and local-only speech mocks."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import functools,threading,base64,os
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Xl2sAAAAASUVORK5CYII=')
desktop="""() => {
 window.captureCalls=0; window.voiceCalls=0;
 Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async opts=>{
  if(opts.audio!==false)throw Error('Audio capture forbidden');
  window.captureCalls++;
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
  const ctx=canvas.getContext('2d');ctx.fillStyle='blue';ctx.fillRect(0,0,320,180);
  window.syntheticStream=canvas.captureStream(10);
  setTimeout(()=>{ctx.fillStyle='red';ctx.fillRect(0,0,5,5)},100);
  return window.syntheticStream;
 }});
 class LocalSpeech {
  static async available(opts){if(!opts.processLocally)throw Error('Not local');return 'available'}
  start(){if(!this.processLocally)throw Error('Not local');window.voiceCalls++;this.onstart?.();setTimeout(()=>{this.onresult({resultIndex:0,results:[Object.assign([{transcript:'calculate 25 plus 37'}],{isFinal:true})]});this.onend()},350)}
  abort(){}
 }
 LocalSpeech.prototype.processLocally=false;
 window.SpeechRecognition=LocalSpeech;
}"""
def check_entry(page,mobile):
 button=page.locator('#coreLiveApp')
 expect(button).to_have_count(1)
 expect(page.locator('#navDrawer .nav-user #navProfile + #coreLiveApp')).to_have_count(1)
 assert button.get_attribute('title')=='Open CORE Live'
 assert button.get_attribute('aria-label')=='Open CORE Live'
 assert button.get_attribute('aria-controls')=='coreLiveDialog'
 expect(button).to_be_visible()
 assert button.locator('img').evaluate('(img)=>img.complete && img.naturalWidth>0')
 assert button.locator('img').get_attribute('src')=='./assets/core-live-mark.svg?v=glint2'
 b=button.bounding_box();profile=page.locator('#navProfile').bounding_box()
 assert abs(b['width']-b['height'])<1 and b['width'] >= (44 if mobile else 36),b
 assert abs((b['y']+b['height']/2)-(profile['y']+profile['height']/2))<8,(b,profile)
 assert b['x']>=profile['x']+profile['width']-2,(b,profile)
 assert button.evaluate('(e)=>getComputedStyle(e).borderRadius')=='50%'
def settle(page):
 page.evaluate("() => Promise.all(document.querySelector('#coreLiveDialog').getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))")
def check_compact(page):
 settle(page)
 dlg=page.locator('#coreLiveDialog');expect(dlg).to_be_visible()
 expect(page.locator('#coreLiveDetails')).to_be_hidden()
 assert not dlg.evaluate('(e)=>e.matches(":modal")')
 size=dlg.bounding_box();assert size['height']<=120 and size['width']<=309,size
 check_glass_pill(page,False)
 assert page.locator('.core-live-float-mark img').get_attribute('src')=='./assets/core-live-mark.svg?v=glint2'
 assert page.locator('.core-live-float-mark img').evaluate('(img)=>img.complete && img.naturalWidth>0')
def check_glass_pill(page,mobile):
 settle(page)
 pill=page.locator('.core-live-pill');size=pill.bounding_box()
 assert size['width']<=309 and size['height']<=(62 if mobile else 53),size
 assert pill.locator('.core-live-float-mark img').is_visible()
 assert pill.evaluate('(e)=>getComputedStyle(e).backdropFilter.includes("blur(8px)") && getComputedStyle(e).backdropFilter.includes("saturate(1.45)")')
 assert pill.evaluate('(e)=>getComputedStyle(e).boxShadow.includes("18px")')
 assert pill.evaluate('(e)=>getComputedStyle(e).backgroundColor.includes("0.19")')
 for control in ('#coreLiveScreenMode','#coreLiveQuickVoice','#coreLiveTaskToggle','#coreLiveClose'):
  el=page.locator(control);expect(el).to_be_visible();box=el.bounding_box()
  assert box['width']>=(44 if mobile else 36) and box['height']>=(44 if mobile else 36),box
  assert box['x']>=size['x'] and box['x']+box['width']<=size['x']+size['width']+1,(control,box,size)
 status=page.locator('#coreLiveSessionStatus');assert status.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1'),status.inner_text()
def check_phone(page):
 check_glass_pill(page,True)
 expect(page.locator('#coreLiveDialog')).to_be_visible()
 expect(page.locator('#coreLiveDetails')).to_be_hidden()
 assert page.locator('#coreLiveShare').is_disabled()
def check_prompt(page):
 settle(page)
 expect(page.locator('#coreLiveDetails')).to_be_visible()
 expect(page.locator('#coreLiveTask')).to_be_visible()
 assert not page.locator('#coreLiveAdvanced').evaluate('(e)=>e.open')
 panel=page.locator('#coreLiveDetails').bounding_box()
 assert panel['width']<=373 and panel['height']<=(330 if page.locator('#coreLiveReply').is_visible() else 235),panel
 expect(page.locator('#coreLiveOfflineInstall')).to_be_hidden()
def create_profile(page):
 page.get_by_role('button',name='Create a local account',exact=True).click()
 page.locator('#accountKey').fill('live-icon-fixture@example.com')
 page.locator('#accountPass').fill('synthetic profile passphrase')
 page.locator('#accountRepeat').fill('synthetic profile passphrase')
 page.get_by_role('button',name='Continue',exact=True).click()
 page.get_by_role('button',name='Allow device storage',exact=True).click()
 expect(page.locator('#accountDialog')).not_to_be_visible(timeout=30000)
 expect(page.locator('#navName')).not_to_have_text('Guest',timeout=30000)
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
  for mobile in (False,True):
   ctx=browser.new_context(**(p.devices['Pixel 7'] if mobile else {'user_agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'}))
   page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url);page.get_by_role('button',name='Use as guest',exact=True).click()
   if mobile:
    page.evaluate("() => { Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:undefined}); window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined }")
    # Open the side navigation on the emulated phone.
    page.locator('#navOpen').click()
   else:
    page.evaluate(desktop)
    page.locator('#navCollapse').click()
    expect(page.locator('#coreLiveApp')).to_be_hidden()
    page.locator('#navExpand').click()
   check_entry(page,mobile)
   expect(page.locator('#navName')).to_have_text('Guest')
   out=root/'artifacts';out.mkdir(exist_ok=True)
   page.screenshot(path=out/('core-live-profile-mobile.png' if mobile else 'core-live-profile-desktop.png'))
   page.evaluate("""() => {
    window.spoken=[];
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
     getVoices:()=>[{name:'remote-test',lang:'en-IN',localService:false},{name:'local-test',lang:'en-IN',localService:true}],
     speak:u=>{if(!u.voice.localService)throw Error('Remote voice forbidden');window.spoken.push(u.text);u.onend?.()},cancel:()=>{}
    }});
    window.SpeechSynthesisUtterance=class { constructor(t){this.text=t} };
   }""")
   if mobile:page.locator('#coreLiveApp').click()
   else:page.locator('#coreLiveApp').focus();page.locator('#coreLiveApp').press('Enter')

   check_phone(page) if mobile else check_compact(page)
   page.screenshot(path=out/('core-live-compact-mobile.png' if mobile else 'core-live-compact-desktop.png'))
   assert page.url.startswith(url), 'No automatic navigation'
   if mobile:
    expect(page.locator('#coreLiveActionNotice')).to_be_hidden()
    page.locator('#coreLiveQuickVoice').click()
    expect(page.locator('#coreLiveDetails')).to_be_hidden()
    expect(page.locator('#coreLiveActionMessage')).to_contain_text('Voice needs optional setup')
    expect(page.locator('#coreLiveVoiceSetup')).to_contain_text('47 MB')
    page.locator('#coreLiveTaskToggle').click()
    page.locator('#coreLiveAdvanced > summary').click()
    expect(page.locator('#coreLiveOfflineInstall')).to_be_visible()
   else:
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Ready')
    assert page.evaluate('() => window.captureCalls')==0
    page.locator('#coreLiveScreenMode').click()
    page.locator('#coreLiveShare').click()
    page.locator('#coreLiveScreenOptions summary').click()
    page.locator('#coreLiveCollapse').click()
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Sharing')
    assert page.evaluate('() => window.captureCalls')==1
    assert page.evaluate('() => window.voiceCalls')==0
    page.locator('#coreLiveQuickVoice').click()
    expect(page.locator('#coreLiveTask')).to_have_value('calculate 25 plus 37')
    expect(page.locator('#coreLiveDetails')).to_be_hidden()
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Sharing')
    assert page.evaluate('() => window.voiceCalls')==1
    expect(page.locator('#liveAnswer')).to_have_text('62')
    check_glass_pill(page,False)
    assert page.locator('#coreLiveDialog').bounding_box()['height']<=160
    page.locator('#coreLiveTaskToggle').click()
    check_prompt(page)
    page.locator('#coreLiveAdvanced > summary').click()
   expect(page.locator('#coreLiveDetails')).to_be_visible()
   page.locator('#coreLiveSetupOptions summary').click()
   if mobile:expect(page.locator('#coreLivePhoneSetup')).to_be_visible()
   else:assert 'not available on this public app' in page.locator('#coreLiveSetupOptions').inner_text()
   assert page.locator('#coreLiveLaunchSetup').get_attribute('href').endswith('/CORE-LIVE-NATIVE-OVERLAY.md')
   assert page.locator('#coreLiveLaunchSetup').is_visible() == (not mobile)
   page.locator('#coreLiveSetupOptions summary').click()
   page.locator('#coreLiveScreenOptions summary').click()
   if mobile:
    assert page.locator('#coreLiveShare').is_disabled()
   else:
    page.wait_for_function("() => document.querySelector('#coreLiveVideo').videoWidth>0")
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Sharing')
    assert page.evaluate('() => window.captureCalls')==1
    page.locator('#coreLiveCollapse').click()
    expect(page.locator('#coreLiveDetails')).to_be_hidden()
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Sharing')
    page.locator('#coreLiveTaskToggle').click()
    page.locator('#coreLiveAdvanced > summary').click()
    page.locator('#coreLiveFreeze').click()
    assert page.locator('#liveCrop').is_visible()
    assert page.locator('#coreLiveFrame').evaluate('(e)=>e.width===320')
    expect(page.locator('#coreLiveSessionStatus')).to_have_text('Ready')
    assert page.evaluate("() => window.syntheticStream.getTracks().every(t=>t.readyState==='ended')")
   with page.expect_file_chooser() as choice:
    if mobile:page.locator('#coreLiveQuickScreenshot').click()
    else:page.locator('label[for=coreLiveFile]').click()
   if mobile:
    page.evaluate("() => {window.fixtureHidden=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.fixtureHidden});document.dispatchEvent(new Event('visibilitychange'));}")
    expect(page.locator('#coreLiveDialog')).to_be_visible()
   choice.value.set_files({'name':'safe.png','mimeType':'application/octet-stream' if mobile else 'image/png','buffer':png})
   if mobile:
    page.evaluate("() => {window.fixtureHidden=false;document.dispatchEvent(new Event('visibilitychange'));}")
   
   page.locator('#liveCrop').wait_for(state='visible')
   assert page.locator('#liveCrop').evaluate('(e)=>e.width===1')
   assert 'No upload' in page.locator('#coreLiveStatus').inner_text()
   if mobile:
    page.evaluate("() => {window.fixtureHidden=true;document.dispatchEvent(new Event('visibilitychange'));window.fixtureHidden=false;}")
   else:page.locator('#coreLiveClose').click()
   expect(page.locator('#coreLiveDialog')).to_be_hidden()
   assert page.locator('#coreLiveImage').get_attribute('src') is None
   assert page.locator('#coreLiveTask').input_value()==''
   if mobile:page.locator('#navOpen').click()
   page.locator('#coreLiveApp').click()
   if mobile:check_phone(page)
   else:
    check_compact(page)
    expect(page.locator('#coreLiveTask')).to_have_value('')
   page.locator('#coreLiveTaskToggle').click()
   check_prompt(page)
   page.locator('#coreLiveTask').fill('Calculate 25 plus 37')
   page.locator('#coreLiveAsk').click()
   expect(page.locator('#coreLiveReply')).to_contain_text('62',timeout=30000)
   page.locator('#coreLiveAdvanced > summary').click()
   page.locator('#coreLiveSpeak').click()
   assert page.evaluate("window.spoken.length===1 && window.spoken[0].includes('62')")
   page.locator('#coreLiveAutoSpeak').check()
   page.locator('#coreLiveAsk').click()
   page.wait_for_function("() => window.spoken.length===2")
   page.locator('#coreLiveDraft').click()
   page.locator('#coreLiveDialog').wait_for(state='hidden')
   assert page.locator('#promptInput').input_value()=='Calculate 25 plus 37'
   assert page.locator('#coreLiveImage').get_attribute('src') is None
   assert page.locator('#coreLiveTask').input_value()==''
   health=page.evaluate('async () => await window.BrowserLM.start()')
   assert health['chat_parameters']==3856154
   assert not errors,errors
   print('PASS', ('mobile' if mobile else 'desktop'), 'local-only preview/stop, actual local model answer 62, local TTS mock, task draft, original model',flush=True)
   ctx.close()
   # Real local account flow in fresh browser context, never external sign-in.
   profileCtx=browser.new_context(**(p.devices['Pixel 7'] if mobile else {}))
   profilePage=profileCtx.new_page()
   profilePage.goto(url)
   create_profile(profilePage)
   profilePage.evaluate("() => { Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:undefined}); }")
   if mobile:profilePage.locator('#navOpen').click()
   check_entry(profilePage,mobile)
   profilePage.locator('#coreLiveApp').click()
   if mobile:check_phone(profilePage)
   else:check_compact(profilePage)
   profilePage.locator('#coreLiveTaskToggle').click()
   check_prompt(profilePage)
   profilePage.locator('#coreLiveAdvanced > summary').click()
   profilePage.locator('#coreLiveVoiceLang').select_option('te-IN')
   profilePage.locator('#livePersonal summary').click()
   profilePage.locator('#liveRules').fill('Never open Plugins')
   profilePage.locator('#livePace').select_option('slow')
   profilePage.locator('#liveScan').select_option('fast')
   profilePage.locator('#livePreferred').select_option('projects')
   profilePage.locator('#liveNoteBg').fill('#762156')
   profilePage.locator('#liveSave').check()
   profilePage.wait_for_function("()=>CoreProfile.liveOptions()?.pace==='slow'")
   profilePage.locator('#liveRememberLanguage').check()
   profilePage.wait_for_function("()=>CoreProfile.liveLanguage()==='te-IN'")
   profilePage.locator('#coreLiveClose').click()
   if mobile:profilePage.locator('#navOpen').click()
   profilePage.locator('#coreLiveApp').click()
   expect(profilePage.locator('#coreLiveVoiceLang')).to_have_value('te-IN')
   expect(profilePage.locator('#liveRules')).to_have_value('Never open Plugins')
   expect(profilePage.locator('#livePace')).to_have_value('slow')
   expect(profilePage.locator('#liveScan')).to_have_value('fast')
   expect(profilePage.locator('#livePreferred')).to_have_value('projects')
   expect(profilePage.locator('#liveNoteBg')).to_have_value('#762156')
   assert not profilePage.locator('#liveListenPlan').is_checked()
   assert not profilePage.locator('#liveTalk').is_checked()
   profilePage.locator('#coreLiveTaskToggle').click()
   profilePage.locator('#coreLiveTask').fill('Calculate 25 plus 37')
   profilePage.locator('#coreLiveAsk').click()
   expect(profilePage.locator('#coreLiveReply')).to_contain_text('62',timeout=30000)
   profilePage.locator('#coreLiveAdvanced > summary').click()
   profilePage.locator('#livePersonal summary').click()
   profilePage.locator('#liveForget').click()
   profilePage.wait_for_function("()=>CoreProfile.liveOptions()===null && CoreProfile.liveLanguage()===''")
   profilePage.evaluate("() => window.dispatchEvent(new CustomEvent('coreprofile',{detail:{reset:true}}))")
   expect(profilePage.locator('#coreLiveDialog')).to_be_hidden()
   assert profilePage.locator('#coreLiveTask').input_value()==''
   print('PASS', ('mobile' if mobile else 'desktop'), 'profile icon beside signed-in username, same local answer 62',flush=True)
   profileCtx.close()
  # Check the complete Assistant input pipeline separately from Live speech.
  dialogue=browser.new_context(service_workers='block')
  chat=dialogue.new_page()
  external=[]
  def local_only(route):
   if route.request.url.startswith(url):return route.continue_()
   external.append(route.request.url);route.abort()
  chat.route('**/*',local_only)
  chat.goto(url)
  chat.get_by_role('button',name='Use as guest',exact=True).click()
  for i,(text,expected) in enumerate([
    ('What does sus mean in chat?', 'suspicious'),
    ('Use it in a sentence', 'link looks sus'),
    ('I have a chemistry exam tomorrow','chemistry'),
    ('Can we make a plan for 30 minutes?', '30 minutes'),
    ('Whta is photosyntheis in simpel words?', 'sunlight'),
    ('im so boredd rn','guessing game')]):
   chat.locator('#followupInput' if i else '#promptInput').fill(text)
   chat.locator('#followupSend' if i else '#sendButton').click()
   expect(chat.locator('.message.assistant').last).to_contain_text(expected,timeout=30000)
   expect(chat.locator('#followupSend')).to_be_enabled(timeout=30000)
  assert not external,external
  dialogue.close()
  print('PASS offline CORE AI guest conversation through the actual worker and chat input',flush=True)
  from live_direct import exercise
  exercise(browser,p,url)
  browser.close()
finally:
 server.shutdown();server.server_close()
