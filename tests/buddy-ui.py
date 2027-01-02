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
KINDS=['ghost','rage','grump','joy','melancholy','sleepy','playful','girl-spark','girl-bold','boy-chill','boy-hype','sentinel','doom']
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
  ask(p,'Hello CORE AI','answering',True)
  centered(p,'.inline-composer')
  # The centered buddy uses its own row, not an overlay on the transcript.
  assert p.locator('#coreBuddy').evaluate("e=>document.querySelector('#messages').getBoundingClientRect().bottom<=e.getBoundingClientRect().top+2")
  # Inspect actual state gestures of personalities, including Sentinel and Doom.
  for persona in ['rage','girl-bold','boy-hype','sentinel','doom']:
   settings(p);choose(p,persona);home(p)
   for task in ['code','image','answering','research']:
    token=p.evaluate_handle("(s)=>CoreBuddy.begin('chat',s)",task);state(p,task)
    assert p.locator('#coreBuddy .buddy-hand-right').evaluate("e=>getComputedStyle(e).animationName!=='none'"),(persona,task)
    p.evaluate('t=>CoreBuddy.end(t,"cancelled")',token)
  home(p)
  assert p.locator('#coreBuddy .buddy-doom-magic').evaluate("e=>getComputedStyle(e).animationName==='buddy-doom-magic'")
  ask(p,'Hello CORE AI','answering',True)
  ask(p,'25 + 37','math');expect(p.locator('#messages .message.assistant').last).to_contain_text('62')
  ask(p,'Draw a square mountain lake at night','image');expect(p.locator('#messages .image-result img')).to_be_visible()
  # Real image New version triggers its own animation, without another chat send.
  p.get_by_role('button',name='New version',exact=True).click();state(p,'image');state(p,'done')
  # Actual Core Code task and its lifecycle.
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
  p.emulate_media(reduced_motion='no-preference')
  # Turning off immediately removes the visual; logout resets guest choices.
  settings(p);enable(p,False);expect(p.locator('#coreBuddy')).to_be_hidden()
  enable(p);p.once('dialog',lambda d:d.accept());p.locator('#settingsLogout').click();expect(p.locator('#accountDialog')).to_be_visible()
  expect(p.locator('#coreBuddy')).to_be_hidden()
  login(p,'buddy-one@example.test');settings(p);assert not p.locator('#buddyEnabled').is_checked();enable(p);choose(p,'doom');name(p,'Victor')
  p.reload();p.wait_for_function('CoreProfile.buddy().saved');expect(p.locator('#coreBuddy')).to_be_visible()
  expect(p.locator('#coreBuddy')).to_have_attribute('data-kind','doom');expect(p.locator('#coreBuddy .core-buddy-name')).to_have_text('Victor')
  settings(p);p.locator('#settingsLogout').click();expect(p.locator('#accountDialog')).to_be_visible()
  login(p,'buddy-two@example.test');settings(p);assert not p.locator('#buddyEnabled').is_checked();expect(p.locator('#coreBuddy')).to_be_hidden()
  assert not external,external;assert not errors,errors
  print('PASS desktop: thirteen expressive mood sprites, blink cadence, opt-in/name, real chat/math/image/revision/code/Live task feedback, state fixtures, reduced motion, guest and encrypted profile isolation',flush=True)
  ctx.close()
  ctx=b.new_context(**w.devices['Pixel 7'],service_workers='block');ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
  p=ctx.new_page();p.goto(url);p.get_by_role('button',name='Use as guest',exact=True).click()
  expect(p.locator('#coreBuddy')).to_be_hidden();settings(p,True);choose(p,'doom');enable(p);name(p,'Doom');home(p,True)
  expect(p.locator('#coreBuddy')).to_be_visible();assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
  # Pet cannot intercept clicks; it is decorative and remains above the composer.
  assert p.locator('#coreBuddy').evaluate("e=>getComputedStyle(e).pointerEvents==='none'&&e.getBoundingClientRect().right<=innerWidth+1")
  centered(p,'#composerCard')
  ask(p,'25 + 37','math',True)
  centered(p,'.inline-composer')
  assert p.locator('#coreBuddy').evaluate("e=>document.querySelector('#messages').getBoundingClientRect().bottom<=e.getBoundingClientRect().top+2")
  if os.environ.get('CORE_UI_CAPTURE'):p.screenshot(path=os.environ['CORE_UI_CAPTURE']+'/buddy-mobile.png')
  print('PASS mobile: opt-in, named Doom buddy, no overflow, pointer-safe task feedback',flush=True)
  ctx.close();b.close()
finally:server.shutdown();server.server_close()
