// A visible, opt-in second view of this session. No extra window or media on load.
(() => {
  'use strict';
  const el=id=>document.getElementById(id);
  const dialog=el('coreLiveDialog'),sight=window.CoreLiveSight,desk=window.CoreLiveDesk;
  const float=el('liveFloat');
  let pip=null,epoch=0,render=null,tick=null;
  const floating=()=>!!(pip&&!pip.closed&&pip.document.visibilityState==='visible');
  const visible=()=>dialog.open&&(!document.hidden||floating());
  const available=()=>!!(window.isSecureContext&&window.top===window&&window.documentPictureInPicture?.requestWindow);
  function detach(){
    ++epoch;
    const saved=pip;pip=null;
    if(tick!==null){clearInterval(tick);tick=null;}
    render=null;float.title='Float across tabs';float.setAttribute('aria-pressed','false');float.disabled=false;
    if(saved&&!saved.closed)saved.close();
  }
  const sheet=`
    :root{font:14px/1.42 system-ui,sans-serif;color:#f3f8ff;background:radial-gradient(ellipse at 15% 0,#2e4052,#10151f 68%);color-scheme:dark}
    *{box-sizing:border-box}body{margin:0;display:flex;flex-direction:column;height:100dvh;padding:12px;gap:10px}
    [hidden]{display:none!important}header,footer,form,nav{display:flex;align-items:center;gap:8px}
    strong{letter-spacing:.015em} header span{color:#aaf6da;font-size:12px;flex:1}
    main{min-height:0;flex:1;overflow:auto;overflow-wrap:anywhere;scrollbar-width:thin}
    p{margin:0 0 8px;white-space:pre-line}small,aside{font-size:12px;color:#c1d3e5;overflow-wrap:anywhere}
    input,button{color:inherit;font:inherit;border:1px solid #a6e1ff45;border-radius:22px;min-height:36px;padding:6px 12px;background:#ffffff0e}
    button{font-size:12px;cursor:pointer;white-space:nowrap}button:hover{background-color:#ffffff28}
    button:focus-visible,input:focus-visible{outline:2px solid #c0f9ff}input{width:0;flex:1;background:#080e17aa}
    header button{background:#732e43}form button{background:#a3f5df;color:#0a2733;font-weight:700}
    footer,nav{flex-wrap:wrap}footer button{flex:1} canvas{width:100%;max-height:40vh;object-fit:contain;border-radius:10px}
    @media(max-height:280px){body{gap:4px;padding:5px}small{display:none}nav{gap:4px}nav button{font-size:11px;padding:3px 6px}input,button{min-height:30px;padding:3px 9px}}
  `;
  async function pop(actions){
    if(!available()||!dialog.open||document.hidden)return;
    if(pip){pip.focus();return;}
    const token=++epoch;
    float.disabled=true;
    try{
      const win=await window.documentPictureInPicture.requestWindow({width:320,height:245});
      if(token!==epoch||!dialog.open){win.close();return;}
      pip=win;
      const d=win.document;
      d.title='CORE Live';
      const add=(root,tag,text='')=>{
        const child=d.createElement(tag);child.textContent=text;root.append(child);return child;
      };
      const button=(root,text,call)=>{
        const b=add(root,'button',text);b.type='button';b.onclick=call;return b;
      };
      add(d.head,'style',sheet);
      const bar=add(d.body,'header');add(bar,'strong','CORE Live');
      const status=add(bar,'span');
      const close=()=>{if(pip===win)actions.stop();};
      button(bar,'Stop',close);
      const main=add(d.body,'main'),text=add(main,'p'),canvas=add(main,'canvas'),hint=add(main,'aside');
      text.setAttribute('role','status');canvas.hidden=true;canvas.setAttribute('aria-label','Last stable text view');
      const tools=add(d.body,'nav');
      const submit=q=>{
        if(!q.trim()||!visible()||pip!==win)return;
        actions.ask(q.trim().slice(0,800));
      };
      button(tools,'Read screen',()=>submit('What do you see on my screen?'));
      button(tools,'Changes',()=>submit('What changed on my screen?'));
      button(tools,'Next step',()=>submit('What should I click next?'));
      const form=add(d.body,'form'),input=add(form,'input');
      form.hidden=true;
      button(tools,'Type',()=>{form.hidden=!form.hidden;if(!form.hidden)input.focus();});
      input.placeholder='Ask about the screen…';input.maxLength=800;input.autocomplete='off';input.setAttribute('aria-label','Ask CORE Live');
      add(form,'button','Ask').type='submit';
      form.onsubmit=e=>{e.preventDefault();submit(input.value);input.value='';};
      const controls=add(d.body,'footer');
      const mic=button(controls,'Start Live',actions.voice);
      const pause=button(controls,'Pause',()=>window.CoreLiveGuide.pause());
      const stopShare=button(controls,'End screen',actions.endScreen);
      button(controls,'Go to CORE',()=>window.focus());
      const time=add(d.body,'small');
      let stamp='';
      const paint=(e,v)=>{if(e.textContent!==v)e.textContent=v;};
      render=()=>{
        if(pip!==win||win.closed||!dialog.open)return;
        const plan=dialog.dataset.planning;
        const seen=sight.watching();
        const mirror=el('liveMirror');
        const ready=seen&&!mirror.hidden&&mirror.width&&mirror.height;
        const state=el('coreLiveSessionStatus').textContent;
        const note=el('coreLiveActionNotice').hidden?'':el('coreLiveActionMessage').textContent;
        paint(status,state+(seen&&state!=='Watching'?' · Watching':''));
        paint(time,el('liveUsage').textContent||'Screen and microphone off');
        paint(mic,el('liveStartText').textContent);
        pause.hidden=plan!=='running';stopShare.hidden=!el('coreLiveVideo').srcObject;
        const result=el('coreLiveReply').hidden?'':el('coreLiveReply').textContent;
        const description=plan?[el('liveProgress').textContent,el('liveSteps').innerText,
          ['running','done'].includes(plan)?'':'Use Go to CORE to review this plan.'].join('\n'):
          result||note||'Ask a question here. For live text, choose Follow screen in the CORE tab.';
        if(text.textContent!==description){paint(text,description);main.scrollTop=0;}
        paint(hint, [seen?el('liveWatchState').textContent:'',note&&note!==description?note:''].filter(Boolean).join(' · '));
        canvas.hidden=!ready;
        if(!ready){if(stamp){canvas.width=canvas.height=0;stamp='';}return;}
        const key=el('liveWatchState').textContent+el('liveMarkState').textContent+el('liveWatchLines').textContent;
        if(stamp!==key){
          stamp=key;canvas.width=640;canvas.height=Math.max(1,Math.round(640*mirror.height/mirror.width));
          canvas.getContext('2d').drawImage(mirror,0,0,canvas.width,canvas.height);
        }
      };
      win.addEventListener('pagehide',close,{once:true});
      d.addEventListener('visibilitychange',()=>{if(d.hidden)close();});
      d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
      float.title='Show floating controller';float.setAttribute('aria-pressed','true');
      tick=setInterval(()=>{if(pip!==win)return;if(win.closed||d.hidden||!dialog.open){close();return;}render();},300);
      render();
    }catch{
      if(epoch===token){detach();actions.notice('Floating view unavailable. Keep CORE Live visible or use the Windows companion.');}
    }finally{if(epoch===token)float.disabled=false;}
  }

  function screenIntent(input,direct=false){
    const q=window.CoreLiveWorkflows.normalize(input).replace(/[.!?।]+$/,'').replace(/’/g,"'").trim();
    const context=sight.watching()||!el('liveReaderBox').hidden||!!el('coreLiveVideo').srcObject;
    if(/^(?:what (?:can|do) you see(?: (?:here|on (?:my |the )?screen))?|can you (?:see|read) (?:my |the )?screen|what(?:'s| is) (?:on|showing on) (?:my |the )?screen(?: now)?|what am i looking at|tell me what(?:'s| is) on (?:my |the )?screen|read (?:this|the) screen|screen par kya hai)$/iu.test(q))return {kind:'overview'};
    if(/^(?:what (?:has )?changed (?:on (?:my |the )?screen|since (?:then|last time))|what just changed)$/i.test(q))return {kind:'changes'};
    if(/^(?:what (?:should|do) i (?:click|press|tap|do) next|where (?:should|do) i (?:click|tap)(?: next)?|guide me (?:on this screen|through this screen)|what is the next step on (?:my |the )?screen)$/i.test(q))return {kind:'next'};
    if(/^(?:summari[sz]e|explain) (?:my |this |the )?(?:screenshot|screen|visible text)$/i.test(q))return {kind:'summary'};
    if(context&&/^(?:how (?:can|do) i fix (?:this|it|this error)|what(?:'s| is) wrong(?: here)?|why did (?:this|it) fail|explain this error)$/i.test(q))return {kind:'error'};
    if(!direct)return null;
    if(/^(?:read my screen|read visible text|स्क्रीन पढ़ो|స్క్రీన్ చదువు)$/iu.test(q))return {kind:'read'};
    if(/^(?:what changed|ఏం మారింది)$/iu.test(q))return {kind:'changes'};
    if(/^(?:describe (?:the |my )?screen(?: layout)?|screen layout)$/i.test(q))return {kind:'layout'};
    if(context&&/^(?:next step|what next|ab kya karu|अब क्या करूँ|తర్వాత ఏంటి)$/iu.test(q))return {kind:'next'};
    const find=q.match(/^(?:where(?:'s| is)|highlight|point to|show me where|find|can you find) (?:the )?(.{1,80}?)(?: button)?$/i);
    if(context&&find)return {kind:'find',label:find[1]};
    if(context&&/^(?:explain|fix|debug) (?:the )?error on (?:my |the )?screen$/i.test(q))return {kind:'error'};
    return null;
  }
  function respond(intent){
    if(!sight.current())return 'The view changed. Ask again when it settles.';
    const rows=sight.visibleLines().filter(l=>l.confidence>=60).map(l=>desk.mask(l.text.trim())).filter(Boolean);
    if(!rows.length)return 'I couldn’t read clear English text. Enlarge it or choose a closer screenshot.';
    if(intent.kind==='find')return sight.find(intent.label).text;
    if(intent.kind==='layout')return sight.layout().text;
    if(intent.kind==='changes')return sight.describe(true).text;
    if(intent.kind==='read')return rows.join('\n').slice(0,1300);
    const issue=rows.map(row=>window.CoreCoach?.diagnose(row)).find(Boolean);
    if(intent.kind==='error')return issue?issue.text+' '+issue.check:'I can read the screen, but I couldn’t identify a supported error. Select and review the exact message.';
    if(intent.kind==='next'){
      if(issue)return issue.text+' '+issue.check;
      const labels=new Map(rows.map(t=>[t.toLowerCase(),t]));
      const flow=[
        ['developer console','To create an Apex class, open Developer Console and choose File, New, Apex Class.'],
        ['apex class','Select Apex Class, enter a class name and confirm in your sandbox.'],
        ['run all tests','Use Run All Tests to check the class in your sandbox.'],
        ['next','If you want to advance, check the current step first. I marked Next.'],
        ['continue','Review this step and its consequences before using Continue.'],
        ['cancel','I see Cancel. Tell me what you want to do before choosing a control.']
      ];
      for(const [name,advice] of flow){
        if(!labels.has(name))continue;
        const match=sight.find(labels.get(name),true);
        if(match.ok)return advice+' '+match.text;
      }
      return 'What do you want to do here? I can highlight a visible label. '+rows.slice(0,3).join(' · ').slice(0,240);
    }
    const text=rows.slice(0,5).join(' · ').slice(0,430);
    return 'I can read '+rows.length+(rows.length===1?' line. ':' lines. ')+text+(issue?'\n'+issue.text:'')+
      (rows.length>5?' Ask me to read the screen for more.':'');
  }
  window.CoreLiveSession=Object.freeze({available,visible,floating,pop,detach,screenIntent,respond,render:()=>render?.()});
})();
