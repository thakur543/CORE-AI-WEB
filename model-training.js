// Private local companion, explicit pairing only. No automatic network access,
// silent fallback, or model promotion. One job uses the V12 2.21B foundation.
(() => {
  'use strict';
  const endpoint='http://127.0.0.1:39327';
  const P=window.CoreProfile;
  let token='',generation=-1,job=null,timer=null,error='',reviewed='';
  const notify=()=>window.dispatchEvent(new Event('coretrainer'));
  const paired=()=>!!token&&generation===P.current();
  const validId=x=>typeof x==='string'&&/^[a-f0-9]{24}$/.test(x);
  const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
  async function call(path,body,asFile=false){
    if(!paired())throw Error('Connect your private trainer first.');
    const owner=generation,auth=token;
    let res;
    try{res=await fetch(endpoint+path,{method:body===undefined?'GET':'POST',headers:{'X-Core-Training-Token':auth,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(12000),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'});}
    catch{throw Error('Local trainer unavailable. Start it on this computer, allow local-network access if prompted, then pair again.');}
    if(owner!==P.current()||owner!==generation||auth!==token)throw Error('Pairing changed.');
    if(!res.ok){const v=await res.json().catch(()=>null);throw Error(String(v?.error||'Local trainer request failed.').slice(0,250));}
    if(asFile){
      if(Number(res.headers.get('Content-Length'))>200000)throw Error('Candidate too large.');
      const data=await res.arrayBuffer();if(data.byteLength>200000)throw Error('Candidate too large.');return data;
    }
    return await res.json();
  }
  function disconnect(){clearTimeout(timer);token='';generation=-1;job=null;error='';reviewed='';notify();}
  async function refresh(){
    clearTimeout(timer);if(!paired())return;
    try{
      const latest=await call('/status');
      if(!paired())return;
      if(!['idle','running','rejected','review','failed','cancelled'].includes(latest?.status))throw Error('Unknown local trainer status.');
      if(latest.status!=='idle'&&!validId(latest.id))throw Error('Invalid job ID.');
      const old=job?.status;if(job?.id!==latest.id)reviewed='';job=latest;error='';
      if(old==='running'&&latest.status!=='running')window.CoreMemoryUI?.note('2.21B training finished · '+latest.status+'. Check Dataset training results.');
    }catch(e){if(!paired())return;error=e.message;}
    notify();
    if(paired()&&(job?.status==='running'||error))timer=setTimeout(refresh,4000);
  }
  async function pair(key){
    if(typeof key!=='string'||!(/^[A-Za-z0-9_-]{43}$/.test(key)))throw Error('Enter the private pairing token printed by the local trainer.');
    clearTimeout(timer);token=key;generation=P.current();job=null;error='';
    try{await refresh();if(error)throw Error(error);}
    catch(e){disconnect();throw e;}
  }
  function status(){
    if(error)return error;
    if(!paired())return 'Local 2.21B trainer not connected.';
    if(!job||job.status==='idle')return 'Trainer connected. Ready for a dataset.';
    const m=job;
    const lines=[m.status==='running'?'Training existing 2.21B adapter…':m.status==='review'?'Candidate passed the strict checks; review before activation.':m.status==='rejected'?'Quality checks failed. The current model remains unchanged.':m.status==='cancelled'?'Training cancelled; current model unchanged.':'Training failed; current model unchanged.'];
    if(Number.isFinite(m.elapsed_seconds))lines.push('Elapsed '+m.elapsed_seconds+' s.');
    if(typeof m.progress==='string')lines.push(m.progress);
    if(Number.isFinite(m.updates))lines.push(m.updates+' optimizer updates.');
    if(Number.isFinite(m.candidate_exact))lines.push('Held-out exact answers '+m.baseline_exact+'/'+m.test_rows+' → '+m.candidate_exact+'/'+m.test_rows+'.');
    if(Number.isFinite(m.candidate_retention))lines.push('Retention '+m.baseline_retention+'/'+m.retention_rows+' → '+m.candidate_retention+'/'+m.retention_rows+'.');
    if(m.reason)lines.push(String(m.reason).slice(0,180));
    return lines.join(' ');
  }
  async function start(rows,hash){
    if(!paired())throw Error('Connect your private trainer before submitting the dataset.');
    if(job?.status==='running')throw Error('A model training job is already running.');
    if(rows.length<12||rows.length>120||rows.filter(r=>r.aliases.length).length<8)throw Error('2.21B pilot uses 12–120 distinct Q&A rows, at least eight with alternate wordings for held-out tests.');
    if(!digest(hash))throw Error('Invalid source checksum.');
    const parent_sha=window.CoreFoundation?.textVariant()==='trained'?P.trainedAdapter()?.sha:'7bbb2f3bc0132b2ddcb141440673a83e618941dc44a5e657117bc8779982a858';
    if(!digest(parent_sha))throw Error('Active adapter identity is unavailable.');
    reviewed='';job=await call('/train',{rows,digest:hash,parent_sha});notify();void refresh();
  }
  async function cancel(){
    if(!job||job.status!=='running'||!paired())return;
    job=await call('/cancel',{id:job.id});clearTimeout(timer);notify();
  }
  function reviewReady(){return !!(paired()&&job?.status==='review'&&validId(job.id)&&digest(job.candidate_sha256)&&
    job.model_parameters===2213241664&&job.trainable_parameters===65536&&job.base_revision==='15852e8c16360a2fea060d615a32b45270f8a8fc'&&
    [job.candidate_exact,job.baseline_exact,job.test_rows,job.candidate_retention,job.baseline_retention,job.retention_rows,job.candidate_bytes].every(Number.isInteger)&&
    job.test_rows>=5&&job.baseline_exact>=0&&job.candidate_exact<=job.test_rows&&job.candidate_exact>job.baseline_exact&&job.candidate_exact>=Math.ceil(.6*job.test_rows)&&
    job.retention_rows===8&&job.baseline_retention>=0&&job.candidate_retention<=job.retention_rows&&job.candidate_retention>=job.baseline_retention&&job.candidate_bytes>=1000&&job.candidate_bytes<=200000);}
  function evaluationReady(){return !!(paired()&&validId(job?.id)&&['review','rejected'].includes(job.status));}
  async function evaluation(){if(!evaluationReady())throw Error('No completed evaluation yet.');const id=job.id;const v=await call('/review/'+id);if(id!==job?.id)throw Error('Evaluation changed.');reviewed=id;return v;}
  async function saveCandidate(){
    if(reviewed!==job?.id)throw Error('Review the actual held-out evaluation first.');
    if(!reviewReady())throw Error('A qualifying local training candidate is not available.');
    const candidate={...job},owner=P.current();
    const data=await call('/candidate/'+candidate.id,undefined,true);
    if(owner!==P.current()||candidate.id!==job?.id||!reviewReady()||data.byteLength!==candidate.candidate_bytes)throw Error('Candidate changed or length mismatch.');
    await P.saveTrainedAdapter(data,candidate.candidate_sha256,owner);
    notify();return true;
  }
  window.addEventListener('coreprofile',e=>{if(e.detail.reset)disconnect();});
  window.addEventListener('pagehide',()=>{clearTimeout(timer);token='';});
  window.CoreModelTrainer=Object.freeze({pair,paired,disconnect,refresh,start,cancel,status,evaluationReady,evaluation,reviewReady,saveCandidate,running:()=>job?.status==='running'});
})();
