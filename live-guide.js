// The only source of executable steps is an explicitly reviewed user draft.
// Screen text, local answers and web results are never fed back into this parser.
(() => {
  'use strict';
  const $=id=>document.getElementById(id),panel=$('coreLiveDialog'),field=$('coreLiveTask');
  const desk=window.CoreLiveDesk,sight=window.CoreLiveSight,mission=$('liveMission'),progress=$('liveProgress');
  const proceed=$('liveProceed'),pauseButton=$('livePause'),edit=$('liveRevise'),save=$('liveSave');
  const tidy=t=>String(t).normalize('NFKC').toLowerCase().trim().replace(/[.!?।]+$/,'').replace(/\s+/g,' ');
  const pages=new Map(Object.entries({'assistant':'command','core code':'code','code':'code','projects':'projects','plugins':'plugins','agent studio':'agents',
    'agents':'agents','memory':'memory','settings':'settings','recents':'sessions','recent chats':'sessions','starred':'starred',
    'प्रोजेक्ट्स':'projects','कोर कोड':'code','प्लगइन्स':'plugins','సెట్టింగ్స్':'settings','प्रोजेक्ट':'projects'}));
  const settings=()=>({pace:$('livePace').value,review:$('liveReview').checked,brief:$('liveBrief').checked,
    focus:$('liveFocus').checked,key:$('liveKey').value,rules:$('liveRules').value});
  function rules(){
    const opts=settings(),blocked=new Set(),unknown=[];
    for(const raw of opts.rules.split('\n')){
      const line=tidy(raw);
      if(!line)continue;
      if(line==='always confirm')opts.review=true;
      else if(line==='keep it short')opts.brief=true;
      else if(line.startsWith('never open ')&&line.length>11){
        const subject=line.slice(11).trim().replace(/^https?:\/\/(?:www\.)?|^www\./,'').replace(/\/$/,'');
        blocked.add(pages.get(subject)||subject);
      }else unknown.push(raw);
    }
    $('liveRulesState').textContent=unknown.length?'Unrecognized rule. Navigation is paused. Use “Never open [name]”, “Always confirm” or “Keep it short”.':
      'Use “Never open [name]”, “Always confirm” or “Keep it short”.';
    return {...opts,blocked,unknown};
  }
  function blocked(name){
    const opts=rules(),host=name.replace(/^www\./,'');
    return opts.unknown.length>0||[...opts.blocked].some(key=>key===host||host.endsWith('.'+key)||host.split('.')[0]===key);
  }
  function apply(o={}){
    $('livePace').value=o.pace||'normal';$('liveReview').checked=!!o.review;$('liveBrief').checked=!!o.brief;
    $('liveFocus').checked=!!o.focus;$('liveKey').value=o.key||'Space';$('liveRules').value=o.rules||'';rules();
  }
  let plan=null,serial=0,saving=0;
  function load(){
    const p=window.CoreProfile,opts=p?.liveOptions?.();
    $('liveSaveRow').hidden=!p?.view?.().profile;save.checked=!!opts;apply(opts||{});
  }
  async function persist(){
    const n=++saving;
    try{
      await window.CoreProfile.liveOptions(save.checked?settings():null);
      if(n===saving&&panel.open)$('liveSaveState').textContent=save.checked?'Saved on this device. No screen or audio was saved.':'Saved guide settings removed.';
    }catch{if(n===saving&&panel.open){save.checked=false;$('liveSaveState').textContent='Could not save settings. Check your local account.';}}
  }
  $('liveSettings').addEventListener('change',e=>{
    rules();if(e.target===save||save.checked)void persist();
  });
  $('liveRules').oninput=rules;
  const openScreen=()=>{
    $('coreLiveAdvanced').open=$('coreLiveScreenOptions').open=true;
    (sight.watching()?$('liveMirror'):$('liveCrop')).scrollIntoView({block:'nearest'});
  };
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function split(text){return text.split(/\s*(?:→|->|\n|(?:,?\s+(?:and\s+)?(?:then|फिर|phir|తర్వాత|luego|ensuite)\s+))\s*/iu).map(t=>t.trim()).filter(Boolean);}
  function classify(raw){
    const q=tidy(raw).replace(/^please /,'');
    const page=q.match(/^(?:open|show|visit|go to|switch to|abre|ouvre) (.+)$/)?.[1]||q.match(/^(.+) (?:खोलो|खोलें|kholo|తెరువు)$/u)?.[1];
    const point=q.match(/^(?:point to|where is|where's|show me where|highlight) (?:the )?(.+?)(?: button)?$/);
    if(point&&window.CoreLiveInk.known(point[1])&&!sight.watching()&&$('liveReaderBox').hidden)return {kind:'locate',arg:point[1]};
    if(pages.has(page))return {kind:'page',arg:pages.get(page)};
    if(/^(?:(?:please )?(?:read (?:my |the )?screen|read visible text|what(?:'s| is) on (?:my |the )?screen|स्क्रीन पढ़ो|స్క్రీన్ చదువు|lee la pantalla))$/u.test(q))return {kind:'read'};
    if(/^(?:what changed|show changes|क्या बदला|ఏం మారింది)$/u.test(q))return {kind:'changes'};
    if(/^(?:diagnose|explain|debug|fix|check) (?:the |this |my )?(?:error|problem) (?:on (?:my |the )?screen|here)$/.test(q))return {kind:'debug'};
    let m=q.match(/^(find|locate|highlight|point (?:at|to)|show me|busca|cherche|ढूंढो|వెతుకు) (.+?)(?: on (?:my |the )?screen)?$/u);
    if(m&&(!['find','show me'].includes(m[1])||sight.watching()||!$('liveReaderBox').hidden||/ on (?:my |the )?screen$/.test(q)))return {kind:'find',arg:m[2]};
    m=q.match(/^(wait (?:for|until)|verify|check for|alert me when|tell me when) (.+?)(?: appears| is visible| on screen)?$/);
    if(m)return {kind:/^(wait|alert|tell)/.test(m[1])?'wait':'verify',arg:m[2]};
    if(/^(?:ask|explain|summari[sz]e|calculate|what|why|who|how|repeat|next step)\b/.test(q))return {kind:'question'};
    if(/^draft (?:in assistant |in the assistant )?/.test(q))return {kind:'draft',arg:raw.replace(/^draft (?:in (?:the )?assistant )?/i,'')};
    if(/^(?:scroll (?:up|down)|go (?:to )?(?:top|bottom))$/.test(q))return {kind:'scroll',arg:q.split(' ').at(-1)};
    return {kind:'unknown'};
  }
  function compile(text){
    const steps=split(text);
    if(steps.length>8)return [{kind:'unknown',raw:'Use up to eight steps.'}];
    return steps.map(raw=>({raw,...classify(raw)}));
  }
  function inspect(text){
    const steps=compile(text);
    if(!steps.length)return false;
    if(steps.length===1)return !['unknown','question'].includes(steps[0].kind);
    return steps.some(s=>!['unknown','question'].includes(s.kind))||steps.every(s=>s.kind==='question');
  }
  function resetPlan(){
    window.CoreLiveInk.clearPoint();serial++;plan=null;mission.hidden=true;$('liveSteps').replaceChildren();progress.textContent='';
    panel.removeAttribute('data-planning');panel.dispatchEvent(new Event('liveplan'));
  }
  function draw(title){
    if(!plan)return;
    const {steps,index,state}=plan,done=index===steps.length;
    mission.hidden=false;panel.dataset.planning=state;progress.textContent=title;
    const list=$('liveSteps');list.replaceChildren();
    steps.forEach((s,i)=>{
      const li=document.createElement('li');
      li.dataset.state=i<index?'done':i===index?state:'queued';
      li.textContent=(i<index?'✓ ':'')+s.raw+(s.result?' — '+s.result:'');
      list.append(li);
    });
    const active=list.children[index]||list.lastElementChild;
    panel.dispatchEvent(new Event('liveplan'));
    if(active)list.scrollTop=Math.max(0,active.offsetTop-list.offsetTop-20);
    proceed.hidden=state==='running'||done||steps.some(s=>s.kind==='unknown');
    proceed.textContent=state==='failed'?'Retry':state==='paused'?'Resume':state==='review'?'Start plan':'Run next';
    pauseButton.hidden=state!=='running';edit.hidden=done;$('liveCancel').textContent=done?'Dismiss':'Cancel';
  }
  function review(text){
    resetPlan();
    const steps=compile(text);
    if(!steps.length)return;
    plan={steps,index:0,state:'review'};
    for(const s of steps)if(s.kind==='unknown')s.result='Unsupported step. Edit it before starting.';
    draw(steps.some(s=>s.kind==='unknown')?'Plan needs an edit':'Review '+steps.length+(steps.length===1?' step':' steps'));
    mission.scrollIntoView({block:'nearest'});
  }
  function pause(){
    if(plan?.state!=='running')return;
    serial++;plan.state='paused';draw('Paused · review before resuming');
  }
  function current(n){return serial===n&&plan?.state==='running'&&panel.open&&!document.hidden;}
  async function execute(s,n){
    const fail=text=>({ok:false,text});
    if(s.kind==='locate')return window.CoreLiveInk.point(s.arg);
    if(s.kind==='page'){
      if(blocked(s.arg))return fail('Your personal rules block this page.');
      const b=document.querySelector('[data-page="'+s.arg+'"]:not(#navProfile)');
      if(!b||b.disabled)return fail('Workspace unavailable.');
      b.click();await sleep(150);
      if(!current(n))return;
      if(rules().focus)field.focus({preventScroll:true});
      return $('page-'+s.arg)?.classList.contains('active')?{ok:true,text:'Workspace opened.'}:fail('Could not verify the active workspace.');
    }
    if(s.kind==='draft'){
      const el=['promptInput','followupInput'].map($).find(e=>e&&e.getClientRects().length&&!e.disabled);
      if(!el||el.value.trim()||!s.arg.trim())return fail('Open an empty assistant draft first. Existing text is protected.');
      el.value=s.arg;el.dispatchEvent(new Event('input',{bubbles:true}));
      return el.value===s.arg?{ok:true,text:'Draft verified. Review before sending.'}:fail('Draft could not be verified.');
    }
    if(s.kind==='scroll'){
      const page=document.querySelector('.page-view.active');
      if(!page)return fail('Open a workspace first.');
      const box=[page,...page.querySelectorAll('.scroll-area,.chat-messages,.main-scroll,[role=log],.workspace-body,section,div'),page.parentElement,document.scrollingElement]
        .find(e=>e.clientHeight&&e.scrollHeight>e.clientHeight+2&&(/auto|scroll/.test(getComputedStyle(e).overflowY)||e===document.scrollingElement));
      if(!box)return fail('There is no scrollable panel on this page.');
      const before=box.scrollTop;
      box.scrollTo({top:s.arg==='top'?0:s.arg==='bottom'?box.scrollHeight:before+(s.arg==='down'?1:-1)*box.clientHeight*.75,behavior:'instant'});
      return box.scrollTop!==before?{ok:true,text:'Page moved.'}:fail('Reached the edge. No movement detected.');
    }
    if(s.kind==='question'){
      const q=s.raw.replace(/^ask\s+/i,''),a=await desk.answer(q);
      if(!current(n))return;
      if(!a?.text||/don.t have a reliable|unavailable|cannot verify|couldn.t verify/i.test(a.text))return fail('No reliable local answer. Try a more specific question.');
      desk.record(q,a);return {ok:true,text:a.text.slice(0,rules().brief?220:1200)};
    }
    if(s.kind==='wait'&&!sight.watching())return fail('Start Watch locally on a shared window and retry.');
    if(!sight.watching()&&$('liveReaderBox').hidden)return fail('Choose a screenshot or start Watch locally, then retry.');
    if(!sight.watching())await desk.readStill();
    if(!current(n))return;
    if(s.kind==='read'||s.kind==='changes')return sight.describe(s.kind==='changes');
    if(s.kind==='debug'){
      const diagnosis=sight.visibleLines().filter(l=>l.confidence>=65).map(l=>window.CoreCoach?.diagnose(l.text)).find(Boolean);
      return diagnosis?{ok:true,text:diagnosis.text+'\n'+diagnosis.check}:fail('No recognizable error in the visible text. Try a closer crop.');
    }
    if(!['wait','find','verify'].includes(s.kind))return fail('This action is unavailable.');
    const started=performance.now();
    do{
      if(!current(n))return;
      if(s.kind==='wait'&&!sight.watching())return fail('Watching stopped. Reconnect and retry.');
      const check=sight.find(s.arg,s.kind!=='find');
      if(check.ok){if(s.kind==='find')openScreen();return check;}
      if(s.kind!=='wait')return check;
      await sleep(500);
    }while(performance.now()-started<45000);
    return fail('No clear, unique line matched in 45 seconds. Check the text before retrying.');
  }
  async function run(){
    if(!plan||plan.state==='running'||plan.steps.some(s=>s.kind==='unknown')||!panel.open||document.hidden)return;
    const n=++serial;plan.state='running';
    while(current(n)&&plan.index<plan.steps.length){
      const s=plan.steps[plan.index];s.result='';
      draw((s.kind==='wait'?'Waiting for text':'Running')+' · '+(plan.index+1)+' of '+plan.steps.length);
      let out;
      try{out=await execute(s,n);}catch{out={ok:false,text:'Step interrupted. Check the screen and retry.'};}
      if(!current(n))return;
      s.result=out?.text||'Could not verify the step.';
      if(!out?.ok){plan.state='failed';draw('Stopped at step '+(plan.index+1));return;}
      plan.index++;
      if(plan.index>=plan.steps.length){plan.state='done';draw('Completed '+plan.steps.length+' of '+plan.steps.length);return;}
      const next=plan.steps[plan.index];
      if(rules().review||next.kind==='draft'){
        plan.state='confirm';draw('Review step '+(plan.index+1));return;
      }
      draw('Next · '+(plan.index+1)+' of '+plan.steps.length);
      await sleep(({slow:2400,normal:1100,fast:380})[settings().pace]);
    }
  }
  $('liveProceed').onclick=run;pauseButton.onclick=pause;$('liveCancel').onclick=resetPlan;
  edit.onclick=()=>{
    if(!plan)return;
    field.value=plan.steps.slice(plan.index).map(s=>s.raw).join(' then ');
    field.dispatchEvent(new Event('input'));field.focus();field.select();
  };
  $('liveExample').onclick=()=>{
    field.value='Open Projects then open Core Code then calculate 17 plus 8';
    field.dispatchEvent(new Event('input'));$('coreLiveAdvanced').open=false;review(field.value);
  };
  field.addEventListener('input',resetPlan);
  function reset(){
    window.CoreLiveInk.close();saving++;resetPlan();save.checked=false;apply();$('livePersonal').open=false;
    $('liveSaveState').textContent='Only settings can be saved. Session history clears when you close Live.';
  }
  function takeover(e){
    if(!e.isTrusted||!panel.open||plan?.state!=='running')return;
    if(panel.contains(e.target)&&!(e.target===field&&e.type==='keydown')&&e.target!==$('coreLiveQuickVoice'))return;
    pause();
  }
  for(const name of ['pointerdown','keydown','wheel'])document.addEventListener(name,takeover,{capture:true,passive:true});
  let anchor=null;
  document.addEventListener('pointermove',e=>{
    if(!e.isTrusted||e.pointerType!=='mouse'||panel.contains(e.target)||plan?.state!=='running'){anchor=null;return;}
    if(!anchor)anchor={x:e.clientX,y:e.clientY};
    else if(Math.hypot(e.clientX-anchor.x,e.clientY-anchor.y)>36){anchor=null;pause();}
  },{passive:true});
  window.addEventListener('blur',pause);
  window.CoreLiveGuide=Object.freeze({reset,load,resetPlan,review,pause,inspect,rules,blocked,active:()=>!!plan});
})();
