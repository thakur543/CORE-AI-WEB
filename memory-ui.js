// Render personal values as text only. Neither browser storage nor file imports provide executable content.
(() => {
  'use strict';
  const P=window.CoreProfile, E=window.LessonEngine;
  const $=s=>document.querySelector(s);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const box=()=>$('#page-memory');
  let tab='facts', search='', timer;
  const empty={
    facts:['Save useful details','Try “Remember my editor is VS Code” in chat. Next time ask “What is my editor?”'],
    lessons:['Teach an answer','Give a question, a checked answer and optional alternative wordings. CORE can recall it in a new thread.'],
    turns:['Your chat history','Unlock a profile and enable Save chats to keep future regular conversations. Ask “Search my chats for Python” to find them.']
  };
  const size=n=>n>1048576?(n/1048576).toFixed(2)+' MB':n>1024?(n/1024).toFixed(1)+' KB':n+' bytes';
  const label=state=>state.profile?'Private · '+state.profile:'Temporary memory';
  const expiry=(value=0)=>'<label>Keep for<select id="learnDays">'+(value?'<option value="keep">Until '+esc(new Date(value).toLocaleDateString())+'</option>':'')+'<option value="0">Until I delete it</option><option value="1">One day</option><option value="7">One week</option><option value="30">30 days</option><option value="90">90 days</option></select></label>';
  function until(previous){
    const v=$('#learnDays').value;
    return v==='keep'?previous:(+v?Date.now()+Number(v)*86400000:0);
  }
  function note(message){
    const el=$('#toast');el.textContent=message;el.classList.add('show');
    clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),5400);
  }
  function download(name,object){
    const url=URL.createObjectURL(new Blob([JSON.stringify(object,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
  }
  function modal(title,html,submit,fn){
    const d=$('#learnDialog');
    if(d.open)d.close();
    d.innerHTML='<form id="learnForm" autocomplete="off"><div class="learn-title"><h2>'+esc(title)+'</h2><button type="button" data-close aria-label="Close">×</button></div>'+
      html+'<p role="alert" id="learnError"></p><div class="learn-controls"><button type="button" data-close>Cancel</button><button class="primary-button" type="submit">'+esc(submit)+'</button></div></form>';
    const form=$('#learnForm');
    for(const b of d.querySelectorAll('[data-close]'))b.onclick=()=>{d.close();d.replaceChildren();};
    form.onsubmit=async e=>{
      e.preventDefault();
      const button=form.querySelector('[type=submit]');button.disabled=true;
      try{
        await fn();
        if(d.open&&form===$('#learnForm')){d.close();d.replaceChildren();}
      } catch(err){
        if(form===$('#learnForm')){$('#learnError').textContent=err.message;button.disabled=false;}
        else note(err.message);
      }
    };
    d.showModal();
  }
  async function loadFile(el,limit) {
    const f=el.files[0];
    if(!f||f.size>limit)throw Error('Select a valid JSON file up to '+size(limit)+'.');
    try{return JSON.parse(await f.text());}catch{throw Error('This file is not valid JSON.');}
  }
  function profile(action){
    const state=P.view(),create=action==='create',restore=action==='restore';
    const heading=create?'Create a private profile':restore?'Restore a profile':'Unlock your profile';
    modal(heading,'<p>'+(create?'New chats save automatically in this browser. You can pause saving. Pick a private name and a unique passphrase of at least 12 characters. There is no password reset.':
      restore?'Choose your encrypted backup and enter its original name and passphrase. Existing profiles will not be overwritten.':'Your profile stays on this browser. It locks after 15 minutes without activity.')+'</p>'+
      (restore?'<label>Encrypted backup<input id="vaultFile" type="file" accept=".json" required></label>':'')+
      '<label>Profile name<input id="vaultName" required maxlength="50" placeholder="Choose a nickname" autocapitalize="off" spellcheck="false"></label>'+
      '<label>Passphrase<input id="vaultPass" type="password" required maxlength="512" autocomplete="off"></label>'+
      (create?'<label>Confirm passphrase<input id="vaultAgain" type="password" required autocomplete="new-password"></label>':'')+
      '<p>Opening a profile clears the temporary workspace in this tab. Your profile name is used to find the encrypted file. Remember both details.</p>',
      heading,async()=>{
        const name=$('#vaultName').value,pw=$('#vaultPass').value;
        if(create&&pw!==$('#vaultAgain').value)throw Error('The passphrases differ.');
        const backup=restore?await loadFile($('#vaultFile'),64*1024*1024):null;
        if((state.facts.length||state.lessons.length||state.turns.length)&&!confirm('Opening a private profile clears the guest chats and memory in this tab. Continue?'))return;
        if(!confirm('Allow CORE AI to use encrypted storage in this browser for your private profile?'))throw Error('Storage permission declined.');
        const owner=P.current();
        try{await navigator.storage?.persist?.();}catch{}
        if(owner!==P.current()||!$('#learnDialog').open)return;
        await P.open(name,pw,action,backup);
        note('Private profile ready. Memory and chat history have separate controls.');
      });
  }
  function editFact(row={}){
    modal(row.id?'Edit saved fact':'Remember a fact',
      '<label>Label<input id="factName" required maxlength="48" '+(row.id?'readonly':'')+' placeholder="Project" value="'+esc(row.label)+'"></label>'+
      '<label>Value<input id="factValue" required maxlength="240" placeholder="CORE AI" value="'+esc(row.value)+'"></label>'+expiry(row.expires)+
      '<p>Keep credentials and sensitive identifiers out of memory.</p>','Save fact',async()=>{
        const name=E.factKey($('#factName').value),value=$('#factValue').value;
        if(!row.id&&P.view().facts.some(f=>f.label===name)&&!confirm('Replace the existing fact for this label?'))return;
        await P.fact(name,value,until(row.expires));tab='facts';note('Saved · '+label(P.view()));renderIfOpen();
      });
  }
  function editLesson(row={},source='Reviewed here'){
    const imported=source==='Imported';
    modal(imported?'Review an imported lesson':row.id?'Correct an answer':'Teach CORE an answer',
      '<p>'+(imported?'Read everything before accepting. This content came from someone else. Check its accuracy and permission to reuse it.':'Review the question and correct the answer first. Only what you approve here becomes a lesson.')+'</p>'+
      '<label>Question<textarea id="learnQuestion" rows="2" required maxlength="400" placeholder="What does our build command do?">'+esc(row.question)+'</textarea></label>'+
      '<label>Correct answer<textarea id="learnAnswer" rows="5" required maxlength="2400" placeholder="Write the answer you want CORE to remember.">'+esc(row.answer)+'</textarea></label>'+
      '<label>Other ways to ask · optional<textarea id="learnAliases" rows="2" maxlength="2406" placeholder="One per line, up to six">'+esc((row.aliases||[]).join('\n'))+'</textarea></label>'+
      expiry(row.expires)+'<p>Saved in '+esc(label(P.view()))+'. It stays on this device unless you export it.</p>'+
      (imported?'<label class="learn-check"><input type="checkbox" required>I reviewed this lesson and trust its source.</label>':''),
      imported?'Approve lesson':'Save answer',async()=>{
        const fields=E.lesson($('#learnQuestion').value,$('#learnAnswer').value,$('#learnAliases').value.split('\n').map(t=>t.trim()).filter(Boolean));
        if(imported)E.shareable(fields);
        await P.teach(fields,row.id,source,until(row.expires));
        tab='lessons';note('Answer learned · '+label(P.view()));renderIfOpen();
      });
  }
  function share(row){
    const pack=E.exchange(row);
    modal('Export one lesson','<p>This file is readable by anyone you send it to. It contains only the question, approved answer, alternative wordings and permission fields. No upload takes place.</p><pre>'+
      esc([pack.question,...pack.aliases,pack.answer].join('\n\n'))+'</pre><label class="learn-check"><input type="checkbox" required>I have permission to share this content for reuse and local training. I removed personal or confidential details.</label>',
      'Download lesson',async()=>download('CORE-AI-lesson.json',pack));
  }
  function controls(action,text,highlight=false,extra=''){
    return '<button type="button" data-learn="'+action+'"'+(highlight?' class="primary-button"':'')+extra+'>'+esc(text)+'</button>';
  }
  function flag(name,title,help,value,disabled=false){
    return '<label class="learn-flag"><span><strong>'+title+'</strong><small>'+help+'</small></span><input type="checkbox" data-setting="'+name+'"'+(value?' checked':'')+(disabled?' disabled':'')+'></label>';
  }
  function render(){
    const s=P.view(),n=s.facts.length+s.lessons.length,learned=new E.Classifier(s.lessons);
    const bytes=items=>utf.encode(JSON.stringify(items)).length;
    const profileButtons=s.profile?controls('backup','Back up')+controls('lock','Log out',true):
      (window.CoreAccounts?.firebaseEnabled?controls('account','Sign in',true):
      controls('restore','Restore profile')+controls('unlock','Profile name')+
      (window.CoreAccountUI?controls('account','Sign in',true):controls('create','Create profile',true)));
    box().innerHTML='<div class="content-page wm-page learn-page"><div class="wm-head page-intro"><div><div class="eyebrow">ON THIS DEVICE</div><h1>Knowledge <em>&amp; Memory</em></h1></div><div class="learn-controls">'+profileButtons+'</div></div>'+
      '<section class="learn-summary"><div><span class="learn-state">'+esc(label(s))+'</span><h2>'+n+' saved '+(n===1?'item':'items')+'</h2><p>'+(s.profile?'Your facts and answers are encrypted at rest. '+(s.persistent?'This trusted browser keeps you signed in until you log out.':'Inactive profiles lock after 15 minutes.')+'':'Memory lasts until this tab closes or reloads. Create a profile to keep it across visits.')+'</p></div>'+
      '<div class="learn-metrics"><div><b>'+s.lessons.length+'</b>Answers</div><div><b>'+learned.docs.length+'</b>Wordings</div><div><b>'+new Set(s.turns.map(t=>t.threadId)).size+'</b>Chats</div></div></section>'+
      '<div class="learn-layout"><div><nav class="learn-tabs" aria-label="Memory types">'+[['facts','Facts'],['lessons','Answers'],['turns','Chat history']].map(([id,text])=>controls('tab',text,false,' data-group="'+id+'" aria-pressed="'+(tab===id)+'"')).join('')+'</nav>'+
      '<div class="learn-filter"><input id="learnSearch" type="search" aria-label="Search memory" placeholder="Search this list" value="'+esc(search)+'">'+
      (tab==='turns'?'':controls('new',tab==='facts'?'+ Add fact':'+ Add answer',true))+'</div>'+
      '<div id="learnList"></div></div><aside><section class="learn-side"><h3>Learning controls</h3>'+
      flag('recall','Use memory','Recall facts and approved corrections.',s.settings.recall)+
      flag('auto','Learn from chats','Save simple facts. Use an explicit preference, a helpful rating or two consistent chats for a website theme or coding language. Applies only here.',s.settings.auto,!s.settings.recall)+
      flag('history','Save chats','Keep conversations encrypted in this browser, including image requests and web results. Files, private tools and sensitive details are excluded. No automatic training.',s.settings.history,!s.profile)+
      '<p>Try “Remember my project is CORE AI” and ask “What is my project?” in a new thread. Use Feedback below a reply to save a correction.</p></section>'+
      '<section class="learn-side"><h3>Dataset learning</h3><p id="datasetSummary">'+esc(window.CoreDatasetUI?.status()||'Local dataset knowledge')+'</p><p>Train the existing 2.21B model adapter using a private training companion and permitted JSON or JSONL dataset. Optional local reference mode does not change model weights.</p>'+controls('dataset','Train dataset',true)+'</section>'+
      '<section class="learn-side"><h3>Lesson exchange</h3><p>Review one shared lesson at a time. Use Export on a general answer to share it yourself. Facts and chats stay private.</p>'+
      controls('import','Review lesson file')+'<input type="file" id="learnFile" accept=".json" hidden></section>'+
      '<section class="learn-side"><h3>Local storage</h3><p>'+size(bytes(s))+' before encryption. Facts and answers use '+size(bytes([s.facts,s.lessons]))+'. Chats use '+size(bytes(s.turns))+'.</p><small id="learnQuota"></small><p>Browser storage can be cleared or evicted. Back up your profile regularly. Local and hosted pages have separate storage.</p>'+
      (s.profile?'<div class="learn-controls">'+controls('erase','Delete profile')+'</div>':controls('erase','Clear temporary memory'))+
      '<p>Earlier 0.9.6 history stays on this origin in its previous unencrypted database. It is excluded from profile search and import. Profiles protect new facts, lessons and chat history. Projects, agents and plugins are separate. Use separate browser accounts on a shared device.</p></section></aside></div></div>';
    list();
    const quota=$('#learnQuota');
    if(quota && navigator.storage?.estimate)navigator.storage.estimate().then(({usage,quota:limit})=>{
      if(limit && Number.isFinite(usage))quota.textContent='Estimated space left for this site · '+size(Math.max(0,limit-usage));
    }).catch(()=>{});
  }
  const utf=new TextEncoder();
  function list(){
    const s=P.view(), rows=s[tab].slice().sort((a,b)=>(b.updated||Date.parse(b.time))-(a.updated||Date.parse(a.time)));
    const out=$('#learnList');if(!out)return;
    const results=rows.filter(r=>[r.label,r.value,r.question,r.answer,r.user,r.assistant,...(r.aliases||[])].join(' ').toLowerCase().includes(search.toLowerCase()));
    out.innerHTML=(results.length?'<div class="learn-listhead"><span>'+results.length+' shown</span>'+controls('clear','Clear list')+'</div>':'')+
      results.map(r=>{
        const title=r.label||r.question||r.user, value=r.value||r.answer||r.assistant;
        const desc=tab==='facts'?r.category:tab==='lessons'?r.source+' · '+(1+r.aliases.length)+' wording(s)':new Date(r.time).toLocaleDateString();
        return '<article class="learn-item" data-id="'+esc(r.id)+'"><small>'+esc(desc)+(r.expires?' · Expires '+esc(new Date(r.expires).toLocaleDateString()):'')+'</small><h3>'+esc(title)+'</h3><p>'+esc(value)+'</p><div class="learn-controls">'+
          (tab==='turns'?controls('teach','Teach from chat'):controls('edit','Edit'))+
          (tab==='lessons'?controls('share','Export'):'')+controls('delete','Delete')+'</div></article>';
      }).join('')||'<div class="learn-empty"><h3>'+esc(search?'No matches':empty[tab][0])+'</h3><p>'+esc(search?'Try another search.':empty[tab][1])+'</p></div>';
  }
  function renderIfOpen(){if(box()?.classList.contains('active'))render();}
  function refresh(){
    const state=P.view();
    const b=$('#learnStatus');
    if(b)b.textContent=state.profile?(state.persistent?'Signed in · local':state.settings.history?'Saved locally':'Saving off'):'This tab only';
    const lock=$('#lockQuick');
    if(lock){
      lock.hidden=false;
      lock.title=state.profile?'Log out':'End guest session';
      lock.setAttribute('aria-label',lock.title);
      $('#exitCaption').textContent=state.profile?'Log out':'End guest';
      $('#settingsLogout').textContent=lock.title;
      $('#sessionHeading').textContent=state.profile?'Signed in · '+state.profile:'Guest session';
      $('#sessionDescription').textContent=state.profile?
        (state.persistent?'Log out on this browser, including other open tabs. Saved chats stay encrypted.':'Log out of this tab. Saved chats remain encrypted on this device.'):
        'Leaving clears temporary chats and drafts from this tab.';
    }
  }
  function attach(el,q,text,reply,canTeach=true,traceText=''){
    const bar=document.createElement('div');bar.className='learn-inline';
    const btn=(caption,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=caption;b.onclick=fn;bar.append(b);};
    if(reply){
      const trace=document.createElement('span');trace.textContent=reply.source;bar.append(trace);
      if(reply.suggest)btn('Save fact',()=>editFact(reply.suggest));

    }else if(canTeach){
      if(traceText){const trace=document.createElement('span');trace.textContent=traceText;bar.append(trace);}

    }
    if(bar.children.length)el.append(bar);
  }
  function feedback(question,ticket,canLearn,btn){
    const state=P.view(),g=state.generation;
    const stored=ticket&&state.turns.find(t=>t.id===ticket.id);
    const lesson=canLearn&&state.settings.recall&&question.length<=400&&!E.intent(question)&&!E.secret.test(question);
    const existing=lesson&&state.lessons.find(row=>E.key(row.question)===E.key(question));
    modal('Feedback on this reply',
      '<p>Feedback stays '+(state.profile?'in your private profile.':'in this temporary tab.')+'</p>'+
      '<div class="reply-rating"><label><input type="radio" name="vote" value="helpful" '+(stored?.feedback==='helpful'?'checked':'')+' required> Helpful</label>'+
      '<label><input type="radio" name="vote" value="poor" '+(stored?.feedback==='poor'?'checked':'')+'> Needs work</label></div>'+
      (lesson?'<label>Correction (optional)<textarea id="replyFix" maxlength="2400" rows="4" placeholder="Write the answer you expect"></textarea></label><p>Adding a correction teaches this profile the answer for similar questions. Edit or delete it in Knowledge &amp; Memory.</p>':'')+
      (stored?'':'<p>This reply is outside chat history. The rating lasts until you leave this conversation.</p>'),
      'Save feedback',async()=>{
        const vote=$('#learnForm input[name=vote]:checked')?.value;
        const text=$('#replyFix')?.value.trim();
        if(g!==P.current())return;
        if(lesson&&text)await P.teach({question,answer:text,aliases:existing?.aliases||[]},existing?.id||'','Chat feedback');
        if(g!==P.current())return;
        if(stored)await P.rate(ticket,vote);
        if(g===P.current()){btn.classList.add('rated');btn.title=vote==='helpful'?'Helpful':'Needs work';note(text?'Correction saved in your answers.':stored?'Feedback saved.':'Feedback marked for this conversation.');renderIfOpen();}
      });
  }
  function actions(el,{question,text,ticket,retry,valid,canLearn=true}){
    if(!el?.parentElement||!document.createElementNS||el.parentElement.querySelector('.reply-actions'))return;
    const bar=document.createElement('div');bar.className='reply-actions';
    el.parentElement.append(bar);
    const add=(name,path,fn)=>{
      const btn=document.createElement('button');btn.type='button';btn.title=name;btn.setAttribute('aria-label',name);
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
      const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d',path);svg.append(line);btn.append(svg);
      btn.onclick=async()=>{
        if(!valid())return;
        try{await fn(btn);}catch(err){if(valid()&&err.name!=='AbortError')note('Could not '+name.toLowerCase()+'. Check browser permissions.');}
      };
      bar.append(btn);
    };
    const body=()=>text||el.dataset.spoken||el.innerText.trim();
    const copy=async()=>{await navigator.clipboard.writeText(body());if(valid())note('Reply copied.');};
    add('Copy','M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM4 16a2 2 0 0 1-1-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2',copy);
    add('Share','M12 15V3m-5 5 5-5 5 5M4 13v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6',async()=>{
      const content=body();
      if(navigator.share)await navigator.share({title:'CORE AI',text:content});
      else modal('Share this reply','<p>Copy the reply below and choose where to share it. Your other messages stay private.</p><textarea readonly rows="7">'+esc(content)+'</textarea>','Copy to share',copy);
    });
    add('Feedback','M8 11V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2v4l-4-4H9M4 9H3v12l4-4h2M12 8h5m-5 4h3',btn=>feedback(question,ticket,canLearn,btn));
    add('Regenerate','M4 10a8 8 0 0 1 14-4l2 3m0-6v6h-6M20 14a8 8 0 0 1-14 4l-2-3m0 6v-6h6',retry);
  }
  const panel=box();
  panel.addEventListener('input',e=>{if(e.target.id==='learnSearch'){search=e.target.value;list();}});
  panel.addEventListener('change',async e=>{
    try{
      if(e.target.dataset.setting){
        const generation=P.current();
        await P.configure(e.target.dataset.setting,e.target.checked);
        if(generation===P.current()){
          // Preserve the live native switch and its spring animation instead
          // of destroying/replacing every memory control after a preference.
          const current=P.view();
          for(const input of panel.querySelectorAll('input[data-setting]')){
            const name=input.dataset.setting;
            input.checked=!!current.settings[name];
            input.disabled=name==='auto'?!current.settings.recall:name==='history'?!current.profile:false;
          }
        }
      }else if(e.target.id==='learnFile'&&e.target.files.length){
        const generation=P.current();
        const row=E.inspect(await loadFile(e.target,32000));e.target.value='';
        if(generation===P.current())editLesson(row,'Imported');
      }
    }catch(err){render();note(err.message);}
  });
  panel.addEventListener('click',async e=>{
    const b=e.target.closest('button[data-learn]');if(!b)return;
    const action=b.dataset.learn, id=b.closest('[data-id]')?.dataset.id;
    const s=P.view(),row=s[tab].find(x=>x.id===id);
    try{
      if(action==='tab'){tab=b.dataset.group;search='';render();}
      if(['create','unlock','restore'].includes(action))profile(action);
      if(action==='account')window.CoreAccountUI?.open();
      if(action==='lock')await leaveSession();
      if(action==='backup')download('CORE-AI-encrypted-backup.json',await P.backup());
      if(action==='import')$('#learnFile').click();
      if(action==='dataset')window.CoreDatasetUI?.open();
      if(action==='new'||action==='edit')tab==='facts'?editFact(row):editLesson(row);
      if(action==='teach')editLesson({question:row.user,answer:row.assistant});
      if(action==='share')share(row);
      if(action==='delete'&&row&&confirm('Remove this entry? Other history, facts and backups are separate.')){await P.remove(tab,id);render();}
      if(action==='clear'&&confirm('Clear ALL entries in this list, including hidden search results? Backups and other lists are unaffected.')){await P.remove(tab);render();}
      if(action==='erase'&&confirm('Remove this entire '+(s.profile?'encrypted profile':'temporary memory')+' and its local history? Backups are separate. This cannot be undone.'))await P.erase();
    }catch(err){note(err.message);}
  });
  async function leaveSession(){
    const state=P.view();
    if(!state.profile&&!confirm('End this guest session? Chats, temporary memory and drafts in this tab will be cleared.'))return;
    // RAM locks synchronously; durable access is revoked in IndexedDB and all tabs.
    // No encrypted record is erased. A failed revocation must be visible.
    try{await P.logout();}catch(err){note(err.message);alert(err.message);}
  }
  $('#lockQuick').addEventListener('click',leaveSession);
  $('#settingsLogout').addEventListener('click',leaveSession);
  $('#learnDialog').addEventListener('cancel',()=>$('#learnDialog').replaceChildren());
  window.addEventListener('coreprofile',e=>{
    if(e.detail.reset){
      clearTimeout(timer);$('#toast').textContent='';$('#toast').classList.remove('show');
      tab='facts';search='';
      const dialog=$('#learnDialog');if(dialog.open)dialog.close();dialog.replaceChildren();
      box().replaceChildren();renderIfOpen();
    }
    refresh();
  });
  window.addEventListener('coredataset',()=>{const n=$('#datasetSummary');if(n)n.textContent=window.CoreDatasetUI.status();});
  window.CoreMemoryUI=Object.freeze({render,attach,actions,refresh,note,profile});
  refresh();
})();
