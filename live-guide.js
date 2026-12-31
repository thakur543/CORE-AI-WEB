// Only final user commands and explicitly reviewed drafts may run steps.
// Screen text, local answers and web results are never fed back into this parser.
(() => {
  'use strict';
  const $=id=>document.getElementById(id),panel=$('coreLiveDialog'),field=$('coreLiveTask');
  const desk=window.CoreLiveDesk,sight=window.CoreLiveSight,mission=$('liveMission'),progress=$('liveProgress');
  const proceed=$('liveProceed'),pauseButton=$('livePause'),edit=$('liveRevise'),save=$('liveSave');
  const tidy=t=>String(t).normalize('NFKC').toLowerCase().trim().replace(/[.!?।]+$/,'').replace(/\s+/g,' ');
  const pages=new Map(Object.entries({'assistant':'command','core code':'code','code':'code','projects':'projects','plugins':'plugins','agent studio':'agents',
    'agents':'agents','memory':'memory','settings':'settings','recents':'sessions','recent chats':'sessions','starred':'starred',
    'project':'projects','plug ins':'plugins','plug-ins':'plugins','recent':'sessions','recent conversations':'sessions',
    'runtime settings':'settings','knowledge and memory':'memory','knowledge & memory':'memory','mcp connections':'mcp','mcp':'mcp',
    'ప్లగిన్స్':'plugins','प्लग इन':'plugins','मेमोरी':'memory','सेटिंग':'settings',
    'అసిస్టెంట్':'command','ప్రాజెక్ట్స్':'projects','కోర్ కోడ్':'code','అసిస్టెంటు':'command','असिस्टेंट':'command','सेटिंग्स':'settings','प्रोजेक्ट्स':'projects','कोर कोड':'code','प्लगइन्स':'plugins','సెట్టింగ్స్':'settings','प्रोजेक्ट':'projects'}));
  const workflows=window.CoreLiveWorkflows;
  const settings=()=>({scan:$('liveScan').value,preferred:$('livePreferred').value,
    noteText:$('liveNoteText').value,noteBg:$('liveNoteBg').value,pace:$('livePace').value,review:$('liveReview').checked,brief:$('liveBrief').checked,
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
    $('liveScan').value=o.scan||'normal';$('livePreferred').value=o.preferred||'code';
    $('liveNoteText').value=o.noteText||'#eaffff';$('liveNoteBg').value=o.noteBg||'#101c30';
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
    if(e.target.id==='liveReview'||e.target.id==='liveRules')invalidatePolicy();
    rules();if(e.target===save||save.checked)void persist();
  });
  $('liveRules').oninput=()=>{invalidatePolicy();rules();};
  const openScreen=()=>{
    $('coreLiveAdvanced').open=$('coreLiveScreenOptions').open=true;
    (sight.watching()?$('liveMirror'):$('liveCrop')).scrollIntoView({block:'nearest'});
  };
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function split(text){return text.split(/\s*(?:→|->|\n|(?:,?\s+(?:and\s+)?(?:then|फिर|phir|తర్వాత|luego|ensuite)\s+))\s*/iu).map(t=>t.trim()).filter(Boolean);}
  // This only parses a complete user instruction. Never infer an action from
  // a partial transcript, the contents of a page, or a model answer.
  function clickLabel(text){
    const q=tidy(text).replace(/^(?:please|(?:can|could|would) you(?: please)?) /,'').replace(/,? please$/,'');
    if(split(q).length!==1)return '';
    const m=q.match(/^(?:go ahead and )?(?:click|tap|press|select) (?:on )?(?:the )?(.{1,72}?)(?: (?:button|link|tab|icon|option))?$/u)
      ||q.match(/^(.{1,72}?) (?:button |बटन |బటన్ )?(?:(?:par|pe|पर|पे|మీద|పై) )?(?:click|tap|क्लिक|टैप|క్లిక్|ట్యాప్) (?:karo|kijiye|करो|करें|कीजिए|చేయి|చేయండి)$/u);
    if(!m)return '';
    const original=m[1].trim();
    // Strip only a leading spoken description of a label. No fuzzy or
    // substring matching. Quoted labels cannot become a pointer reference.
    const label=original.replace(/^(?:this |that )?(?:button|tab|icon|link|option|one) (?:labelled|labeled|called|named|marked|that (?:says|reads)|with (?:the )?(?:label|text)|for) /,'')
      .replace(/^(?:"([^"]+)"|“([^”]+)”|'([^']+)'|‘([^’]+)’)$/u,'$1$2$3$4').trim();
    if(original!==label&&/^(?:that|it|that one|highlighted one|(?:number )?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty))$/.test(label))return '';
    return label;
  }
  const menus=new Map([['more','navMore'],['more tools','navMore'],['menu','navMore']]);
  function classify(raw){
    const label=clickLabel(raw);
    if(pages.has(label))return {kind:'page',arg:pages.get(label),point:true};
    if(menus.has(label))return {kind:'menu',arg:menus.get(label),point:true};
    const workflow=workflows.classify(raw);
    if(workflow?.kind==='navigate')return {kind:'page',arg:pages.get(tidy(workflow.arg))};
    if(workflow)return workflow;
    const q=tidy(workflows.normalize(raw)).replace(/^please /,'');
    const page=q.match(/^(?:open|show|visit|go to|switch to|abre|ouvre) (.+)$/)?.[1]||q.match(/^(.+) (?:खोलो|खोलें|kholo|తెరువు|ఓపెన్ చేయి)$/u)?.[1];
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
    const full=steps.flatMap(raw=>workflows.expand({raw,...classify(raw)}));
    return full.length>8?[{kind:'unknown',raw:'Use up to eight steps.'}]:full;
  }
  function inspect(text){
    const steps=compile(text);
    if(!steps.length)return false;
    if(steps.length===1)return !['unknown','question'].includes(steps[0].kind);
    return steps.some(s=>!['unknown','question'].includes(s.kind))||steps.every(s=>s.kind==='question');
  }
  let completed=[],revising=false;
  function resetPlan(retain=false){
    if(!retain){completed=[];revising=false;}
    window.CoreLiveInk.clearPoint();serial++;plan=null;mission.hidden=true;$('liveSteps').replaceChildren();progress.textContent='';
    panel.removeAttribute('data-planning');panel.dispatchEvent(new Event('liveplan'));
  }
  function draw(title){
    if(!plan)return;
    const {steps,index,state}=plan,done=index===steps.length;
    mission.hidden=false;panel.dataset.planning=state;progress.textContent=title;
    $('liveMeter').max=steps.length;$('liveMeter').value=index;
    $('liveShowResult').hidden=!(done&&steps.some(s=>workflows.usesBoard(s.kind))&&$('page-code').classList.contains('active'));
    const hint=$('livePlanHint');
    hint.textContent=state==='failed'?'Check what changed. Retry only the unfinished step, or edit it.':
      state==='paused'?'Your completed steps are saved for this plan.':
      state==='review'&&steps.some(s=>workflows.usesBoard(s.kind))?'Runs locally in Core Code. No publishing, sending or file access.':
      state==='done'&&steps.some(s=>s.kind==='apex')?'Share a screenshot and ask “Highlight Developer Console” for visual help.':'';
    hint.hidden=!hint.textContent;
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
    proceed.hidden=state==='running'||done||steps.some(s=>['unknown','blocked'].includes(s.kind));
    proceed.textContent=state==='failed'?'Retry':state==='paused'?'Resume':state==='review'?'Start plan':'Run next';
    pauseButton.hidden=state!=='running';edit.hidden=done;$('liveCancel').textContent=done?'Dismiss':'Cancel';
  }
  function review(text,correct=false){
    const prefix=revising?completed:correct&&plan?plan.steps.slice(0,plan.index):[];
    resetPlan();
    const next=compile(text);
    if(prefix.at(-1)?.kind==='page'&&prefix.at(-1).arg===next[0]?.arg&&next.length>1&&$('page-'+prefix.at(-1).arg)?.classList.contains('active'))next.shift();
    const steps=prefix.concat(next);
    if(!steps.length)return;
    if(steps.length>16){
      plan={steps:[{kind:'blocked',raw:'Start a new plan to keep the reviewed history under 16 steps.'}],index:0,state:'review'};
      draw('Plan too long');return;
    }
    plan={steps,index:prefix.length,state:'review'};
    for(const s of steps)if(s.kind==='unknown')s.result='Unsupported step. Edit it before starting.';
    draw(steps.some(s=>['unknown','blocked'].includes(s.kind))?'Plan needs an edit':'Review '+steps.length+(steps.length===1?' step':' steps'));
    if(!$('coreLiveDetails').hidden)mission.scrollIntoView({block:'nearest'});
  }
  function pause(){
    if(plan?.state!=='running')return;
    serial++;plan.state='paused';draw('Paused · review before resuming');
  }
  // A plan is bound to its current session generation and the policy the user
  // saw when authorizing the run. A change never silently authorizes work.
  function invalidatePolicy(){
    if(plan?.state!=='running')return;
    const step=plan.steps[plan.index];
    pause();
    if(step&&workflows.usesBoard(step.kind)){
      window.CoreBoard?.resetLive();step.job=null;
    }
  }
  const policyStamp=()=>JSON.stringify([$('liveReview').checked,$('liveRules').value]);
  function current(n){
    if(serial!==n||plan?.state!=='running'||!panel.open||document.hidden)return false;
    if(plan.policy!==policyStamp()){invalidatePolicy();return false;}
    return true;
  }
  async function pointAtNavigation(b,s,n){
    const drawer=$('navDrawer'),menu=$('morePanel'),inMenu=menu.contains(b);
    const allowed=()=>current(n)&&b.isConnected&&!b.disabled&&!blocked(s.arg)&&
      (s.kind==='menu'?b===$('navMore')&&!blocked('more'):b.dataset.page===s.arg)&&
      (inMenu?menu:drawer).contains(b);
    if(!allowed())return 'Navigation interrupted.';
    if(matchMedia('(max-width:760px)').matches){
      if(!drawer.classList.contains('drawer-open'))$('navOpen').click();
    }else if(document.body.classList.contains('compact-nav'))$('navExpand').click();
    // Wait for layout and the slide animation before selecting a point.
    await new Promise(requestAnimationFrame);
    await Promise.race([Promise.all(drawer.getAnimations().map(a=>a.finished.catch(()=>{}))),sleep(650)]);
    if(!allowed())return 'Navigation interrupted.';
    (inMenu?$('navMore'):b).scrollIntoView({block:'nearest',behavior:'instant'});
    await new Promise(requestAnimationFrame);
    if(!allowed())return 'Navigation interrupted.';
    if(inMenu&&menu.hidden)$('navMore').click();
    if(inMenu)b.scrollIntoView({block:'nearest',behavior:'instant'});
    await new Promise(requestAnimationFrame);
    const rect=()=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
    const box=rect(),[x,y,w,h]=box;
    const hit=(a,c)=>b.contains(document.elementFromPoint(a,c));
    const point=[.5,.15,.85].map(k=>[x+w*k,y+h/2]).find(([a,c])=>hit(a,c));
    if(!allowed()||!point||!w||!h)return 'The control is covered. Move the bar or close the menu and retry.';
    const cursor=document.createElement('div');
    cursor.setAttribute('aria-hidden','true');cursor.dataset.coreLiveArrow='';
    cursor.style.cssText='position:fixed;top:0;left:0;pointer-events:none;z-index:2147483647;width:23px;height:29px;background:#37f8c1;clip-path:polygon(0 0,98% 61%,57% 61%,82% 92%,60% 100%,36% 66%,5% 96%)';
    document.body.append(cursor);
    const stop=e=>{if(e.isTrusted&&(e.movementX||e.movementY))pause()};
    document.addEventListener('pointermove',stop,true);
    try{
      const move=cursor.animate([{transform:'translate('+innerWidth/2+'px,'+innerHeight*.75+'px)'},{transform:'translate('+point[0]+'px,'+point[1]+'px)'}],
        {duration:matchMedia('(prefers-reduced-motion: reduce)').matches?1:({slow:750,normal:420,fast:230})[settings().pace]||420,easing:'ease-out',fill:'forwards'});
      await move.finished.catch(()=>{});
      if(move.playState!=='finished'||!allowed()||rect().some((v,i)=>v!==box[i])||!hit(...point))return 'Click interrupted.';
    }finally{cursor.remove();document.removeEventListener('pointermove',stop,true)}
  }
  async function execute(s,n){
    const fail=text=>({ok:false,text});
    if(!current(n))return fail('Action interrupted.');
    if(workflows.usesBoard(s.kind)){
      if(blocked('code')||!$('page-code').classList.contains('active'))return fail('Open Core Code first and check your rules.');
      // Reattach to the same local result after takeover. Never duplicate a task.
      const result=await (s.job??=window.CoreBoard.runLive(s.kind,s.arg));
      if(!result?.ok)s.job=null;
      return result||fail('Core Code is unavailable.');
    }
    if(s.kind==='locate')return window.CoreLiveInk.point(s.arg);
    if(s.kind==='page'||s.kind==='menu'){
      if(blocked(s.arg)||s.kind==='menu'&&blocked('more'))return fail('Your personal rules block this page.');
      const b=s.kind==='menu'?$('navMore'):s.arg==='command'?$('liveBack'):
        document.querySelector('#navDrawer button[data-page="'+s.arg+'"],#morePanel button[data-page="'+s.arg+'"]');
      if(!b||b.disabled)return fail('Workspace unavailable.');
      if(s.point&&b!==$('liveBack')){
        const error=await pointAtNavigation(b,s,n);
        if(error||!current(n))return fail(error||'Click interrupted.');
      }
      if(!current(n)||!b.isConnected||b.disabled||blocked(s.arg)||s.kind==='menu'&&blocked('more'))return fail('Action interrupted or blocked.');
      if(s.kind==='menu'){
        if($('morePanel').hidden)b.click();
        return !$('morePanel').hidden?{ok:true,text:'More tools opened.'}:fail('Could not open More.');
      }
      b.click();await sleep(150);
      if(!current(n))return;
      if(rules().focus&&!plan.direct)field.focus({preventScroll:true});
      return $('page-'+s.arg)?.classList.contains('active')?{ok:true,text:'Workspace opened.'}:fail('Could not verify the active workspace.');
    }
    if(s.kind==='draft'){
      if(workflows.protectedText(s.arg))return fail('Remove sensitive information first.');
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
    if(!sight.watching()&&$('liveReaderBox').hidden)return fail('Select Follow screen or choose a screenshot, then retry.');
    if(!sight.watching()&&!await window.CoreReader.ready())return fail('Get the English text reader in Screen, then retry.');
    if(!current(n))return;
    if(!sight.watching())await desk.readStill();
    if(!current(n))return;
    if(s.kind==='layout')return sight.layout();
    if(s.kind==='read'||s.kind==='changes')return sight.describe(s.kind==='changes');
    if(s.kind==='debug'){
      if(!sight.current())return fail('The view changed. Ask again when it settles.');
      const {issue,clarify}=desk.screenIssues(sight.visibleLines().filter(l=>l.confidence>=65).map(l=>desk.mask(l.text)));
      return issue?{ok:true,text:issue.text}:fail(clarify||'No recognizable error in the visible text. Try a closer crop.');
    }
    if(!['wait','find','verify'].includes(s.kind))return fail('This action is unavailable.');
    const started=performance.now();
    do{
      if(!current(n))return;
      if(s.kind==='wait'&&!sight.watching())return fail('Watching stopped. Reconnect and retry.');
      const check=sight.find(s.arg,s.kind!=='find');
      if(check.ok){if(s.kind==='find'&&!plan.direct)openScreen();return check;}
      if(s.kind!=='wait')return check;
      await sleep(500);
    }while(performance.now()-started<45000);
    return fail('No clear, unique line matched in 45 seconds. Check the text before retrying.');
  }
  async function run(approved=false){
    if(!plan||!['review','confirm','paused','failed'].includes(plan.state)||plan.steps.some(s=>['unknown','blocked'].includes(s.kind))||!panel.open||document.hidden)return;
    const initial=plan.steps[plan.index];if(!initial)return;
    // Direct finalized commands can run only the originally permitted plan.
    // Resumes, retries, drafts and per-step review need a fresh trusted click.
    if(approved!==true&&(!plan.direct||plan.state!=='review'||rules().review||initial.manual||initial.kind==='draft'))return;
    const n=++serial;plan.policy=policyStamp();plan.state='running';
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
      if(rules().review||next.kind==='draft'||s.manual||next.manual){
        plan.state='confirm';draw('Review step '+(plan.index+1));return;
      }
      draw('Next · '+(plan.index+1)+' of '+plan.steps.length);
      await sleep(({slow:2400,normal:1100,fast:380})[settings().pace]);
    }
  }
  // Direct mode never interprets a model reply or screen content as a command.
  // Validate the whole plan before starting even its first step.
  const directKinds=new Set(['page','menu','scroll','locate','question','site','apex','revision','code','media',
    'draft','read','changes','debug','wait','find','verify','layout']);
  async function direct(text,correct=false,approvalEvent=null){
    if(!panel.open||document.hidden)return {text:'Return to CORE AI to run a workspace command.'};
    if(text!=null){
      review(text,correct);
      if(plan)plan.direct=true;
    }
    const job=plan;
    if(!job?.direct||['done','running'].includes(job.state))return;
    const unsupported=job.steps.slice(job.index).find(s=>!directKinds.has(s.kind)||
      (s.kind==='page'&&blocked(s.arg))||(s.kind==='menu'&&(blocked(s.arg)||blocked('more')))||(s.kind==='draft'&&workflows.protectedText(s.arg)));
    if(unsupported){
      const message=unsupported.kind==='unknown'?'Unsupported step. Try “Open Projects” or “Build a mobile shop”.':
        unsupported.kind==='page'?'Your Live rules block this workspace.':'Remove private details or external actions first.';
      resetPlan();return {text:message};
    }
    const next=job.steps[job.index];
    if(!next)return;
    if(text==null){if(approvalEvent?.isTrusted!==true||approvalEvent.currentTarget!==$('liveConfirm'))return;await run(true);}
    else if(!rules().review&&!next.manual&&next.kind!=='draft')await run(false);
    if(plan!==job)return;
    const step=job.steps[job.index];
    if(job.state==='done'){
      if(!$('liveShowResult').hidden)$('liveShowResult').click();
      return {ok:true,text:job.steps.at(-1).result};
    }
    if(!step)return;
    const retry=job.state==='failed',resume=job.state==='paused';
    return {review:true,action:retry?'Retry':resume?'Resume':'Approve',
      text:retry?step.result:(resume?'Paused. Continue with ':'Allow ')+step.raw.slice(0,180)+'?'};
  }
  $('liveShowResult').onclick=()=>{
    if(plan?.state!=='done'||!$('page-code').classList.contains('active'))return;
    if(!$('coreLiveDetails').hidden)$('coreLiveTaskToggle').click();
    const result=$('taskResults').querySelector('.task-output:not([hidden])');
    if(result){result.tabIndex=-1;result.focus({preventScroll:true});result.scrollIntoView({block:'start'});}
  };
  $('liveProceed').onclick=e=>{if(e.isTrusted&&!proceed.hidden&&!proceed.disabled)void run(true);};pauseButton.onclick=pause;$('liveCancel').onclick=()=>resetPlan();
  edit.onclick=()=>{
    if(!plan)return;
    completed=plan.steps.slice(0,plan.index);revising=completed.length>0;
    field.value=plan.steps.slice(plan.index).map(s=>workflows.usesBoard(s.kind)?s.arg:s.raw).join(' then ');
    field.dispatchEvent(new Event('input'));field.focus();field.select();
  };
  $('liveExample').onclick=()=>{
    field.value='Open Projects then open Core Code then calculate 17 plus 8';
    field.dispatchEvent(new Event('input'));$('coreLiveAdvanced').open=false;review(field.value);
  };
  field.addEventListener('input',()=>resetPlan(revising));
  $('liveQuickPlans').addEventListener('click',e=>{
    const example=workflows.examples[e.target.dataset.liveExample];
    if(!example)return;
    resetPlan();field.value=example;field.dispatchEvent(new Event('input'));review(example);
  });
  function reset(){
    window.CoreLiveInk.close();saving++;resetPlan();window.CoreBoard?.resetLive();save.checked=false;apply();$('livePersonal').open=false;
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
  window.addEventListener('blur',()=>{
    // The two isolated and invisible site test frames exercise the cart dialog.
    // A real user-facing preview or focus leaving this document still pauses Live.
    if(document.hasFocus()&&document.activeElement?.matches('iframe.site-test[aria-hidden=true]')&&
       ['site','revision'].includes(plan?.steps[plan.index]?.kind))return;
    pause();
  });
  window.CoreLiveGuide=Object.freeze({reset,load,resetPlan,review,direct,pause,inspect,clickLabel,localClick:l=>pages.has(l)||menus.has(l),rules,blocked,active:()=>!!plan});
})();
