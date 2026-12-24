"""Opt-in CORE AI Live prototype; localhost only, no autonomous execution."""
from __future__ import annotations
import argparse, hashlib, hmac, json, re, secrets, threading, time, webbrowser
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import action_preview_server as base
import live_control
from desktop_observer import observe_once

LIVE_ASSETS = {"/live-control.html":"text/html", "/live-control.js":"application/javascript", "/live-control.css":"text/css"}
COMMANDS = frozenset(("calculator", "notepad", "observe"))

class Handler(base.PreviewHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/live/capabilities":
            if not self.valid_host() or self.headers.get("X-Core-Live") != "1" or self.headers.get("Origin") not in (None,self.server.origin):
                return self.response(403, {"error":"Same-origin requests only"})
            return self.response(200, {"schema":"core-live/1","enabled":self.server.live_enabled,
                "token":self.server.live_token if self.server.live_enabled else None,
                "checkpoint":self.server.checkpoint})
        if path in LIVE_ASSETS or path in ("/","/index.html"):
            if not self.valid_host():
                return self.response(403, {"error":"Local origin required"})
            if path in LIVE_ASSETS:
                f = self.server.root / path.lstrip("/")
                if not f.is_file() or f.is_symlink() or self.server.root not in f.resolve().parents:
                    return self.response(404, {"error":"Unknown asset"})
                return self.response(200,f.read_bytes(),LIVE_ASSETS[path]+"; charset=utf-8")
            f=self.server.root/"index.html"
            if not f.is_file() or f.is_symlink():
                return self.response(404, {"error":"Unknown asset"})
            # A local-only entry link; public index and model files are unchanged.
            html=f.read_text("utf8")
            html=html.replace('<nav aria-label="Main">','<nav aria-label="Main"><a class="nav-item" href="./live-control.html">CORE Live · preview</a>',1)
            return self.response(200,html.encode(),"text/html; charset=utf-8")
        return super().do_GET()

    def live_body(self):
        if not self.permitted_origin() or not self.server.live_enabled or not hmac.compare_digest(self.headers.get("X-Core-Live-Token",""),self.server.live_token):
            self.response(403,{"error":"Enabled local session required"});return None
        if self.headers.get_content_type() != "application/json" or self.headers.get("Transfer-Encoding"):
            self.response(415,{"error":"JSON only"});return None
        sizes=self.headers.get_all("Content-Length",[])
        if len(sizes)!=1 or not sizes[0].isdigit() or not 1<=int(sizes[0])<=512:
            self.response(413,{"error":"Invalid size"});return None
        try:
            b=json.loads(self.rfile.read(int(sizes[0])))
        except (ValueError,UnicodeError):
            self.response(400,{"error":"Invalid JSON"});return None
        if not isinstance(b,dict) or b.get("checkpoint") != self.server.checkpoint or not isinstance(b.get("id"),str) or not re.fullmatch(r"[0-9a-f]{32}",b["id"]):
            self.response(400,{"error":"Pinned checkpoint and action ID required"});return None
        return b

    def do_POST(self):
        if self.path not in ("/live/execute","/live/stop"):
            return super().do_POST()
        body=self.live_body()
        if body is None:return
        job=body["id"]
        if self.path=="/live/stop":
            if set(body)!= {"id","checkpoint"}:return self.response(400,{"error":"Invalid stop request"})
            with self.server.live_lock:
                # Cancel an existing action or a request still in transit. No execution after a recorded stop.
                self.server.cancelled.add(job)
                if len(self.server.cancelled)>256:
                    self.server.live_enabled=False
                entry=self.server.active
                if entry and entry[0]==job:entry[1].set()
            return self.response(200,{"status":"stopped"})
        cmd=body.get("command")
        if set(body)!={"id","checkpoint","command"} or not isinstance(cmd,str) or cmd not in COMMANDS:
            return self.response(400,{"error":"Only explicit built-in commands are supported"})
        flag=threading.Event()
        with self.server.live_lock:
            if job in self.server.cancelled or job in self.server.consumed:
                return self.response(409,{"error":"Action stopped or already used"})
            if len(self.server.consumed)>=256:
                self.server.live_enabled=False
                return self.response(403,{"error":"Restart local session to continue"})
            if self.server.active:return self.response(409,{"error":"Another action is pending"})
            if time.monotonic()-self.server.last_live < 1:return self.response(429,{"error":"Wait before another action"})
            self.server.last_live=time.monotonic(); self.server.active=(job,flag);self.server.consumed.add(job)
        status={"status":"unavailable","command":cmd}
        try:
            if cmd=="observe":
                result=self.server.live_observer(flag)
                if flag.is_set():status={"status":"stopped","command":cmd}
                elif result.get("status")=="completed" and re.fullmatch(r"[A-Za-z0-9_. -]{1,96}[.]exe",str(result.get("app","")),re.I):
                    status={"status":"completed","command":cmd,"app":result["app"]}
                elif result.get("status")=="declined":status={"status":"declined","command":cmd}
            elif not self.server.live_consent(cmd):status={"status":"declined","command":cmd}
            else:
                with self.server.live_lock:
                    if flag.is_set():status={"status":"stopped","command":cmd}
                    else:
                        self.server.live_launch(cmd);status={"status":"completed","command":cmd}
        except (OSError,ValueError,TypeError,AttributeError):
            pass
        finally:
            with self.server.live_lock:self.server.active=None
        return self.response(200,status)

def make_server(root, port=39329, allow=False, available=None, consent=None, launch=None, observer=None):
    # Reuse original pinned-package validation; pass no allow flag for old preview endpoint.
    root=Path(root).resolve()
    meta=json.loads((root/"evidence/action-training-v2.json").read_text("utf8"))
    expected=meta["candidate_sha256"]
    if hashlib.sha256((root/"core-lm.json").read_bytes()).hexdigest()!=expected or ("const checkpoint='"+expected+"'") not in (root/"engine.js").read_text("utf8"):
        raise ValueError("Candidate and browser engine must match the training manifest")
    server=ThreadingHTTPServer(("127.0.0.1",port),Handler)
    server.root=root;server.origin=f"http://127.0.0.1:{server.server_port}"
    server.enabled=False;server.token=secrets.token_urlsafe(32);server.checkpoint=expected
    server.action_lock=threading.Lock();server.last_action=0;server.observer=observe_once
    server.live_enabled=bool(allow and (live_control.available() if available is None else available))
    server.live_token=secrets.token_urlsafe(32);server.live_lock=threading.Lock()
    server.active=None;server.cancelled=set();server.consumed=set();server.last_live=0
    server.live_consent=consent or live_control.ask_launch;server.live_launch=launch or live_control.launch_builtin
    server.live_observer=observer or live_control.observe_cancellable
    return server

if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--allow-live",action="store_true",help="Windows only; still asks native permission per action")
    cli.add_argument("--open-browser",action="store_true",help="Open the local CORE AI interface after binding")
    cli.add_argument("--web-root",type=Path,default=Path(__file__).resolve().parents[1])
    args=cli.parse_args()
    server=make_server(args.web_root,allow=args.allow_live)
    print("CORE AI Live:",server.origin,"| native actions:", "confirmation required" if server.live_enabled else "disabled",flush=True)
    if args.open_browser:
        timer=threading.Timer(0.3,webbrowser.open,args=(server.origin+"/",));timer.daemon=True;timer.start()
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
