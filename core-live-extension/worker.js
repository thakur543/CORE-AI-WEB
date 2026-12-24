"use strict";
const sessions=new Map();
const allowed=(url)=>{try{const u=new URL(url);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&!/^(chromewebstore\.google\.com|chrome\.google\.com)$/.test(u.hostname)}catch{return false}};
const exact=(s)=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
const sensitive=/password|passcode|secret|credential|token|login|sign[ -]?in|sign[ -]?up|account|payment|credit|debit|bank|checkout|purchase|buy|order|send|submit|publish|post|delete|remove|erase|reset|security|permission|download|upload|install|share|transfer|confirm|authorize|otp|verification|wallet|message|email|phone|address|search|chat|comment|save/i;
chrome.action.onClicked.addListener(tab=>{
 if(tab.incognito)return;
 sessions.set(tab.windowId,{tabId:tab.id,url:tab.url||'',pending:null,created:new Set(),epoch:crypto.randomUUID()});
 chrome.sidePanel.open({windowId:tab.windowId}).catch(()=>{});
});
for(const ev of [chrome.tabs.onActivated,chrome.tabs.onUpdated,chrome.tabs.onRemoved]){
 ev.addListener((a,b,c)=>{for(const s of sessions.values()){if(ev===chrome.tabs.onActivated&&a.tabId!==s.tabId)s.pending=null;
 if(ev===chrome.tabs.onUpdated&&(b.status==='loading'||b.url)){if(a===s.pending?.tabId)s.pending=null;if(a===s.tabId)s.url='';}
 if(ev===chrome.tabs.onRemoved){s.created.delete(a);if(a===s.pending?.tabId)s.pending=null;if(a===s.tabId)s.url='';}}});
}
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
 if(m.kind==='stop'){sessions.delete(w);return {status:'Stopped. Click toolbar to start again.'}}
 if(!s)throw Error('Click CORE Live toolbar icon on the selected tab first.');
 const t=await active(w);
 if(sessions.get(w)!==s)throw Error('Session changed.');
 const armed=t.id===s.tabId&&t.url===s.url&&allowed(t.url);
 if(m.kind==='state')return {status:armed?'Ready: selected page armed.':'Ready: browser tabs only. Re-arm selected page for controls.'};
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
 if(cmd==='stop'){sessions.delete(w);return {status:'Stopped.'}}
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