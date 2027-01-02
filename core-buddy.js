// Decorative, opt-in task feedback only. No prompts, answers, file names,
// account identifiers, microphone data, network access or training input.
// The only persisted data is the user's profile preferences and chosen position.
(() => {
  'use strict';
  const P=window.CoreProfile,A=window.CoreBuddyArt;
  const labels=Object.freeze({idle:'Ready to help',thinking:'Thinking',answering:'Answering',writing:'Writing',math:'Calculating',planning:'Planning',code:'Working on code',image:'Creating artwork',research:'Checking information',files:'Reading files',training:'Working on dataset',voice:'Voice session',screen:'Reading the screen',done:'Task finished',error:'Needs another try'});
  const allowed=new Set(Object.keys(labels)),channels=new Set(['chat','code','live','lookup','training','voice','livevoice','image']);
  const tasks=new Map(),signals=new Map();
  let cfg={enabled:false,kind:'ghost',name:'Buddy',position:null},owner=-1,serial=0,settle=0,stage='idle',hosts=[],form=null,saving=false;
  let workspace=null,drag=null,placeWorkspace=()=>{},drawPosition=()=>{};
  const samePosition=(a,b)=>a===b||!!a&&!!b&&a.x===b.x&&a.y===b.y;
  const el=(type,cls,text)=>{const x=document.createElement(type);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;};
  function host(id,cls){
    const root=el('div','core-buddy-float '+cls);root.id=id;root.hidden=true;root.setAttribute('aria-hidden','true');
    const art=el('div','core-buddy-figure'),caption=el('div','core-buddy-caption'),name=el('strong','core-buddy-name'),status=el('span','core-buddy-status');
    caption.append(name,status);root.append(art,caption);hosts.push({root,art,name,status,kind:''});return root;
  }
  function paint(next=stage){
    stage=allowed.has(next)?next:'idle';
    for(const h of hosts){
      h.root.hidden=!cfg.enabled;
      if(!cfg.enabled)continue;
      if(h.kind!==cfg.kind){h.art.innerHTML=A.sprite(cfg.kind,true);h.kind=cfg.kind;}
      h.root.dataset.state=stage;h.root.dataset.kind=cfg.kind;
      h.name.textContent=cfg.name;h.status.textContent=labels[stage];
    }
    if(cfg.position&&!drag)drawPosition(cfg.position);
  }
  function clearTimer(){clearTimeout(settle);settle=0;}
  function resetTasks(){clearTimer();tasks.clear();signals.clear();paint('idle');}
  function currentTask(){
    let last=null;
    // A foreground response takes precedence over background training/voice.
    for(const t of tasks.values()){
      if(!last||t.priority>last.priority||t.priority===last.priority&&t.order>last.order)last=t;
    }
    return last;
  }
  const foreground=c=>!['training','voice','livevoice'].includes(c);
  function begin(channel,state='thinking'){
    if(!cfg.enabled||!channels.has(channel)||!allowed.has(state)||owner!==P.current())return null;
    clearTimer();const token=Symbol(channel);
    tasks.set(token,{channel,state,order:++serial,priority:foreground(channel)?2:1,started:performance.now(),owner});
    paint(currentTask()?.state||'idle');return token;
  }
  function phase(token,state){
    const t=tasks.get(token);if(!t||t.owner!==owner||owner!==P.current()||!allowed.has(state))return;
    if(t.state!==state){t.state=state;t.started=performance.now();t.order=++serial;paint(currentTask()?.state||'idle');}
  }
  function end(token,outcome='done'){
    const t=tasks.get(token);if(!t)return;
    tasks.delete(token);for(const [c,k] of signals)if(k===token)signals.delete(c);
    if(!cfg.enabled||owner!==P.current()||t.owner!==owner)return;
    clearTimer();const next=currentTask();
    if(next){paint(next.state);return;}
    if(outcome==='cancelled'){paint('idle');return;}
    // Briefly show the appropriate work animation even for an instant local
    // calculation. This never delays the actual result or claims it is correct.
    const delay=Math.max(0,800-(performance.now()-t.started));
    const finish=()=>{if(!cfg.enabled||owner!==P.current()||currentTask())return;
      paint(outcome==='error'?'error':'done');settle=setTimeout(()=>{if(!currentTask())paint('idle');},1800);};
    if(delay){paint(t.state);settle=setTimeout(finish,delay);}else finish();
  }
  function cancel(channel){
    if(![...tasks.values()].some(t=>t.channel===channel))return;
    for(const [token,t] of [...tasks])if(t.channel===channel){tasks.delete(token);}
    signals.delete(channel);clearTimer();paint(currentTask()?.state||'idle');
  }
  function signal(channel,active,state){
    const token=signals.get(channel);
    if(active&&!token){const t=begin(channel,state);if(t)signals.set(channel,t);}
    else if(!active&&token)end(token,'cancelled');
  }
  // The application owns the chosen mode. A local pattern recognition hint
  // is used only for ordinary code-shaped chat prompts; no text is retained.
  function workKind(question,mode='general'){
    if(mode==='code')return 'code';
    if(mode==='action')return 'planning';
    if(mode==='writing'||/\b(?:draft|write|compose|rewrite)\b[\s\S]{0,100}\b(?:email|letter|essay|story|poem|message|paragraph|resume)\b/i.test(String(question||'')))return 'writing';
    if(/^(?:calculate|compute|solve|what is|what's)?\s*-?\d+(?:\.\d+)?\s*(?:[+×÷*/%-]|plus|minus|times|divided by)\s*-?\d+/i.test(String(question||'').trim()))return 'math';
    return /\b(?:write|debug|implement|fix|create|generate|explain|build)\b[\s\S]{0,140}\b(?:code|function|script|python|javascript|typescript|java|html|css|apex|sql|program|website)\b/i.test(String(question||''))?'code':'answering';
  }
  function refresh(force=false){
    const gen=P.current(),next=P.buddy(),same=gen===owner&&next.enabled===cfg.enabled&&next.kind===cfg.kind&&next.name===cfg.name&&samePosition(next.position,cfg.position);
    if(gen!==owner){drag=null;workspace?.classList.remove('buddy-dragging');owner=gen;cfg=next;resetTasks();}
    else if(!same){cfg=next;if(!cfg.enabled)resetTasks();}
    if(!same||force){
      if(form){form.enabled.checked=cfg.enabled;form.name.value=cfg.name;
        for(const b of form.grid.querySelectorAll('[data-buddy-kind]'))b.setAttribute('aria-pressed',String(b.dataset.buddyKind===cfg.kind));
        form.note.textContent=next.saved?'Saved only in this encrypted local profile.':'Guest changes last only in this session.';
      }
      paint();placeWorkspace();
      if(form)form.reset.disabled=!cfg.position;
    }
  }
  async function save(next){
    if(saving)return;
    saving=true;const gen=P.current();
    form.enabled.disabled=form.name.disabled=form.save.disabled=true;
    for(const b of form.grid.querySelectorAll('button'))b.disabled=true;
    try{await P.buddy(next);if(gen===P.current())form.status.textContent=next.enabled?'Buddy enabled.':'Buddy disabled.';}
    catch(error){if(gen===P.current())form.status.textContent=error.message||'Could not save Buddy settings.';}
    finally{saving=false;form.enabled.disabled=form.name.disabled=form.save.disabled=false;
      for(const b of form.grid.querySelectorAll('button'))b.disabled=false;refresh(true);}
  }
  function mount(){
    const section=document.querySelector('#buddySettings');if(!section||form)return;
    const enabled=document.querySelector('#buddyEnabled'),name=document.querySelector('#buddyName'),saveBtn=document.querySelector('#buddyNameSave'),grid=document.querySelector('#buddyGallery'),status=document.querySelector('#buddyStatus'),note=document.querySelector('#buddyStorageNote');
    form={enabled,name,save:saveBtn,grid,status,note,reset:document.querySelector('#buddyResetPosition')};
    for(const item of A.kinds){
      const b=el('button','buddy-choice');b.type='button';b.dataset.buddyKind=item.id;b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',item.label);
      const art=el('span','buddy-choice-preview');art.innerHTML=A.sprite(item.id,false);b.append(art,el('span','buddy-choice-name',item.label));
      b.addEventListener('click',()=>save({...cfg,kind:item.id}));grid.append(b);
    }
    enabled.addEventListener('change',()=>save({...cfg,enabled:enabled.checked}));
    saveBtn.addEventListener('click',()=>save({...cfg,name:name.value.trim()}));
    name.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveBtn.click();}});
    workspace=host('coreBuddy','buddy-workspace');
    const command=document.querySelector('#page-command'),composer=document.querySelector('#composerCard'),chat=document.querySelector('#chatPanel'),inline=chat?.querySelector('.inline-composer');
    // Reserve a small centered row immediately above the actual composer.
    // Moving the same element preserves its nickname and current task.
    placeWorkspace=()=>{
      if(drag?.moved)return;
      if(cfg.position){float();drawPosition(cfg.position);return;}
      workspace.classList.remove('buddy-positioned');workspace.style.left=workspace.style.top='';
      if(command?.classList.contains('active')){
        if(command.classList.contains('chat-active')&&inline){if(workspace.nextElementSibling!==inline||workspace.parentElement!==chat)inline.before(workspace);}
        else if(composer){if(workspace.nextElementSibling!==composer||workspace.parentElement!==composer.parentElement)composer.before(workspace);}
        workspace.classList.add('buddy-composer');
      }else{
        if(workspace.parentElement!==document.body)document.body.append(workspace);
        workspace.classList.remove('buddy-composer');
      }
    };
    function float(){
      if(workspace.parentElement!==document.body)document.body.append(workspace);
      workspace.classList.remove('buddy-composer');workspace.classList.add('buddy-positioned');
    }
    const viewport=()=>{const v=window.visualViewport;return {x:v?.offsetLeft||0,y:v?.offsetTop||0,w:v?.width||innerWidth,h:v?.height||innerHeight};};
    const limits=()=>{const v=viewport(),pad=8,r=workspace.getBoundingClientRect();return {x:v.x+pad,y:v.y+pad,w:Math.max(0,v.w-r.width-2*pad),h:Math.max(0,v.h-r.height-2*pad)};};
    const clamp=n=>Math.max(0,Math.min(1,n));
    function fromPixels(x,y){const l=limits();return {x:l.w?clamp((x-l.x)/l.w):0,y:l.h?clamp((y-l.y)/l.h):0};}
    drawPosition=p=>{if(!p||!workspace.classList.contains('buddy-positioned')||workspace.hidden)return;const l=limits();workspace.style.left=(l.x+p.x*l.w)+'px';workspace.style.top=(l.y+p.y*l.h)+'px';};
    function persistPosition(position){
      const gen=P.current();
      P.buddyPosition(position).catch(error=>{if(gen===P.current()){form.status.textContent=error.message||'Could not save Buddy position.';refresh(true);}});
    }
    // The transparent outer area stays pointer-pass-through. Only the actual
    // character/caption is draggable with mouse, touch, pen or keyboard.
    workspace.removeAttribute('aria-hidden');
    const handle=workspace.querySelector('.core-buddy-figure');
    handle.tabIndex=0;handle.setAttribute('role','button');handle.setAttribute('aria-label','Move Buddy. Use arrow keys to move, Home to reset.');handle.title='Drag Buddy anywhere';
    workspace.addEventListener('pointerdown',event=>{
      if(!cfg.enabled||drag||event.button!==0||!event.target.closest('.core-buddy-figure,.core-buddy-caption'))return;
      const r=workspace.getBoundingClientRect();drag={id:event.pointerId,owner:P.current(),x:event.clientX,y:event.clientY,left:r.left,top:r.top,moved:false,position:cfg.position};
      event.preventDefault();
      try{workspace.setPointerCapture(event.pointerId);}catch{}
    });
    window.addEventListener('pointermove',event=>{
      if(!drag||event.pointerId!==drag.id||drag.owner!==P.current())return;
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      if(!drag.moved){drag.moved=true;float();workspace.classList.add('buddy-dragging');try{workspace.setPointerCapture(event.pointerId);}catch{}}
      drag.position=fromPixels(drag.left+dx,drag.top+dy);drawPosition(drag.position);event.preventDefault();
    },{passive:false});
    function finishDrag(event,cancelled=false){
      if(!drag||event.pointerId!==drag.id)return;
      const {moved,position,owner:gen}=drag;drag=null;workspace.classList.remove('buddy-dragging');
      try{workspace.releasePointerCapture(event.pointerId);}catch{}
      if(gen!==P.current())return;
      if(moved&&!cancelled){cfg={...cfg,position};drawPosition(position);form.reset.disabled=false;persistPosition(position);}
      else placeWorkspace();
    }
    window.addEventListener('pointerup',e=>finishDrag(e));window.addEventListener('pointercancel',e=>finishDrag(e,true));
    function resetPosition(){drag=null;workspace.classList.remove('buddy-dragging');cfg={...cfg,position:null};placeWorkspace();form.reset.disabled=true;persistPosition(null);}
    form.reset.addEventListener('click',resetPosition);
    handle.addEventListener('keydown',event=>{
      if(event.key==='Home'){event.preventDefault();resetPosition();return;}
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];if(!delta)return;
      event.preventDefault();const r=workspace.getBoundingClientRect(),step=event.shiftKey?32:12;float();const position=fromPixels(r.left+delta[0]*step,r.top+delta[1]*step);
      cfg={...cfg,position};drawPosition(position);form.reset.disabled=false;persistPosition(position);handle.focus({preventScroll:true});
    });
    const resize=()=>{if(cfg.position&&!drag)drawPosition(cfg.position);};
    window.addEventListener('resize',resize,{passive:true});window.visualViewport?.addEventListener('resize',resize,{passive:true});window.visualViewport?.addEventListener('scroll',resize,{passive:true});
    if(command)new MutationObserver(placeWorkspace).observe(command,{attributes:true,attributeFilter:['class']});
    placeWorkspace();
    const live=document.querySelector('#coreLiveDialog');if(live)live.prepend(host('coreLiveBuddy','buddy-in-live'));
    refresh(true);
  }
  window.addEventListener('coreprofile',e=>{if(e.detail.reset){owner=-1;if(form)form.status.textContent='';}refresh(e.detail.reset);});
  window.addEventListener('coretrainer',()=>signal('training',!!window.CoreModelTrainer?.running(),'training'));
  window.addEventListener('coredataset',()=>signal('training',!!window.CoreModelTrainer?.running()||!!window.CoreDatasetUI?.running?.(),'training'));
  window.addEventListener('pagehide',resetTasks);
  window.CoreBuddy=Object.freeze({begin,phase,end,cancel,signal,workKind});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
