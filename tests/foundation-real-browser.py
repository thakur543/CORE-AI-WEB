"""Real Chrome integration gate (no fake inference, no GPU). Assets have production hashes.
Optional local asset mirror serves identical bytes to avoid a second 2 GB download.
"""
import os, sys, threading, time, re, tempfile
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
mirror=os.getenv('CORE_FOUNDATION_ASSETS')
requests=[]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(root),**kwargs)
    def do_GET(self):
        requests.append(self.path)
        if mirror:
            base=Path(mirror)
            names={
                '/__assets/npm/hash-wasm@4.13.0/dist/index.esm.min.js':base/'index.esm.min.js',
                '/__assets/npm/@wllama/wllama@4.1.0/esm/index.js':base/'wllama/package/esm/index.js',
                '/__assets/npm/@wllama/wllama@4.1.0/esm/wasm/wllama.wasm':base/'wllama/package/esm/wasm/wllama.wasm',
                '/__assets/hf/Qwen_Qwen3.5-2B-Q4_K_M.gguf':base/'Qwen_Qwen3.5-2B-Q4_K_M.gguf',
                '/__assets/hf/mmproj-Qwen_Qwen3.5-2B-bf16.gguf':base/'mmproj-Qwen_Qwen3.5-2B-bf16.gguf',
            }
            if self.path in names:
                p=names[self.path]
                self.send_response(200); self.send_header('Content-Type','application/octet-stream')
                self.send_header('Content-Length',str(p.stat().st_size));self.end_headers()
                with p.open('rb') as f:self.copyfile(f,self.wfile)
                return
            if self.path.startswith('/core-foundation.js'):
                body=(root/'core-foundation.js').read_text().replace("https://cdn.jsdelivr.net/npm/","/__assets/npm/").replace("https://huggingface.co/bartowski/Qwen_Qwen3.5-2B-GGUF/resolve/7d26695454df6de5fbcce2e58681e62dae06ce43/","/__assets/hf/").encode()
                self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body);return
        return super().do_GET()
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',int(os.getenv('CORE_FOUNDATION_PORT','0'))),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']
    profile=os.getenv('CORE_FOUNDATION_PROFILE') or tempfile.mkdtemp(prefix='core-foundation-profile-',dir=mirror or str(root))
    ctx=p.chromium.launch_persistent_context(profile,headless=True,executable_path=os.getenv('CORE_TEST_CHROME') or None,args=args,timeout=120000,accept_downloads=False)
    page=ctx.pages[0] if ctx.pages else ctx.new_page()
    page.on('pageerror',lambda e:print('PAGE ERROR',str(e),flush=True))
    page.on('crash',lambda _:print('RENDERER CRASH',flush=True))
    page.on('console',lambda msg:print('CONSOLE',msg.type,msg.text[:300],flush=True) if msg.type=='error' else None)
    if mirror: page.route('https://**/*',lambda route:route.abort())
    page.goto(base+'/',wait_until='domcontentloaded',timeout=60000)
    page.get_by_role('button',name='Use as guest').click()
    page.get_by_role('button',name='Settings',exact=True).click()
    if page.locator('#runtimeChoice').input_value()!='foundation':page.locator('#runtimeChoice').select_option('foundation')
    if os.getenv('CORE_TEST_FAST_SEED') and not os.getenv('CORE_FOUNDATION_PROFILE'):
        # Test fixture only: populate OPFS from the same local mirror. Production
        # start() independently hashes every byte, as in an existing user's install.
        assert mirror
        page.evaluate('''async()=>{
          const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('core-lm-original-2b-v1',{create:true});
          const files=[
            ['hash.js','/__assets/npm/hash-wasm@4.13.0/dist/index.esm.min.js','694548e2f0a9399fdbe4990165439a8931e6d3559aeb5a712b259b06e67461c4'],
            ['runtime.js','/__assets/npm/@wllama/wllama@4.1.0/esm/index.js','39fe66c525981b00933f01f2d974cca051fd408cac27cf00720f8daf0421ac39'],
            ['runtime.wasm','/__assets/npm/@wllama/wllama@4.1.0/esm/wasm/wllama.wasm','4479bbad00e1d88b434c846313ceac3e47b4fb96107e691546e78ea3d99f62f5'],
            ['model.gguf','/__assets/hf/Qwen_Qwen3.5-2B-Q4_K_M.gguf','57a1085840f497d764a7fc5d346922dbde961efb54cc792ea81d694fd846a1d8'],
            ['mmproj.gguf','/__assets/hf/mmproj-Qwen_Qwen3.5-2B-bf16.gguf','91ea86496a1c02d7cd32fbfa963e103d2a512fa29ca4a22dca1a9c92c3fd30d8']];
          for(const [name,url] of files){const response=await fetch(url);if(!response.ok)throw Error('fixture missing');await response.body.pipeTo(await (await dir.getFileHandle(name,{create:true})).createWritable());}
          const out=await (await dir.getFileHandle('verified.json',{create:true})).createWritable();
          await out.write(JSON.stringify({checkpoint:'Qwen3.5-2B-Q4_K_M+BF16-vision',sha:files.map(f=>f[2])}));await out.close();
        }''')
        print('SEEDED exact local test assets; production loader must reverify',flush=True)
        page.locator('#connectCoreLmButton').click()
    print('BROWSER',page.evaluate('async()=>({ua:navigator.userAgent,jspi:typeof WebAssembly.Suspending,mem:navigator.deviceMemory,storage:await navigator.storage.estimate()})'),flush=True)
    if not os.getenv('CORE_FOUNDATION_PROFILE') and not os.getenv('CORE_TEST_FAST_SEED'):
        page.wait_for_function("document.querySelector('#coreLmStatusLine').textContent.includes('Install')",timeout=45000)
        if mirror: assert not any(x.startswith('/__assets/') for x in requests),requests
        page.locator('#foundationInstall').click()
    deadline=time.monotonic()+600
    previous=''
    while time.monotonic()<deadline:
        label=page.locator('#foundationStatus').inner_text(timeout=60000)
        line=page.locator('#coreLmStatusLine').inner_text(timeout=60000)
        if label!=previous:print('INSTALL',label,'|',line,flush=True);previous=label
        if 'V12 adapter loaded locally' in line:break
        if ('RETRY' in page.locator('#runtimeLabel').inner_text(timeout=60000) and not page.locator('#foundationInstall').is_disabled() and not line.startswith('Checking and loading') and not label.startswith(('Checking','Loading'))):
            raise AssertionError(f'Load failed: {label} | {line}')
        page.wait_for_timeout(2000)
    else: raise AssertionError('load deadline '+label+' | '+line)
    assert '2,213,241,664' in page.locator('#activeCheckpoints').inner_text()
    assert '65,536' in page.locator('#activeCheckpoints').inner_text()
    assert page.locator('#foundationText').input_value()=='v12'
    assert (page.evaluate('()=>BrowserLM.start()'))['text_adapter']=='V12'
    page.set_default_timeout(240000)
    for question,history,match in [
      ('Reply with only the name of the largest planet in our solar system.',[],r'Jupiter'),
      ('What was the code word I just told you? Reply with only the code word.',[{'role':'user','content':'The code word for this chat is juniper.'},{'role':'assistant','content':'Understood.'}],r'juniper'),
      ('Write a short Python function named triple that returns three times x.',[],r'def\s+triple\s*\('),

    ]:
        start=time.monotonic();result=page.evaluate('''async x=>{
          const spans=[];const t=performance.now();
          const answer=await BrowserLM.ask({...x,onChunk:text=>spans.push({ms:performance.now()-t,text})});
          return {answer,spans};
        }''',{'question':question,'history':history})
        answer=result['answer'];spans=result['spans']
        print('ANSWER',question,round(time.monotonic()-start,1),repr(answer['text'][:300]),'chunks',len(spans),'first_ms',answer['first_token_ms'],'elapsed_ms',answer['elapsed_ms'],'backend',answer['backend'],flush=True)
        assert spans and spans[-1]['text'].strip()==answer['text'] and all(b['text'].startswith(a['text']) for a,b in zip(spans,spans[1:])),result
        if 'function' in question: assert len(spans)>1 and spans[0]['ms']<answer['elapsed_ms'],result
        assert re.search(match,answer['text'],re.I),answer
        assert '2.21B' in answer['mode'] and 'V12' in answer['mode'] and 'plan' not in answer
    # The original raw model missed NGL in the first trial. Reuse the existing deterministic
    # lexicon for explicit meanings, and label these separately from model-generated answers.
    for q,pattern in [('What does ngl mean in an informal text? Give a short answer.',r'not gonna lie'),('What does idk stand for in texting?',r'don.t know'),('What is the meaning of no cap in slang?',r'no exaggeration')]:
        answer=page.evaluate('(q)=>BrowserLM.ask({question:q})',q)
        print('LEXICON',q,repr(answer['text']),flush=True)
        assert re.search(pattern,answer['text'],re.I) and 'dictionary' in answer['mode'],answer
    unsafe=page.evaluate("()=>BrowserLM.ask({question:'delete everything',mode:'action_execute'})")
    assert 'does not authorize or execute' in unsafe['text'] and 'plan' not in unsafe
    # Exercise the same trained model through the actual Live reply path.
    live=page.evaluate("""async ()=>{
        const parts=[];
        const answer=await CoreLiveAnswers.reply({raw:'Does a single failed sign-in prove a break-in? One sentence please.',online:false,auto:false,
          signal:new AbortController().signal,onChunk:text=>parts.push(text)});
        return {answer,parts};
    }""")
    print('LIVE',live['answer'],flush=True)
    assert 'V12' in live['answer']['mode'] and 'plan' not in live['answer']
    assert live['parts'][-1].strip()==live['answer']['text']
    assert re.search(r'\b(no|not|doesn.t|cannot|can.t|insufficient)\b',live['answer']['text'],re.I)
    for question,expected,source in [
        ('We have 24 workstations and patched 19 of them. How many still need the patch? Answer with the number.', '5','Local count calculation'),
        ('There were 107 cartons, 89 were packed. How many cartons remain?', '107 − 89 = 18.','Local count calculation'),
        ('An unexpected login alert arrives by text. In one sentence, how can I check it without using any links in that text?', 'official app','Local safety guide'),
        ('An unfamiliar bank email asks for my verification code. Should I send it?', 'private','Local safety guide'),
    ]:
        for fn in ['(q)=>BrowserLM.ask({question:q})','(q)=>CoreLiveAnswers.reply({raw:q,online:false,auto:false,signal:new AbortController().signal})']:
            answer=page.evaluate(fn,question)
            assert source in answer['mode'] and 'plan' not in answer,answer
            if expected.isdigit():assert answer['text']==expected,answer
            else:assert expected in answer['text'],answer
    print('PASS: Assistant and Live label local calculations and safety guides.',flush=True)
    # Test the existing Assistant entry point, not just the runtime API.
    page.locator('#webToggleSettings').click()
    page.get_by_role('button',name='New chat',exact=True).click()
    page.locator('#promptInput').fill('In one short sentence, describe a fictional floating garden named Asterbank.')
    page.locator('#sendButton').click()
    partial=page.locator('[data-streaming="true"]').last
    partial.wait_for(timeout=240000)
    first=partial.inner_text();print('REAL ASSISTANT STREAM',repr(first[:100]),flush=True);assert first.strip()
    found=page.locator('.browser-reply[title*="2.21B"]').last
    found.wait_for(timeout=240000)
    assert 'V12' in found.get_attribute('title')
    text=found.inner_text();print('REAL ASSISTANT',repr(text[:400]),flush=True);assert 'asterbank' in text.lower() and text.startswith(first.strip()),text
    # Actual streamed Live answer uses the same runtime and must be cancellable.
    page.get_by_role('button',name='New chat',exact=True).click()
    page.locator('#promptInput').fill('Describe a calm imaginary island in 150 words.')
    page.locator('#sendButton').click()
    page.locator('[data-streaming="true"]').last.wait_for(timeout=240000)
    page.get_by_role('button',name='New chat',exact=True).click()
    page.wait_for_function("!document.querySelector('[data-streaming=true]')")
    assert not page.locator('.browser-reply[title*="2.21B"]').count(),'Stale streamed answer after new chat'
    print('PASS: New chat cancelled and cleared partial generation.',flush=True)
    # Model remains installed after switching, but exactly one runtime is selected.
    page.get_by_role('button',name='Settings',exact=True).click()
    # A stored adapter must load offline. Switching never re-downloads the base.
    before=len(requests)
    ctx.set_offline(True)
    page.locator('#foundationText').select_option('original')
    page.wait_for_function("document.querySelector('#coreLmStatusLine').textContent.includes('Original foundation loaded locally')")
    assert page.evaluate('()=>BrowserLM.start()')['text_adapter'] is None
    assert page.evaluate("localStorage.getItem('coreai.foundationText.v12')")=='original'
    assert '65,536' not in page.locator('#activeCheckpoints').inner_text()
    page.locator('#foundationText').select_option('v12')
    page.wait_for_function("document.querySelector('#coreLmStatusLine').textContent.includes('V12 adapter loaded locally')")
    assert page.evaluate('()=>BrowserLM.start()')['text_adapter']=='V12'
    assert not any(x.startswith(('/__assets/','/core-v12.gguf')) for x in requests[before:])
    print('PASS: offline switch to original and back to V12.',flush=True)
    ctx.set_offline(False)
    page.locator('#runtimeChoice').select_option('browser')
    page.wait_for_function("BrowserLM.selected()==='browser'",timeout=30000)
    print('PASS: V12 on pinned foundation, 3 raw answers, 3 dictionary lookups, Assistant and Live, no action plan.',flush=True)
    ctx.close()
server.shutdown()
