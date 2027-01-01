// Run requested tasks in this tab. Never execute arbitrary project source.
(() => {
  'use strict';
  const $=id=>document.querySelector('#'+id);
  const make=(tag,value='',cls='')=>{const el=document.createElement(tag);el.textContent=value;el.className=cls;return el;};
  function btn(label,fn){
    const button=make('button',label,'quiet-button');button.type='button';button.onclick=fn;return button;
  }
  function audit(source,name){
    const lines=source.split(/\r?\n/),findings=[];
    const rules=[
      [/^\s*(<<<<<<< |=======\s*$|>>>>>>> )/,'Unresolved merge marker'],
      [/\b(?:eval|exec)\s*\(/,'Check dynamic execution and its input'],
      [/\.(?:innerHTML|outerHTML)\s*=/,'Check markup for untrusted content'],
      [/\b(?:TODO|FIXME)\b/,'Unfinished task'],
      [/\b(?:api[_-]?key|password|secret)\s*[:=]\s*["'][^"']{4}/i,'Possible credential in source'],
      [/\b(?:except:|catch\s*\([^)]*\)\s*\{\s*\})/,'Check error handling'],
      [/[ \t]+$/,'Trailing whitespace']
    ];
    for(const [i,row] of lines.entries()){
      for(const [pattern,msg] of rules)if(pattern.test(row))findings.push('Line '+(i+1)+' · '+msg);
      if(findings.length>=40)break;
    }
    if(/\.json$/i.test(name))try{JSON.parse(source);}catch{findings.unshift('Invalid JSON. Check delimiters and quoting.');}
    return name+' · '+lines.length+' lines\n'+(findings.join('\n')||'No issues found by these checks.')+'\nStatic checks only. No code was run.';
  }
  let liveRun,liveReset;
  function init(toast){
    const input=$('taskInput'),list=$('taskList'),stage=$('taskResults'),tasks=[];
    const sites=window.CoreSites.session();
    let busy=false,generation=0,active=null,prior=null,example='',liveSite=null;
    const liveMedia=new Set();
    const valid=task=>task.generation===generation&&tasks.includes(task)&&!task.cancelled;
    function select(task){
      active=task;
      for(const t of tasks){t.result.hidden=t!==task;t.link.setAttribute('aria-pressed',String(t===task));}
      $('taskEmpty').hidden=!!task;
      $('taskLabel').textContent=task?task.status:'Ready';
    }
    function update(t,state){
      t.status=state;t.state.textContent=state;
      if(t===active)$('taskLabel').textContent=state;
      if(!t.live||['Queued','Working','Validating'].includes(state))return;
      const proof=t.result.querySelector('.site-success')?.textContent;
      const apex=[...t.result.querySelectorAll('code')].some(c=>/@IsTest/i.test(c.textContent));
      const ok=state==='Ready'&&(!t.site||!!proof)&&
        (t.live.kind!=='apex'||apex)&&(t.live.kind!=='media'||!!t.result.querySelector('input[type=file]'));
      if(ok&&t.site&&t.live.session===liveEpoch)liveSite=t.site;
      t.live.resolve({ok,text:!ok?'Check the Core Code result before retrying.':
        proof?proof+'. Review the preview in Core Code. Nothing published.':
        apex?'Class and tests prepared. Compile and run them in a Salesforce sandbox.':
        t.live.kind==='media'?'Editor ready. Choose a file in Core Code, check the preview and export when ready.':
        'Result available in Core Code. Check it before use.'});
    }
    function result(task,source,name){
      const pre=make('pre'),code=make('code',source);
      pre.append(code);
      const actions=make('div','','answer-actions');
      actions.append(btn('Copy',async()=>{try{await navigator.clipboard.writeText(source);toast('Copied.');}catch{toast('Select the source and copy it manually.');}}),
        btn('Download '+name,()=>{
          const url=URL.createObjectURL(new Blob([source],{type:'text/plain'}));
          const link=make('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),8000);
        }));
      task.result.append(actions,pre);
    }
    async function run(t){
      const el=t.result;
      el.replaceChildren(make('p','Interpreting your request…'));
      if(t.file){
        el.replaceChildren(make('pre',audit(t.file.source,t.file.name)));t.file=null;return 'Reviewed';
      }
      if(t.live?.kind==='media'){
        const plan=window.CoreMedia.parse(t.prompt,/\b(?:video|clip)\b/i.test(t.prompt)?'video':'image');
        const dispose=window.CoreMedia.open(el,plan,()=>valid(t));
        liveMedia.add(()=>{dispose();el.replaceChildren(make('p','Local media cleared when Live stopped.'));update(t,'Closed');});
        return 'Ready';
      }
      const {question:q,intent}=await window.CoreLanguages.prepare(t.prompt);
      if(!valid(t))return;
      const site=t.site||sites.request(q,intent);
      if(site){
        update(t,'Validating');
        await sites.create(el,site,toast,()=>valid(t),next=>{
          if(liveSite===t.site)liveSite=next;
          t.site=next;
        });
        if(t.live&&valid(t)&&el.querySelector('.site-card'))window.CoreLiveWorkflows.storefront(el);
        return el.classList.contains('error')?'Check failed':'Ready';
      }
      let answer=(t.live?.kind==='apex'&&window.CoreApex.reply(q))||window.CoreCompose.reply(q,prior)||window.CoreApex.reply(q,prior)||window.CoreCodeExtras.solve(q,example);
      if(!answer)answer=await window.BrowserLM.ask({question:q,mode:'code',history:tasks.slice(0,tasks.indexOf(t)).slice(-3).filter(x=>x.status==='Ready'&&!x.review).map(x=>x.prompt)});
      if(!valid(t))return;
      prior=answer.context||null;example=answer.example||'';
      el.replaceChildren();
      if(answer.language)result(t,answer.text,({javascript:'solution.js',python:'solution.py',java:'Solution.java',apex:'Solution.cls'})[answer.language.toLowerCase()]||'solution.txt');
      else el.append(make('p',answer.text));
      if(answer.code)result(t,answer.code,'example.txt');
      for(const part of answer.parts||[]){
        if(part.title)el.append(make('h3',part.title));
        if(part.body)el.append(make('p',part.body));
        if(part.code)result(t,part.code,part.name||'example.txt');
      }
      return /clarification|needs more information/i.test(answer.mode)?'Needs input':'Ready';
    }
    async function next(){
      if(busy)return;
      const t=tasks.find(t=>t.status==='Queued');
      if(!t)return;
      busy=true;update(t,'Working');
      const buddy=window.CoreBuddy?.begin('code',t.file?'files':t.live?.kind==='media'?'image':'code');let buddyOutcome='done';
      try{const state=await run(t);if(valid(t))update(t,state);if(state==='Check failed')buddyOutcome='error';}
      catch{buddyOutcome='error';if(valid(t)){t.result.textContent='Could not complete this request. Try a smaller task or check the browser runtime.';update(t,'Check failed');}}
      finally{window.CoreBuddy?.end(buddy,valid(t)?buddyOutcome:'cancelled');if(t.generation===generation){busy=false;next();}}
    }
    function add(prompt,file=null,restored=false,site=null,live=null){
      if(!prompt.trim()||prompt.length>4000||tasks.length>=20){toast('Use a task of 1–4,000 characters. This board holds up to 20 tasks.');return;}
      if(window.LessonEngine.secret.test(prompt)){toast('Remove credentials or private identifiers first.');return;}
      const t={prompt,file,site,live,review:!!file,generation,state:make('small'),result:make('div','','task-output message assistant')};
      t.link=btn('',()=>select(t));t.link.append(t.state,make('span',prompt));
      list.prepend(t.link);stage.append(t.result);
      tasks.push(t);select(t);update(t,restored?'Paused':'Queued');
      if(restored)t.result.append(make('p','Imported brief. Press Run to create a new result.'),btn('Run',()=>{update(t,'Queued');t.result.replaceChildren();next();}));
      else next();
      return true;
    }
    let liveEpoch=0;
    liveReset=()=>{
      liveEpoch++;liveSite=null;
      for(const t of tasks){
        if(!t.live||!['Queued','Working','Validating'].includes(t.status))continue;
        t.cancelled=true;
        t.result.replaceChildren(make('p','Live stopped. Unfinished result discarded.'));
        update(t,'Cancelled');
      }
      for(const close of liveMedia)close();
      liveMedia.clear();
    };
    liveRun=(kind,prompt)=>new Promise(resolve=>{
      const fail=text=>resolve({ok:false,text});
      if(busy||tasks.some(t=>t.status==='Queued'))return fail('Wait for the current Core Code task to finish, then retry.');
      if(!window.CoreLiveWorkflows?.usesBoard(kind)||window.CoreLiveWorkflows.protectedText(prompt))return fail('Check the task and remove sensitive details.');
      if(kind==='revision'&&!liveSite)return fail('Create a site with Live in this session first.');
      let site=null;
      if(kind==='site'||kind==='revision'){
        site=window.SitePlan.parse(prompt,kind==='revision'?liveSite:null);
        if(!site)return fail('Describe the website or the change more precisely.');
      }
      if(!add(prompt,null,false,site,{kind,resolve,session:liveEpoch}))fail('Check the brief or free a task slot in Core Code.');
    });
    $('taskRun').onclick=()=>{if(add(input.value.trim()))input.value='';};
    input.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')$('taskRun').click();};
    $('taskAudit').onclick=()=>{
      const editor=$('codeEditor');
      if(editor.disabled||!editor.value.trim()){toast('Open a text file in the editor first.');return;}
      const name=$('codeFileTitle').textContent;
      add('Review · '+name,{name,source:editor.value});
    };
    $('taskExport').onclick=()=>{
      const prompts=tasks.filter(t=>!t.review&&!t.site).map(t=>t.prompt);
      if(!prompts.length){toast('Only typed briefs can be exported. Use Download HTML to keep an imported site.');return;}
      const url=URL.createObjectURL(new Blob([JSON.stringify({format:'core-code/1',prompts},null,2)],{type:'application/json'}));
      const link=make('a');link.href=url;link.download='core-code-tasks.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),8000);
    };
    $('taskImport').onchange=async e=>{
      const file=e.target.files?.[0],id=generation;e.target.value='';
      if(!file||file.size>350000){toast('Choose an exported task file under 350 KB.');return;}
      try{
        const obj=JSON.parse(await file.text());
        if(id!==generation)return;
        if(obj.format!=='core-code/1'||!Array.isArray(obj.prompts)||obj.prompts.length+tasks.length>20||!obj.prompts.every(p=>typeof p==='string'&&p.trim()&&p.length<=4000&&!window.LessonEngine.secret.test(p)))throw Error();
        for(const p of obj.prompts)add(p,null,true);
      }catch{toast('Could not import these tasks. Check the export and available space.');}
    };
    function reset(){
      for(const t of tasks)t.live?.resolve({ok:false,text:'The board was reset.'});
      liveReset();generation++;sites.reset();busy=false;prior=null;example='';tasks.length=0;
      list.replaceChildren();stage.replaceChildren();input.value='';select(null);
    }
    $('taskClear').onclick=()=>{if(!tasks.length||window.confirm('Clear these tasks and their generated results?'))reset();};
    window.addEventListener('coreprofile',e=>{if(e.detail.reset)reset();});
    return {openSite(plan){
      if(add(plan.name+' · from chat · v'+plan.revision,null,false,plan)){
        input.placeholder='Describe your next change…';input.focus({preventScroll:true});
      }
    }};
  }
  window.CoreBoard=Object.freeze({init,audit,runLive:(...args)=>liveRun?.(...args),resetLive:()=>liveReset?.()});
})();
