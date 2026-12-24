"""Boundary tests for isolated read-only extension pairing service."""
import base64,http.client,json,sys,threading,time,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from extension_vision_bridge import make_server,TOKEN_HEADER

ID="a"*32
PNG="data:image/png;base64,"+base64.b64encode(bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489")).decode()
class Brain:
    def __init__(self):self.calls=[];self.stopped=False;self.enter=threading.Event()
    def propose(self,task,frame,flag):
        self.calls.append(task);self.enter.set()
        if task=="wait":flag.wait(5)
        if task=="native":return {"action":"notepad","summary":"launch it","x":None,"y":None}
        return {"action":"guide","summary":"blue button","x":250,"y":350}
    def stop(self):self.stopped=True

class Tests(unittest.TestCase):
    def setUp(self):
        self.brain=Brain();self.s=make_server(ID,self.brain,port=0);self.token=self.s.session.token
        self.thread=threading.Thread(target=self.s.serve_forever,daemon=True);self.thread.start()
    def tearDown(self):
        self.s.session.stop();self.s.shutdown();self.s.server_close();self.thread.join()
    def req(self,path,body=None,method="POST",origin=None,token=None,host=None,headers=None):
        h={"Origin":origin if origin is not None else self.s.session.origin,"Content-Type":"application/json",TOKEN_HEADER:self.token if token is None else token}
        if host is not None:h["Host"]=host
        if headers:h.update(headers)
        conn=http.client.HTTPConnection("127.0.0.1",self.s.server_port,timeout=10)
        try:
            conn.request(method,path,body=json.dumps(body).encode() if body is not None else None,headers=h)
            r=conn.getresponse();raw=r.read();return r.status,dict(r.headers),json.loads(raw) if raw else None
        finally:conn.close()
    def pair(self):self.assertEqual(self.req("/pair",{"intent":"read-only-qwen"})[0],200)
    def frame(self,task="test",job="1"*32):return {"id":job,"task":task,"frame":PNG}
    def completed(self,job):
        for _ in range(100):
            status,h,data=self.req("/result",{"id":job})
            if status!=202:return status,h,data
            time.sleep(.01)
        self.fail("Result not completed")
    def test_denied_origins_hosts_and_routes(self):
        for origin in ("null","https://thakur543.github.io","chrome-extension://"+"b"*32):
            status,h,_=self.req("/pair",{"intent":"read-only-qwen"},origin=origin);self.assertEqual(status,403);self.assertNotIn("Access-Control-Allow-Origin",h)
        self.assertEqual(self.req("/pair",{},host="evil.example")[0],403)
        self.assertEqual(self.req("/pair",{},token="bad")[0],403)
        self.assertEqual(self.req("/infer",self.frame())[0],403)
        self.pair()
        for p in ("/live/execute","/live/capabilities","/infer?x=1","/window/confirm"):
            self.assertEqual(self.req(p,{})[0],404)
        self.assertEqual(self.req("/pair",method="GET")[0],405)
        self.assertFalse(self.brain.calls)
    def test_preflight_exact_origin_and_headers(self):
        h={"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type, x-core-live-extension-token"}
        status,headers,_=self.req("/infer",method="OPTIONS",headers=h);self.assertEqual(status,204)
        self.assertEqual(headers["Access-Control-Allow-Origin"],self.s.session.origin)
        self.assertNotIn("Access-Control-Allow-Credentials",headers)
        self.assertEqual(self.req("/infer",method="OPTIONS",origin="https://evil.example",headers=h)[0],403)
        h["Access-Control-Request-Headers"]="authorization";self.assertEqual(self.req("/infer",method="OPTIONS",headers=h)[0],403)
    def test_one_pair_valid_guide_replay_native_filter_and_stop(self):
        self.pair();self.assertEqual(self.req("/pair",{"intent":"read-only-qwen"})[0],409)
        self.assertEqual(self.req("/infer",self.frame())[0],202)
        status,h,data=self.completed("1"*32);self.assertEqual(status,200);self.assertEqual(data["proposal"]["action"],"guide")
        self.assertEqual(h["Cache-Control"],"no-store");self.assertEqual(self.req("/infer",self.frame())[0],409)
        self.assertEqual(self.req("/infer",self.frame("native","2"*32))[0],202)
        status,h,data=self.completed("2"*32);self.assertEqual(data["proposal"]["action"],"none")
        self.assertEqual(self.req("/stop",{"intent":"stop"})[0],200);self.assertTrue(self.brain.stopped)
        self.assertEqual(self.req("/infer",self.frame(job="3"*32))[0],403)
    def test_validation(self):
        self.pair()
        for b in ({**self.frame(),"frame":None},{**self.frame(),"frame":"bad"}, {**self.frame(),"id":"bad"},{**self.frame(),"task":""},{**self.frame(),"execute":"notepad"}):
            self.assertEqual(self.req("/infer",b)[0],400)
        self.assertFalse(self.brain.calls)
    def test_stop_active_vision(self):
        self.pair();self.assertEqual(self.req("/infer",self.frame("wait"))[0],202)
        self.assertTrue(self.brain.enter.wait(2))
        self.assertEqual(self.req("/infer",self.frame(job="2"*32))[0],409)
        self.assertEqual(self.req("/result",{"id":"1"*32})[0],202)
        self.assertEqual(self.req("/stop",{"intent":"stop"})[0],200)
        self.assertEqual(self.req("/result",{"id":"1"*32})[0],403)
        self.assertTrue(self.brain.stopped)
    def test_expiry(self):
        self.s.session.expires=time.monotonic()-1
        self.assertEqual(self.req("/pair",{"intent":"read-only-qwen"})[0],403)
    def test_invalid_installed_id(self):
        with self.assertRaises(ValueError):make_server("a"*31,self.brain,port=0)
if __name__=="__main__":unittest.main()
