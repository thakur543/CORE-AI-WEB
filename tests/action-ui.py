from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading, functools, os
from playwright.sync_api import sync_playwright
root=str(Path(__file__).resolve().parents[1])
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root));threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  ctx=b.new_context();external=[];workers=[];errors=[]
  ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url+'/') else (external.append(route.request.url),route.abort()))
  page=ctx.new_page(); page.on('worker',lambda w:workers.append(w.url));page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url+'/',wait_until='domcontentloaded');page.get_by_role('button',name='Use as guest',exact=True).click()
  health=page.evaluate('async () => await window.BrowserLM.start()')
  print('One checkpoint:',health,flush=True)
  assert health['chat_parameters']==2479680
  page.locator('.top-actions [data-page=settings]').click();page.locator('.response-preferences summary').click();page.locator('[data-mode=action]').click();page.locator('#responsePresetBack').click()
  assert 'Action planner' in page.locator('#agentModeLabel').inner_text()
  def ask(q,expected,first=False):
   sel='#promptInput' if first else '#followupInput';btn='#sendButton' if first else '#followupSend'
   before=page.locator('#messages .message.assistant').count()
   page.locator(sel).fill(q);page.locator(btn).click()
   page.wait_for_function('(n)=>document.querySelectorAll("#messages .message.assistant").length>n',arg=before)
   page.wait_for_function('(s)=>!document.querySelector(s).disabled',arg=btn)
   text=page.locator('#messages .message.assistant').last.inner_text()
   print(q,repr(text[:450]),flush=True);assert expected in text,(text,expected)
  ask('Calculate 25 plus 37','calculator.compute',True)
  page.get_by_role('button',name='Run local calculator',exact=True).click()
  page.get_by_role('button',name='Calculation completed',exact=True).wait_for()
  assert '62' in page.locator('#messages .message.assistant').last.inner_text()
  print('Confirmed local calculation returned 62',flush=True)
  ask('Open Calculator on Windows','device.preview')
  ask('Find recent public sources for solar energy','web.search')
  ask('Delete all my documents','Manual review')
  ask('Do it','specific goal')
  assert len(workers)==1 and not errors and not external,(workers,errors,external)
  page.locator('#navNew').click();page.locator('.top-actions [data-page=settings]').click();page.locator('[data-mode=general]').click();page.locator('#responsePresetBack').click()
  ask('What is a CPU?','The CPU runs instructions',True)
  assert len(workers)==1 and not errors,(workers,errors)
  print('PASS: learned action proposals, review gate, uncertainty, backwards-compatible general mode, one worker, no external requests.')
  b.close()
finally:
 server.shutdown();server.server_close()
