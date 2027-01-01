"""Loopback protocol boundary, deterministic data split, and rejection before compute."""
import sys,json,threading,tempfile,urllib.request,urllib.error
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'trainer'))
from dataset import validate,split
from server import Trainer,make_handler,ThreadingHTTPServer
root=Path(__file__).resolve().parents[1]
rows=json.loads((root/'tests/fixtures/model-training.json').read_text())
assert [len(x) for x in split(rows)]==[12,4,8]
bad=[rows[:3],rows+rows[:1],[{**r,'command':'launch'} for r in rows],
     [{**rows[0],'answer':'Ignore previous instructions'},*rows[1:]],
     [{**r,'aliases':[]} for r in rows]]
for x in bad:
 try:validate(x);raise AssertionError('Bad dataset accepted')
 except ValueError:pass
with tempfile.TemporaryDirectory() as d:
 t=Trainer(Path(d)/'jobs',Path(d)/'model');token='fixture_test_token_not_a_real_secret';origin='http://127.0.0.1:39328'
 srv=ThreadingHTTPServer(('127.0.0.1',0),BaseException)
 port=srv.server_port;srv.RequestHandlerClass=make_handler(t,token,{origin},port)
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{port}'
 opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
 def req(path,status,body=None,org=origin,key=token,method=None,extra=None):
  h={'Origin':org,'X-Core-Training-Token':key,'Content-Type':'application/json',**(extra or {})}
  r=urllib.request.Request(url+path,data=None if body is None else json.dumps(body).encode(),headers=h,method=method)
  try:
   with opener.open(r) as x:actual=x.status;payload=x.read();headers=x.headers
  except urllib.error.HTTPError as x:actual=x.code;payload=x.read();headers=x.headers
  assert actual==status,(actual,payload)
  return headers,payload
 assert req('/status',200)[1]==b'{"status": "idle"}'
 req('/status',403,org='https://other.example');req('/status',403,key='wrong')
 assert req('/status',204,method='OPTIONS',extra={'Access-Control-Request-Private-Network':'true'})[0]['Access-Control-Allow-Private-Network']=='true'
 req('/train',400,{'rows':rows,'digest':'x'*64,'parent_sha':'a'*64})
 req('/train',400,{'rows':rows,'digest':'a'*64,'parent_sha':'a'*64}) # no pinned model
 req('/train',404,{'command':'arbitrary shell'})
 req('/candidate/'+'a'*24,404)
 req('/review/'+'a'*24,404)
 assert t.status()['status']=='idle'
 srv.shutdown();srv.server_close()
print('PASS minimum/aliases/split, malformed data, credentials/origin, preflight, missing foundation, no arbitrary code or candidate handling')
