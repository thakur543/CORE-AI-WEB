"""Actual browser buddy UI and task lifecycle; no private inputs or external service."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import threading,os
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
from local_account_fixture import LocalAccountFixtureHandler
class Quiet(LocalAccountFixtureHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
KINDS=['ghost','rage','grump','joy','melancholy','sleepy','playful','girl-spark','girl-bold','boy-chill','boy-hype','sentinel','doom','thor','spiderman','ironman']
def settings(p,mobile=False):
 if mobile:
  p.locator('#navOpen').click();p.locator('#navProfile').click();p.locator('#profileSettings').click()
 else:p.locator('.top-actions [data-page=settings]').click()
 expect(p.locator('#buddySettings')).to_be_visible()
def home(p,mobile=False):
 if mobile:p.locator('#navOpen').click()
 p.locator('#navNew').click();expect(p.locator('#promptInput')).to_be_visible()
def choose(p,kind):
 p.locator(f'[data-buddy-kind={kind}]').click()
 expect(p.locator(f'[data-buddy-kind={kind}]')).to_have_attribute('aria-pressed','true')
def enable(p,yes=True):
 el=p.locator('#buddyEnabled');el.set_checked(yes)
 p.wait_for_function('(yes)=>CoreProfile.buddy().enabled===yes',arg=yes)
 expect(p.locator('#coreBuddy')).to_be_visible() if yes else expect(p.locator('#coreBuddy')).to_be_hidden()
def name(p,value):
 p.locator('#buddyName').fill(value);p.locator('#buddyNameSave').click()
 p.wait_for_function('(v)=>CoreProfile.buddy().name===v',arg=value)
 expect(p.locator('#coreBuddy .core-buddy-name')).to_have_text(value)
def state(p,s,live=False):
 e=p.locator('#coreLiveBuddy' if live else '#coreBuddy')
 expect(e).to_have_attribute('data-state',s,timeout=12000)
 if s!='idle':expect(e.locator(f'[data-prop={s}]')).to_be_visible()
def ask(p,q,kind,first=False):
 field='#promptInput' if first else '#followupInput';button='#sendButton' if first else '#followupSend'
 p.locator(field).fill(q);p.locator(button).click()
 state(p,kind);p.wait_for_function('(b)=>!document.querySelector(b).disabled',arg=button,timeout=30000)
 state(p,'done')
def drag_buddy(p,x,y,touch=False):
 buddy=p.locator('#coreBuddy');handle=buddy.locator('.core-buddy-figure')
 expect(handle).to_be_visible();r=handle.bounding_box()
 sx,sy=r['x']+r['width']/2,r['y']+r['height']/2
 if touch:
  session=p.context.new_cdp_session(p)
  session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':sx,'y':sy}]})
  for i in range(1,9):
   session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':sx+(x-sx)*i/8,'y':sy+(y-sy)*i/8}]})
  session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  session.detach()
 else:
  p.mouse.move(sx,sy);p.mouse.down();p.mouse.move(x,y,steps=8);p.mouse.up()
 p.wait_for_function("CoreProfile.buddy().position!==null")
 expect(buddy).to_have_class(__import__('re').compile('buddy-positioned'))
 rect=buddy.bounding_box()
 assert rect['x']>=0 and rect['y']>=0 and rect['x']+rect['width']<=p.evaluate('innerWidth')+1 and rect['y']+rect['height']<=p.evaluate('innerHeight')+1,rect
 return rect
def login(p,email,create=True):
 if create:p.get_by_role('button',name='Create a local account',exact=True).click()
 p.locator('#accountKey').fill(email);p.locator('#accountPass').fill('synthetic buddy test passphrase')
 if create:p.locator('#accountRepeat').fill('synthetic buddy test passphrase')
 p.locator('#accountDialog button[type=submit]').click()
 p.get_by_role('button',name='Allow device storage',exact=True).click()
 expect(p.locator('#accountDialog')).to_be_hidden(timeout=30000)
 p.wait_for_function('CoreProfile.buddy().saved')
try:
 with sync_playwright() as w:
  b=w.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
  ctx=b.new_context(viewport={'width':1440,'height':850},service_workers='block')
  external=[];errors=[]
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else (external.append(r.request.url),r.abort()))
  p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url)
  p.get_by_role('button',name='Use as guest',exact=True).click()
  expect(p.locator('#coreBuddy')).to_be_hidden()
  settings(p)
  assert p.locator('#buddyGallery [data-buddy-kind]').count()==len(KINDS)
  assert p.locator('#buddyGallery [data-buddy-kind]').evaluate_all('els=>els.map(x=>x.dataset.buddyKind)')==KINDS
  choose(p,'doom');expect(p.locator('#coreBuddy')).to_be_hidden()
  enable(p)
  sprites=[]
  for kind in KINDS:
   choose(p,kind);expect(p.locator('#coreBuddy')).to_have_attribute('data-kind',kind)
   sprites.append(p.locator('#coreBuddy .buddy-character').inner_html())
   # Real computed animation, roughly 14–16 blinks per minute. At the
   # animation's narrow closed interval the eyes visibly flatten.
   assert p.locator('#coreBuddy .buddy-eyes').evaluate("""e=>{const a=e.getAnimations()[0],d=a.effect.getTiming().duration;const old=a.currentTime;a.pause();a.currentTime=d*.965;const small=Math.abs(new DOMMatrix(getComputedStyle(e).transform).d);a.currentTime=old;a.play();return d>=3800&&d<=4400&&small<.2}"""),kind
  assert len(set(sprites))==len(KINDS)
  name(p,'Mochi');p.locator('#buddyName').fill('<broken>');p.locator('#buddyNameSave').click()
  expect(p.locator('#buddyStatus')).to_contain_text('name of 1–24 characters')
  expect(p.locator('#coreBuddy .core-buddy-name')).to_have_text('Mochi')
  choose(p,'ghost')
  if os.environ.get('CORE_UI_CAPTURE'):p.locator('#buddySettings').screenshot(path=os.environ['CORE_UI_CAPTURE']+'/buddy-gallery.png')
  home(p)
  # Chat header is entirely gone. The sidebar still has New chat.
  assert p.locator('#chatPanel .chat-head,#newThreadButton').count()==0
  expect(p.locator('#navNew')).to_be_visible()
  def centered(page,composer):
   page.wait_for_function('''sel=>{const b=document.querySelector('#coreBuddy')?.getBoundingClientRect(),c=document.querySelector(sel)?.getBoundingClientRect();return b&&c&&b.width>0&&Math.abs((b.left+b.right)-(c.left+c.right))/2<=2&&b.bottom<=c.top+2}''',arg=composer)
  centered(p,'#composerCard')
  assert p.locator('#coreBuddy .core-buddy-figure').bounding_box()['width']==70
  r=drag_buddy(p,56,116)
  assert r['x']<50 and r['y']<140,r
  # Keyboard can move the same buddy; Home restores the default dock.
  handle=p.locator('#coreBuddy .core-buddy-figure')
  handle.focus();handle.press('ArrowRight')
  p.wait_for_function('CoreProfile.buddy().position.x>0')
  handle.press('Home');p.wait_for_function('CoreProfile.buddy().position===null')
  centered(p,'#composerCard')
  ask(p,'Hello CORE AI','answering',True)
  centered(p,'.inline-composer')
  # The centered buddy uses its own row, not an overlay on the transcript.
  assert p.locator('#coreBuddy').evaluate("e=>document.querySelector('#messages').getBoundingClientRect().bottom<=e.getBoundingClientRect().top+2")
  # Inspect actual state gestures of personalities, including Sentinel and Doom.
  for persona in ['rage','girl-bold','boy-hype','sentinel','doom','thor','spiderman','ironman']:
   settings(p);choose(p,persona);home(p)
   for task in ['code','image','answering','research']:
    token=p.evaluate_handle("(s)=>CoreBuddy.begin('chat',s)",task);state(p,task)
    assert p.locator('#coreBuddy .buddy-hand-right').evaluate("e=>getComputedStyle(e).animationName!=='none'"),(persona,task)
    p.evaluate('t=>CoreBuddy.end(t,"cancelled")',token)
  settings(p);choose(p,'doom');home(p)
  assert p.locator('#coreBuddy .buddy-doom-magic').evaluate("e=>getComputedStyle(e).animationName==='buddy-doom-magic'")
  settings(p);choose(p,'thor');home(p)
  for part in ['.buddy-thor-cape','.buddy-thor-hammer','.buddy-thor-lightning']:
   expect(p.locator('#coreBuddy '+part)).to_be_visible()
  assert p.locator('#coreBuddy .buddy-thor-lightning').evaluate("e=>getComputedStyle(e).animationName==='buddy-thor-glow'")
  token=p.evaluate_handle("()=>CoreBuddy.begin('chat','code')");state(p,'code')
  assert p.locator('#coreBuddy .buddy-thor-hammer').evaluate("e=>getComputedStyle(e).animationName==='buddy-thor-charge'")
  p.evaluate('t=>CoreBuddy.end(t,"done")',token);state(p,'done')
  assert p.locator('#coreBuddy .buddy-thor-hammer').evaluate("e=>getComputedStyle(e).animationName==='buddy-thor-victory'")
  settings(p);choose(p,'spiderman');home(p);state(p,'idle')
  for part in ['.buddy-spider-thread','.buddy-spider-web']:expect(p.locator('#coreBuddy '+part)).to_be_visible()
  assert p.locator('#coreBuddy .buddy-character').evaluate("e=>getComputedStyle(e).animationName==='buddy-spider-swing'")
  token=p.evaluate_handle("()=>CoreBuddy.begin('chat','code')");state(p,'code')
  assert p.locator('#coreBuddy .buddy-spider-web').evaluate("e=>getComputedStyle(e).animationName==='buddy-spider-weave'")
  p.evaluate('t=>CoreBuddy.end(t,"done")',token);state(p,'done')
  assert p.locator('#coreBuddy .buddy-character').evaluate("e=>getComputedStyle(e).animationName==='buddy-spider-celebrate'")
  p.emulate_media(reduced_motion='reduce')
  p.wait_for_function("getComputedStyle(document.querySelector('#coreBuddy .buddy-spider-web')).animationName==='none'")
  p.emulate_media(reduced_motion='no-preference')
  ask(p,'Hello CORE AI','answering',True)
  ask(p,'25 + 37','math');expect(p.locator('#messages .message.assistant').last).to_contain_text('62')
  ask(p,'Draw a square mountain lake at night','image');expect(p.locator('#messages .image-result img')).to_be_visible()
  # Real image New version triggers its own animation, without another chat send.
  p.get_by_role('button',name='New version',exact=True).click();state(p,'image');state(p,'done')
  # Actual Core Code task and its lifecycle, with Iron Man.
  settings(p);choose(p,'ironman');home(p);state(p,'idle')
  for part in ['.buddy-iron-reactor','.buddy-iron-thrusters','.buddy-iron-palm']:expect(p.locator('#coreBuddy '+part)).to_be_visible()
  assert p.locator('#coreBuddy .buddy-character').evaluate("e=>getComputedStyle(e).animationName==='buddy-iron-hover'")
  token=p.evaluate_handle("()=>CoreBuddy.begin('chat','code')");state(p,'code')
  assert p.locator('#coreBuddy .buddy-iron-reactor').evaluate("e=>getComputedStyle(e).animationName==='buddy-iron-charge'")
  p.evaluate('t=>CoreBuddy.end(t,"done")',token);state(p,'done')
  assert p.locator('#coreBuddy .buddy-character').evaluate("e=>getComputedStyle(e).animationName==='buddy-iron-boost'")
  p.locator('#navDrawer [data-page=code]').click()
  p.locator('#taskInput').fill('Write a Python function to reverse a string')
  p.locator('#taskRun').click();state(p,'code')
  expect(p.locator('#taskLabel')).to_have_text('Ready',timeout=30000);state(p,'done')
  home(p)
  p.keyboard.press('Control+Shift+Space');expect(p.locator('#coreLiveDialog')).to_be_visible()
  expect(p.locator('#coreLiveBuddy')).to_be_visible();expect(p.locator('#coreBuddy')).to_be_hidden()
  p.locator('#coreLiveTaskToggle').click();p.locator('#coreLiveTask').fill('25 + 37');p.locator('#coreLiveAsk').click()
  state(p,'math',True);expect(p.locator('#coreLiveReply')).to_contain_text('62',timeout=30000)
  p.locator('#coreLiveClose').click();expect(p.locator('#coreLiveBuddy')).to_be_hidden();expect(p.locator('#coreBuddy')).to_be_visible()
  # State-only fixtures (no actual GPU, voice recording or external service).
  for kind in ['writing','planning','research','files','training','voice','screen','thinking','error']:
   token=p.evaluate_handle("(s)=>CoreBuddy.begin('chat',s)",kind)
   state(p,kind)
   p.evaluate('t=>CoreBuddy.end(t,"cancelled")',token);state(p,'idle')
  p.emulate_media(reduced_motion='reduce')
  p.wait_for_function("getComputedStyle(document.querySelector('#coreBuddy .buddy-eyes')).animationName==='none'")
  assert p.locator('#coreBuddy .buddy-iron-reactor').evaluate("e=>getComputedStyle(e).animationName==='none'")
  p.emulate_media(reduced_motion='no-preference')
  # Turning off immediately removes the visual; logout resets guest choices.
  settings(p);enable(p,False);expect(p.locator('#coreBuddy')).to_be_hidden()
  enable(p);p.once('dialog',lambda d:d.accept());p.locator('#settingsLogout').click();expect(p.locator('#accountDialog')).to_be_visible()
  expect(p.locator('#coreBuddy')).to_be_hidden()
  login(p,'buddy-one@example.test');settings(p);assert not p.locator('#buddyEnabled').is_checked();enable(p);choose(p,'ironman');name(p,'Tony')
  home(p);ask(p,'25 + 37','math',True)
  r=drag_buddy(p,1200,300);saved=p.evaluate('CoreProfile.buddy().position')
  assert r['x']>900
  # Save position alongside the encrypted profile, not the shared web storage.
  p.reload();p.wait_for_function('CoreProfile.buddy().saved');expect(p.locator('#coreBuddy')).to_be_visible()
  expect(p.locator('#coreBuddy')).to_have_attribute('data-kind','ironman');expect(p.locator('#coreBuddy .core-buddy-name')).to_have_text('Tony')
  expect(p.locator('#messages .message.assistant').last).to_contain_text('62')
  assert p.evaluate('CoreProfile.buddy().position')==saved
  expect(p.locator('#coreBuddy')).to_have_class(__import__('re').compile('buddy-positioned'))
  p.set_viewport_size({'width':420,'height':640})
  # Resize is dispatched asynchronously. Wait for the same bounds the user sees
  # after the viewport event, rather than sampling mid-resize.
  p.wait_for_function("()=>{const r=document.querySelector('#coreBuddy').getBoundingClientRect();return r.x>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1}")
  rect=p.locator('#coreBuddy').bounding_box();assert rect['x']>=0 and rect['x']+rect['width']<=421 and rect['y']+rect['height']<=641,rect
  p.set_viewport_size({'width':1440,'height':850})
  settings(p);p.locator('#buddyResetPosition').click();p.wait_for_function('CoreProfile.buddy().position===null')
  p.locator('#settingsLogout').click();expect(p.locator('#accountDialog')).to_be_visible()
  login(p,'buddy-two@example.test');settings(p);assert not p.locator('#buddyEnabled').is_checked();expect(p.locator('#coreBuddy')).to_be_hidden();assert p.evaluate('CoreProfile.buddy().position') is None
  enable(p);choose(p,'spiderman');name(p,'Peter')
  home(p);ask(p,'25 + 37','math',True);p.reload()
  p.wait_for_function('CoreProfile.buddy().saved');expect(p.locator('#coreBuddy')).to_have_attribute('data-kind','spiderman')
  expect(p.locator('#coreBuddy .core-buddy-name')).to_have_text('Peter')
  expect(p.locator('#messages .message.assistant').last).to_contain_text('62')
  assert not external,external;assert not errors,errors
  print('PASS desktop: sixteen expressive mood sprites including Spider-Man and Iron Man, blink cadence, opt-in/name, real chat/math/image/revision/code/Live task feedback, state fixtures, reduced motion, guest and encrypted profile isolation',flush=True)
  ctx.close()
  ctx=b.new_context(**w.devices['Pixel 7'],service_workers='block');ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
  p=ctx.new_page();p.goto(url);p.get_by_role('button',name='Use as guest',exact=True).click()
  expect(p.locator('#coreBuddy')).to_be_hidden();settings(p,True);choose(p,'ironman');enable(p);name(p,'Iron Man');home(p,True)
  expect(p.locator('#coreBuddy')).to_be_visible();assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
  # Only the figure/caption accepts drag gestures, not its transparent outer area.
  assert p.locator('#coreBuddy').evaluate("e=>getComputedStyle(e).pointerEvents==='none'&&e.getBoundingClientRect().right<=innerWidth+1")
  centered(p,'#composerCard')
  assert p.locator('#coreBuddy .core-buddy-figure').bounding_box()['width']==54
  r=drag_buddy(p,60,140,touch=True);assert r['x']<50 and r['y']<140,r
  settings(p,True);p.locator('#buddyResetPosition').click();p.wait_for_function('CoreProfile.buddy().position===null');home(p,True)
  centered(p,'#composerCard')
  settings(p,True);choose(p,'spiderman');name(p,'Spider-Man');home(p,True)
  r=drag_buddy(p,60,140,touch=True);assert r['x']<50 and r['y']<140,r
  settings(p,True);p.locator('#buddyResetPosition').click();p.wait_for_function('CoreProfile.buddy().position===null');home(p,True)
  centered(p,'#composerCard')
  ask(p,'25 + 37','math',True)
  centered(p,'.inline-composer')
  assert p.locator('#coreBuddy').evaluate("e=>document.querySelector('#messages').getBoundingClientRect().bottom<=e.getBoundingClientRect().top+2")
  if os.environ.get('CORE_UI_CAPTURE'):p.screenshot(path=os.environ['CORE_UI_CAPTURE']+'/buddy-mobile.png')
  print('PASS mobile: opt-in, named Iron Man buddy, no overflow, pointer-safe task feedback',flush=True)
  ctx.close();b.close()
finally:server.shutdown();server.server_close()
