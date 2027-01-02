"""CORE Bot native page: real browser UI and synthetic remote service; no production secret."""
import json,os,threading,uuid,time
from pathlib import Path
from http.server import ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright,expect
from local_account_fixture import LocalAccountFixtureHandler
ROOT=Path(__file__).resolve().parents[1]
class Handler(LocalAccountFixtureHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
owner='synthetic-core-bot-owner-test-key-not-real'
service='https://core-bot.thakurrajveersingh543.workers.dev'
jobs={};requests=[]
def handle(route):
 req=route.request;path=req.url[len(service):];method=req.method;headers={'Access-Control-Allow-Origin':url[:-1],'Access-Control-Allow-Methods':'GET, POST, DELETE','Access-Control-Allow-Headers':'Authorization, Content-Type','Cache-Control':'no-store'}
 if method=='OPTIONS':route.fulfill(status=204,headers=headers);return
 requests.append((method,path,req.headers.get('authorization'),req.post_data))
 def respond(status,data):route.fulfill(status=status,headers=headers,content_type='application/json',body=json.dumps(data))
 if req.headers.get('authorization')!='Bearer '+owner:respond(401,{'error':'Unauthorized'});return
 if method=='GET' and path=='/v1/jobs':respond(200,{'jobs':list(jobs.values())});return
 if method=='POST' and path=='/v1/jobs':
  j=req.post_data_json;ident=str(uuid.uuid4());row=dict(j,id=ident,status='queued',result=None,last_checked=None);jobs[ident]=row;respond(201,{'job':row});return
 ident=path.split('/')[3] if len(path.split('/'))>3 else ''
 if method=='POST' and path.endswith('/cancel'):jobs[ident]['status']='cancelled';respond(200,{'job':jobs[ident]});return
 if method=='DELETE':jobs.pop(ident);respond(200,{'deleted':True});return
 respond(404,{'error':'Not found'})
def open_bot(p,mobile=False):
 if mobile:p.locator('#navOpen').click()
 p.locator('[data-page=bot]').click();expect(p.locator('#page-bot')).to_be_visible();expect(p.locator('#pageCrumb')).to_have_text('CORE BOT')
def connect(p,key=owner):
 p.locator('#botOwnerKey').fill(key);p.locator('#botConnect').click()
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
 for width,height in [(1280,800),(360,640)]:
  mobile=width<500;ctx=b.new_context(viewport={'width':width,'height':height})
  ctx.route(service+'/**',handle)
  p=ctx.new_page();p.goto(url);p.get_by_role('button',name='Use as guest',exact=True).click();p.wait_for_timeout(300)
  count=len(requests);open_bot(p,mobile);assert len(requests)==count
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  connect(p,'wrong-but-long-enough-test-secret-key');expect(p.locator('#botStatus')).to_contain_text('not accepted');expect(p.locator('#botConnectedPanel')).to_be_hidden()
  connect(p);expect(p.locator('#botConnectedPanel')).to_be_visible();expect(p.locator('#botConnectionBadge')).to_contain_text('Connected')
  assert p.locator('#botOwnerKey').input_value()==''
  assert p.evaluate('(k)=>!JSON.stringify(localStorage).includes(k)&&!JSON.stringify(sessionStorage).includes(k)',arg=owner)
  count=len(requests);p.locator('#botPrompt').fill('Send an email to everyone now');p.get_by_role('button',name='Plan task').click();expect(p.locator('#botStatus')).to_contain_text('right now');assert len(requests)==count
  p.locator('#botPrompt').fill('Remind me to review my project in 30 minutes');p.get_by_role('button',name='Plan task').click();expect(p.locator('#botPreviewText')).to_contain_text('review my project');expect(p.locator('#botSchedule')).to_be_disabled();assert len(requests)==count
  p.locator('#botConsent').check();p.locator('#botSchedule').click();expect(p.locator('#botStatus')).to_contain_text('Scheduled');expect(p.locator('#botJobs')).to_contain_text('review my project')
  ident=next(k for k,v in jobs.items() if v['label']=='review my project');assert jobs[ident]['kind']=='reminder'
  assert abs(jobs[ident]['due']-int(time.time()*1000)-1800000)<20000
  p.close()
  # Synthetic worker completes while no app page is open; reconnecting must show durable remote result.
  jobs[ident].update(status='done',result=json.dumps({'type':'reminder','message':'review my project'}),last_checked=int(time.time()*1000))
  p=ctx.new_page();p.goto(url);p.get_by_role('button',name='Use as guest',exact=True).click();open_bot(p,mobile);expect(p.locator('#botConnectedPanel')).to_be_hidden();connect(p);expect(p.locator('#botJobs')).to_contain_text('done');p.locator('.bot-job').filter(has_text='review my project').get_by_role('button',name='Delete result').click();expect(p.locator('#botJobs')).not_to_contain_text('review my project')
  p.locator('#botPrompt').fill('Watch GitHub releases for cloudflare/workers-sdk every 2 hours');p.get_by_role('button',name='Plan task').click();expect(p.locator('#botPreviewText')).to_contain_text('120 minutes');p.locator('#botConsent').check();p.locator('#botSchedule').click();expect(p.locator('#botJobs')).to_contain_text('cloudflare/workers-sdk')
  p.locator('.bot-job').filter(has_text='cloudflare/workers-sdk').get_by_role('button',name='Cancel task').click();expect(p.locator('#botJobs')).to_contain_text('cancelled');p.locator('.bot-job').filter(has_text='cloudflare/workers-sdk').get_by_role('button',name='Delete result').click();expect(p.locator('#botJobs')).not_to_contain_text('cloudflare/workers-sdk')
  p.evaluate("window.dispatchEvent(new CustomEvent('coreprofile',{detail:{reset:true}}))");expect(p.locator('#botConnectedPanel')).to_be_hidden();assert p.locator('#botJobs').inner_text()==''
  ctx.close()
  print(f'PASS {width}px: native workspace, owner authentication, consent, prompt planning, remote jobs, cancellation and session isolation',flush=True)
 b.close()
server.shutdown()
