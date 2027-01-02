/* CORE Bot is a small online scheduler. No model inference or arbitrary actions. */
(()=>{
 'use strict';
 const endpoint='https://core-bot.thakurrajveersingh543.workers.dev';
 const $=id=>document.getElementById(id),root=$('page-bot');
 if(!root)return;
 const day=86400000, repoPattern=/^[-A-Za-z0-9_]{1,39}\/[A-Za-z0-9_.-]{1,100}$/;
 let token='',generation=0,connected=false,active=false,pending=null,refreshTimer=null,currentRequest=null,busy=false;
 const tell=t=>{$('botStatus').textContent=t};
 const localInput=t=>{const d=new Date(t);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)};
 function validate(j,now=Date.now()){
  if(!j||!['reminder','github_release'].includes(j.kind)||typeof j.label!=='string'||!j.label.trim()||j.label.length>200||!Number.isSafeInteger(j.due)||j.due<now-60000||j.due>now+30*day)throw Error('Choose a non-empty task and a time within the next 30 days.');
  if(j.kind==='github_release'&&(!repoPattern.test(j.repo||'')||['.','..'].includes(j.repo.split('/')[1])||!Number.isInteger(j.intervalMinutes)||j.intervalMinutes<30||j.intervalMinutes>1440||!Number.isInteger(j.checks)||j.checks<1||j.checks>20))throw Error('Use a public owner/repo, 30–1440 minutes between checks and 1–20 checks.');
  return j;
 }
 function parse(input,now=Date.now()){
  const text=String(input||'').trim();
  let m=/^remind me(?: to)?\s+(.+?)\s+in\s+(\d+)\s*(minutes?|mins?|hours?|hrs?|days?)\s*[.!]?$/i.exec(text);
  if(m){
   const unit=/^d/i.test(m[3])?day:/^h/i.test(m[3])?3600000:60000,delta=Number(m[2])*unit;
   if(delta<60000||delta>30*day)throw Error('Choose a delay from 1 minute to 30 days.');
   return validate({kind:'reminder',label:m[1].trim(),due:now+delta},now);
  }
  m=/^watch(?: public)?(?: github)? releases? (?:for|of)\s+([-A-Za-z0-9_]+\/[A-Za-z0-9_.-]+)\s+every\s+(\d+)\s*(minutes?|mins?|hours?|hrs?)(?:\s+for\s+(\d+)\s+checks?)?\s*[.!]?$/i.exec(text);
  if(m){const repo=m[1];return validate({kind:'github_release',label:'Watch releases: '+repo,repo,due:now+60000,intervalMinutes:Number(m[2])*(/^h/i.test(m[3])?60:1),checks:m[4]?Number(m[4]):5},now);}
  throw Error('I can schedule reminders and public GitHub release checks right now. For other tasks, use CORE AI chat; they will not run in the background.');
 }
 function clearPreview(){pending=null;$('botPreview').hidden=true;$('botPreviewText').textContent='';$('botConsent').checked=false;$('botSchedule').disabled=true}
 function plan(j){
  if(!connected)throw Error('Connect the owner account first.');
  pending=validate(j);$('botPreviewText').textContent=pending.label+'\nFirst check: '+new Date(pending.due).toLocaleString()+(pending.kind==='github_release'?'\nRepository: '+pending.repo+'\nEvery '+pending.intervalMinutes+' minutes · '+pending.checks+' checks':'\nOne-time reminder');
  $('botConsent').checked=false;$('botSchedule').disabled=true;$('botPreview').hidden=false;tell('Review the task before scheduling.');
 }
 function ui(){const b=$('botConnectionBadge');b.dataset.connected=String(connected);b.textContent=connected?'Background service · Connected':'Owner pilot · Not connected';$('botConnectForm').hidden=connected;$('botDisconnect').hidden=!connected;$('botConnectedPanel').hidden=!connected}
 function clearState(message='Disconnected. Scheduled tasks continue on the server.') {generation++;token='';connected=false;busy=false;currentRequest?.abort();currentRequest=null;clearInterval(refreshTimer);refreshTimer=null;clearPreview();$('botOwnerKey').value='';$('botJobs').replaceChildren();$('botPrompt').value='';$('botLabel').value='';$('botRepo').value='';$('botConnect').disabled=false;ui();tell(message)}
 async function api(method,path,body){
  const key=token,version=generation;if(!key)throw Error('Connect first.');
  const c=new AbortController(),timeout=setTimeout(()=>c.abort(),12000);currentRequest=c;
  try {
   const res=await fetch(endpoint+path,{method,mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',signal:c.signal,headers:{Authorization:'Bearer '+key,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
   if(version!==generation)throw Error('Session changed');
   let data;try{data=await res.json()}catch{throw Error('CORE Bot returned an unreadable response.')}
   if(!res.ok)throw Error(res.status===401?'Owner key not accepted.':String(data.error||'Background service unavailable.'));
   if(version!==generation)throw Error('Session changed');
   return data;
  }catch(e){if(version!==generation)throw Error('Session changed');if(e.name==='AbortError'||e instanceof TypeError)throw Error('Cannot reach CORE Bot. Check your internet connection and try again.');throw e}
  finally{clearTimeout(timeout);if(currentRequest===c)currentRequest=null;}
 }
 const node=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
 function display(jobs){
  const list=$('botJobs');list.replaceChildren();if(!Array.isArray(jobs))throw Error('Invalid task list.');
  if(!jobs.length){list.append(node('p','No background tasks yet.','bot-note'));return;}
  for(const j of jobs){
   if(!j||typeof j.id!=='string'||!/^[-0-9a-f]{36}$/.test(j.id))continue;
   const card=node('article','','bot-job');card.append(node('h3',String(j.label||'Task')));
   const live=['queued','running'].includes(j.status);
   const when=j.status==='queued'?'Next check '+new Date(j.due).toLocaleString():j.last_checked?'Last checked '+new Date(j.last_checked).toLocaleString():'Not checked yet';
   card.append(node('p',String(j.status)+' · '+when,'bot-job-meta'));
   if(j.result){try{const r=JSON.parse(j.result);let text=r.type==='reminder'?r.message:(r.change?'New release: ':'Latest release: ')+r.tag+'\n'+r.published+'\n'+r.source;card.append(node('div',String(text),'bot-job-result'));}catch{card.append(node('p','Result unavailable.','bot-note'));}}
   if(j.error)card.append(node('p',String(j.error),'bot-job-error'));
   const btn=node('button',live?'Cancel task':'Delete result','secondary-button');btn.type='button';
   btn.onclick=()=>run(async()=>{await api(live?'POST':'DELETE','/v1/jobs/'+j.id+(live?'/cancel':''));await refresh();tell(live?'Task cancelled.':'Result deleted.');});
   card.append(btn);list.append(card);
  }
 }
 async function refresh(){const data=await api('GET','/v1/jobs');display(data.jobs);}
 async function run(fn){if(busy)return;busy=true;const version=generation;try{await fn();}catch(e){if(version===generation)tell(String(e.message||e));}finally{if(version===generation)busy=false}}
 function poll(){clearInterval(refreshTimer);refreshTimer=null;if(active&&connected)refreshTimer=setInterval(()=>{if(document.visibilityState==='visible'&&active&&connected&&!busy)run(refresh)},30000)}
 $('botConnectForm').onsubmit=e=>{e.preventDefault();if(busy)return;let supplied=$('botOwnerKey').value;$('botOwnerKey').value='';if(supplied.length<32){tell('Enter the private owner key (at least 32 characters).');return}generation++;token=supplied;supplied='';$('botConnect').disabled=true;tell('Connecting…');run(async()=>{const version=generation;try{await refresh();connected=true;ui();poll();tell('Connected. Your scheduled tasks run even after you leave this page.')}catch(e){if(version===generation)clearState(e.message);}})};
 $('botDisconnect').onclick=()=>clearState();
 $('botRefresh').onclick=()=>run(async()=>{await refresh();tell('Results refreshed.')});
 $('botPromptForm').onsubmit=e=>{e.preventDefault();clearPreview();try{plan(parse($('botPrompt').value))}catch(err){tell(err.message);}};
 $('botManualToggle').onclick=()=>{const f=$('botManual');f.hidden=!f.hidden;$('botManualToggle').setAttribute('aria-expanded',String(!f.hidden));if(!f.hidden)$('botDue').value=localInput(Date.now()+300000)};
 $('botKind').onchange=()=>{$('botWatchOptions').hidden=$('botKind').value!=='github_release'};
 $('botManual').onsubmit=e=>{e.preventDefault();clearPreview();try{const kind=$('botKind').value,j={kind,label:$('botLabel').value.trim(),due:new Date($('botDue').value).getTime()};if(kind==='github_release')Object.assign(j,{repo:$('botRepo').value.trim(),intervalMinutes:Number($('botInterval').value),checks:Number($('botChecks').value)});plan(j)}catch(err){tell(err.message)}};
 $('botConsent').onchange=()=>{$('botSchedule').disabled=!$('botConsent').checked||!pending};
 $('botDiscard').onclick=()=>{clearPreview();tell('Task discarded. Nothing was uploaded.')};
 $('botSchedule').onclick=()=>{if(!pending||!$('botConsent').checked||busy)return;const job=pending;$('botSchedule').disabled=true;run(async()=>{try{validate(job);await api('POST','/v1/jobs',job);clearPreview();$('botPrompt').value='';$('botLabel').value='';await refresh();tell('Scheduled. You can close CORE AI now.')}finally{if(pending)$('botSchedule').disabled=!$('botConsent').checked}})};
 window.addEventListener('coreprofile',e=>{if(e.detail?.reset)clearState('Connect CORE Bot for this session.')});
 window.addEventListener('pagehide',()=>clearState(''));
 window.CoreBot=Object.freeze({onPageChange(page){active=page==='bot';poll();if(active&&connected&&!busy)run(refresh)},parse});
 $('botDue').value=localInput(Date.now()+300000);ui();
})();
