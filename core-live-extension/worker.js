"use strict";
const sessions=new Map();
const allowed=(url)=>{try{const u=new URL(url);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&!/^(chromewebstore\.google\.com|chrome\.google\.com)$/.test(u.hostname)}catch{return false}};
const exact=(s)=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
const sensitive=/password|passcode|secret|credential|token|login|sign[ -]?in|sign[ -]?up|account|payment|credit|debit|bank|checkout|purchase|buy|order|send|submit|publish|post|delete|remove|erase|reset|security|permission|download|upload|install|share|transfer|confirm|authorize|otp|verification|wallet|message|email|phone|address|search|chat|comment|save/i;
// A toolbar action in the same browser window grants this one tab for five
// minutes at most. Selecting a different tab or document cancels the grant.
const bars=new Map();
function cancelPoint(s){
 const p=s.pending;s.pending=null;
 if(p?.run)void onPage({id:s.tabId},'endRun',{run:p.id},p.run).catch(()=>{});
 if(p?.point)void onPage({id:s.tabId},'cancel',{id:p.point.id},p.point.documentId).catch(()=>{});
}
function revoke(w){
 const s=sessions.get(w);
 if(s?.bar){
   sessions.delete(w);cancelPoint(s);
   if(s.marked)void onPage({id:s.tabId},'clear',{},s.marked).catch(()=>{});
   chrome.action.setBadgeText({tabId:s.tabId,text:''}).catch(()=>{});
   try{s.bar.postMessage({state:'ready'})}catch{}
 }
}
chrome.action.onClicked.addListener(tab=>{
 if(tab.incognito||!allowed(tab.url))return;
 const w=tab.windowId,bar=bars.get(w);
 if(bar?.sender.tab.id===tab.id)return;
 if(bar&&sessions.get(w)?.bar===bar&&sessions.get(w).tabId===tab.id){revoke(w);return;}
 revoke(w);
 const s={tabId:tab.id,url:tab.url||'',pending:null,created:new Set(),epoch:crypto.randomUUID(),bar,expires:Date.now()+300000};
 sessions.set(w,s);
 if(!bar){chrome.sidePanel.open({windowId:w}).catch(()=>{});return;}
 chrome.action.setBadgeText({tabId:tab.id,text:'ON'}).catch(()=>{});
 bar.postMessage({state:'armed'});
 setTimeout(()=>{if(sessions.get(w)===s)revoke(w)},300000);
});
chrome.tabs.onActivated.addListener(({windowId,tabId})=>{if(sessions.get(windowId)?.tabId!==tabId)revoke(windowId)});
chrome.tabs.onUpdated.addListener((id,changes)=>{if(changes.status==='loading'||changes.url)for(const [w,s] of sessions)if(s.tabId===id)revoke(w)});
chrome.tabs.onRemoved.addListener(id=>{for(const [w,s] of sessions)if(s.tabId===id)revoke(w)});
chrome.runtime.onConnect.addListener(bar=>{
 const sender=bar.sender;
 if(bar.name!=='live-bar'||sender.id!==chrome.runtime.id||!sender.tab||sender.tab.incognito||sender.frameId!==0||
   !/^https:\/\/thakur543\.github\.io\/CORE-AI-WEB\/(?:index\.html)?(?:[?#].*)?$/.test(sender.url))return bar.disconnect();
 const w=sender.tab.windowId;
 revoke(w);bars.get(w)?.disconnect();bars.set(w,bar);bar.postMessage({state:'ready'});
 bar.onDisconnect.addListener(()=>{if(bars.get(w)===bar){revoke(w);bars.delete(w)}});
 bar.onMessage.addListener(async msg=>{
   const s=sessions.get(w);
   if(msg?.kind==='ping'){if(s?.bar===bar&&Date.now()>=s.expires)revoke(w);return}
   if(msg?.kind==='cancel'){if(s?.bar===bar)cancelPoint(s);return}
   if(msg?.kind!=='click'||!s||s.bar!==bar||bars.get(w)!==bar||s.pending||Date.now()>=s.expires)return;
   const {id,label,op='click'}=msg;
   let completed=0;
   const send=code=>{try{bar.postMessage({id,code,completed})}catch{}};
   if(typeof label!=='string'||label.length>72||sensitive.test(label)||!/^[-a-f0-9]{36}$/.test(id))return send('unsafe');
   // A correction belongs to just this grant, this most recent plan and this tab.
   const displayChange=op==='displayOn'||op==='displayOff';
   if(displayChange&&(!s.marked||!msg.replaces||s.last!==msg.replaces||s.lastOp!=='findDisplay'||
      Date.now()-s.lastAt>15000))return send('staleDisplay');
   if(!displayChange&&msg.replaces!=null&&(op!=='steps'||s.last!==msg.replaces||s.lastOp!=='steps'||
      Date.now()-s.lastAt>15000))return send('cancelled');
   if(s.last===id||Date.now()-(s.lastAt||0)<850)return send('busy');
   s.lastOp=op;
   s.last=id;s.lastAt=Date.now();s.pending={id};
   const current=async()=>{
     const [tab,win]=await Promise.all([active(w),chrome.windows.get(w)]);
     if(!win.focused||s.pending?.id!==id||bars.get(w)!==bar||sessions.get(w)!==s||Date.now()>=s.expires||
       tab.id!==s.tabId||tab.url!==s.url||!allowed(tab.url))throw Error('Cancelled');
     return tab;
   };
   try{
     const tab=await current();
     if(op==='steps'){
       // Only explicit, state-checkable navigation. Never split or infer commands from page content.
       const steps=msg.steps;
       if(!Array.isArray(steps)||!steps.length||steps.length>4||steps.some(step=>
         !step||!['expand','collapse','select','selectInside','checkOpen','checkClosed','checkSelected','inspect'].includes(step.action)||
         typeof step.label!=='string'||!step.label.trim()||step.label.length>72||sensitive.test(step.label)||
         /[\u0000-\u001f]/.test(step.label)||step.action==='inspect'&&steps.length!==1))return send('unsafe');
       const scoped=steps.some(step=>step.action==='selectInside');
       if(scoped&&(steps.length!==2||steps[0].action!=='expand'||steps[1].action!=='selectInside'))return send('unsafe');
       const run=id;
       const start=await onPage(tab,'beginRun',{run,steps,expires:Math.min(s.expires,Date.now()+14500)});
       if(!start.ok)return send('unsafe');
       const doc=start.documentId;
       if(s.pending?.id!==id){
         await onPage(tab,'endRun',{run},doc);return send('cancelled');
       }
       s.pending.run=doc;
       for(const step of steps){
         const point=await onPage(await current(),'prepare',{run,kind:'click',direct:true,
           label:step.label,goal:step.action,bindScope:scoped&&step===steps[0]},doc);
         if(point.code)return send(point.code);
         if(!point.already){
           if(s.pending?.id!==id)throw Error('Cancelled');
           s.pending.point=point;
           await onPage(await current(),'point',{id:point.id,run},doc);
           const outcome=await onPage(await current(),'execute',{id:point.id,run,direct:true},doc);
           if(!outcome.verified)return send('unverified');
         }
         await current();
         completed++;
       }
       return send('verified');
     }
     if(['numbers','clear','scroll'].includes(op)){
       const result=await onPage(tab,op,{label});
       if(op==='numbers')s.marked=result.documentId;
       await current();
       return send(result.code);
     }
     if(!displayChange&&!['click','number','repeatTarget','point','findDisplay'].includes(op))return send('unsafe');
     const point=await onPage(tab,'prepare',{label,kind:'click',direct:true,op,id,replaces:msg.replaces},
       displayChange||['number','repeatTarget'].includes(op)?s.marked:undefined);
     if(s.pending?.id!==id)throw Error('Cancelled');
     if(point.code)return send(point.code);
     s.pending.point=point;
     const only=op==='point'||op==='findDisplay';
     await onPage(await current(),'point',{id:point.id,only},point.documentId);
     if(only){
       s.marked=point.documentId;await current();
       return send(op==='findDisplay'?(point.enabled?'foundOn':'foundOff'):'pointed');
     }
     const res=await onPage(await current(),'execute',{id:point.id,direct:true},point.documentId);
     if(displayChange){
       await current();
       return send(res.verified?(op==='displayOn'?'verifiedOn':'verifiedOff'):'unverified');
     }
     send(res.verified?'confirmed':res.unverified?'unverified':res.changed?'changed':'clicked');
   }catch(err){
     send(/unique|supported/.test(err.message)?'missing':'cancelled');
   }finally{if(s.pending?.id===id)cancelPoint(s);}
 });
});
for(const ev of [chrome.tabs.onActivated,chrome.tabs.onUpdated,chrome.tabs.onRemoved]){
 ev.addListener((a,b,c)=>{for(const s of sessions.values()){if(s.bar)continue;if(ev===chrome.tabs.onActivated&&a.tabId!==s.tabId)s.pending=null;
 if(ev===chrome.tabs.onUpdated&&(b.status==='loading'||b.url)){if(a===s.pending?.tabId)s.pending=null;if(a===s.tabId)s.url='';}
 if(ev===chrome.tabs.onRemoved){s.created.delete(a);if(a===s.pending?.tabId)s.pending=null;if(a===s.tabId)s.url='';}}});
}
async function pageOp(mode,arg){
 const norm=s=>String(s||'').normalize('NFKC').trim().replace(/\s+/g,' ');
 const bad=/password|passcode|secret|credential|token|login|logout|sign[ -]?(in|up|out)|account|payment|credit|debit|bank|checkout|purchase|buy|order|send|submit|publish|post|delete|remove|erase|reset|security|permission|download|upload|install|share|transfer|confirm|authorize|otp|verification|wallet|message|email|phone|address|search|chat|comment|save|subscribe|unsubscribe|accept|agree|reject|allow|revoke|grant|approve|update|cancel|captcha|billing|cart|pay\b|store|create|follow|vote|report|block|donate|join|book now|connect/i;
 const labelled=e=>{
   const ids=norm(e.getAttribute('aria-labelledby'));
   if(!ids)return '';
   return ids.split(' ').slice(0,5).map(id=>document.getElementById(id)?.textContent||'').join(' ').trim();
 };
 const label=e=>norm(e.getAttribute('aria-label')||labelled(e)||Array.from(e.labels||[]).map(l=>l.innerText).join(' ')||e.innerText||e.getAttribute('title')||'');
 const navigation=/^(?:(?:show|hide|open|close|expand|collapse|toggle) (?:the )?(?:list|details|menu|navigation|filters|contents|sidebar|panel|section|description|summary|chapters|categories|more|less|answers|options|preview|[a-z ]{1,18} menu)|(?:previous|next)(?: page| slide| image| chapter| article)?|home|more|less|menu|full screen|exit full screen|previous results|next results|zoom in|zoom out|table of contents|details|overview|description|resources|docs|documentation|help|about(?: us)?|contact|contents|faq|features|pricing|products|services|blog|news|categories|back|preview|examples|guide|read more|learn more|page \d{1,3})$/i;
 function visible(e){
   if(document.visibilityState!=='visible'||!e.isConnected||e.disabled||e.matches(':disabled')||e.closest('[inert],[hidden],[aria-hidden=true],[aria-disabled=true]'))return false;
   const r=e.getBoundingClientRect();
   for(let el=e;el;el=el.parentElement){
     const cs=getComputedStyle(el);
     if(cs.visibility!=='visible'||cs.display==='none'||Number(cs.opacity)<0.4||cs.pointerEvents==='none')return false;
   }
   return r.width>2&&r.height>2&&r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
 }
 const meta=e=>[label(e),labelled(e),e.innerText,e.name,e.id,e.title,e.autocomplete,e.placeholder,e.getAttribute('data-action'),e.getAttribute('href'),e.getAttribute('aria-expanded'),e.getAttribute('role'),e.getAttribute('aria-controls'),e.getAttribute('aria-selected')].join(' ');
 // Accept custom section names only for a standard disclosure or a tab
 // that identifies one local panel. A generic element with the same text
 // is never enough. Re-evaluate these relationships just before clicking.
 function section(e,allowSelected=false){
   if(!label(e)||e.hasAttribute('onclick')||e.hasAttribute('form')||
      e.hasAttribute('aria-haspopup')||e.querySelector('a,button,input,select,textarea,[role=button]'))return false;
   if(e.tagName==='SUMMARY')return e.parentElement?.tagName==='DETAILS'&&
     e.parentElement.querySelector(':scope > summary')===e&&!e.hasAttribute('role');
   if(!['BUTTON','SPAN','DIV','LI'].includes(e.tagName))return false;
   const disclosure=(e.tagName==='BUTTON'||e.getAttribute('role')==='button')&&
     /^(true|false)$/.test(e.getAttribute('aria-expanded'));
   if(!disclosure&&(e.getAttribute('role')!=='tab'||
      !e.closest('[role=tablist]')||!(e.getAttribute('aria-selected')==='false'||allowSelected&&e.getAttribute('aria-selected')==='true')))return false;
   const id=e.getAttribute('aria-controls');
   if(!id||/\s/.test(id)||document.querySelectorAll('#'+CSS.escape(id)).length!==1)return false;
   const panel=document.getElementById(id);
   return panel&&panel!==e&&!panel.contains(e)&&
     (disclosure?(!panel.hasAttribute('role')||['region','group','navigation'].includes(panel.getAttribute('role'))):panel.getAttribute('role')==='tabpanel')&&
     !panel.closest('form,dialog,[role=dialog],[role=alertdialog]')&&
     !panel.querySelector('form,input,textarea,select,[contenteditable=true]')&&
     (!panel.hasAttribute('aria-labelledby')||!!e.id&&panel.getAttribute('aria-labelledby')===e.id);
 }
 function permitted(e,direct=false,allowSelected=false){
   const l=label(e);
   if(!l||l.length>72||bad.test(meta(e))||e.form||e.isContentEditable||e.closest('form,dialog,[role=dialog],[role=alertdialog],[contenteditable=true]')||!visible(e))return '';
   if(e.tagName==='A'){
     let url;try{url=new URL(e.href,location.href)}catch{return ''}
     if(document.querySelector('base[target]')||e.innerText.trim()&&norm(e.innerText).toLowerCase()!==l.toLowerCase())return '';
     const article=/^\/(?:wiki|docs|guide|articles|help|learn|reference|topics|blog|tutorials)\/[A-Za-z0-9_./-]+$/i.test(url.pathname);
     const fragment=url.pathname===location.pathname&&url.hash.length>1&&!!document.getElementById(url.hash.slice(1));
     if(!(navigation.test(l)||article||fragment)||!e.getAttribute('href')||url.origin!==location.origin||url.username||url.password||url.search||
       e.target&&!/^_self$/i.test(e.target)||e.hasAttribute('download')||e.hasAttribute('ping')||e.hasAttribute('onclick')||
       /%|=|;/.test(url.pathname+url.hash)||bad.test(url.pathname+url.hash))return '';
     return 'click';
   }
   if(direct&&e.innerText.trim()&&norm(e.innerText).toLowerCase()!==l.toLowerCase())return '';
   if(direct&&(!navigation.test(l)||e.getAttribute('role')==='button')){
     if(e.tagName==='BUTTON'&&e.type!=='button')return '';
     return section(e,allowSelected)?'click':'';
   }
   if((e.tagName==='BUTTON'&&(e.type==='button'||direct&&!e.hasAttribute('type')&&!e.hasAttribute('form'))||e.tagName==='SUMMARY'||e.getAttribute('role')==='tab')&&
     (navigation.test(l)||!direct&&/^(show|hide|expand|collapse|open|close|toggle|details|menu|next|previous|back|more|less|tab|view)\b/i.test(l)))return 'click';
   if(!direct&&(e.tagName==='TEXTAREA'||(e.tagName==='INPUT'&&e.type==='text'))&&!e.readOnly&&e.getAttribute('autocomplete')==='off'&&/^(notes?|draft|scratch|text|description)\b/i.test(l))return 'type';
   return '';
 }
 function controls(){return Array.from(document.querySelectorAll('button,summary,a[href],[role=tab],[role=button],input,textarea'))}
 // Guided display changes never join the generic click or numbered lists.
 // Accept only explicit, two-state presentation switches with a stable name.
 function displayControl(name){
   const key=norm(name).toLowerCase();
   if(!/^(dark mode|night mode|high contrast|large text|reduce motion|compact view|line numbers|word wrap|gridlines)$/.test(key))return null;
   const candidates=Array.from(document.querySelectorAll('button,[role=switch],[role=button],input,a[href]'))
     .filter(e=>(label(e).toLowerCase()===key||norm(e.innerText).toLowerCase()===key)&&visible(e));
   if(candidates.length!==1)return null;
   const e=candidates[0],role=e.getAttribute('role');
   if(!e.matches('button[type=button]')||e.form||e.isContentEditable||e.closest('form,dialog,[role=dialog],[role=alertdialog],[contenteditable],a[href]')||
      e.matches('[form],[onclick],[aria-controls],[aria-expanded],[aria-haspopup],[popovertarget],[command],[commandfor],[formaction]')||
      e.querySelector('a,button,input,select,textarea,[role=button],[role=switch]')||
      norm(e.innerText).toLowerCase()!==key||label(e).toLowerCase()!==key||bad.test(meta(e))||
      e.hasAttribute('aria-labelledby')&&norm(labelled(e)).toLowerCase()!==key)return null;
   const attr=role==='switch'&&!e.hasAttribute('aria-pressed')?'aria-checked':
     (role===null||role==='button')&&!e.hasAttribute('aria-checked')?'aria-pressed':null;
   if(!attr||!['true','false'].includes(e.getAttribute(attr)))return null;
   return {e,attr,value:e.getAttribute(attr)==='true'};
 }
 function matches(l,kind){
   let root=null;
   if(kind.goal==='selectInside'){
     const scope=globalThis.__coreLiveRun?.scope;
     if(!scope||!kind.run||globalThis.__coreLiveRun.id!==kind.run)return null;
     const current=state(scope.e);
     if(!current||current.tab||!current.value||current.panel!==scope.panel||
        matches(scope.label,{kind:'click',direct:true,goal:'expand'})!==scope.e)return null;
     root=scope.panel;
   }
   const group=controls().filter(e=>(!root||root.contains(e))&&label(e).toLowerCase()===l.toLowerCase()&&visible(e));
   if(group.length!==1||permitted(group[0],kind.direct,!!kind.goal)!==kind.kind)return null;
   if(root){
     const child=state(group[0]);
     if(!child?.tab||!root.contains(child.panel))return null;
   }
   return group[0];
 }
 // A plan is tied to one document, its focus and the user's input from
 // preflight through verification, including the intervals between actions.
 if(mode==='endRun'){
   if(globalThis.__coreLiveRun?.id===arg.run)globalThis.__coreLiveRun.end();
   return {ok:true};
 }
 if(mode==='beginRun'){
   if(!document.hasFocus()||document.hidden||arg.steps.some(step=>bad.test(norm(step.label))))return {ok:false};
   globalThis.__coreLiveRun?.end();
   globalThis.__coreLiveHints?.remove();
   const abort=new AbortController();
   const run={id:arg.run,href:location.href,expires:arg.expires,end(){
     abort.abort();clearTimeout(timer);
     if(globalThis.__coreLiveRun===run)globalThis.__coreLiveRun=null;
   }};
   const timer=setTimeout(run.end,Math.max(0,run.expires-Date.now()));
   globalThis.__coreLiveRun=run;
   for(const event of ['wheel','keydown','pointerdown','pointermove','visibilitychange','scroll','blur','resize','pagehide'])
     window.addEventListener(event,run.end,{capture:true,signal:abort.signal});
   return {ok:true};
 }
 const running=()=>{
   const run=globalThis.__coreLiveRun;
   return !arg.run||run?.id===arg.run&&run.href===location.href&&Date.now()<run.expires&&document.hasFocus()&&!document.hidden;
 };
 if(!running())return {error:'Interrupted.'};
 function state(e){
   if(!section(e,true))return null;
   if(e.tagName==='SUMMARY'){
     const panel=e.parentElement;
     return {panel,tab:false,value:panel.open};
   }
   const tab=e.getAttribute('role')==='tab';
   const panel=document.getElementById(e.getAttribute('aria-controls'));
   const value=e.getAttribute(tab?'aria-selected':'aria-expanded')==='true';
   const shown=panel.getClientRects().length>0&&panel.getBoundingClientRect().height>0&&
     !panel.closest('[hidden],[aria-hidden=true],[inert]')&&panel.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
   return {panel,tab,value:shown===value?value:null};
 }
 const clear=()=>globalThis.__coreLiveHints?.remove();
 const sameRect=(r,v)=>r.x===v.x&&r.y===v.y&&r.width===v.width&&r.height===v.height;
 function remember(items,numbered,display=null){
   clear();
   const abort=new AbortController(),marks=[];
   const refs=items.map(e=>({e,signature:meta(e),box:e.getBoundingClientRect()}));
   const hints={refs,numbered,display,url:location.href,expires:performance.now()+15000,remove(){
     abort.abort();marks.forEach(x=>x.remove());clearTimeout(timer);
     if(globalThis.__coreLiveHints===hints)globalThis.__coreLiveHints=null;
   }};
   const timer=setTimeout(hints.remove,15000);
   globalThis.__coreLiveHints=hints;
   if(display){
     for(const event of ['pointermove','pagehide'])window.addEventListener(event,hints.remove,{signal:abort.signal,capture:true});
     // Even a transient replacement or state change invalidates the offer.
     const watch=new MutationObserver(records=>{
       if(records.some(r=>r.type==='attributes'&&r.target===display.e||
          Array.from(r.removedNodes).some(n=>n===display.e||n.contains(display.e))))hints.remove();
     });
     watch.observe(document.documentElement,{subtree:true,childList:true,attributes:true});
     abort.signal.addEventListener('abort',()=>watch.disconnect(),{once:true});
   }
   for(const name of ['keydown','pointerdown','wheel','blur','resize','scroll','visibilitychange'])
     window.addEventListener(name,hints.remove,{signal:abort.signal,capture:true});
   refs.forEach(({box},i)=>{
     const m=document.createElement('div');m.setAttribute('aria-hidden','true');m.dataset.coreLiveHint=String(i+1);
     m.style.cssText='all:initial;position:fixed;z-index:2147483647;pointer-events:none;box-sizing:border-box;'+
       'left:'+box.left+'px;top:'+box.top+'px;width:'+box.width+'px;height:'+box.height+'px;outline:3px solid #00bd91;border-radius:5px';
     if(numbered){
       const chip=document.createElement('span');chip.textContent=String(i+1);
       chip.style.cssText='all:initial;position:absolute;left:0;top:0;padding:1px 4px;pointer-events:none;font:bold 14px system-ui;background:#04261f;color:white;border-radius:5px';
       m.append(chip);
     }
     document.documentElement.append(m);marks.push(m);
   });
 }
 if(mode==='clear'){clear();return {code:'cleared'}}
 if(mode==='scroll'||mode==='numbers'){
   clear();
   if(!document.hasFocus()||document.hidden)return {error:'Inactive tab.'};
   if(mode==='scroll'){
     const box=document.scrollingElement,direction=arg.label;
     if(!box||!['up','down','top','bottom'].includes(direction))return {error:'Unsupported scroll.'};
     const y=box.scrollTop;
     box.scrollTo({top:direction==='top'?0:direction==='bottom'?box.scrollHeight:y+(direction==='up'?-1:1)*innerHeight*.75,behavior:'instant'});
     return {code:y===box.scrollTop?'edge':'scrolled'};
   }
   const candidates=controls().slice(0,600).filter(e=>permitted(e,true)==='click').slice(0,20);
   if(!candidates.length)return {code:'missing'};
   remember(candidates,true);
   return {code:'numbered'};
 }
 if(mode==='list')return {controls:controls().map(e=>({kind:permitted(e),label:label(e)})).filter(x=>x.kind).slice(0,80)};
 if(mode==='prepare'){
   let e,byHint=false,display=null;
   if(arg.direct&&['findDisplay','displayOn','displayOff'].includes(arg.op)){
     const find=arg.op==='findDisplay',hints=globalThis.__coreLiveHints,ref=hints?.refs[0];
     const fresh=displayControl(arg.label);
     if(!document.hasFocus()||!fresh||!find&&(!hints?.display||hints.display.request!==arg.replaces||
        performance.now()>=hints.expires||hints.url!==location.href||ref.e!==fresh.e||
        hints.display.attr!==fresh.attr||hints.display.value!==fresh.value||
        ref.signature!==meta(fresh.e)||!sameRect(ref.box,fresh.e.getBoundingClientRect()))){
       clear();return {code:find?'missingDisplay':'staleDisplay'};
     }
     clear();
     const wanted=find?null:arg.op==='displayOn';
     if(wanted===fresh.value)return {code:wanted?'alreadyOn':'alreadyOff'};
     e=fresh.e;display={...fresh,request:arg.id,wanted};
   }else if(arg.direct&&['number','repeatTarget'].includes(arg.op)){
     const hints=globalThis.__coreLiveHints;
     const index=arg.op==='number'?Number(arg.label)-1:0;
     const ref=hints?.refs[index];
     if(ref&&!hints.display&&hints.numbered===(arg.op==='number')&&performance.now()<hints.expires&&
       location.href===hints.url&&meta(ref.e)===ref.signature&&sameRect(ref.e.getBoundingClientRect(),ref.box)&&
       permitted(ref.e,true)==='click'){
       e=ref.e;byHint=true;
     }
   }else e=matches(arg.label,arg);
   clear();
   if(!e)return {error:'No unique supported visible control with that exact label.'};
   const {kind,direct=false}=arg,id=crypto.randomUUID(),l=label(e);
   if(kind==='type'&&e.value)return {error:'Only empty text fields are supported; existing work is preserved.'};
   const initial=direct?state(e):null;
   if(arg.goal){
     if(!initial||initial.value===null)return {code:'uncertain'};
     const {tab,value}=initial;
     if(arg.goal==='inspect')return {code:tab?(value?'selected':'inactive'):(value?'expanded':'collapsed')};
     if(tab!==['select','selectInside','checkSelected'].includes(arg.goal))return {code:'unsupported'};
     if(arg.bindScope){
       if(!arg.run||arg.goal!=='expand'||initial.panel.querySelector('form,input,textarea,select,[contenteditable=true]'))return {code:'unsupported'};
       globalThis.__coreLiveRun.scope={e,panel:initial.panel,label:l};
     }
     const wanted=!['collapse','checkClosed'].includes(arg.goal);
     if(value===wanted)return {already:true};
     if(arg.goal.startsWith('check'))return {code:'mismatch'};
   }
   const r=e.getBoundingClientRect();
   globalThis.__coreLivePending?.cleanup?.();
   globalThis.__coreLivePending={id,e,kind,direct,byHint,display,initial,run:arg.run,goal:arg.goal,label:l,href:location.href,signature:meta(e),rect:[r.x,r.y,r.width,r.height],value:kind==='type'?e.value:null,expires:performance.now()+(direct?4000:30000)};
   return {id,kind,label:l,enabled:display?.value};
 }
 const p=globalThis.__coreLivePending;
 if(!p||p.id!==arg.id)return {error:'Control changed; prepare again.'};
 if(mode==='cancel'){
   p.interrupted=true;p.cleanup?.();globalThis.__coreLivePending=null;
   return {cancelled:true};
 }
 const stable=()=>{
   if(p.run!==arg.run||!running()||globalThis.__coreLivePending!==p||p.interrupted||performance.now()>p.expires||location.href!==p.href||
      (p.direct&&!document.hasFocus())||meta(p.e)!==p.signature)return 'Control changed; prepare again.';
   if(p.display){
     const now=displayControl(p.label);
     if(now?.e!==p.e||now.attr!==p.display.attr||now.value!==p.display.value)return 'Display switch changed.';
   }else if(p.byHint?permitted(p.e,true)!=="click":matches(p.label,p)!==p.e)return 'Control changed; prepare again.';
   if(p.initial){
     const now=state(p.e);
     if(!now||now.panel!==p.initial.panel||now.tab!==p.initial.tab||now.value!==p.initial.value)return 'Panel changed.';
   }
   const r=p.e.getBoundingClientRect();
   if([r.x,r.y,r.width,r.height].some((n,i)=>n!==p.rect[i]))return 'Control moved; prepare again.';
 };
 let error=stable();
 if(error){p.cleanup?.();globalThis.__coreLivePending=null;return {error}}
 if(mode==='point'&&p.kind==='click'&&p.direct){
   const [x,y,w,h]=p.rect,mark=document.createElement('div');
   mark.setAttribute('aria-hidden','true');mark.dataset.coreLiveArrow='';
   mark.style.cssText='position:fixed!important;top:0!important;left:0!important;pointer-events:none!important;z-index:2147483647!important;width:25px!important;height:31px!important;background:#47fadb!important;clip-path:polygon(0 0,99% 62%,57% 62%,82% 91%,60% 100%,36% 67%,5% 96%)!important';
   // Explicit style properties only. Never execute or render a spoken string.
   const abort=new AbortController();
   p.cleanup=()=>{abort.abort();mark.remove()};
   const interrupt=()=>{p.interrupted=true;p.cleanup()};
   for(const name of ['wheel','keydown','pointerdown','pointermove','visibilitychange','scroll','blur']){
     window.addEventListener(name,interrupt,{capture:true,signal:abort.signal});
   }
   document.documentElement.append(mark);
   const end='translate('+(x+w/2)+'px,'+(y+h/2)+'px)';
   const move=mark.animate([{transform:'translate('+innerWidth*.56+'px,'+innerHeight*.68+'px)'},{transform:end}],
     {duration:matchMedia('(prefers-reduced-motion: reduce)').matches?1:420,fill:'forwards',easing:'ease-out'});
   const limit=setTimeout(interrupt,2000);abort.signal.addEventListener('abort',()=>clearTimeout(limit),{once:true});
   await Promise.race([move.finished.catch(()=>{}),new Promise(done=>abort.signal.addEventListener('abort',done,{once:true}))]);
   if(move.playState!=='finished'||stable()){interrupt();return {error:'Control changed before click.'}}
   mark.remove();
   if(arg.only){p.cleanup();globalThis.__coreLivePending=null;remember([p.e],false,p.display);return {ready:true}}
   p.pointed=true;return {ready:true};
 }
 if(mode!=='execute'||p.direct!==!!arg.direct||p.direct&&!p.pointed)return {error:'Control changed; prepare again.'};
 p.cleanup?.();error=stable();globalThis.__coreLivePending=null;
 if(error)return {error};
 if(p.kind==='click'){
   if(p.display){
     if(typeof p.display.wanted!=='boolean'||p.display.value===p.display.wanted)return {error:'A fresh direction is required.'};
     p.e.click();
     const deadline=performance.now()+1900;
     let since=null;
     do{
       const now=displayControl(p.label);
       if(document.hidden||!document.hasFocus()||location.href!==p.href||now?.e!==p.e||now.attr!==p.display.attr)break;
       if(now.value===p.display.wanted){
         since??=performance.now();
         if(performance.now()-since>=140)return {verified:true};
       }else since=null;
       await new Promise(done=>setTimeout(done,55));
     }while(performance.now()<deadline);
     return {unverified:true};
   }
   if(p.direct&&p.initial){
     // Require the original control and its original linked panel to agree.
     // An unrelated mutation, a timeout or a replacement cannot count as success.
     const before=p.initial,target=before.tab||!before.value;
     p.e.click();
     const deadline=performance.now()+1900;
     let since=null;
     do{
       if(!running()||!document.hasFocus()||document.hidden||p.href!==location.href||
          !p.e.isConnected||label(p.e)!==p.label||permitted(p.e,true,true)!=='click'||
          (p.goal==='selectInside'&&matches(p.label,p)!==p.e))break;
       const after=state(p.e);
       if(!after||before.panel!==after.panel||before.tab!==after.tab)break;
       if(before.value!==null&&after.value===target){
         since??=performance.now();
         if(performance.now()-since>=140)return {verified:true};
       }else since=null;
       await new Promise(done=>setTimeout(done,55));
     }while(performance.now()<deadline);
     return {unverified:true};
   }
   const changes=new MutationObserver(()=>{});changes.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
   p.e.click();
   const changed=changes.takeRecords().length>0||!p.e.isConnected||location.href!==p.href;changes.disconnect();
   return {changed,result:'Click dispatched to selected visible control. Check page outcome.'};
 }
 if(p.e.value!==p.value||p.e.value)return {error:'Field changed; existing text preserved.'};
 const setter=Object.getOwnPropertyDescriptor(p.e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set;
 setter.call(p.e,arg.text);p.e.dispatchEvent(new Event('input',{bubbles:true}));p.e.dispatchEvent(new Event('change',{bubbles:true}));
 return p.e.value===arg.text?{result:'Literal text inserted and verified.'}:{error:'Page did not retain text.'};
}
async function active(windowId){const [t]=await chrome.tabs.query({windowId,active:true});if(!t||t.incognito)throw Error('Select an ordinary browser tab.');return t}
async function onPage(t,mode,arg,documentId){const target=documentId?{tabId:t.id,documentIds:[documentId]}:{tabId:t.id,frameIds:[0]};const [r]=await chrome.scripting.executeScript({target,func:pageOp,args:[mode,arg||{}]});if(!r||!r.result)throw Error('Page unavailable.');if(r.result.error)throw Error(r.result.error);return {...r.result,documentId:r.documentId}}
async function request(m){
 const w=m.windowId;let s=sessions.get(w);
 if(m.kind==='stop'){revoke(w);sessions.delete(w);return {status:'Stopped. Click toolbar to start again.'}}
 if(!s)throw Error('Click CORE Live toolbar icon on the selected tab first.');
 const t=await active(w);
 if(sessions.get(w)!==s)throw Error('Session changed.');
 if(s.bar)throw Error('Use the floating CORE Live microphone for this tab.');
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
