"""Real Vosk WASM and upstream recorded speech via Chromium fake microphone.
No generated audio or simulated ASR result in the recognition test."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import time, functools, hashlib, os, re, tempfile, threading, urllib.request
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
runtime='https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js'
model='https://raw.githubusercontent.com/ccoreilly/vosk-browser/49772cd2fb0da14645cb73cea431a2ce6c6e90d0/models/vosk-model-small-en-us-0.15.tar.gz'
audio='https://raw.githubusercontent.com/alphacep/vosk-api/62eff59f481bed86f32c16f0b5748902fee6a8f6/python/example/test.wav'
specs=[
 (runtime,'vosk.js',5804767,'29504515526e974f4cb053cf08811c4de5fb2a74007c0a5a957db50eaa8d5d0c'),
 (model,'model.tar.gz',41184862,'f0b24bb92a48ca575b6a96500d6b543f0f079c573dfe85bbe16001fc0404e1d8'),
 (audio,'test.wav',265914,'dcfea5712c43a43ba7ae8083afb39d36993e5a69c46e88b68aaa72b65cb615bb')]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
try:
 with tempfile.TemporaryDirectory() as temp, sync_playwright() as p:
  temp=Path(temp)
  for source,name,n,sha in specs:
   print('Verifying',name,flush=True)
   fallback={runtime:'https://unpkg.com/vosk-browser@0.0.8/dist/vosk.js',
             model:'https://api.github.com/repos/ccoreilly/vosk-browser/git/blobs/e3d1cd066774967367b0a0f313cbb6379587d353',
             audio:'https://cdn.jsdelivr.net/gh/alphacep/vosk-api@62eff59f481bed86f32c16f0b5748902fee6a8f6/python/example/test.wav'}
   for attempt,address in enumerate((source,fallback[source],source)):
    try:
     request=urllib.request.Request(address,headers={'Accept':'application/vnd.github.raw+json'} if address.startswith('https://api.github.com/') else {})
     with urllib.request.urlopen(request,timeout=70) as r:data=r.read(n+1)
     break
    except OSError:
     if attempt==2:raise
     time.sleep(2)
   assert len(data)==n and hashlib.sha256(data).hexdigest()==sha,(name,len(data))
   (temp/name).write_bytes(data)
  print('PASS verified upstream WASM, compact model and open-source recorded speech fixture',flush=True)
  browser=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+str(temp/'test.wav'),'--use-fake-ui-for-media-stream'])
  ctx=browser.new_context(**p.devices['Pixel 7'])
  ctx.grant_permissions(['microphone'],origin=url)
  requests=[];mic=[]
  def pack(route):
   requests.append((route.request.method,route.request.url))
   name='vosk.js' if route.request.url==runtime else 'model.tar.gz'
   route.fulfill(path=temp/name,content_type='application/javascript' if name=='vosk.js' else 'application/gzip',headers={'Access-Control-Allow-Origin':'*'})
  ctx.route(runtime,pack);ctx.route(model,pack)
  page=ctx.new_page()
  page.on('console',lambda msg: print('BROWSER',msg.type,msg.text[:500],flush=True) if msg.type=='error' else None)
  page.on('pageerror',lambda e:print('PAGEERROR',e,flush=True))
  page.goto(url);page.get_by_role('button',name='Use as guest',exact=True).click()
  page.wait_for_function('()=>!!navigator.serviceWorker.controller',timeout=60000)
  page.evaluate("""() => {
   window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined;
   window.micCalls=0;window.micStreams=[];window.voiceWorkers=[];
   const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
   navigator.mediaDevices.getUserMedia=async opts=>{if(opts.video!==false)throw Error('Forbidden video');window.micCalls++;const s=await get(opts);window.micStreams.push(s);return s;};
   const WorkerNative=window.Worker;
   window.Worker=class extends WorkerNative{constructor(...args){super(...args);this.fixtureStopped=false;window.voiceWorkers.push(this);}terminate(){this.fixtureStopped=true;return super.terminate();}};
  }""")
  page.locator('#navOpen').click();page.keyboard.press('Control+Shift+Space')
  expect(page.locator('#coreLiveDetails')).to_be_hidden()
  page.locator('#coreLiveQuickVoice').click()
  expect(page.locator('#coreLiveActionMessage')).to_contain_text('Voice needs optional setup')
  expect(page.locator('#coreLiveTask')).to_be_hidden()
  assert not page.locator('#coreLiveAdvanced').evaluate('(e)=>e.open')
  expect(page.locator('#coreLiveOfflineInstall')).to_be_hidden()
  assert requests==[] and page.evaluate('()=>micCalls')==0
  page.locator('#coreLiveVoiceSetup').click()
  expect(page.locator('#coreLiveActionMessage')).to_contain_text('Voice ready',timeout=90000)
  expect(page.locator('#coreLiveDetails')).to_be_hidden()
  assert requests==[('GET',runtime),('GET',model)] and page.evaluate('()=>micCalls')==0,requests
  print('PASS explicit opt-in, verified 47 MB pack locally cached with no microphone',flush=True)
  # Truly offline inference from actual recorded WAV supplied through Chromium's fake microphone.
  ctx.set_offline(True)
  expect(page.locator('#coreLiveDetails')).to_be_hidden()
  page.locator('#coreLiveQuickVoice').click()
  expect(page.locator('#coreLiveOfflineStatus')).to_contain_text('Listening offline',timeout=90000)
  expect(page.locator('#coreLiveDetails')).to_be_hidden()
  expect(page.locator('#coreLiveTask')).to_have_value(re.compile(r'one zero zero zero'),timeout=35000)
  expect(page.locator('#coreLiveOfflineStatus')).to_contain_text('transcribed locally')
  assert page.evaluate("()=>micCalls===1 && micStreams[0].getTracks().every(t=>t.readyState==='ended') && voiceWorkers.some(w=>w.fixtureStopped)")
  assert page.locator('#coreLiveNavigate').is_disabled() and len(ctx.pages)==1
  assert requests==[('GET',runtime),('GET',model)]
  print('PASS actual Vosk offline speech final:',page.locator('#coreLiveTask').input_value(),'; mic and ASR worker stopped; no automatic navigation or network',flush=True)
  page.locator('#coreLiveTaskToggle').click()
  page.locator('#coreLiveAdvanced > summary').click()
  # Real active audio must stop on normal page background, profile reset, and timeout.
  def reopen():
   if page.locator('#accountDialog').is_visible():page.get_by_role('button',name='Use as guest',exact=True).click()
   page.locator('#navOpen').click();page.keyboard.press('Control+Shift+Space')
   page.locator('#coreLiveTaskToggle').click();page.locator('#coreLiveAdvanced > summary').click()
   expect(page.locator('#coreLiveOfflineStart')).to_be_visible(timeout=10000)
  def check_released():
   assert page.evaluate("()=>micStreams.every(s=>s.getTracks().every(t=>t.readyState==='ended')) && voiceWorkers.at(-1).fixtureStopped")
  for reason in ('hidden','logout','timeout'):
   if reason=='timeout':
    page.evaluate("""() => {const original=window.setTimeout;window.setTimeout=(fn,ms,...rest)=>{if(ms===300000)window.fixtureTimeout=fn;return original(fn,ms,...rest);}}""")
   page.locator('#coreLiveOfflineStart').click()
   expect(page.locator('#coreLiveOfflineStatus')).to_contain_text('Listening offline',timeout=90000)
   if reason=='hidden':
    page.evaluate("()=>{window.testHidden=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.testHidden});document.dispatchEvent(new Event('visibilitychange'));window.testHidden=false;}")
   elif reason=='logout':page.evaluate("()=>window.dispatchEvent(new CustomEvent('coreprofile',{detail:{reset:true}}))")
   else:page.evaluate("()=>window.fixtureTimeout()")
   if reason=='timeout':expect(page.locator('#coreLiveOfflineStatus')).to_contain_text('five minutes')
   else:expect(page.locator('#coreLiveDialog')).to_be_hidden()
   check_released()
   if reason!='timeout':reopen()
   print('PASS real active microphone and ASR worker released on',reason,flush=True)
  # Synchronous AudioContext construction failure must not leave a stale handle.
  page.evaluate("()=>{window.originalContext=window.AudioContext;window.AudioContext=class{constructor(){throw Error('fixture')}};}")
  page.locator('#coreLiveOfflineStart').click()
  expect(page.locator('#coreLiveOfflineStatus')).to_contain_text('Local audio is not supported')
  expect(page.locator('#coreLiveOfflineStart')).to_be_visible()
  page.evaluate("()=>window.AudioContext=window.originalContext")
  print('PASS synchronous audio initialization failure releases stale handle',flush=True)
  before_denial=page.evaluate('()=>micCalls')
  # A permission-denied result is explicitly injected, while model itself is real.
  page.evaluate("()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('fixture','NotAllowedError')}}")
  page.locator('#coreLiveOfflineStart').click()
  expect(page.locator('#coreLiveOfflineStatus')).to_contain_text('Microphone permission denied',timeout=90000)
  print('PASS simulated permission denial with real model, no unapproved capture',flush=True)
  # Cancel model loading immediately. The UI must not retain a pending new mic.
  page.locator('#coreLiveOfflineStart').click()
  page.locator('#coreLiveOfflineStop').click()
  expect(page.locator('#coreLiveOfflineStart')).to_be_visible()
  page.wait_for_timeout(1500)
  assert page.evaluate('()=>micCalls')==before_denial
  print('PASS Stop cancels pending model load',flush=True)
  # A separate, explicitly MOCKED recognizer final proves dispatch uses the
  # same safe command path and opens only after the user taps Open website.
  page.evaluate("""() => {
    window.CoreOfflineVoice={...window.CoreOfflineVoice,start:({onState,onFinal})=>{
    onState('Listening offline fixture');const id=setTimeout(()=>onFinal('Open YouTube'),300);return{stop:()=>clearTimeout(id)};}};
  }""")
  page.locator('#coreLiveOfflineStart').click()
  expect(page.locator('#coreLiveTask')).to_have_value('Open YouTube')
  assert len(ctx.pages)==1
  ctx.set_offline(False)
  ctx.route('https://www.youtube.com/**',lambda r:r.fulfill(body='<h1>Controlled fixture</h1>',content_type='text/html'))
  with ctx.expect_page() as info:page.locator('#coreLiveNavigate').click()
  info.value.wait_for_url('https://www.youtube.com/')
  expect(info.value.locator('h1')).to_have_text('Controlled fixture')
  info.value.close(); page.bring_to_front()
  if not page.locator('#coreLiveDialog').is_visible():
   page.locator('#navOpen').click();page.keyboard.press('Control+Shift+Space')
  if not page.locator('#coreLiveDetails').is_visible():page.locator('#coreLiveTaskToggle').click()
  if not page.locator('#coreLiveAdvanced').evaluate('(e)=>e.open'):page.locator('#coreLiveAdvanced > summary').click()
  expect(page.locator('#coreLiveOfflineRemove')).to_be_visible()
  page.locator('#coreLiveOfflineRemove').click()
  expect(page.locator('#coreLiveOfflineInstall')).to_be_visible()
  assert not page.evaluate("()=>caches.keys().then(k=>k.some(x=>x.startsWith('core-ai-offline-voice:')))")
  print('PASS mocked command final, real explicit website opening; remove pack',flush=True)
  ctx.close();browser.close()
finally:
 server.shutdown();server.server_close()
