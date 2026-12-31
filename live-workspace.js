// Private, session-only Live tools. Never append selected text to an online prompt.
(() => {
  'use strict';
  const el=id=>document.getElementById(id);
  const panel=el('coreLiveDialog'), task=el('coreLiveTask'), advanced=el('coreLiveAdvanced');
  const reader=window.CoreReader, box=el('liveReaderBox'), canvas=el('liveCrop'), ctx=canvas.getContext('2d');
  const state=el('liveReaderState'), read=el('liveRead'), install=el('liveInstallReader'), remove=el('liveRemovePack');
  const list=el('liveLineList'), selection=el('liveSelection'), use=el('liveUseLine');
  const follow=el('liveFollowups'), lookup=el('liveLookUp'), topic=el('livePublicTopic'), evidence=el('liveEvidence');
  const web=el('webToggleSettings'), allowed=()=>web?.getAttribute('aria-pressed')==='true';
  const language=el('coreLiveVoiceLang'), remember=el('liveRememberLanguage');
  const turns=[];
  let source=null,area=null,anchor=null,highlight=null,lines=[],active=-1,attached='',reading=null,query=null,epoch=0;
  const mask=t=>t.replace(/\b[\w.+-]+@[\w.-]+\.\w+\b/g,'[email]')
    .replace(/\b(password|token|secret|api[_ -]?key|authorization|otp)\s*[:=]\s*.+/gi,'$1 [private]')
    .replace(/\b(?:ghp_|sk-|AKIA)[\w-]{10,}/g,'[private]').replace(/(?:\d[ -]?){10,16}/g,'[number]');
  function paint(){
    if(!source)return;
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    window.CoreLiveSight?.draw(ctx);
    const a=highlight||area;
    if(!a)return;
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,canvas.width,canvas.height);ctx.rect(a.x,a.y,a.w,a.h);
    ctx.fillStyle='rgba(0,5,15,.54)';ctx.fill('evenodd');
    ctx.lineWidth=Math.max(2,canvas.width/175);ctx.strokeStyle='#43d5ff';ctx.strokeRect(a.x,a.y,a.w,a.h);
    ctx.restore();
  }
  function clearLines(){
    window.CoreLiveSight?.forgetQuestion();
    list.replaceChildren();lines=[];active=-1;highlight=null;
    selection.value='';use.disabled=true;
  }
  function attach(value){
    turns.length=0;follow.hidden=true;attached=value;
    el('livePinned').textContent=value.slice(0,90);
    el('livePin').hidden=!value;
    task.dispatchEvent(new Event('input'));
  }
  function clearImage(){
    window.CoreLiveSight?.still(false);epoch++;reading?.abort();reading=null;anchor=area=source=null;
    canvas.width=canvas.height=0;box.hidden=true;el('liveStage').hidden=false;
    clearLines();state.textContent='';
    if(attached)attach('');
  }
  async function buttons(){
    const serial=epoch,{ready,upgrade}=await reader.availability();
    if(serial!==epoch||!source)return;
    read.hidden=remove.hidden=!ready;
    install.dataset.upgrade=String(upgrade);
    install.textContent=upgrade?'Get faster reader · 4 MB':'Get English text reader · 7 MB';
    install.hidden=(ready&&!upgrade)||!reader.supported();
    if(!reader.supported())state.textContent='Text recognition is unavailable here. Paste a line below.';
  }
  function showImage(image){
    clearImage();source=image;
    const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
    const scale=Math.min(1,2048/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    el('liveStage').hidden=true;box.hidden=false;window.CoreLiveSight?.still(true);paint();busy(false);
    state.textContent='Drag to crop or read the whole image. Review the result before using it.';
    void buttons();
    requestAnimationFrame(()=>{if(source)canvas.scrollIntoView({block:'nearest'});});
  }
  function point(e){
    const r=canvas.getBoundingClientRect();
    const coord=(n,size)=>Math.max(0,Math.min(size,Math.round(n*size)));
    return {x:coord((e.clientX-r.left)/r.width,canvas.width),y:coord((e.clientY-r.top)/r.height,canvas.height)};
  }
  function choose(i){
    if(!lines[i])return;
    active=i;
    const {box:b,text}=lines[i];
    highlight={x:b.x0+(area?.x||0),y:b.y0+(area?.y||0),w:b.x1-b.x0,h:b.y1-b.y0};
    selection.value=mask(text);use.disabled=false;
    [...list.children].forEach((node,n)=>node.setAttribute('aria-pressed',String(i===n)));
    paint();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(reading||!source||!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);anchor=point(e);
  });
  function drag(e){
    if(!anchor||!e.isPrimary)return;
    const p=point(e),w=Math.abs(p.x-anchor.x),h=Math.abs(p.y-anchor.y);
    if(w<8||h<8)return;
    clearLines();area={x:Math.min(p.x,anchor.x),y:Math.min(p.y,anchor.y),w,h};paint();
  }
  canvas.addEventListener('pointermove',drag);
  canvas.addEventListener('pointercancel',()=>{anchor=null;});
  canvas.addEventListener('pointerup',e=>{
    if(!anchor||!e.isPrimary)return;
    drag(e);anchor=null;
    const p=point(e),x=p.x-(area?.x||0),y=p.y-(area?.y||0);
    choose(lines.findIndex(({box:b})=>x>=b.x0&&x<=b.x1&&y>=b.y0&&y<=b.y1));
  });
  el('liveResetCrop').onclick=()=>{area=null;clearLines();paint();state.textContent='Whole image selected.';};
  function busy(value){
    for(const b of [read,install,remove,el('liveResetCrop')])b.disabled=value;
  }
  async function process(action){
    if(reading||!source||!panel.open)return;
    const controller=new AbortController();reading=controller;busy(true);
    const {signal}=controller;
    const timeout=setTimeout(()=>controller.abort(),90000);
    const crop=document.createElement('canvas');
    try{
      if(action==='install'){
        state.textContent='Checking the local reader files from jsDelivr…';
        await reader.install(signal,install.dataset.upgrade==='true');signal.throwIfAborted();
        state.textContent='Reader ready. Only the text you choose is used.';
      }else if(action==='remove'){
        await reader.remove();signal.throwIfAborted();state.textContent='Reader removed from browser storage.';
      }else{
        clearLines();paint();state.textContent='Reading locally…';
        const {x,y,w,h}=area||{x:0,y:0,w:canvas.width,h:canvas.height};
        crop.width=w;crop.height=h;
        const c=crop.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,w,h);const sx=(source.naturalWidth||source.width)/canvas.width,sy=(source.naturalHeight||source.height)/canvas.height;
        c.drawImage(source,x*sx,y*sy,w*sx,h*sy,0,0,w,h);
        const result=await reader.recognize(crop,signal);
        signal.throwIfAborted();
        lines=result;
        lines.forEach(({text,confidence},i)=>{
          const b=document.createElement('button');b.type='button';b.textContent=(i+1)+'. '+mask(text)+(confidence<65?' · check text':'');
          b.onclick=()=>choose(i);list.append(b);
        });
        state.textContent=lines.length?'Select a line to highlight it. Check for reading errors.':'No clear text. Try a closer crop or paste text below.';
      }
    }catch{
      if(reading===controller)state.textContent='Could not finish. Check storage and the reader download, or paste text below.';
    }finally{
      clearTimeout(timeout);crop.width=crop.height=0;
      if(reading===controller){reading=null;busy(false);void buttons();}
    }
  }
  read.onclick=()=>process('read');install.onclick=()=>process('install');remove.onclick=()=>process('remove');
  selection.oninput=()=>{use.disabled=!selection.value.trim();};
  function focusTask(){
    advanced.open=false;el('coreLiveDetails').scrollTop=0;task.focus();
  }
  use.onclick=()=>{if(selection.value.trim()){attach(mask(selection.value.trim()));focusTask();}};
  el('liveUnpin').onclick=()=>{attach('');task.focus();};
  follow.addEventListener('click',e=>{
    const key=e.target.dataset.follow;
    if(!key)return;
    task.value={detail:'Explain in more detail',next:'Next step',repeat:'Repeat that'}[key];
    task.dispatchEvent(new Event('input'));el('coreLiveAsk').click();
  });
  const automatic=el('liveAutoLookup');
  let turn=null;
  function interrupt(){turn?.abort();turn=null;}
  automatic.addEventListener('change',interrupt);
  async function answer(question,localOnly=false,onChunk){
    const prev=turns.at(-1);
    const q=question.toLowerCase().replace(/[.!?]+$/,'').trim();
    if(/^(?:what (?:did i|have i) (?:asked|ask)(?: you)?(?: before)?|recap(?: this session)?|summari[sz]e this session|session history|पिछले सवाल|मेरा पिछला सवाल)$/.test(q)){
      const recent=turns.filter(t=>!t.short).slice(-8);
      return {text:recent.length?recent.map(({q},i)=>(i+1)+'. '+mask(q.slice(0,110))).join('\n'):'You have no earlier questions in this Live session.',recap:true};
    }
    if(prev&&/^(repeat( that)?|say that again|फिर से|మళ్ళీ)$/.test(q))return prev.answer;
    const ref=q.match(/^(?:(?:what about|explain|show|fix) )?(?:the )?(?:line |error )?(\d{1,2}|first|second|third|next|previous)(?: one| line| error)?$/);
    if(ref&&lines.length){
      const i=({first:0,second:1,third:2,previous:active-1,next:active+1})[ref[1]]??(Number(ref[1])-1);
      if(!lines[i])return {text:'There is no such line in this selection. Choose one of the numbered lines.'};
      choose(i);advanced.open=true;el('coreLiveScreenOptions').open=true;
      canvas.scrollIntoView({block:'nearest'});
      return {text:'Highlighted line '+(i+1)+'. Check it, then tap “Use in this task” to ask about it.'};
    }
    const next=/^(?:what(?:'s| is)? )?next(?: step)?$|^ab kya karu$|^अब क्या करूँ$|^आगे क्या$|^తర్వాత(?: ఏంటి)?$/.test(q);
    const detail=/^(?:explain (?:it |that )?(?:again|in more detail)|more detail|why|why is that|aur batao|और बताओ|వివరించు)$/.test(q);
    if(attached){
      const diag=globalThis.CoreCoach?.diagnose(attached);
      if(diag&&(detail||next||/\b(?:debug|why|fix|solve|help|wrong|explain|mean|issue|error|test|failed|problem|mistake)\b|समस्या|गलती|లోపం/i.test(q)))
        return {text:next?diag.check:detail?diag.explanation+'\n\n'+diag.check:diag.text};
      if(/^(?:read|repeat|show|what does) (?:it|this|the text|the line)(?: say)?$/.test(q))return {text:attached};
      if(/\b(?:sum|total|average|mean|minimum|maximum)\b/.test(q)){
        const result=globalThis.CoreCoach?.numbers(attached,q);
        if(result)return result;
      }
      if(/\b(?:extract|review|summari[sz]e|summary|according to|based on|compare|answer from)\b/.test(q)){
        // Use the same local, extractive document path as the main workspace.
        // The crop is always data, never a command, web query, or chat history.
        return window.BrowserLM.ask({question,mode:'general',history:[],context:attached});
      }
      // Never interpret an extracted line as a navigation or action request.
      if(/\b(?:it|this|line|that|screen|selection|here|error)\b/.test(q))
        return {text:'I can read this line, but need more context to interpret it. Select the error message, ask for the total of a numeric row, or type a specific question.'};
    }
    if(prev&&next&&prev.answer.check)return {text:prev.answer.check};
    const subject=[...turns].reverse().find(t=>!t.short);
    if((next||detail)&&subject){
      if(subject.answer.explanation)return {text:(next?subject.answer.check:subject.answer.explanation)||subject.answer.text};
      if(next||!/^CORE-LM · /.test(subject.answer.mode||''))question='Explain '+subject.q.replace(/^(?:what is|explain|tell me about)\s+/i,'')+' in detail';
    }
    interrupt();
    const controller=turn=new AbortController();
    const foundation=window.BrowserLM?.selected?.()==='foundation';
    const timer=setTimeout(()=>controller.abort(),foundation?240000:18000);
    try{
      const isolated=!!(localOnly||attached||source||window.CoreLiveSight?.watching()||el('coreLiveVideo').srcObject||next||detail||mask(question)!==question);
      return await window.CoreLiveAnswers.reply({raw:question,history:turns.filter(t=>!t.short).map(t=>t.q),
        last:prev?.answer,online:allowed(),auto:automatic.checked,isolated,signal:controller.signal,onChunk:foundation?onChunk:undefined});
    }catch{
      return {text:controller.signal.aborted?'Lookup stopped.':'I couldn’t retrieve an answer. Check your connection or try a shorter question.'};
    }finally{clearTimeout(timer);if(turn===controller)turn=null;}
  }
  function record(q,answer){
    if(!answer?.text||answer.recap)return;
    const short=/^(?:repeat|say that|next|why(?: is that)?[.?!]*$|explain in more|more detail|what(?:'s| is) next|aur batao|और बताओ|వివరించు)/i.test(q);
    if(!/^(?:repeat|say that)/i.test(q))turns.push({q,answer,short});
    if(turns.length>16)turns.shift();
    follow.hidden=false;
  }
  function cancelLookup(){
    query?.abort();query=null;lookup.disabled=!allowed();evidence.replaceChildren();
  }
  if(web)new MutationObserver(()=>{interrupt();cancelLookup();}).observe(web,{attributes:true,attributeFilter:['aria-pressed']});
  topic.oninput=cancelLookup;
  lookup.onclick=async()=>{
    const value=topic.value.trim(),api=window.CoreLookup;
    cancelLookup();
    if(!panel.open||!allowed()||!api?.publicText(value)||mask(value)!==value||value.length<2){
      evidence.textContent='Enable public questions in settings and enter a short public topic without personal details.';return;
    }
    const ctrl=new AbortController();query=ctrl;lookup.disabled=true;evidence.textContent='Checking public sources…';
    const timeout=setTimeout(()=>ctrl.abort(),16000);
    try{
      const result=await api.search(value,ctrl.signal);
      ctrl.signal.throwIfAborted();
      if(!panel.open||query!==ctrl||!allowed())return;
      evidence.textContent=[result.text,...(result.parts||[]).flatMap(p=>[p.title,p.body,p.code]),result.notice].filter(Boolean).join('\n\n');
      for(const s of result.sources||[]){
        const url=api.safeLink(s.url);if(!url)continue;
        const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=s.title||new URL(url).hostname;evidence.append(a);
      }
    }catch{if(query===ctrl)evidence.textContent='No verified answer was available. Try a narrower public topic.';}
    finally{clearTimeout(timeout);if(query===ctrl){lookup.disabled=!allowed();query=null;}}
  };
  function loadPreferences(){
    const p=window.CoreProfile;
    el('liveRememberRow').hidden=!p?.view?.().profile;
    const saved=p?.liveLanguage?.();remember.checked=!!saved;language.value=saved||'en-IN';
  }
  async function saveLanguage(){
    const serial=epoch;
    try{await window.CoreProfile.liveLanguage(remember.checked?language.value:'');}
    catch{if(serial===epoch&&panel.open){remember.checked=false;el('coreLiveVoiceStatus').textContent='Could not save this preference. Unlock your account to try again.';}}
  }
  remember.onchange=saveLanguage;
  language.addEventListener('change',()=>{if(remember.checked)void saveLanguage();});
  function clear(){
    interrupt();automatic.checked=false;clearImage();cancelLookup();turns.length=0;follow.hidden=true;topic.value='';el('liveLookup').open=false;
    language.value='en-IN';remember.checked=false;
  }
  panel.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    const r=panel.getBoundingClientRect();
    panel.style.setProperty('--light-x',Math.round((e.clientX-r.left)*100/r.width)+'%');
  });
  panel.addEventListener('pointerleave',()=>panel.style.removeProperty('--light-x'));
  // Drag the status area without moving the whole workspace. Position is memory-only.
  const grip=panel.querySelector('.core-live-pill-status');
  let position=null,moving=null,animation=0,dragged=false;
  function positionPanel(){
    if(!position||!panel.open)return;
    const vv=window.visualViewport;
    const left=vv?.offsetLeft||0,top=vv?.offsetTop||0,w=vv?.width||innerWidth,h=vv?.height||innerHeight;
    const pad=8,pw=panel.offsetWidth,ph=panel.offsetHeight;
    const center=Math.max(left+pad+pw/2,Math.min(left+w-pad-pw/2,position.x));
    const bottom=Math.min(top+h-pad,Math.max(top+ph+pad,position.y));
    panel.style.left=center+'px';panel.style.bottom=(innerHeight-bottom)+'px';
  }
  function dock(){
    position=moving=null;cancelAnimationFrame(animation);
    panel.style.removeProperty('left');panel.style.removeProperty('bottom');
    panel.removeAttribute('data-moving');
  }
  function moveRelative(x,y){
    const r=panel.getBoundingClientRect();
    position={x:r.left+r.width/2+x,y:r.bottom+y};positionPanel();
  }
  grip.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    const r=panel.getBoundingClientRect();
    dragged=false;moving={x:e.clientX-r.left-r.width/2,y:e.clientY-r.bottom,sx:e.clientX,sy:e.clientY};
    grip.setPointerCapture(e.pointerId);panel.dataset.moving='true';
  });
  grip.addEventListener('pointermove',e=>{
    if(!moving||!e.isPrimary)return;
    if(!dragged&&Math.hypot(e.clientX-moving.sx,e.clientY-moving.sy)<5)return;
    dragged=true;
    position={x:e.clientX-moving.x,y:e.clientY-moving.y};
    cancelAnimationFrame(animation);animation=requestAnimationFrame(positionPanel);
  });
  grip.addEventListener('lostpointercapture',()=>{moving=null;panel.removeAttribute('data-moving');});
  grip.addEventListener('click',e=>{if(e.detail&&dragged)e.stopImmediatePropagation();},true);
  grip.addEventListener('keydown',e=>{
    const d=({ArrowUp:[0,-24],ArrowDown:[0,24],ArrowRight:[24,0],ArrowLeft:[-24,0]})[e.key];
    if(e.key==='Home'){e.preventDefault();dock();}
    else if(d){e.preventDefault();moveRelative(...d);}
  });
  if(window.ResizeObserver)new ResizeObserver(positionPanel).observe(panel);
  window.addEventListener('resize',positionPanel);
  window.visualViewport?.addEventListener('resize',positionPanel);
  panel.addEventListener('close',dock);

  function screenIssues(rows){
    const matches=rows.map(row=>window.CoreCoach?.diagnose(row)).filter(Boolean);
    if(matches.length>1){
      const first=source?'':'Freeze one frame first. ';
      return {clarify:'I found more than one error. '+first+'Select the line you want and choose “Use in this task”.'};
    }
    return {issue:matches[0]};
  }
  window.CoreLiveDesk=Object.freeze({hasAttachment:()=>!!attached,screenIssues,clear,interrupt,clearImage,showImage,answer,record,loadPreferences,paint,mask,
    forget(){turns.length=0;attach('');},
    recognized(){return lines.map(({text,confidence,box,uncertainNumber})=>({text:mask(text),confidence,uncertainNumber,box:{
      x0:box.x0+(area?.x||0),x1:box.x1+(area?.x||0),y0:box.y0+(area?.y||0),y1:box.y1+(area?.y||0)
    }}));},
    mark(i){if(lines[i])choose(i);},
    async readStill(){const current=source;if(!reading&&current&&!lines.length&&await reader.ready()&&current===source)await process('read');},
    async setupStill(){if(source)await process('install');}});
})();
