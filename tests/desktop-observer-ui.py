"""Interactive Chromium test using a fake consent observer, never the real OS."""
from pathlib import Path
import sys,threading,os,time
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'tools'))
from action_preview_server import make_server
calls=[]
def mocked():
    calls.append('consented')
    return {'tool':'desktop.observe','status':'completed','app':'notepad.exe'} if len(calls)==1 else {'tool':'desktop.observe','status':'declined'}
server=make_server(ROOT,port=39328,allow=True,observer=mocked,available=True)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=server.origin
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  ctx=b.new_context();network=[];errors=[];workers=[]
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else (network.append(r.request.url),r.abort()))
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('worker',lambda w:workers.append(w.url))
  page.goto(url+'/',wait_until='domcontentloaded');page.get_by_role('button',name='Use as guest',exact=True).click()
  health=page.evaluate('async()=>await window.BrowserLM.start()');assert health['chat_parameters']==3633280,health
  page.locator('.top-actions [data-page=settings]').click();page.locator('.response-preferences summary').click();page.locator('[data-mode=action]').click();page.locator('#responsePresetBack').click()
  def ask(prompt,expected,first=False):
   input_sel='#promptInput' if first else '#followupInput';button='#sendButton' if first else '#followupSend'
   before=page.locator('#messages .message.assistant').count()
   page.locator(input_sel).fill(prompt);page.locator(button).click()
   page.wait_for_function('(n)=>document.querySelectorAll("#messages .message.assistant").length>n',arg=before)
   page.wait_for_function('(s)=>!document.querySelector(s).disabled',arg=button)
   reply=page.locator('#messages .message.assistant').last
   print(prompt,repr(reply.inner_text()),flush=True);assert expected in reply.inner_text();return reply
  reply=ask('Read the name of the foreground application on this PC','desktop.observe',True)
  assert calls==[]
  reply.get_by_role('button',name='Inspect foreground app once',exact=True).click()
  reply.get_by_text('Local observation result: notepad.exe',exact=True).wait_for()
  assert calls==['consented']
  print('Mock-approved observation displays only app basename.',flush=True)
  reply=ask('Open Calculator on Windows','device.preview')
  assert reply.get_by_role('button',name='Inspect foreground app once',exact=True).count()==0
  assert len(calls)==1
  # A second click simulates declining the native consent dialog.
  time.sleep(2.05)
  reply=ask('Which app is currently active on my Windows PC','desktop.observe')
  assert len(calls)==1
  reply.get_by_role('button',name='Inspect foreground app once',exact=True).click()
  reply.get_by_text('Observation declined. No app data was read.',exact=True).wait_for()
  assert len(calls)==2
  reply=ask('Calculate 25 plus 37','calculator.compute')
  reply.get_by_role('button',name='Run local calculator',exact=True).click()
  reply.get_by_role('button',name='Calculation completed',exact=True).wait_for()
  assert '62' in reply.inner_text()
  assert len(workers)==1 and not errors and not network,(workers,errors,network)
  print('PASS: mock native consent/decline, no observation before click, generic desktop remains a proposal, one worker, no external request or page error.',flush=True)
  b.close()
finally:
 server.shutdown();server.server_close()
