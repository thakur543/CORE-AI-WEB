"""Read-only research bridge for one explicitly paired Chromium extension.

Separate listener from CORE AI's native controller. No native action routes,
extension external messaging, shell, static files, persistent tokens or cloud.
"""
from __future__ import annotations
import argparse, hmac, json, re, secrets, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import live_vision

PORT=39330
ROUTES=frozenset(("/pair","/infer","/result","/stop"))
TOKEN_HEADER="X-Core-Live-Extension-Token"
ID=re.compile(r"[a-p]{32}\Z")
JOB=re.compile(r"[0-9a-f]{32}\Z")
TOKEN=re.compile(r"[A-Za-z0-9_-]{43}\Z")
def object_fields(pairs):
    result={}
    for key,value in pairs:
        if key in result:raise ValueError("Duplicate JSON key")
        result[key]=value
    return result
MAX_BODY=2_705_000
MAX_REQUESTS=16

class Session:
    def __init__(self,extension_id,brain,ttl=900):
        if not isinstance(extension_id,str) or not ID.fullmatch(extension_id):raise ValueError("Exact installed extension ID required")
        if brain is None or not 1<=ttl<=900:raise ValueError("Local Qwen and bounded session TTL required")
        self.origin="chrome-extension://"+extension_id
        self.brain=brain;self.token=secrets.token_urlsafe(32);self.expires=time.monotonic()+ttl
        self.lock=threading.Lock();self.paired=False;self.revoked=False;self.active=None;self.result=None;self.seen=set()
        self.timer=threading.Timer(ttl,self.stop);self.timer.daemon=True;self.timer.start()
    def valid(self,token):
        return isinstance(token,str) and TOKEN.fullmatch(token) is not None and not self.revoked and time.monotonic()<self.expires and hmac.compare_digest(token,self.token)
    def stop(self):
        with self.lock:
            if self.revoked:return
            self.revoked=True;self.paired=False;self.result=None;self.token=secrets.token_urlsafe(32)
            if self.active:self.active[1].set()
        self.timer.cancel()
        self.brain.stop()

class Handler(BaseHTTPRequestHandler):
    server_version="CORE-Live-ReadOnly/1";sys_version=""
    def log_message(self,*args):pass
    def setup(self):
        super().setup();self.connection.settimeout(15)
    def one(self,name):
        values=self.headers.get_all(name,[])
        return values[0] if len(values)==1 else None
    def origin_ok(self):
        return self.one("Host")==self.server.host and self.one("Origin")==self.server.session.origin
    def respond(self,status,obj=None,cors=False,preflight=False):
        raw=b"" if obj is None else json.dumps(obj,separators=(",",":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Content-Length",str(len(raw)))
        self.send_header("Cache-Control","no-store")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Connection","close")
        if cors:
            self.send_header("Access-Control-Allow-Origin",self.server.session.origin)
            self.send_header("Vary","Origin")
            if preflight:
                self.send_header("Access-Control-Allow-Methods","POST")
                self.send_header("Access-Control-Allow-Headers","Content-Type, "+TOKEN_HEADER)
                self.send_header("Access-Control-Max-Age","0")
        self.end_headers();self.close_connection=True
        if raw:
            try:self.wfile.write(raw)
            except (BrokenPipeError,ConnectionResetError,OSError):pass
    def do_OPTIONS(self):
        if not self.origin_ok() or self.path not in ROUTES:return self.respond(403,{"error":"Exact extension origin required"})
        hdr=self.one("Access-Control-Request-Headers") or ""
        names={x.strip().lower() for x in hdr.split(",") if x.strip()}
        if self.one("Access-Control-Request-Method")!="POST" or names!={"content-type",TOKEN_HEADER.lower()}:
            return self.respond(403,{"error":"Only fixed JSON POST allowed"},cors=True)
        self.respond(204,cors=True,preflight=True)
    def do_GET(self):self.respond(405,{"error":"No read endpoint"})
    do_HEAD=do_GET
    def reject(self,status,text):self.respond(status,{"error":text},cors=True)
    def do_POST(self):
        s=self.server.session
        if not self.origin_ok():return self.respond(403,{"error":"Exact extension origin required"})
        if self.path not in ROUTES:return self.reject(404,"Unknown read-only route")
        token=self.one(TOKEN_HEADER)
        if not isinstance(token,str) or not s.valid(token):return self.reject(403,"Pairing token invalid or expired")
        if self.one("Content-Type")!="application/json" or self.headers.get_all("Transfer-Encoding",[]):return self.reject(415,"JSON only")
        size=self.one("Content-Length")
        if size is None or not size.isascii() or not size.isdigit() or len(size)>7:return self.reject(413,"Invalid size")
        limit=MAX_BODY if self.path=="/infer" else 512
        if not 1<=int(size)<=limit:return self.reject(413,"Invalid size")
        try:body=json.loads(self.rfile.read(int(size)),object_pairs_hook=object_fields)
        except (OSError,UnicodeError,ValueError):return self.reject(400,"Invalid JSON")
        if not isinstance(body,dict):return self.reject(400,"JSON object required")
        with s.lock:
            if not s.valid(token):return self.reject(403,"Pairing token expired")
            if self.path=="/pair":
                if body!={"intent":"read-only-qwen"}:return self.reject(400,"Explicit read-only intent required")
                if s.paired:return self.reject(409,"Already paired; restart bridge to pair again")
                s.paired=True
                return self.respond(200,{"status":"paired","expiresInSeconds":int(s.expires-time.monotonic())},cors=True)
            if not s.paired:return self.reject(403,"Pair first")
        if self.path=="/stop":
            if body!={"intent":"stop"}:return self.reject(400,"Invalid Stop")
            s.stop();return self.respond(200,{"status":"stopped"},cors=True)
        if self.path=="/result":
            if set(body)!={"id"} or not isinstance(body["id"],str) or not JOB.fullmatch(body["id"]):
                return self.reject(400,"Exact request ID required")
            with s.lock:
                if not s.valid(token):return self.reject(403,"Pairing token expired")
                if s.active and s.active[0]==body["id"]:
                    return self.respond(202,{"status":"pending"},cors=True)
                if s.result and s.result[0]==body["id"]:
                    reply=s.result[1];s.result=None
                    return self.respond(200,reply,cors=True)
            return self.reject(409,"Unknown or already consumed result")
        if set(body)!={"id","task","frame"} or not isinstance(body["id"],str) or not JOB.fullmatch(body["id"]):
            return self.reject(400,"Exactly one frame, task and random ID required")
        if body["frame"] is None:return self.reject(400,"Explicit selected-frame consent required")
        try:live_vision.build_payload(body["task"],body["frame"])
        except ValueError:return self.reject(400,"Invalid task or bounded PNG")
        job=body["id"];flag=threading.Event()
        with s.lock:
            if not s.valid(token) or not s.paired:return self.reject(403,"Pairing token expired")
            if job in s.seen or len(s.seen)>=MAX_REQUESTS:return self.reject(409,"Duplicate or session limit")
            if s.active or s.result:return self.reject(409,"One read-only inference/result at a time")
            s.seen.add(job);s.active=(job,flag)
        threading.Thread(target=self.infer,args=(s,token,job,body,flag),daemon=True).start()
        return self.respond(202,{"status":"pending","id":job},cors=True)
    @staticmethod
    def infer(s,token,job,body,flag):
        reply={"status":"unavailable"}
        try:
            proposal=live_vision.validate_reply(s.brain.propose(body["task"],body["frame"],flag))
            if proposal["action"] not in ("none","guide"):
                proposal={"action":"none","summary":"Native actions are not part of this read-only browser bridge.","x":None,"y":None}
            reply={"status":"proposal","brain":"Qwen3.5-4B (local)","proposal":proposal}
        except (OSError,ValueError,TypeError,AttributeError):pass
        finally:
            with s.lock:
                if not flag.is_set() and s.valid(token):s.result=(job,reply)
                s.active=None

def make_server(extension_id,brain,port=PORT,ttl=900):
    session=Session(extension_id,brain,ttl)
    try:server=ThreadingHTTPServer(("127.0.0.1",port),Handler)
    except OSError:session.stop();raise
    server.host="127.0.0.1:"+str(server.server_port);server.session=session
    return server

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extension-id",required=True,help="Exact installed ID shown on chrome://extensions or edge://extensions")
    args=parser.parse_args()
    if not ID.fullmatch(args.extension_id):parser.error("Invalid installed extension ID")
    brain=live_vision.VisionBrain(live_vision.default_dir())
    print("Read-only CORE Live extension bridge. Stop any other local Qwen companion first.")
    if input("Allow one selected-window extension to analyze frames on this trusted device for 15 minutes? Type YES: ").strip()!="YES":return
    server=make_server(args.extension_id,brain)
    print("Pairing token (paste into your locally installed extension only):",server.session.token,flush=True)
    print("Token expires in 15 minutes. Ctrl+C or extension Stop revokes it. No native actions.")
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.session.stop();server.server_close()

if __name__=="__main__":main()
