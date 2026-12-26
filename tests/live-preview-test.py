"""All tests use a synthetic, integrity-pinned package and mocked native calls."""
import json, hashlib, tempfile, sys, threading, unittest, urllib.request, urllib.error
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
from live_preview_server import make_server
from live_control import observe_cancellable
class Contract(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        p=Path(self.tmp.name);(p/"evidence").mkdir();m=b"test model only";d=hashlib.sha256(m).hexdigest()
        (p/"core-lm.json").write_bytes(m);(p/"engine.js").write_text("const checkpoint='"+d+"'")
        prior=hashlib.sha256(b"earlier action model fixture").hexdigest()
        (p/"evidence/action-training-v2.json").write_text(json.dumps({"candidate_sha256":prior}))
        (p/"evidence/active-model.json").write_text(json.dumps({"base_sha256":prior,"candidate_sha256":d}))
        (p/"index.html").write_text('<nav aria-label="Main"></nav><div class="nav-user"><button id="coreLiveApp">Open CORE Live</button></div>')
        (p/"assets").mkdir();(p/"assets/core-live-mark.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')
        (p/"core-live-app.js").write_text("/* fixture */");(p/"core-live-app.css").write_text("/* fixture */")
        self.calls=[];self.consent=True;self.entered=threading.Event();self.release=threading.Event()
        self.server=make_server(p,port=0,allow=True,available=True,consent=lambda c:self.consent,launch=self.calls.append,observer=lambda flag:{"status":"completed","app":"notepad.exe","private_path":"secret"})
        self.t=threading.Thread(target=self.server.serve_forever,daemon=True);self.t.start()
        self.origin=self.server.origin
        self.token=self.req("/live/capabilities",headers={"X-Core-Live":"1"})[1]["token"]
        self.checkpoint=d;self.id="1"*32
    def tearDown(self):
        self.release.set();self.server.shutdown();self.server.server_close();self.t.join();self.tmp.cleanup()
    def req(self,path,body=None,headers=None):
        if body is not None:body=json.dumps(body).encode()
        request=urllib.request.Request(self.origin+path,data=body,headers=headers or {})
        try:
            with urllib.request.urlopen(request,timeout=5) as f:return f.status,json.loads(f.read())
        except urllib.error.HTTPError as e:return e.code,json.loads(e.read())
    def post(self,cmd="calculator",id=None,**kwargs):
        body={"id":id or self.id,"command":cmd,"checkpoint":self.checkpoint};body.update(kwargs.pop("body",{}))
        h={"Origin":self.origin,"Content-Type":"application/json","X-Core-Live-Token":self.token};h.update(kwargs.pop("headers",{}))
        return self.req("/live/execute",body,h)
    def stop(self,id=None):
        return self.req("/live/stop",{"id":id or self.id,"checkpoint":self.checkpoint},{"Origin":self.origin,"Content-Type":"application/json","X-Core-Live-Token":self.token})
    def test_allowlist_and_exactly_once(self):
        self.assertEqual(self.post()[1],{"status":"completed","command":"calculator"})
        self.assertEqual(self.post()[0],409);self.assertEqual(self.calls,["calculator"])
    def test_reject_arbitrary_and_extra(self):
        for command in ("powershell","notepad.exe","cmd.exe","calculator;start",["calculator"]):
            self.assertEqual(self.post(command)[0],400)
        self.assertEqual(self.post(body={"path":"C:\\secret"})[0],400);self.assertEqual(self.calls,[])
    def test_origin_and_token(self):
        for h in ({"Origin":"https://invalid.test"},{"X-Core-Live-Token":"bad"},{"Host":"invalid.test"}):
            self.assertEqual(self.post(headers=h)[0],403)
        self.assertEqual(self.req("/live/capabilities")[0],403);self.assertEqual(self.calls,[])
    def test_decline(self):
        self.consent=False;self.assertEqual(self.post()[1]["status"],"declined");self.assertEqual(self.calls,[])
    def test_stop_before_request(self):
        self.assertEqual(self.stop()[1]["status"],"stopped");self.assertEqual(self.post()[0],409);self.assertEqual(self.calls,[])
    def test_stop_while_native_consent_waits(self):
        def consent(cmd):
            self.entered.set();self.release.wait(4);return True
        self.server.live_consent=consent;results=[]
        t=threading.Thread(target=lambda:results.append(self.post()));t.start()
        self.assertTrue(self.entered.wait(2));self.assertEqual(self.stop()[0],200)
        self.release.set();t.join();self.assertEqual(results[0][1]["status"],"stopped");self.assertEqual(self.calls,[])
    def test_disabled_no_token(self):
        self.server.live_enabled=False
        self.assertIsNone(self.req("/live/capabilities",headers={"X-Core-Live":"1"})[1]["token"])
        self.assertEqual(self.post()[0],403);self.assertEqual(self.calls,[])
    def test_observer_minimal_output(self):
        self.assertEqual(self.post("observe")[1],{"status":"completed","command":"observe","app":"notepad.exe"})
    def test_no_read_after_cancel(self):
        event=threading.Event();event.set();called=[]
        self.assertEqual(observe_cancellable(event,lambda:True,lambda:called.append("read"))["status"],"stopped");self.assertEqual(called,[])
    def test_no_read_when_declined(self):
        called=[];self.assertEqual(observe_cancellable(threading.Event(),lambda:False,lambda:called.append("read"))["status"],"declined");self.assertEqual(called,[])
    def test_active_checkpoint_integrity_and_provenance(self):
        p=Path(self.tmp.name);meta_path=p/"evidence/active-model.json";original=json.loads(meta_path.read_text())
        bad=dict(original,base_sha256="0"*64);meta_path.write_text(json.dumps(bad))
        with self.assertRaisesRegex(ValueError,"descend from"):
            make_server(p,port=0)
        meta_path.write_text(json.dumps(original));(p/"core-lm.json").write_bytes(b"altered model")
        with self.assertRaisesRegex(ValueError,"match the training manifest"):
            make_server(p,port=0)
        (p/"core-lm.json").write_bytes(b"test model only");(p/"engine.js").write_text("const checkpoint='"+"0"*64+"'")
        with self.assertRaisesRegex(ValueError,"match the training manifest"):
            make_server(p,port=0)
    def test_static_no_source(self):
        with urllib.request.urlopen(self.origin+"/") as f:
            html=f.read();self.assertEqual(html.count(b'id="coreLiveApp"'),1);self.assertNotIn("CORE Live ·".encode(),html)
        for path,mime in (("/assets/core-live-mark.svg","image/svg+xml"),("/core-live-app.js","application/javascript"),("/core-live-app.css","text/css")):
            with urllib.request.urlopen(self.origin+path) as f:self.assertTrue(f.headers["Content-Type"].startswith(mime))
        self.assertEqual(self.req("/tools/live_control.py")[0],404)
if __name__=="__main__":unittest.main(verbosity=2)
