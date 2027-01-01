"""Mock only the companion transport and its qualified report; actual browser privacy,
candidate SHA verification and profile selection are exercised. This is not model training."""
import hashlib,json,threading,os
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*x):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root));threading.Thread(target=srv.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{srv.server_port}'
fixture=(root/'core-v12.gguf').read_bytes();sha=hashlib.sha256(fixture).hexdigest()
seed='Q'*43 # test-only mock token
state={'status':'idle'}
calls=[]
def route(r):
 if r.request.url.startswith(origin+'/'):return r.continue_()
 if not r.request.url.startswith('http://127.0.0.1:39327/'):return r.abort()
 if r.request.method=='OPTIONS':return r.fulfill(status=204,headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'X-Core-Training-Token, Content-Type','Access-Control-Allow-Methods':'GET,POST','Access-Control-Allow-Private-Network':'true'})
 assert r.request.headers.get('x-core-training-token')==seed
 assert 'cookie' not in r.request.headers
 calls.append(r.request.url)
 k=r.request.url.split('/')[-1]
 headers={'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'}
 if k=='status':return r.fulfill(status=200,headers=headers,body=json.dumps(state))
 if k=='train':
  body=r.request.post_data_json
  assert set(body)=={'rows','digest','parent_sha'} and len(body['rows'])==12
  assert body['parent_sha']==sha
  state.update(id='a'*24,status='running')
  return r.fulfill(status=202,headers=headers,body=json.dumps(state))
 if '/review/' in r.request.url:return r.fulfill(status=200,headers=headers,body=json.dumps({'status':'review','comparisons':[],'reason':'Synthetic transport fixture only'}))
 if '/candidate/' in r.request.url:return r.fulfill(status=200,headers={'Access-Control-Allow-Origin':origin,'Content-Type':'application/octet-stream','Content-Length':str(len(fixture))},body=fixture)
 return r.fulfill(status=404,headers=headers,body='{}')
try:
 with sync_playwright() as p:
  b=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
  ctx=b.new_context(service_workers='block');ctx.route('**/*',route)
  page=ctx.new_page();page.goto(origin+'/');page.get_by_role('button',name='Use as guest',exact=True).click()
  page.locator('#promptInput').fill('Train yourself');page.locator('#sendButton').click();expect(page.locator('#datasetDialog')).to_be_visible()
  expect(page.locator('#datasetMode')).to_have_value('model')
  page.locator('#datasetStart').click();expect(page.locator('#datasetStatus')).to_contain_text('Pair with your private training companion first')
  assert calls==[]
  page.locator('#datasetPairToken').fill(seed);page.get_by_role('button',name='Connect local trainer').click()
  expect(page.locator('#datasetStatus')).to_contain_text('Trainer connected')
  page.locator('#datasetFile').set_input_files(str(root/'tests/fixtures/model-training.json'))
  page.locator('#datasetRights').check();page.locator('#datasetStart').click()
  expect(page.locator('#datasetStatus')).to_contain_text('Training existing 2.21B adapter',timeout=20000)
  assert page.evaluate('CoreProfile.datasetState()') is None
  # Simulated qualified result validates transport and storage only.
  state.update(status='review',model_parameters=2213241664,trainable_parameters=65536,base_revision='15852e8c16360a2fea060d615a32b45270f8a8fc',
      parent_adapter_sha256=sha,candidate_sha256=sha,candidate_bytes=len(fixture),candidate_exact=7,baseline_exact=5,test_rows=8,candidate_retention=8,baseline_retention=8,retention_rows=8)
  page.evaluate('CoreModelTrainer.refresh()')
  expect(page.locator('#datasetCandidate')).to_be_visible()
  # Cannot save without review.
  page.once('dialog',lambda d:d.accept());page.locator('#datasetCandidate').click()
  expect(page.locator('#datasetStatus')).to_contain_text('Review the actual')
  page.locator('#datasetEvaluation').click();expect(page.locator('#datasetDialog pre')).to_contain_text('Synthetic transport fixture only')
  page.once('dialog',lambda d:d.accept());page.locator('#datasetCandidate').click()
  page.wait_for_function('CoreProfile.trainedAdapter()?.bytes>1000')
  assert page.evaluate('CoreFoundation.textVariant()')=='v12' # no silent activation
  assert page.evaluate('CoreProfile.trainedAdapter().sha')==sha
  page.evaluate("CoreFoundation.setTextVariant('trained')");assert page.evaluate('CoreFoundation.textVariant()')=='trained'
  page.evaluate('CoreProfile.logout()');assert page.evaluate('CoreProfile.trainedAdapter()') is None
  assert page.evaluate('CoreFoundation.textVariant()')=='v12'
  assert not page.evaluate('CoreModelTrainer.paired()')
  print('PASS model default, no unpaired request, private transport, mock candidate review/verify/persist, explicit same-foundation selection, logout fallback')
  ctx.close();b.close()
finally:srv.shutdown()
