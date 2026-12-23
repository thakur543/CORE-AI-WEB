"""Unittest for the local server boundary and deterministic observer contract.

All native calls are simulated; never access the testing machine's desktop.
"""
import json
from pathlib import Path
import sys, threading, unittest, urllib.request, urllib.error
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import desktop_observer
from action_preview_server import make_server

class Boundary(unittest.TestCase):
    def setUp(self):
        self.calls=[]
        self.server=make_server(ROOT,port=0,allow=True,available=True,
            observer=lambda:self.calls.append('observe') or {'status':'completed','tool':'desktop.observe','app':'notepad.exe','private_path':'must not leak'})
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True);self.thread.start()
        self.origin=self.server.origin
        code,caps=self.request('/action/capabilities',headers={'X-Core-Action-Preview':'1'})
        self.assertEqual(code,200);self.assertTrue(caps['desktop_observe']);self.token=caps['token'];self.checkpoint=caps['checkpoint']
    def tearDown(self):
        self.server.shutdown();self.server.server_close();self.thread.join()
    def request(self,path,body=None,headers=None):
        if body is not None:body=json.dumps(body).encode()
        req=urllib.request.Request(self.origin+path,data=body,headers=headers or {})
        try:
            with urllib.request.urlopen(req,timeout=5) as f:return f.status,json.loads(f.read())
        except urllib.error.HTTPError as e:return e.code,json.loads(e.read())
    def post(self,headers=None,body=None):
        h={'Origin':self.origin,'Content-Type':'application/json','X-Core-Preview-Token':self.token}
        if headers:h.update(headers)
        b={'tool':'desktop.observe','checkpoint':self.checkpoint} if body is None else body
        return self.request('/action/observe-desktop',body=b,headers=h)
    def test_approved_route_shapes_result(self):
        code,response=self.post()
        self.assertEqual((code,response),(200,{'status':'completed','tool':'desktop.observe','app':'notepad.exe'}))
        self.assertEqual(self.calls,['observe'])
        self.assertEqual(self.post()[0],429)
        self.assertEqual(self.calls,['observe'])
    def test_no_origin_or_cross_origin(self):
        body={'tool':'desktop.observe','checkpoint':self.checkpoint}
        self.assertEqual(self.request('/action/observe-desktop',body,{'Content-Type':'application/json','X-Core-Preview-Token':self.token})[0],403)
        self.assertEqual(self.post({'Origin':'https://example.test'})[0],403)
        self.assertEqual(self.calls,[])
    def test_bad_host_and_no_token(self):
        self.assertEqual(self.post({'Host':'evil.test'})[0],403)
        self.assertEqual(self.post({'X-Core-Preview-Token':'wrong'})[0],403)
        self.assertEqual(self.calls,[])
    def test_no_other_tool_no_extra_arguments(self):
        self.assertEqual(self.post(body={'tool':'desktop.click','checkpoint':self.checkpoint})[0],400)
        self.assertEqual(self.post(body={'tool':'desktop.observe','checkpoint':self.checkpoint,'path':'secret.txt'})[0],400)
        self.assertEqual(self.post(body={'tool':'desktop.observe','checkpoint':'wrong'})[0],400)
        self.assertEqual(self.request('/action/run-shell',{'cmd':'test'},{'Origin':self.origin})[0],404)
        self.assertEqual(self.calls,[])
    def test_no_capability_token_cross_origin(self):
        self.assertEqual(self.request('/action/capabilities')[0],403)
        self.assertEqual(self.request('/action/capabilities',headers={'Origin':'https://example.test','X-Core-Action-Preview':'1'})[0],403)
    def test_no_source_or_repository_content(self):
        for path in ('/.git/config','/tools/desktop_observer.py','/evidence/action-training-v2.json','/../LICENSE'):
            self.assertEqual(self.request(path)[0],404)
    def test_disabled_observations(self):
        self.server.enabled=False
        self.assertEqual(self.post()[0],403)
        code,r=self.request('/action/capabilities',headers={'X-Core-Action-Preview':'1'})
        self.assertEqual(code,200);self.assertFalse(r['desktop_observe']);self.assertIsNone(r['token'])
        self.assertEqual(self.calls,[])
    def test_reject_non_json(self):
        self.assertEqual(self.post({'Content-Type':'text/plain'})[0],415);self.assertEqual(self.calls,[])
    def test_observer_consent_before_read(self):
        called=[]
        r=desktop_observer.observe_once(consent=lambda:False,read=lambda:called.append('read'),delay=lambda _:called.append('delay'))
        self.assertEqual(r['status'],'declined');self.assertFalse(called)
        r=desktop_observer.observe_once(consent=lambda:True,read=lambda:called.append('read') or 'Calculator.exe',delay=lambda n:called.append(n))
        self.assertEqual(r['app'],'Calculator.exe');self.assertEqual(called,[3,'read'])
    def test_invalid_native_name_never_returned(self):
        r=desktop_observer.observe_once(consent=lambda:True,read=lambda:r'C:\private\app.exe',delay=lambda n:None)
        self.assertEqual(r['status'],'unavailable');self.assertNotIn('app',r)

if __name__=='__main__':unittest.main(verbosity=2)
