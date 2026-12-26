"""Opt-in local-only CORE AI action preview server; not the production launcher."""
from __future__ import annotations
import argparse
import hashlib
import hmac
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import secrets
import threading
import time
from urllib.parse import urlsplit
import desktop_observer

# Serve only browser runtime assets; never source tests, repository metadata or arbitrary paths.
EXTENSIONS={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'}
SAFE_ASSETS=frozenset(('/account-ui.js',
    '/accounts.css',
    '/accounts.js',
    '/app.js',
    '/art-studio.js',
    '/assets/core-ai-mark.svg',
    '/assets/core-live-mark.svg',
    '/core-live-app.js',
    '/core-live-app.css',
    '/auth-config.js',
    '/brand-art.js',
    '/browser-runtime.js',
    '/code-extras.js',
    '/compose-code.js',
    '/connections.js',
    '/context.js',
    '/core-code.js',
    '/core-lm.json',
    '/decoder.js',
    '/engine.js',
    '/facts.js',
    '/google-connect.html',
    '/google-connect.js',
    '/image-reply.js',
    '/index.html',
    '/languages.js',
    '/learning.css',
    '/lesson-engine.js',
    '/live-tools.js',
    '/live-ui.css',
    '/live-ui.js',
    '/lm-worker.js',
    '/media-editor.js',
    '/memory-ui.js',
    '/navigation.css',
    '/navigation.js',
    '/profile.js',
    '/programs.js',
    '/reason.js',
    '/salesforce.js',
    '/site-actions.js',
    '/site-art.js',
    '/site-build.js',
    '/site-plan.js',
    '/site-styles.js',
    '/site-ui.css',
    '/site-ui.js',
    '/street.js',
    '/studio.css',
    '/study.js',
    '/styles.css',
    '/voice.js',
    '/web-lookup.js',
    '/workbench.js',
    '/workspace-modules.css',
    '/workspace-modules.js'))
class PreviewHandler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        # Do not record app names, tokens, request bodies or query strings.
        pass
    def valid_host(self):
        return self.headers.get('Host')==self.server.origin.removeprefix('http://')
    def response(self,status,data,content_type='application/json'):
        if isinstance(data,dict):data=json.dumps(data,separators=(',',':')).encode()
        self.send_response(status)
        for k,v in {'Content-Type':content_type,'Content-Length':str(len(data)),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; frame-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}.items():
            self.send_header(k,v)
        self.end_headers()
        self.wfile.write(data)
    def permitted_origin(self):
        return self.valid_host() and self.headers.get('Origin')==self.server.origin
    def do_GET(self):
        if not self.valid_host():return self.response(403,{'error':'Local origin required'})
        path=urlsplit(self.path).path
        if path=='/action/capabilities':
            # A custom header prevents a cross-origin form or image from obtaining this token.
            if self.headers.get('X-Core-Action-Preview')!='1' or self.headers.get('Origin') not in (None,self.server.origin):
                return self.response(403,{'error':'Same-origin preview only'})
            enabled=self.server.enabled
            return self.response(200,{'schema':'core-action-preview/1','desktop_observe':enabled,
                'token':self.server.token if enabled else None,'checkpoint':self.server.checkpoint})
        if path=='/':path='/index.html'
        if path not in SAFE_ASSETS:
            return self.response(404,{'error':'Unknown asset'})
        p=self.server.root/path.lstrip('/')
        if not p.is_file() or p.is_symlink() or self.server.root not in p.resolve().parents:
            return self.response(404,{'error':'Unknown asset'})
        return self.response(200,p.read_bytes(),EXTENSIONS[p.suffix]+'; charset=utf-8')
    def do_POST(self):
        if self.path!='/action/observe-desktop':return self.response(404,{'error':'Unknown action'})
        if not self.permitted_origin():return self.response(403,{'error':'Local same-origin request required'})
        if not self.server.enabled:return self.response(403,{'error':'Desktop observation disabled'})
        supplied=self.headers.get('X-Core-Preview-Token','')
        if not hmac.compare_digest(supplied,self.server.token):return self.response(403,{'error':'Preview token required'})
        if self.headers.get_content_type()!='application/json' or self.headers.get('Transfer-Encoding'):
            return self.response(415,{'error':'JSON only'})
        lengths=self.headers.get_all('Content-Length',[])
        if len(lengths)!=1 or not lengths[0].isdigit() or not 1<=int(lengths[0])<=512:
            return self.response(413,{'error':'Invalid request size'})
        try:body=json.loads(self.rfile.read(int(lengths[0])))
        except (UnicodeError,ValueError):return self.response(400,{'error':'Invalid JSON'})
        if body!={'tool':'desktop.observe','checkpoint':self.server.checkpoint}:
            return self.response(400,{'error':'Only the pinned foreground observation action is allowed'})
        if not self.server.action_lock.acquire(blocking=False):return self.response(409,{'error':'Another observation is awaiting consent'})
        try:
            now=time.monotonic()
            if now-self.server.last_action<2:return self.response(429,{'error':'Wait before another observation'})
            self.server.last_action=now
            result=self.server.observer()
            # Fail closed and only return the defined result shape.
            if not isinstance(result,dict) or result.get('tool')!='desktop.observe':
                return self.response(503,{'status':'unavailable','tool':'desktop.observe'})
            if result.get('status')=='completed' and isinstance(result.get('app'),str) and re.fullmatch(r'[A-Za-z0-9_. -]{1,96}[.]exe',result['app'],re.I):
                return self.response(200,{'status':'completed','tool':'desktop.observe','app':result['app']})
            return self.response(200,{'status':result.get('status') if result.get('status') in ('unavailable','declined') else 'unavailable','tool':'desktop.observe'})
        except OSError:
            return self.response(503,{'status':'unavailable','tool':'desktop.observe'})
        finally:self.server.action_lock.release()

def make_server(root, port=39328, allow=False, observer=None, available=None):
    root=Path(root).resolve()
    metadata=json.loads((root/'evidence/active-model.json').read_text('utf8'))
    previous=json.loads((root/'evidence/action-training-v2.json').read_text('utf8'))
    if metadata['base_sha256']!=previous['candidate_sha256']:
        raise ValueError('The active checkpoint must descend from the verified action checkpoint')
    expected=metadata['candidate_sha256']
    raw=(root/'core-lm.json').read_bytes()
    if hashlib.sha256(raw).hexdigest()!=expected or ("const checkpoint='"+expected+"'") not in (root/'engine.js').read_text('utf8'):
        raise ValueError('Candidate and browser engine must match the training manifest')
    server=ThreadingHTTPServer(('127.0.0.1',port),PreviewHandler)
    server.root=root;server.origin=f'http://127.0.0.1:{server.server_port}'
    server.enabled=bool(allow and (desktop_observer.available() if available is None else available))
    server.token=secrets.token_urlsafe(32);server.checkpoint=expected
    server.observer=observer or desktop_observer.observe_once
    server.action_lock=threading.Lock();server.last_action=0
    return server

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--web-root',type=Path,default=Path(__file__).resolve().parents[1])
    cli.add_argument('--allow-desktop-observe',action='store_true',help='Windows only; grants no per-action approval')
    args=cli.parse_args()
    server=make_server(args.web_root,allow=args.allow_desktop_observe)
    print('CORE AI action preview:',server.origin, '| foreground observation:', 'native confirmation required' if server.enabled else 'disabled',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
