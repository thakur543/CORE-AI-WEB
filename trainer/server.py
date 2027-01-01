"""Private loopback bridge for an explicitly owner-started CORE-LM training worker.
Never run in public internet-facing mode. No arbitrary URL or shell execution."""
import argparse, hashlib, hmac, json, os, re, secrets, signal, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from dataset import validate,MAX_BYTES
from fit import REV,V12_SHA
ROOT=Path(__file__).resolve().parents[1]
PORT=39327
def atomic_json(p,data):
    tmp=p.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
    tmp.replace(p)
class Trainer:
    def __init__(self,root,cache,budget=3600):
        self.root=Path(root).resolve();self.root.mkdir(mode=0o700,parents=True,exist_ok=True)
        self.cache=Path(cache).resolve();self.budget=max(120,min(3600,budget));self.lock=threading.RLock();self.job=None
    def status(self):
        with self.lock:
            if not self.job:return {'status':'idle'}
            j=self.job;d=j['path'];result={'id':j['id'],'status':j['status'],'elapsed_seconds':round(time.monotonic()-j['started']),'dataset_sha256':j['digest'],'rows':j['rows']}
            if (d/'report.json').is_file():
                try:
                    r=json.loads((d/'report.json').read_text(encoding='utf-8'))
                    for k in ['model_parameters','trainable_parameters','base_revision','parent_adapter_sha256','baseline_exact','baseline_retention','candidate_exact','candidate_retention','train_rows','dev_rows','test_rows','retention_rows','updates','reason','candidate_sha256','candidate_bytes','history']:
                        if k in r:result[k]=r[k]
                except (OSError,ValueError):pass
            if j['status']=='running':
                try:
                    tail=(d/'worker.log').read_text(encoding='utf-8',errors='replace').splitlines()[-10:]
                    numeric=[s for s in tail if re.match(r'^\d+(?:\.\d+)? (?:Encoded|update|dev/replay|Foundation verified|Training started|Candidate selected|Evaluated|Baseline|FINAL)\b',s)]
                    if numeric:result['progress']=numeric[-1][:180]
                except OSError:pass
            return result
    def parent(self,sha):
        if sha==V12_SHA:return ROOT/'core-v12.gguf'
        if not re.fullmatch('[a-f0-9]{64}',str(sha)):raise ValueError('Invalid parent adapter identity.')
        # Only follow artifacts previously created by this owner's trainer,
        # not a path, URL, model bytes or command supplied by the web request.
        for d in self.root.iterdir():
            if not d.is_dir() or not re.fullmatch('[a-f0-9]{24}',d.name):continue
            try:
                r=json.loads((d/'report.json').read_text(encoding='utf-8'));p=d/'candidate.gguf'
                if r.get('status')=='review' and r.get('base_revision')==REV and r.get('candidate_sha256')==sha and p.is_file() and p.stat().st_size<=200000 and hashlib.sha256(p.read_bytes()).hexdigest()==sha:return p
            except (OSError,ValueError):pass
        raise ValueError('The active private adapter is not available to this trainer. Select V12 or use the original trainer.')
    def start(self,rows,digest,parent_sha=V12_SHA):
        rows=validate(rows)
        if not re.fullmatch('[a-f0-9]{64}',str(digest)):raise ValueError('Missing source checksum.')
        # Preflight all predictable prerequisites; do not allocate compute otherwise.
        if not (self.cache/REV/'model.safetensors-00001-of-00001.safetensors').is_file():raise ValueError('Prepare the pinned training model once before starting.')
        if hashlib.sha256((ROOT/'core-v12.gguf').read_bytes()).hexdigest()!=V12_SHA:raise ValueError('V12 checksum mismatch.')
        with self.lock:
            if self.job and self.job['status']=='running':raise ValueError('A training job is already running.')
            parent=self.parent(parent_sha)
            j=secrets.token_hex(12);path=self.root/j;path.mkdir(mode=0o700)
            actual=path/'dataset.json';atomic_json(actual,rows)
            env=os.environ.copy();env.update({'HF_HUB_OFFLINE':'1','TRANSFORMERS_OFFLINE':'1','TOKENIZERS_PARALLELISM':'false','HF_HOME':str(self.cache/'.hub')})
            # Fixed script, arguments, directories and interpreter. No execution of
            # imported content, no user-provided executable or network address.
            args=[sys.executable,'-u',str(ROOT/'trainer'/'fit.py'),'--cache',str(self.cache),'--dataset',str(actual),'--out',str(path),'--budget',str(self.budget),'--parent',str(parent),'--parent-sha',parent_sha]
            log=(path/'worker.log').open('w',encoding='utf-8')
            try:
                proc=subprocess.Popen(args,stdout=log,stderr=subprocess.STDOUT,env=env,cwd=path)
            except BaseException:log.close();raise
            self.job={'id':j,'path':path,'started':time.monotonic(),'status':'running','proc':proc,'digest':digest,'rows':len(rows)}
            threading.Thread(target=self.wait,args=(j,proc,log),daemon=True).start()
            return self.status()
    def wait(self,jid,proc,log):
        try:
            try:code=proc.wait(timeout=self.budget+60)
            except subprocess.TimeoutExpired:
                proc.kill();proc.wait(timeout=15);code=-1
            with self.lock:
                if not self.job or self.job['id']!=jid:return
                if self.job['status']=='cancelled':return
                if code!=0:self.job['status']='failed';return
                try:r=json.loads((self.job['path']/'report.json').read_text(encoding='utf-8'))
                except Exception:self.job['status']='failed';return
                if r.get('status') not in ('rejected','review'):self.job['status']='failed';return
                self.job['status']=r['status']
                if r['status']=='review':
                    p=self.job['path']/'candidate.gguf'
                    if not p.is_file() or p.stat().st_size>200000 or hashlib.sha256(p.read_bytes()).hexdigest()!=r.get('candidate_sha256'):
                        self.job['status']='failed'
        finally:log.close()
    def cancel(self,jid):
        with self.lock:
            if not self.job or self.job['id']!=jid or self.job['status']!='running':return self.status()
            p=self.job['proc'];self.job['status']='cancelled';p.terminate()
            def abort():
                try:p.wait(timeout=5)
                except subprocess.TimeoutExpired:p.kill()
            threading.Thread(target=abort,daemon=True).start()
            return self.status()
    def review(self,jid):
        with self.lock:
            if not self.job or self.job['id']!=jid or self.job['status'] not in ('review','rejected'):raise ValueError('No completed evaluation.')
            r=json.loads((self.job['path']/'report.json').read_text(encoding='utf-8'))
            return {k:r[k] for k in ('status','reason','comparisons','retention_comparisons','history','baseline_exact','candidate_exact','baseline_retention','candidate_retention','test_rows','retention_rows') if k in r}
    def candidate(self,jid):
        with self.lock:
            if not self.job or self.job['id']!=jid or self.job['status']!='review':raise ValueError('No qualifying research candidate.')
            p=self.job['path']/'candidate.gguf';data=p.read_bytes()
            if len(data)>200000 or not data.startswith(b'GGUF'):raise ValueError('Invalid candidate file.')
            return data
def make_handler(trainer,token,origins,port):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*x):pass
        def origin(self):return self.headers.get('Origin')
        def allowed(self):return self.origin() in origins and self.headers.get('Host')==f'127.0.0.1:{port}'
        def auth(self):return self.allowed() and hmac.compare_digest(self.headers.get('X-Core-Training-Token',''),token)
        def headers_out(self,status,kind,size):
            self.send_response(status)
            if self.allowed():
                self.send_header('Access-Control-Allow-Origin',self.origin());self.send_header('Vary','Origin')
                self.send_header('Access-Control-Allow-Methods','GET, POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers','Content-Type, X-Core-Training-Token')
                if self.headers.get('Access-Control-Request-Private-Network')=='true':self.send_header('Access-Control-Allow-Private-Network','true')
            self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('Content-Type',kind);self.send_header('Content-Length',str(size));self.end_headers()
        def send(self,status,obj):
            data=json.dumps(obj,ensure_ascii=False).encode();self.headers_out(status,'application/json',len(data));self.wfile.write(data)
        def do_OPTIONS(self):
            if not self.allowed():return self.send(403,{'error':'Origin not allowed.'})
            self.headers_out(204,'application/json',0)
        def do_GET(self):
            if not self.auth():return self.send(403,{'error':'Pair with your local trainer first.'})
            if self.path=='/status':
                return self.send(200,trainer.status())
            review=re.fullmatch('/review/([a-f0-9]{24})',self.path)
            if review:
                try:return self.send(200,trainer.review(review[1]))
                except ValueError as exc:return self.send(404,{'error':str(exc)})
            match=re.fullmatch('/candidate/([a-f0-9]{24})',self.path)
            if match:
                try:data=trainer.candidate(match[1]);self.headers_out(200,'application/octet-stream',len(data));self.wfile.write(data)
                except ValueError as exc:self.send(404,{'error':str(exc)})
                return
            self.send(404,{'error':'Unknown operation.'})
        def do_POST(self):
            if not self.auth():return self.send(403,{'error':'Pair with your local trainer first.'})
            try:
                n=int(self.headers.get('Content-Length','0'))
                if n<2 or n>MAX_BYTES:raise ValueError('Invalid request size.')
                if self.headers.get('Content-Type','').split(';')[0]!='application/json':raise ValueError('Use JSON.')
                data=json.loads(self.rfile.read(n))
                if self.path=='/train' and set(data)=={'rows','digest','parent_sha'}:return self.send(202,trainer.start(data['rows'],data['digest'],data['parent_sha']))
                if self.path=='/cancel' and set(data)=={'id'}:return self.send(200,trainer.cancel(data['id']))
                self.send(404,{'error':'Unknown operation.'})
            except (ValueError,TypeError,KeyError,UnicodeError) as exc:self.send(400,{'error':str(exc)[:200]})
            except OSError:self.send(500,{'error':'Could not start local trainer.'})
    return Handler
def main():
    cli=argparse.ArgumentParser();cli.add_argument('--cache',required=True);cli.add_argument('--jobs',required=True)
    cli.add_argument('--origin',action='append',default=[]);cli.add_argument('--budget',type=int,default=3600);args=cli.parse_args()
    origins={'https://thakur543.github.io'}
    for o in args.origin:
        if not re.fullmatch(r'http://127\.0\.0\.1:\d{1,5}',o):cli.error('Additional origins must be explicit loopback development origins.')
        origins.add(o)
    engine=Trainer(args.jobs,args.cache,args.budget);token=secrets.token_urlsafe(32)
    server=ThreadingHTTPServer(('127.0.0.1',PORT),make_handler(engine,token,origins,PORT))
    print('CORE AI private local trainer at http://127.0.0.1:39327',flush=True)
    print('Pairing token (paste only into CORE AI Dataset training settings, not into a chat): '+token,flush=True)
    def terminate(_sig,_frame):raise KeyboardInterrupt
    signal.signal(signal.SIGTERM,terminate)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:
        if engine.job and engine.job['status']=='running':
            proc=engine.job['proc'];engine.cancel(engine.job['id'])
            try:proc.wait(timeout=6)
            except subprocess.TimeoutExpired:proc.kill();proc.wait(timeout=10)
        server.server_close()
if __name__=='__main__':main()
