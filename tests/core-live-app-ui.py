"""Real app-entry smoke with synthetic capture and local-only speech mocks."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import functools,threading,base64
from playwright.sync_api import sync_playwright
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
  start(){if(!this.processLocally)throw Error('Not local');window.voiceCalls++;this.onresult({results:[[{transcript:'calculate 25 plus 37'}]]});this.onend()}
  abort(){}
 }
 LocalSpeech.prototype.processLocally=false;
 window.SpeechRecognition=LocalSpeech;
}"""
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  for mobile in (False,True):
   ctx=browser.new_context(**(p.devices['Pixel 7'] if mobile else {'user_agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'}))
   page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url);page.get_by_role('button',name='Use as guest',exact=True).click()
   if mobile:
    page.evaluate("() => { Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:undefined}); window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined }")
    # Open the side navigation on the emulated phone.
    page.locator('#navOpen').click()
   else:page.evaluate(desktop)
   page.evaluate("""() => {
    window.spoken=[];
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
     getVoices:()=>[{name:'remote-test',lang:'en-IN',localService:false},{name:'local-test',lang:'en-IN',localService:true}],
     speak:u=>{if(!u.voice.localService)throw Error('Remote voice forbidden');window.spoken.push(u.text);u.onend?.()},cancel:()=>{}
    }});
    window.SpeechSynthesisUtterance=class { constructor(t){this.text=t} };
   }""")
   page.locator('#coreLiveApp').click()
   page.locator('#coreLiveDialog').wait_for(state='visible')
   assert 'not available on this public app' in page.locator('#coreLiveDialog').inner_text()
   assert page.locator('#coreLiveLaunchSetup').get_attribute('href').endswith('/CORE-LIVE-LAUNCHER.md')
   assert page.locator('#coreLiveLaunchSetup').is_visible() == (not mobile)
   assert page.url.startswith(url), 'No automatic navigation'
   if mobile:
    assert page.locator('#coreLiveShare').is_disabled()
    page.locator('#coreLiveVoice').click()
    assert 'unavailable' in page.locator('#coreLiveVoiceStatus').inner_text()
   else:
    assert page.evaluate('window.captureCalls')==0
    page.locator('#coreLiveShare').click()
    page.wait_for_function("document.querySelector('#coreLiveVideo').videoWidth>0")
    assert page.evaluate('window.captureCalls')==1
    page.locator('#coreLiveFreeze').click()
    assert page.locator('#coreLiveFrame').is_visible()
    assert page.evaluate("window.syntheticStream.getTracks().every(t=>t.readyState==='ended')")
    page.locator('#coreLiveVoice').click()
    assert 'calculate 25 plus 37'==page.locator('#coreLiveTask').input_value()
    assert page.evaluate('window.voiceCalls')==1
   page.locator('#coreLiveFile').set_input_files({'name':'safe.png','mimeType':'image/png','buffer':png})
   page.locator('#coreLiveImage').wait_for(state='visible')
   assert 'not uploaded or analyzed' in page.locator('#coreLiveStatus').inner_text()
   page.locator('#coreLiveStop').click()
   assert page.locator('#coreLiveImage').is_hidden()
   assert page.locator('#coreLiveTask').input_value()==''
   page.locator('#coreLiveTask').fill('Calculate 25 plus 37')
   page.locator('#coreLiveAsk').click()
   page.wait_for_function("document.querySelector('#coreLiveReply').innerText.includes('62')")
   page.locator('#coreLiveSpeak').click()
   assert page.evaluate("window.spoken.length===1 && window.spoken[0].includes('62')")
   page.locator('#coreLiveAutoSpeak').check()
   page.locator('#coreLiveAsk').click()
   page.wait_for_function("window.spoken.length===2")
   page.locator('#coreLiveDraft').click()
   page.locator('#coreLiveDialog').wait_for(state='hidden')
   assert page.locator('#promptInput').input_value()=='Calculate 25 plus 37'
   assert page.locator('#coreLiveImage').get_attribute('src') is None
   assert page.locator('#coreLiveTask').input_value()==''
   health=page.evaluate('async () => await window.BrowserLM.start()')
   assert health['chat_parameters']==2552832
   assert not errors,errors
   print('PASS', ('mobile' if mobile else 'desktop'), 'local-only preview/stop, actual local model answer 62, local TTS mock, task draft, original model',flush=True)
   ctx.close()
  browser.close()
finally:
 server.shutdown();server.server_close()
