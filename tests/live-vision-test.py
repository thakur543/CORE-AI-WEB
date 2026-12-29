"""Synthetic screen frames and mocked model/test boundary; no external services."""
import base64, hashlib, json, struct, sys, tempfile, threading, unittest, urllib.request, urllib.error
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"tools"))
import live_vision as v
from live_preview_server import make_server
# Header suffices for boundary tests; actual model tests use valid drawn PNGs.
FRAME="data:image/png;base64,"+base64.b64encode(b"\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR"+struct.pack(">II",40,40)+b"\x08\x02\x00\x00\x00"+b"\x00"*4).decode()
VALID={"action":"guide","summary":"Click the visible button.","x":245,"y":600}
class VisionTests(unittest.TestCase):
    def test_answer_text_isolated_and_bounded(self):
        brain=object.__new__(v.VisionBrain)
        brain.start=lambda stop:None
        cancelled=threading.Event()
        messages=[]
        def answer(data):
            def http(path,payload):
                self.assertEqual(path,"/v1/chat/completions")
                self.assertNotIn("image_url",json.dumps(payload))
                self.assertEqual(payload["response_format"]["schema"]["required"],["answer"])
                messages.extend(payload["messages"])
                return {"choices":[{"message":{"content":json.dumps(data)}}]}
            brain._http=http
        answer({"answer":"New   Delhi"})
        self.assertEqual(brain.answer_text("And India?",cancelled,("Capital of Spain?","Madrid")),"New Delhi")
        self.assertEqual([m["role"] for m in messages],["system","user","assistant","user"])
        for invalid in ({"action":"click","answer":"okay"},{"answer":""},{"answer":5},[]):
            answer(invalid)
            with self.assertRaises(ValueError):brain.answer_text("Question",cancelled)
        with self.assertRaises(ValueError):brain.answer_text("Question",cancelled,("x"*501,"y"))
        cancelled.set()
        with self.assertRaises(OSError):brain.answer_text("Question",cancelled)
    def test_cpu_budget_is_independent_from_action_speed(self):
        self.assertEqual(v.cpu_options("Auto",8),[])
        self.assertEqual(v.cpu_options("Light",8),["--threads","2","--threads-batch","2"])
        self.assertEqual(v.cpu_options("Performance",64),["--threads","12","--threads-batch","12"])
        self.assertEqual(v.cpu_options("Light",None)[1],"1")
        with self.assertRaises(ValueError):v.cpu_options("other",8)

    def test_memory_and_navigation_boundaries(self):
        ctx=[("one","a"),("two","b"),("three","c")]
        self.assertEqual([m["content"] for m in v.history_messages(ctx)],list(sum(ctx,())))
        frames=[{"task":q,"answer":a} for q,a in ctx]
        self.assertEqual(v.history_messages(ctx),v.history_messages(frames,True))
        self.assertEqual(len(v.history_messages([("x"*500,"a"*240)]*6)),4)
        for invalid in [ctx*3,[("ok",42)],[{"role":"system"}],[],[("x","")]]:
            with self.assertRaises(ValueError):v.history_messages(invalid)
        brain=object.__new__(v.VisionBrain)
        brain.start=lambda cancel:None
        names=["zoom in","zoom out"]
        stop=threading.Event()
        def rank(value):
            def http(path,payload):
                self.assertEqual(payload["response_format"]["schema"]["properties"]["label"]["enum"],names+["none"])
                self.assertNotIn("image_url",json.dumps(payload))
                return {"choices":[{"message":{"content":json.dumps(value)}}]}
            brain._http=http
            return brain.suggest_navigation("Which button makes everything larger?",names,stop)
        self.assertEqual(rank({"label":"zoom in"}),"zoom in")
        self.assertIsNone(rank({"label":"none"}))
        for bad in [{"label":"send"},{"label":"zoom in","click":True},{"label":4},[]]:
            with self.assertRaises(ValueError):rank(bad)
        stop.set()
        with self.assertRaises(OSError):rank({"label":"zoom in"})

    def test_request_no_external_image(self):
        payload=v.build_payload("Where is Start?",FRAME)
        self.assertEqual(payload["model"],v.MODEL_ALIAS)
        self.assertEqual(payload["messages"][1]["content"][1]["image_url"]["url"],FRAME)
        for bad in ("https://example.com/private.png","file:///secret.png","data:image/png;base64,abc!"):
            with self.assertRaises(ValueError):v.build_payload("test",bad)
        with self.assertRaises(ValueError):v.build_payload("",FRAME)
    def test_text_and_bounded_context(self):
        ctx={"task":"Where is Start?","answer":"Start is here."}
        payload=v.build_payload("What is it?",None,ctx)
        self.assertEqual(payload["messages"][1]["content"],ctx["task"])
        self.assertEqual(payload["messages"][2]["content"],ctx["answer"])
        self.assertEqual(len(payload["messages"][3]["content"]),1)
        with self.assertRaises(ValueError):v.build_payload("test",FRAME,{"task":"x"*501,"answer":"y"})
    def test_response_schema(self):
        self.assertEqual(v.validate_reply(VALID),VALID)
        for bad in ({"action":"type","x":0,"y":0,"summary":"hack"},dict(VALID,x=1001),dict(VALID,y=True),dict(VALID,action="notepad"),dict(VALID,summary="line\nbreak"),dict(VALID,extra="secret")):
            with self.assertRaises(ValueError):v.validate_reply(bad)
    def test_local_runtime_manifest_rejects_change(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/"runtime").mkdir();f=p/"runtime"/"file";f.write_bytes(b"ok")
            (p/"runtime-manifest.json").write_text(json.dumps({"release":v.RUNTIME_RELEASE,"files":{"file":v.sha256(f)}}))
            self.assertEqual(v.verify_runtime(p),(p/"runtime").resolve())
            f.write_bytes(b"tamper")
            with self.assertRaises(ValueError):v.verify_runtime(p)
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();p=Path(self.tmp.name);(p/"evidence").mkdir();raw=b"model-fixture";self.digest=hashlib.sha256(raw).hexdigest();(p/"core-lm.json").write_bytes(raw);(p/"engine.js").write_text("const checkpoint='"+self.digest+"'");prior=hashlib.sha256(b"earlier action model fixture").hexdigest();(p/"evidence/action-training-v2.json").write_text(json.dumps({"candidate_sha256":prior}));(p/"evidence/active-model.json").write_text(json.dumps({"base_sha256":prior,"candidate_sha256":self.digest}))
        self.calls=[];self.native=[];self.entered=threading.Event();self.release=threading.Event()
        outer=self
        class Model:
            def propose(self,task,frame,cancel):
                outer.calls.append((task,frame))
                if task=="slow":
                    outer.entered.set();outer.release.wait(3)
                return dict(VALID)
            def stop(self):outer.release.set()
        self.s=make_server(p,port=0,allow=True,available=True,consent=lambda c:True,launch=self.native.append,vision=Model());self.t=threading.Thread(target=self.s.serve_forever,daemon=True);self.t.start()
        self.origin=self.s.origin;self.token=self.req("/live/capabilities",None,{"X-Core-Live":"1"})[1]["token"]
    def tearDown(self):
        self.release.set();self.s.shutdown();self.s.server_close();self.t.join();self.tmp.cleanup()
    def req(self,path,body,headers):
        r=urllib.request.Request(self.origin+path,data=None if body is None else json.dumps(body).encode(),headers=headers)
        try:
            with urllib.request.urlopen(r,timeout=5) as f:return f.status,json.loads(f.read())
        except urllib.error.HTTPError as e:return e.code,json.loads(e.read())
    def post(self,prompt="test",frame=FRAME,extra=None,h=None):
        body={"id":"a"*32,"checkpoint":self.digest,"task":prompt,"frame":frame}
        if extra:body.update(extra)
        headers={"Origin":self.origin,"Content-Type":"application/json","X-Core-Live-Token":self.token}
        if h:headers.update(h)
        return self.req("/live/vision",body,headers)
    def test_local_vision_proposes_never_executes(self):
        status,data=self.post();self.assertEqual(status,200);self.assertEqual(data["brain"],"Qwen3.5-4B (local)");self.assertEqual(data["proposal"],VALID);self.assertFalse(self.native)
        self.assertEqual(self.post()[0],409);self.assertEqual(len(self.calls),1)
    def test_invalid_requests_do_not_reach_model(self):
        self.assertEqual(self.post(frame="https://example.invalid")[0],400)
        self.assertEqual(self.post(extra={"provider":"cloud"})[0],400)
        self.assertEqual(self.post(h={"Origin":"https://example.invalid"})[0],403)
        self.assertFalse(self.calls)
    def test_model_cancel(self):
        results=[];t=threading.Thread(target=lambda:results.append(self.post("slow")));t.start();self.assertTrue(self.entered.wait(1))
        r=self.req("/live/stop",{"id":"a"*32,"checkpoint":self.digest},{"Origin":self.origin,"Content-Type":"application/json","X-Core-Live-Token":self.token})
        self.assertEqual(r[1]["status"],"stopped");t.join();self.assertEqual(results[0][1]["status"],"stopped");self.assertFalse(self.native)
if __name__=="__main__":unittest.main(verbosity=2)
