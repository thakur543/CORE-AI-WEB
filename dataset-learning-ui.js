// Background worker for bounded local Q&A classifier training. Starting the
// job is an explicit confirmation of dataset use, not consent to run code.
(() => {
  'use strict';
  const D=window.CoreDatasetLearning,P=window.CoreProfile;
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
    const d=P.datasetState();
    if(!d)return 'No dataset trained locally yet.';
    const m=d.metrics;
    return (d.paused?'Paused · ':'')+d.rows+' learned references · '+m.weights+' classifier weights · '+m.exact+'/'+d.rows+' exact, '+m.negative+'/'+d.rows+' altered-subject rejections, '+m.variantPass+'/'+m.variants+' generated wording checks, '+m.heldoutPass+'/'+m.heldout+' supplied holdout aliases. '+d.source+' · '+new Date(d.time).toLocaleString()+' · Checksum '+d.digest.slice(0,12)+'.';
  }
  function renderStatus(){
    const node=box.querySelector('#datasetStatus');if(node)node.textContent=status();
    const cancel=box.querySelector('#datasetStop');if(cancel){cancel.hidden=!job;cancel.disabled=!!job?.saving;}
    const start=box.querySelector('#datasetStart');if(start)start.disabled=!!job;
    const reset=box.querySelector('#datasetReset');if(reset)reset.disabled=!!job||!P.datasetState();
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
    if(job)return;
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
    box.append(el('p','Learn local general knowledge from a dataset while you keep chatting. The supervised answer classifier runs in a background worker. The 2.21B model weights are not changed. Keep this tab open; closing it stops pending work.'));
    box.append(el('p','Use 3–120 question/answer rows (JSON or JSONL, optional aliases, or CSV question,answer). Dataset content is not independently fact-checked and never runs code. Only public, directly downloadable licensed files are supported.'));
    const url=el('input');url.id='datasetURL';url.type='url';url.maxLength=600;url.placeholder='https://…/dataset.json';url.value=spec.url||'';
    const ul=el('label','Public dataset file URL');ul.append(url);box.append(ul);
    const file=el('input');file.id='datasetFile';file.type='file';file.accept='.json,.jsonl,.csv';const fl=el('label','Or choose local dataset file');fl.append(file);box.append(fl);
    const cb=el('input');cb.id='datasetRights';cb.type='checkbox';const cl=el('label',' I have permission to reuse this dataset and have checked it for general, non-sensitive educational answers.');cl.prepend(cb);box.append(cl);
    const warning=el('small','This replaces only the prior dataset knowledge layer after validation; your chats and approved corrections are retained. No data is uploaded. A public provider receives only the file request.');
    box.append(warning);
    const stat=el('p');stat.id='datasetStatus';stat.setAttribute('role','status');stat.setAttribute('aria-live','polite');box.append(stat);
    const row=el('div','','learn-controls');
    const start=button('Start background learning',begin,true);start.id='datasetStart';
    const stopBtn=button('Cancel running job',()=>stop());stopBtn.id='datasetStop';
    const reset=button('Reset dataset knowledge',async()=>{if(job||!P.datasetState()||!confirm('Remove the learned dataset references? Existing chats and corrections remain.'))return;try{await P.datasetReset();report=null;notify();renderStatus();}catch(err){report=err.message;renderStatus();}});reset.id='datasetReset';
    row.append(start,stopBtn,reset,button('Close',()=>box.close()));box.append(row);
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
  window.addEventListener('pagehide',()=>stop(''));
  document.addEventListener('click',e=>{
    if(e.target.closest('#webToggleSettings')&&job&&controller&&!networkEnabled())stop('Online sources disabled.');
  });
  window.CoreDatasetUI=Object.freeze({open,status});
})();
