"""Opt-in CORE AI Live prototype; localhost only, no autonomous execution."""
from __future__ import annotations
import argparse, hashlib, hmac, json, re, secrets, threading, time, webbrowser
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import action_preview_server as base
import live_control
import live_vision
import window_actions
import app_discovery
from desktop_observer import observe_once

LIVE_ASSETS = {"/live-control.html":"text/html", "/live-control.js":"application/javascript", "/live-control.css":"text/css","/window-actions.html":"text/html","/window-actions.js":"application/javascript","/app-discovery.html":"text/html","/app-discovery.js":"application/javascript"}
COMMANDS = frozenset(("calculator", "notepad", "observe"))

class Handler(base.PreviewHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/live/capabilities":
            if not self.valid_host() or self.headers.get("X-Core-Live") != "1" or self.headers.get("Origin") not in (None,self.server.origin):
                return self.response(403, {"error":"Same-origin requests only"})
            return self.response(200, {"schema":"core-live/1","enabled":self.server.live_enabled,
                "vision":self.server.vision is not None,"windowActions":self.server.window_session is not None,"appDiscovery":self.server.discovery_session is not None,
                "token":self.server.live_token if self.server.live_enabled or self.server.vision is not None or self.server.window_session is not None or self.server.discovery_session is not None else None,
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
            label="CORE Live · desktop session" if 'id="coreLiveApp"' in html else "CORE Live · preview"
            html=html.replace('<nav aria-label="Main">','<nav aria-label="Main"><a class="nav-item" href="./live-control.html">'+label+'</a>',1)
            return self.response(200,html.encode(),"text/html; charset=utf-8")
        return super().do_GET()

    def live_body(self, limit=512):
        if not self.permitted_origin() or not (self.server.live_enabled or self.server.vision is not None or self.server.window_session is not None or self.server.discovery_session is not None) or not hmac.compare_digest(self.headers.get("X-Core-Live-Token",""),self.server.live_token):
            self.response(403,{"error":"Enabled local session required"});return None
        if self.headers.get_content_type() != "application/json" or self.headers.get("Transfer-Encoding"):
            self.response(415,{"error":"JSON only"});return None
        sizes=self.headers.get_all("Content-Length",[])
        if len(sizes)!=1 or not sizes[0].isdigit() or not 1<=int(sizes[0])<=limit:
            self.response(413,{"error":"Invalid size"});return None
        try:
            b=json.loads(self.rfile.read(int(sizes[0])))
        except (ValueError,UnicodeError):
            self.response(400,{"error":"Invalid JSON"});return None
        if not isinstance(b,dict) or b.get("checkpoint") != self.server.checkpoint or not isinstance(b.get("id"),str) or not re.fullmatch(r"[0-9a-f]{32}",b["id"]):
            self.response(400,{"error":"Pinned checkpoint and action ID required"});return None
        return b

    def do_POST(self):
        if self.path.startswith("/live/discovery/"):return self.discovery_action()
        if self.path.startswith("/live/window/"):return self.window_action()
        if self.path not in ("/live/execute","/live/stop","/live/vision"):
            return super().do_POST()
        body=self.live_body(2_705_000 if self.path=="/live/vision" else 512)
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
                cancel_model=False
                if entry and entry[0]==job:
                    entry[1].set()
                    cancel_model=entry[2]=="vision"
            if cancel_model and self.server.vision is not None:self.server.vision.stop()
            return self.response(200,{"status":"stopped"})
        if self.path=="/live/vision":
            if self.server.vision is None:return self.response(403,{"error":"Qwen model not configured"})
            return self.analyze(body)
        if not self.server.live_enabled:return self.response(403,{"error":"Windows native actions disabled"})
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
            self.server.last_live=time.monotonic(); self.server.active=(job,flag,"native");self.server.consumed.add(job)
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

    def discovery_action(self):
        body=self.live_body(4096);session=self.server.discovery_session
        if body is None:return
        if session is None:return self.response(403,{"error":"Selected-app discovery disabled"})
        op=self.path.removeprefix("/live/discovery/")
        fields={"arm":set(),"refresh":set(),"guide":{"task"},"prepare":{"target","verb"},"confirm":{"proposal"},"stop":set()}
        if op not in fields or set(body)!=fields[op]|{"id","checkpoint"}:return self.response(400,{"error":"Invalid discovery request"})
        if op=="stop":
            session.cancel.set()
            with self.server.live_lock:
                active=self.server.active
                if active and active[2].startswith("discovery-"):active[1].set()
            if active and active[2]=="discovery-guide" and self.server.vision is not None:self.server.vision.stop()
            if not active:session.reset()
            return self.response(200,{"status":"stopped"})
        flag=threading.Event()
        with self.server.live_lock:
            if self.server.active:return self.response(409,{"error":"Another action pending"})
            if body["id"] in self.server.consumed or body["id"] in self.server.cancelled:return self.response(409,{"error":"Request already used"})
            if len(self.server.consumed)>=256:return self.response(403,{"error":"Restart local session"})
            self.server.consumed.add(body["id"]);self.server.active=(body["id"],flag,"discovery-"+op)
        initialized=False
        try:
            if isinstance(session.native,app_discovery.DiscoverNative):
                import comtypes
                comtypes.CoInitializeEx(0);initialized=True
            if op=="arm":result=session.arm(flag)
            elif op=="refresh":result=session.refresh()
            elif op=="guide":
                if self.server.vision is None:raise ValueError("Qwen disabled")
                result=session.guide(self.server.vision,body["task"],flag)
            elif op=="prepare":result=session.prepare(body["target"],body["verb"])
            else:
                if not isinstance(body["proposal"],str):raise ValueError("Invalid proposal")
                result=session.confirm(body["proposal"])
            if flag.is_set() and result.get("status")!="completed":result={"status":"stopped"}
            return self.response(200,result)
        except window_actions.Rejected as exc:return self.response(409,{"error":str(exc)})
        except Exception:return self.response(409,{"error":"Selected app discovery unavailable; use manual guidance."})
        finally:
            if flag.is_set():session.reset()
            if initialized:comtypes.CoUninitialize()
            with self.server.live_lock:self.server.active=None

    def window_action(self):
        body=self.live_body(4096)
        session=self.server.window_session
        if body is None:return
        if session is None:return self.response(403,{"error":"Bounded Windows session disabled"})
        op=self.path.removeprefix("/live/window/")
        fields={"arm":set(),"plan":{"task"},"expression":{"task"},"next":set(),"prepare":{"control","text"},"confirm":{"proposal"},"stop":set()}
        if op not in fields or set(body)!=fields[op]|{"id","checkpoint"}:return self.response(400,{"error":"Invalid window request"})
        if op=="stop":
            session.cancel.set()
            with self.server.live_lock:
                active=self.server.active
                if active and active[2].startswith("window-"):active[1].set()
            if active and active[2]=="window-plan" and self.server.vision is not None:self.server.vision.stop()
            if not active:session.reset()
            # Don't wait for a native dialog to close; pending work sees the flag.
            return self.response(200,{"status":"stopped"})
        flag=threading.Event()
        with self.server.live_lock:
            if self.server.active:return self.response(409,{"error":"Another action is pending"})
            if body["id"] in self.server.consumed or body["id"] in self.server.cancelled:return self.response(409,{"error":"Request already used"})
            if len(self.server.consumed)>=256:return self.response(403,{"error":"Restart local session"})
            self.server.consumed.add(body["id"]);self.server.active=(body["id"],flag,"window-"+op)
        initialized=False
        try:
            # HTTP workers initialize their own COM apartment and use fresh UIA references.
            if isinstance(session.native,window_actions.Native):
                import comtypes
                comtypes.CoInitializeEx(0);initialized=True
            if op=="arm":result={"status":"armed",**session.arm(flag)}
            elif op=="prepare":
                if not isinstance(body["control"],str):raise ValueError("Invalid control")
                result={"status":"proposal",**session.prepare(body["control"],body["text"])}
            elif op=="expression":result=session.expression(body["task"])
            elif op=="next":result=session.expression()
            elif op=="confirm":
                if not isinstance(body["proposal"],str):raise ValueError("Invalid proposal")
                result=session.confirm(body["proposal"])
            else:
                if self.server.vision is None:raise ValueError("Local Qwen disabled")
                result=session.plan(self.server.vision,body["task"],flag)
            if flag.is_set() and result.get("status")!="completed":result={"status":"stopped"}
            return self.response(200,result)
        except (ValueError,OSError,TypeError,AttributeError,RuntimeError) as exc:
            msg=str(exc) if isinstance(exc,window_actions.Rejected) else "Action unavailable; no unchecked input will be sent."
            return self.response(409,{"error":msg})
        except Exception:
            return self.response(409,{"error":"Native UI Automation unavailable"})
        finally:
            if flag.is_set():session.reset()
            if initialized:comtypes.CoUninitialize()
            with self.server.live_lock:self.server.active=None

    def analyze(self, body):
        job=body["id"]
        if set(body) not in ({"id","checkpoint","task","frame"},{"id","checkpoint","task","frame","context"}):
            return self.response(400,{"error":"Exactly one task and shared frame required"})
        try:live_vision.build_payload(body["task"],body["frame"],body.get("context"))
        except ValueError:return self.response(400,{"error":"Invalid task or frame"})
        flag=threading.Event()
        with self.server.live_lock:
            if job in self.server.cancelled or job in self.server.consumed:return self.response(409,{"error":"Action stopped or already used"})
            if self.server.active:return self.response(409,{"error":"Another action is pending"})
            if len(self.server.consumed)>=256 or len(self.server.cancelled)>256:return self.response(403,{"error":"Restart local session"})
            if time.monotonic()-self.server.last_live<1:return self.response(429,{"error":"Wait before another action"})
            self.server.active=(job,flag,"vision");self.server.last_live=time.monotonic();self.server.consumed.add(job)
        result={"status":"unavailable"}
        try:
            args=(body["task"],body["frame"],flag)
            proposal=live_vision.validate_reply(self.server.vision.propose(*args,context=body["context"]) if "context" in body else self.server.vision.propose(*args))
            if body["frame"] is None and proposal["action"]=="guide":raise ValueError("No frame to annotate")
            if not flag.is_set():result={"status":"proposal","brain":"Qwen3.5-4B (local)","proposal":proposal}
        except (OSError,ValueError,TypeError,AttributeError):
            pass
        finally:
            with self.server.live_lock:
                if flag.is_set():result={"status":"stopped"}
                self.server.active=None
        return self.response(200,result)

def make_server(root, port=39329, allow=False, available=None, consent=None, launch=None, observer=None, vision=None, window_session=None, discovery_session=None):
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
    server.discovery_session=discovery_session;server.window_session=window_session;server.vision=vision;server.live_token=secrets.token_urlsafe(32);server.live_lock=threading.Lock()
    server.active=None;server.cancelled=set();server.consumed=set();server.last_live=0
    server.live_consent=consent or live_control.ask_launch;server.live_launch=launch or live_control.launch_builtin
    server.live_observer=observer or live_control.observe_cancellable
    return server

if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--allow-live",action="store_true",help="Windows only; still asks native permission per action")
    cli.add_argument("--allow-qwen",action="store_true",help="Opt into separate local Qwen screen analysis; requires setup")
    cli.add_argument("--allow-window-actions",action="store_true",help="Opt in to bounded Calculator/Notepad UI Automation")
    cli.add_argument("--allow-app-discovery",action="store_true",help="Opt in to selected-app accessible controls (developer preview)")
    cli.add_argument("--open-browser",action="store_true",help="Open the local CORE AI interface after binding")
    cli.add_argument("--web-root",type=Path,default=Path(__file__).resolve().parents[1])
    args=cli.parse_args()
    vision=None
    if args.allow_qwen:
        try:vision=live_vision.VisionBrain(live_vision.default_dir())
        except (ValueError,OSError) as exc:
            print("Qwen unavailable. Run SETUP-CORE-LIVE-QWEN.bat first:",str(exc),flush=True)
    window_session=None
    if args.allow_window_actions:
        try:window_session=window_actions.Session()
        except Exception:print("Bounded window actions unavailable. Verify Windows and optional UI Automation dependencies.",flush=True)
    discovery_session=None
    if args.allow_app_discovery:
        try:discovery_session=app_discovery.Discovery()
        except Exception:print("Selected-app discovery unavailable. Verify Windows and optional UI Automation dependencies.",flush=True)
    server=make_server(args.web_root,allow=args.allow_live,vision=vision,window_session=window_session,discovery_session=discovery_session)
    print("CORE AI Live:",server.origin,"| native actions:", "confirmation required" if server.live_enabled else "disabled",flush=True)
    if args.open_browser:
        timer=threading.Timer(0.3,webbrowser.open,args=(server.origin+"/live-control.html",));timer.daemon=True;timer.start()
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:
        server.server_close()
        if vision is not None:vision.stop()
