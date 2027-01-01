// Same-foundation adapter training through a paired local companion.
// The separate reference worker is available only by explicit choice.
(() => {
  'use strict';
  const D=window.CoreDatasetLearning,P=window.CoreProfile,M=window.CoreModelTrainer;
  const box=document.createElement('dialog');box.id='datasetDialog';box.setAttribute('aria-labelledby','datasetTitle');
  const el=(tag,text='',className='')=>{const x=document.createElement(tag);x.textContent=text;if(className)x.className=className;return x;};
  const button=(label,fn,main=false)=>{const b=el('button',label,main?'primary-button':'quiet-button');b.type='button';b.onclick=fn;return b;};
  let worker=null,controller=null,job=null,revision=0,report=null;
  const notify=()=>window.dispatchEvent(new Event('coredataset'));
  function stop(note='Training stopped. Previous dataset is unchanged.'){
    revision++;controller?.abort();controller=null;worker?.terminate();worker=null;
    job=null;report=note;notify();renderStatus();
  }
  function status(){
    if(job)return job.phase;
    if(report)return report;
    if(M?.paired())return M.status();
    const d=P.datasetState();
    if(!d)return 'Local 2.21B trainer not connected. Connect your private companion to start model training.';
    const m=d.metrics;
    return (d.paused?'Paused · ':'')+d.rows+' learned references (optional reference mode) · '+m.weights+' classifier weights · '+m.exact+'/'+d.rows+' exact, '+m.negative+'/'+d.rows+' altered-subject rejections, '+m.variantPass+'/'+m.variants+' generated wording checks, '+m.heldoutPass+'/'+m.heldout+' supplied holdout aliases. '+d.source+' · '+new Date(d.time).toLocaleString()+' · Checksum '+d.digest.slice(0,12)+'.';
  }
  function renderStatus(){
    const node=box.querySelector('#datasetStatus');if(node)node.textContent=status();
    const cancel=box.querySelector('#datasetStop');if(cancel){cancel.hidden=!job&&!M?.running();cancel.disabled=!!job?.saving;}
    const start=box.querySelector('#datasetStart');if(start)start.disabled=!!job||!!M?.running();
    const reset=box.querySelector('#datasetReset');if(reset)reset.disabled=!!job||!P.datasetState();
    const activate=box.querySelector('#datasetCandidate');if(activate)activate.hidden=!M?.reviewReady();
    const evaluation=box.querySelector('#datasetEvaluation');if(evaluation)evaluation.hidden=!M?.evaluationReady();
    const forget=box.querySelector('#datasetForgetCandidate');if(forget)forget.hidden=!P.trainedAdapter();
  }
  async function readLimited(res){
    if(!res.ok)throw Error('Dataset could not be fetched (HTTP '+res.status+').');
    const length=Number(res.headers.get('content-length'));
    if(length>D.MAX_BYTES)throw Error('Dataset exceeds 1 MB.');
    const kind=res.headers.get('content-type')||'';
    if(/text\/html|application\/xhtml|application\/zip/i.test(kind))throw Error('Use a direct dataset file, not a web page or archive.');
    const reader=res.body?.getReader();if(!reader)throw Error('Streaming download unavailable; use a local file.');
    let size=0;const dec=new TextDecoder('utf-8',{fatal:true});let text='';
    try{
      for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>D.MAX_BYTES)throw Error('Dataset exceeds 1 MB.');text+=dec.decode(part.value,{stream:true});}
      text+=dec.decode();return text;
    }catch(err){await reader.cancel().catch(()=>{});throw err;}
  }
  function networkEnabled(){
    return document.querySelector('#webToggleSettings')?.getAttribute('aria-pressed')==='true';
  }
  async function begin(){
    if(job||M?.running())return;
    const mode=box.querySelector('#datasetMode').value;
    if(mode==='model'&&!M?.paired()){report='Pair with your private training companion first. No separate classifier will be trained automatically.';renderStatus();return;}
    const src=box.querySelector('#datasetURL').value.trim(),file=box.querySelector('#datasetFile').files[0];
    if(!box.querySelector('#datasetRights').checked){report='Confirm the source is licensed or you have permission to reuse these general answers.';renderStatus();return;}
    if(!P.view().settings.recall){report='Turn on Use memory in Knowledge & Memory first.';renderStatus();return;}
    if((!src&&!file)||(src&&file)){report='Choose exactly one URL or local file.';renderStatus();return;}
    let publicLink='';
    try{
      if(src){publicLink=D.publicURL(src);if(!networkEnabled())throw Error('Online sources are off. Enable them or use a local dataset file.');}
      if(file&&file.size>D.MAX_BYTES)throw Error('Dataset file exceeds 1 MB.');
    }catch(err){report=err.message;renderStatus();return;}
    const owner=P.current(),id=++revision;
    job={phase:'Reading dataset on this device…'};report=null;notify();renderStatus();
    const active=()=>id===revision&&owner===P.current()&&!!job;
    let raw,format,label;
    try{
      if(file){raw=await file.text();format=file.name.toLowerCase();label='Local file';}
      else{
        const url=new URL(publicLink);format=url.pathname.toLowerCase();label=url.hostname;
        const own=controller=new AbortController();const timeout=setTimeout(()=>own.abort(),25000);
        try{raw=await readLimited(await fetch(publicLink,{signal:own.signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'}));}
        finally{clearTimeout(timeout);if(controller===own)controller=null;}
      }
      if(!active())return;
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
      if(!active())return;
      if(mode==='model'){
        job.phase='Validating dataset for 2.21B adapter training…';renderStatus();notify();
        const rows=D.parse(raw,format);raw=null;
        if(!active())return;
        job.phase='Sending approved dataset to your local training companion…';job.saving=true;renderStatus();notify();
        await M.start(rows,digest);
        if(!active())return;
        job=null;report=null;notify();renderStatus();
        box.querySelector('#datasetFile').value='';
        window.CoreMemoryUI?.note('2.21B fine-tuning started on your local trainer.');
        return;
      }
      job.phase='Training the local answer classifier and checking retrieval…';renderStatus();notify();
      worker=new Worker('./dataset-learning-worker.js?v=1');
      const trained=await new Promise((ok,no)=>{
        const deadline=setTimeout(()=>no(Error('Background training timed out.')),30000);
        worker.onmessage=e=>{clearTimeout(deadline);e.data.ok?ok(e.data.result):no(Error(e.data.error));};
        worker.onerror=()=>{clearTimeout(deadline);no(Error('Background worker could not run.'));};
        worker.postMessage({raw,format});
      });
      raw=null;
      if(!active())return;
      job.phase='Verifying and saving local learning result…';job.saving=true;renderStatus();notify();
      await P.datasetInstall(trained,label,owner,digest);
      if(!active())return;
      job=null;report=null;worker?.terminate();worker=null;renderStatus();notify();
      window.CoreMemoryUI?.note('Dataset learning complete · '+trained.rows.length+' local references.');
      box.querySelector('#datasetFile').value='';
    }catch(err){
      if(!active())return;
      stop((err.name==='TypeError'?'Public file could not be downloaded; it may block cross-origin access or redirects. Download a permitted copy and choose Local file.':err.message||'Dataset learning did not finish.')+' Previous dataset is unchanged.');
    }
  }
  function open(spec={}){
    if(!box.isConnected)document.body.append(box);
    if(box.open)box.close();
    box.replaceChildren();
    const h=el('h2','Dataset learning');h.id='datasetTitle';box.append(h);
    box.append(el('p','Train the existing CORE-LM 2.21B V12 adapter using a private local compute companion. The model foundation stays fixed; the adapter weights actually update. Tests compare the new adapter with V12. Training can continue when the browser is closed, while your computer and the companion are running.'));
    const mode=document.createElement('select');mode.id='datasetMode';mode.append(new Option('Fine-tune the same 2.21B model (recommended)','model'),new Option('Local reference classifier only (not model training)','reference'));
    const ml=el('label','Training target');ml.append(mode);box.append(ml);
    const pairing=el('label','Private training companion pairing token (from the companion terminal, never paste in chat)');
    const key=el('input');key.type='password';key.id='datasetPairToken';key.autocomplete='off';key.maxLength=43;pairing.append(key);box.append(pairing);
    const pairrow=el('div','','learn-controls');
    pairrow.append(button('Connect local trainer',async()=>{try{await M.pair(key.value.trim());key.value='';report=null;renderStatus();notify();}catch(e){key.value='';report=e.message;renderStatus();}}),button('Disconnect',()=>{M.disconnect();report=null;renderStatus();}));
    const guide=el('a','One-time trainer setup');guide.href='https://github.com/thakur543/CORE-AI-WEB/blob/main/trainer/README.md';guide.target='_blank';guide.rel='noopener noreferrer';pairrow.append(guide);box.append(pairrow);
    box.append(el('p','Use 12–120 question/answer rows, with alternate wordings on at least eight rows for model training (JSON or JSONL). A reference-only job accepts 3–120 rows and CSV question,answer. Dataset content is not independently fact-checked and never runs code. Only public, directly downloadable licensed files are supported.'));
    const url=el('input');url.id='datasetURL';url.type='url';url.maxLength=600;url.placeholder='https://…/dataset.json';url.value=spec.url||'';
    const ul=el('label','Public dataset file URL');ul.append(url);box.append(ul);
    const file=el('input');file.id='datasetFile';file.type='file';file.accept='.json,.jsonl,.csv';const fl=el('label','Or choose local dataset file');fl.append(file);box.append(fl);
    const cb=el('input');cb.id='datasetRights';cb.type='checkbox';const cl=el('label',' I have permission to reuse this dataset and have checked it for general, non-sensitive educational answers.');cl.prepend(cb);box.append(cl);
    const warning=el('small','The approved general dataset is sent only to the paired trainer on this computer in model mode. No conversations or saved memories are sent. A public provider receives only the file request. A failed model job leaves V12 unchanged.');
    box.append(warning);
    const stat=el('p');stat.id='datasetStatus';stat.setAttribute('role','status');stat.setAttribute('aria-live','polite');box.append(stat);
    const row=el('div','','learn-controls');
    const start=button('Start background training',begin,true);start.id='datasetStart';
    const stopBtn=button('Cancel running job',async()=>{if(M?.running()){try{await M.cancel();report=null;notify();renderStatus();}catch(e){report=e.message;renderStatus();}}else stop();});stopBtn.id='datasetStop';
    const reset=button('Reset dataset knowledge',async()=>{if(job||!P.datasetState()||!confirm('Remove the learned dataset references? Existing chats and corrections remain.'))return;try{await P.datasetReset();report=null;notify();renderStatus();}catch(err){report=err.message;renderStatus();}});reset.id='datasetReset';
    const evidence=el('pre');evidence.hidden=true;evidence.style.whiteSpace='pre-wrap';evidence.style.maxHeight='240px';evidence.style.overflow='auto';
    const evaluate=button('View evaluation',async()=>{try{const v=await M.evaluation();evidence.textContent=JSON.stringify(v,null,2);evidence.hidden=false;}catch(err){report=err.message;renderStatus();}});evaluate.id='datasetEvaluation';
    const candidate=button('Save reviewed candidate to this profile',async()=>{if(!confirm('Save the validated research adapter for 2.21B? You can select it in Runtime settings → Text model, or keep V12.'))return;try{await M.saveCandidate();report='Local trained adapter saved. In Runtime settings choose Browser · CORE-LM 2.21B, then Text model → Local trained adapter. V12 remains selectable.';renderStatus();notify();}catch(e){report=e.message;renderStatus();}});candidate.id='datasetCandidate';
    const forget=button('Remove private trained adapter',async()=>{if(!P.trainedAdapter()||!confirm('Remove the private trained adapter from this profile and fall back to V12? Existing CORE AI conversations are kept.'))return;try{await P.clearTrainedAdapter();report='Private trained adapter removed. V12 remains available.';renderStatus();notify();}catch(e){report=e.message;renderStatus();}});forget.id='datasetForgetCandidate';
    row.append(start,stopBtn,reset,evaluate,candidate,forget,button('Close',()=>box.close()));box.append(row,evidence);
    if(spec.ambiguous)report='Enter exactly one public dataset file URL.';
    box.showModal();renderStatus();
  }
  // Cancel pending jobs across account locks and profile switches; disabling
  // web access aborts any in-flight remote read. Replies never authorize jobs.
  window.addEventListener('coreprofile',e=>{
    if(e.detail.reset){stop('');report=null;if(box.open)box.close();}
    else if(job&&!P.view().settings.recall)stop('Memory paused; learning cancelled.');
    else renderStatus();
  });
  window.addEventListener('coretrainer',()=>{renderStatus();notify();});
  window.addEventListener('pagehide',()=>stop(''));
  document.addEventListener('click',e=>{
    if(e.target.closest('#webToggleSettings')&&job&&controller&&!networkEnabled())stop('Online sources disabled.');
  });
  window.CoreDatasetUI=Object.freeze({open,status,running:()=>!!job});
})();
