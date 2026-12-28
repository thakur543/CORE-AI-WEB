"use strict";
const sessions=new Map();
const BRIDGE_ORIGIN="http://127.0.0.1:39330", BRIDGE_PERMISSION="http://127.0.0.1/*";
const bridgeRoutes=new Set(["/pair","/infer","/result","/stop"]);
const pairingCode=t=>typeof t==="string"&&/^[A-Za-z0-9_-]{43}$/.test(t);
const bridgeId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
async function bridge(path,token,body){
 if(!bridgeRoutes.has(path)||!pairingCode(token))throw Error("Pair the read-only local bridge first.");
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);
 try{
  const r=await fetch(BRIDGE_ORIGIN+path,{method:"POST",headers:{"Content-Type":"application/json","X-Core-Live-Extension-Token":token},body:JSON.stringify(body),credentials:"omit",cache:"no-store",redirect:"error",signal:c.signal});
  const data=await r.json();
  if(!r.ok)throw Error("Local Qwen bridge rejected the request. Check pairing or restart it.");
  return {status:r.status,data};
 }catch{throw Error("Local Qwen bridge unavailable or pairing expired. No action executed.");}
 finally{clearTimeout(timer);}
}
async function revokePair(s){
 if(!s)return true;const p=s.pair,attempt=s.pairAttempt;s.pair=null;s.guideEpoch++;
 if(s.revocation)return s.revocation;
 if(!p&&!attempt)return true;
 s.revocation=(async()=>{
  try{
   const token=p?.token||attempt.token;
   if(!p){const r=await attempt.promise;if(r.data?.status!=="paired")return true;}
   await bridge("/stop",token,{intent:"stop"});return true;
  }catch{return false;}
 })();
 return s.revocation;
}
function invalidateGuide(s){
 s.guideEpoch++;
 if(s.guidePending)void revokePair(s);
}
function safeGuide(v){
 if(!v||typeof v!=="object"||Object.keys(v).sort().join(",")!=="action,summary,x,y"||!["none","guide"].includes(v.action)||typeof v.summary!=="string"||v.summary.length<1||v.summary.length>240)return null;
 if(v.action==="guide"){if(![v.x,v.y].every(n=>Number.isInteger(n)&&n>=0&&n<=1000))return null;}
 else if(v.x!==null||v.y!==null)return null;return v;
}
async function boundedPng(src){
 if(typeof src!=="string"||!src.startsWith("data:image/png;base64,")||src.length>24000000)throw Error("Capture unavailable or too large.");
 const binary=atob(src.split(",")[1]), bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
 const bitmap=await createImageBitmap(new Blob([bytes],{type:"image/png"}));
 try{const scale=Math.min(1,960/Math.max(bitmap.width,bitmap.height)),canvas=new OffscreenCanvas(Math.max(1,Math.round(bitmap.width*scale)),Math.max(1,Math.round(bitmap.height*scale)));
  canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);
  const raw=new Uint8Array(await (await canvas.convertToBlob({type:"image/png"})).arrayBuffer());let out="";
  for(let i=0;i<raw.length;i+=32768)out+=String.fromCharCode(...raw.subarray(i,i+32768));
  const data="data:image/png;base64,"+btoa(out);
  if(data.length>2700000)throw Error("Selected frame exceeds Qwen bounds.");return data;
 }finally{bitmap.close();}
}
const allowed=(url)=>{try{const u=new URL(url);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&!/^(chromewebstore\.google\.com|chrome\.google\.com)$/.test(u.hostname)}catch{return false}};
const exact=(s)=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
const sensitive=/password|passcode|secret|credential|token|login|sign[ -]?in|sign[ -]?up|account|payment|credit|debit|bank|checkout|purchase|buy|order|send|submit|publish|post|delete|remove|erase|reset|security|permission|download|upload|install|share|transfer|confirm|authorize|otp|verification|wallet|message|email|phone|address|search|chat|comment|save/i;
chrome.action.onClicked.addListener(tab=>{
 if(tab.incognito)return;
 const old=sessions.get(tab.windowId), pair=old&&!old.guidePending?old.pair:null;
 if(old){if(pair)old.pair=null;invalidateGuide(old);}
 sessions.set(tab.windowId,{tabId:tab.id,url:tab.url||'',pending:null,created:new Set(),windowId:tab.windowId,epoch:crypto.randomUUID(),pair,guideEpoch:0,guidePending:false});
 chrome.sidePanel.open({windowId:tab.windowId}).catch(()=>{});
});
for(const ev of [chrome.tabs.onActivated,chrome.tabs.onUpdated,chrome.tabs.onRemoved]){
 ev.addListener((a,b,c)=>{for(const s of sessions.values()){if(ev===chrome.tabs.onActivated&&a.tabId!==s.tabId){s.pending=null;if(a.windowId===s.windowId||s.guidePending)invalidateGuide(s);}
 if(ev===chrome.tabs.onUpdated&&(b.status==='loading'||b.url)){if(a===s.pending?.tabId)s.pending=null;if(a===s.tabId){s.url='';invalidateGuide(s);}}
 if(ev===chrome.tabs.onRemoved){s.created.delete(a);if(a===s.pending?.tabId)s.pending=null;if(a===s.tabId){s.url='';invalidateGuide(s);}}}});
}
chrome.windows.onRemoved.addListener(w=>{const s=sessions.get(w);sessions.delete(w);void revokePair(s);});
chrome.permissions.onRemoved.addListener(p=>{if(p.origins?.includes(BRIDGE_PERMISSION)){for(const s of sessions.values()){if(s.pair||s.pairAttempt)s.revocation=Promise.resolve(false);s.pair=null;s.guideEpoch++;}}});
function pageOp(mode,arg){
 const norm=s=>String(s||'').trim().replace(/\s+/g,' ');
 const bad=/password|passcode|secret|credential|token|login|sign[ -]?in|sign[ -]?up|account|payment|credit|debit|bank|checkout|purchase|buy|order|send|submit|publish|post|delete|remove|erase|reset|security|permission|download|upload|install|share|transfer|confirm|authorize|otp|verification|wallet|message|email|phone|address|search|chat|comment|save/i;
 const label=e=>norm(e.getAttribute('aria-label')||Array.from(e.labels||[]).map(l=>l.innerText).join(' ')||e.innerText||e.getAttribute('title')||'').slice(0,100);
 function visible(e){if(document.visibilityState!=='visible')return false;const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return e.isConnected&&!e.disabled&&!e.closest('[inert],[aria-hidden=true],[aria-disabled=true]')&&cs.visibility==='visible'&&cs.display!=='none'&&Number(cs.opacity)>0&&r.width>0&&r.height>0&&r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}
 function permitted(e){
  const l=label(e),meta=[l,e.name,e.id,e.autocomplete,e.placeholder,e.getAttribute('data-action')].join(' ');
  if(!l||bad.test(meta)||!visible(e)||e.closest('form,[contenteditable=true]'))return '';
  if(e.tagName==='BUTTON'&&e.type==='button'&&/^(show|hide|expand|collapse|open|close|toggle|details|menu|next|previous|back|more|less|tab|view)\b/i.test(l))return 'click';
  if((e.tagName==='TEXTAREA'||(e.tagName==='INPUT'&&e.type==='text'))&&!e.readOnly&&e.getAttribute('autocomplete')==='off'&&/^(notes?|draft|scratch|text|description)\b/i.test(l))return 'type';
  return '';
 }
 const candidates=()=>Array.from(document.querySelectorAll('button,input,textarea')).map(e=>({e,kind:permitted(e),label:label(e)})).filter(x=>x.kind).slice(0,80);
 if(mode==='list')return {controls:candidates().map(({kind,label})=>({kind,label}))};
 if(mode==='prepare'){
  const hits=candidates().filter(x=>x.kind===arg.kind&&x.label.toLowerCase()===arg.label.toLowerCase());
  if(hits.length!==1)return {error:'No unique supported visible control with that exact label.'};
  const {e,kind,label}=hits[0];const id=crypto.randomUUID();
  const r=e.getBoundingClientRect();
  globalThis.__coreLivePending={id,e,kind,label,href:location.href,rect:[r.x,r.y,r.width,r.height],value:kind==='type'?e.value:null};
  if(kind==='type'&&e.value)return {error:'Only empty text fields are supported; existing work is preserved.'};
  return {id,kind,label};
 }
 if(mode==='execute'){
  const p=globalThis.__coreLivePending;globalThis.__coreLivePending=null;
  if(!p||p.id!==arg.id||location.href!==p.href||permitted(p.e)!==p.kind||label(p.e)!==p.label)return {error:'Control changed; prepare again.'};
  const r=p.e.getBoundingClientRect();if([r.x,r.y,r.width,r.height].some((n,i)=>n!==p.rect[i]))return {error:'Control moved; prepare again.'};
  if(p.kind==='click'){p.e.click();return {result:'Click dispatched to selected visible control. Check page outcome.'};}
  if(p.e.value!==p.value||p.e.value)return {error:'Field changed; existing text preserved.'};
  const setter=Object.getOwnPropertyDescriptor(p.e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set;
  setter.call(p.e,arg.text);p.e.dispatchEvent(new Event('input',{bubbles:true}));p.e.dispatchEvent(new Event('change',{bubbles:true}));
  return p.e.value===arg.text?{result:'Literal text inserted and verified.'}:{error:'Page did not retain text.'};
 }
 return {error:'Unknown page operation'};
}
async function active(windowId){const [t]=await chrome.tabs.query({windowId,active:true});if(!t||t.incognito)throw Error('Select an ordinary browser tab.');return t}
async function onPage(t,mode,arg,documentId){const target=documentId?{tabId:t.id,documentIds:[documentId]}:{tabId:t.id,frameIds:[0]};const [r]=await chrome.scripting.executeScript({target,func:pageOp,args:[mode,arg||{}]});if(!r||!r.result)throw Error('Page unavailable.');if(r.result.error)throw Error(r.result.error);return {...r.result,documentId:r.documentId}}
async function request(m){
 const w=m.windowId;let s=sessions.get(w);
 if(m.kind==='stop'){sessions.delete(w);const revoked=await revokePair(s);return {status:revoked?'Stopped. Click toolbar to start again.':'Stopped locally. Bridge cancellation unconfirmed; press Ctrl+C in its console.',paired:false}}
 if(!s)throw Error('Click CORE Live toolbar icon on the selected tab first.');
 const t=await active(w);
 if(sessions.get(w)!==s)throw Error('Session changed.');
 const armed=t.id===s.tabId&&t.url===s.url&&allowed(t.url);
 if(m.kind==='state')return {status:armed?'Ready: selected page armed.':'Ready: browser tabs only. Re-arm selected page for controls.',paired:!!s.pair&&Date.now()<s.pair.expires};
 if(m.kind==='pair'){
  if(!armed)throw Error("Arm the selected browser tab first.");
  if(s.pair||s.pairAttempt||s.guidePending||!pairingCode(m.pairToken))throw Error("Enter a new pairing token after stopping the previous bridge.");
  if(!await chrome.permissions.contains({origins:[BRIDGE_PERMISSION]}))throw Error("Allow the optional local connection first.");
  const token=m.pairToken; s.revocation=null;
  const attempt={token,promise:bridge("/pair",token,{intent:"read-only-qwen"})};s.pairAttempt=attempt;
  try{
   const r=await attempt.promise;
   if(r.data?.status!=="paired"||!Number.isInteger(r.data.expiresInSeconds)||r.data.expiresInSeconds<1||r.data.expiresInSeconds>900)throw Error("Invalid pairing response.");
   const now=await active(w);
   if(sessions.get(w)!==s||now.id!==t.id||now.url!==t.url||s.revocation){await revokePair(s);throw Error("Selected tab changed; pairing discarded.");}
   s.pair={token,expires:Date.now()+r.data.expiresInSeconds*1000};
   return {status:"Paired with local Qwen · read-only.",paired:true};
  }finally{if(s.pairAttempt===attempt)s.pairAttempt=null;}
 }
 if(m.kind==="guide"){
  if(!armed||!s.pair||Date.now()>=s.pair.expires||s.guidePending)throw Error("Pair local Qwen and arm this tab first.");
  if(m.frameConsent!==true)throw Error("Explicit selected-tab screenshot consent required.");
  const task=String(m.text||"").trim();if(!task||task.length>500)throw Error("Ask a short question about the selected tab.");
  if(!await chrome.permissions.contains({origins:[BRIDGE_PERMISSION]}))throw Error("Local connection permission removed.");
  const pair=s.pair,epoch=s.guideEpoch,id=bridgeId();s.guidePending=true;s.pending=null;
  const current=async()=>{const now=await active(w);return sessions.get(w)===s&&s.pair===pair&&s.guideEpoch===epoch&&now.id===t.id&&now.url===t.url&&Date.now()<pair.expires;};
  try{
   const src=await chrome.tabs.captureVisibleTab(w,{format:"png"});
   if(!await current())throw Error("Selected tab changed; capture discarded.");
   const frame=await boundedPng(src);
   if(!await current())throw Error("Selected tab changed; capture discarded.");
   const started=await bridge("/infer",pair.token,{id,task,frame});
   if(started.status!==202||started.data?.id!==id)throw Error("Invalid Qwen turn.");
   const until=Math.min(pair.expires,Date.now()+290000);
   while(Date.now()<until){
    if(!await current())throw Error("Selected tab changed; Qwen turn cancelled.");
    const r=await bridge("/result",pair.token,{id});
    if(r.status===202){await new Promise(resolve=>setTimeout(resolve,1000));continue;}
    if(!await current())throw Error("Selected tab changed; result discarded.");
    const proposal=r.data?.status==="proposal"&&r.data.brain==="Qwen3.5-4B (local)"?safeGuide(r.data.proposal):null;
    if(!proposal)throw Error("Local Qwen could not answer. No action executed.");
    return {guide:proposal,data:frame,status:"Local Qwen suggestion only · no action executed.",paired:true};
   }
   throw Error("Local Qwen timed out. No action executed.");
  }catch(e){await revokePair(s);throw Error(e.message+" Re-pair to continue.");}
  finally{s.guidePending=false;}
 }
 if(m.kind==='reject'){s.pending=null;return {status:'Cancelled.'}}
 if(m.kind==='inspect'||m.kind==='capture'){
  if(!armed)throw Error('Click CORE Live toolbar icon on this page to arm it.');
  if(m.kind==='inspect')return await onPage(t,'list');
  const data=await chrome.tabs.captureVisibleTab(w,{format:'png'});const now=await active(w);if(sessions.get(w)!==s||now.id!==t.id||now.url!==t.url)throw Error('Tab changed; capture discarded.');
  return {data};
 }
 if(m.kind==='approve'){
  const p=s.pending;s.pending=null;
  if(!p||p.token!==m.token||Date.now()>p.expires||p.tabId!==t.id||p.url!==t.url)throw Error('Review expired or tab changed.');
  if(sessions.get(w)!==s)throw Error('Stopped.');
  if(p.action==='close'){if(!armed&&!s.created.has(t.id))throw Error('Tab permission changed.');await chrome.tabs.remove(t.id);return {status:'Selected tab closed.'}}
  if(!armed)throw Error('Page permission changed.');
  const result=await onPage(t,'execute',{id:p.id,text:p.text},p.documentId);return {status:result.result};
 }
 if(m.kind!=='command')throw Error('Unknown request.');
 s.pending=null;const raw=String(m.text||'').trim(),cmd=exact(raw);
 if(!raw||raw.length>500)throw Error('Enter a short command.');
 if(cmd==='stop'){sessions.delete(w);const revoked=await revokePair(s);return {status:revoked?'Stopped.':'Stopped locally; close the local bridge console.',paired:false}}
 if(cmd==='open new tab'||cmd==='new tab'){const created=await chrome.tabs.create({windowId:w});s.created.add(created.id);return {status:'New tab opened.'}}
 if(cmd==='next tab'||cmd==='previous tab'){const tabs=(await chrome.tabs.query({windowId:w})).sort((a,b)=>a.index-b.index);const i=tabs.findIndex(x=>x.id===t.id);await chrome.tabs.update(tabs[(i+(cmd==='next tab'?1:tabs.length-1))%tabs.length].id,{active:true});return {status:'Switched tab.'}}
 let dest=cmd==='open google'?'https://www.google.com/':/^open https?:\/\//i.test(raw)?raw.slice(5):null;
 if(dest){if(!allowed(dest)||dest.length>300)throw Error('Unsupported URL.');const created=await chrome.tabs.create({windowId:w,url:new URL(dest).href});s.created.add(created.id);return {status:'Opened new tab.'}}
 const review=p=>{s.pending={...p,token:crypto.randomUUID(),tabId:t.id,url:t.url,expires:Date.now()+30000};return {review:p.summary,token:s.pending.token}};
 if(cmd==='close tab'&&!armed&&!s.created.has(t.id))throw Error('Arm an ordinary page before closing it. Restricted tabs remain manual.');
 if(cmd==='close tab')return review({action:'close',summary:'Close selected browser tab? Save any unsaved work first.'});
 if(!armed)throw Error('Click CORE Live toolbar icon on the selected page before page actions.');
 let match=raw.match(/^click (.+)$/i),kind='click',label=match?.[1],literal;
 if(!match){match=raw.match(/^type (.+) into (.+)$/i);kind='type';literal=match?.[1];label=match?.[2]}
 if(!match||!label||sensitive.test(label))throw Error('Unsupported command/control. Use the visible control list or act manually.');
 if(literal&&/\r|\n/.test(literal))throw Error('Only short literal text supported.');
 const p=await onPage(t,'prepare',{kind,label});
 const now=await active(w);if(sessions.get(w)!==s||now.id!==t.id||now.url!==t.url)throw Error('Tab changed.');
 return review({action:'page',id:p.id,documentId:p.documentId,text:literal,summary:(kind==='click'?'Click ':'Type into ')+p.label+(literal?'\nLiteral: '+literal:'')+'\nPage: '+new URL(t.url).origin});
}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
 if(sender.id!==chrome.runtime.id||sender.url!==chrome.runtime.getURL('panel.html')||!Number.isInteger(m?.windowId))return false;
 request(m).then(respond,e=>respond({error:String(e.message||e)}));return true;
});