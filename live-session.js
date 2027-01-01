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
    ++epoch;observer?.disconnect();observer=null;delete dialog.dataset.floating;dock.hidden=true;
    const saved=pip;pip=null;
    if(tick!==null){clearInterval(tick);tick=null;}
    render=null;float.title='Float across apps';float.setAttribute('aria-pressed','false');float.disabled=false;
    if(saved&&!saved.closed)saved.close();
  }
  // One Live session. The browser owns the always-on-top window and its chrome.
  // The floating controls use the original pill's markup, state and handlers.
  let observer=null;
  el('coreLiveCompanionFallback')?.remove();
  float.title='Float across apps';float.setAttribute('aria-label',float.title);
  const dock=document.createElement('button');
  dock.type='button';dock.hidden=true;dock.id='liveDock';dock.textContent='Return Live bar here';
  dialog.insertBefore(dock,dialog.querySelector('.core-live-session'));
  function returnToPage(){
    if(!pip)return;
    window.focus();
    detach();
    if(document.hidden)setTimeout(()=>{if(dialog.open&&!visible())el('coreLiveClose').click();},300);
  }
  dock.onclick=returnToPage;
  async function pop(actions){
    if(!available()||!dialog.open||document.hidden||float.disabled)return;
    if(pip){pip.focus();return;}
    const token=++epoch;
    float.disabled=true;
    try{
      const win=await window.documentPictureInPicture.requestWindow({width:324,height:150});
      if(token!==epoch||!dialog.open){win.close();return;}
      pip=win;
      const d=win.document,session=dialog.querySelector('.core-live-session');
      const css=document.querySelector('link[href*="core-live-app.css"]');
      const link=css.cloneNode();link.href=css.href;
      d.title='CORE Live';
      const style=d.createElement('style');
      style.textContent=`
        :root{color-scheme:dark;font:13px system-ui;background:#0c1019;color:white}
        *{box-sizing:border-box}body{margin:0;overflow:auto}
        #coreLiveDialog[open]{position:static;inset:auto;transform:none;display:flex;width:100%;height:auto;max-height:none;padding:5px;margin:0;background:none;box-shadow:none;border:0;overflow:visible}
        #coreLiveDialog[open] .core-live-session{width:100%;max-width:none;gap:4px}
        #coreLiveDialog[open] #liveLaunch{width:100%;max-width:308px;margin:auto;gap:2px;padding:2px}
        #coreLiveDialog[open] #liveLaunch button:not(#liveStart){min-width:30px;width:36px;height:37px;min-height:36px}
        #coreLiveDialog[open] #liveLaunch #liveFloat{display:grid}
        #coreLiveDialog[open] #liveLaunch #liveStart{min-width:61px}
        #coreLiveDialog[open] #liveAnswer,#coreLiveDialog[open] #coreLiveActionNotice{max-height:none;overflow:visible}
        #coreLiveDialog[open] [hidden]{display:none!important}
        #livePicture>button{display:block;margin:auto;padding:4px;background:#131b2b;color:white;border:0;border-radius:8px;font:inherit;cursor:pointer}
        #livePicture img{width:100%;max-height:55vh;object-fit:contain;display:block}
        #liveLaunch{position:sticky;top:0;z-index:3;background-color:#131b2b!important}
        @media(max-width:277px){#coreLiveDialog[open] #liveLaunch #coreLiveScreenMode{display:none}}
        @media(max-width:238px){#coreLiveDialog[open] #liveLaunch #coreLiveTaskToggle{display:none}}
      `;
      d.head.append(link,style);
      const host=d.createElement('div');host.id=dialog.id;host.setAttribute('open','');
      host.dataset.expanded='false';host.dataset.mobile='false';
      const mirror=session.cloneNode(true);
      mirror.querySelector('img').src=session.querySelector('img').src;
      host.append(mirror);d.body.append(host);
      const close=()=>{if(pip===win)actions.stop();};
      const sync=(source,copy)=>{
        for(const key of ['hidden','disabled','class','aria-label','aria-pressed','aria-expanded','title']){
          const value=source.getAttribute(key);
          if(value==null)copy.removeAttribute(key);else if(copy.getAttribute(key)!==value)copy.setAttribute(key,value);
        }
      };
      const controls=[...session.querySelectorAll('#liveLaunch [id],#liveMore')];
      let answerVersion='',noticeVersion='',pictureVersion=null;
      const picture=el('livePicture'),preview=d.getElementById('livePicture');
      function syncPicture(){
        if(!picture||!preview)return;
        const img=picture.querySelector('.image-result img[src]');
        const src=img?.src?.startsWith('blob:')?img.src:'';
        const message=picture.querySelector('[role="status"]')?.textContent||'';
        const key=picture.hidden?'':src||message;
        if(key===pictureVersion)return;
        pictureVersion=key;preview.replaceChildren();preview.hidden=!key;
        if(!key)return;
        const button=d.createElement('button');button.type='button';
        button.textContent=src?'Open in CORE':message;
        if(src){const image=d.createElement('img');image.src=src;image.alt=img.alt;button.prepend(image);}
        button.addEventListener('click',returnToPage);
        preview.append(button);
      }
      render=()=>{
        if(pip!==win||win.closed||!dialog.open)return;
        host.dataset.sessionState=dialog.dataset.sessionState;
        syncPicture();
        for(const node of controls){
          const copy=d.getElementById(node.id);if(!copy)continue;
          sync(node,copy);
          if(!node.children.length&&copy.textContent!==node.textContent)copy.textContent=node.textContent;
        }
        const back=d.getElementById('liveFloat');
        back.title='Return bar to CORE';back.setAttribute('aria-label',back.title);
        const answer=el('liveAnswer'),out=d.getElementById('liveAnswer');
        sync(answer,out);
        if(answerVersion!==answer.innerHTML){answerVersion=answer.innerHTML;out.replaceChildren(...[...answer.childNodes].map(n=>n.cloneNode(true)));d.documentElement.scrollTop=0;}
        const notice=el('coreLiveActionNotice');
        if(noticeVersion!==notice.outerHTML){
          noticeVersion=notice.outerHTML;d.getElementById(notice.id).replaceWith(notice.cloneNode(true));
        }
      };
      host.addEventListener('click',e=>{
        const control=e.target.closest('button,a');if(!control)return;
        if(control.closest('#liveAnswer')&&control.tagName==='A')return;
        e.preventDefault();
        if(!visible()||pip!==win||!control.id)return;
        const node=el(control.id);
        if(!node||node.hidden||node.disabled||!session.contains(node))return;
        if(node===float){returnToPage();return;}
        if(['coreLiveScreenMode','coreLiveTaskToggle'].includes(node.id)){returnToPage();node.click();return;}
        node.click();render?.();
      });
      win.addEventListener('pagehide',close,{once:true});
      d.addEventListener('visibilitychange',()=>{if(d.hidden)close();});
      d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
      dialog.dataset.floating='true';dock.hidden=false;
      float.setAttribute('aria-pressed','true');
      observer=new MutationObserver(render);
      observer.observe(session,{attributes:true,childList:true,subtree:true,characterData:true});
      tick=setInterval(()=>{if(pip===win&&(win.closed||d.hidden||!dialog.open))close();},300);
      render();
    }catch{
      if(epoch===token){detach();if(!actions.automatic)actions.notice('This browser kept the bar in CORE. Keep this tab visible.');}
    }finally{if(epoch===token)float.disabled=false;}
  }
  function screenIntent(input,direct=false){
    const q=window.CoreLiveWorkflows.normalize(input).replace(/[.!?।]+$/,'').replace(/’/g,"'").trim();
    const context=sight.watching()||!el('liveReaderBox').hidden||!!el('coreLiveVideo').srcObject;
    const metric=window.CoreScreenQuestions.parse(q,context||sight.hasStill());
    if(metric)return {kind:'screenQuestion',metric};
    if(/^(?:what (?:can|do) you see(?: (?:here|on (?:my |the )?screen))?|can you (?:see|read) (?:my |the )?screen|what(?:'s| is) (?:on|showing on) (?:my |the )?screen(?: now)?|what am i looking at|tell me what(?:'s| is) on (?:my |the )?screen|read (?:this|the) screen|screen par kya hai)$/iu.test(q))return {kind:'overview'};
    if(/^(?:what (?:has )?changed (?:on (?:my |the )?screen|since (?:then|last time))|what just changed)$/i.test(q))return {kind:'changes'};
    if(/^(?:what (?:should|do) i (?:click|press|tap|do) next|where (?:should|do) i (?:click|tap)(?: next)?|guide me (?:on this screen|through this screen)|what is the next step on (?:my |the )?screen)$/i.test(q))return {kind:'next'};
    if(/^(?:summari[sz]e|explain) (?:my |this |the )?(?:screenshot|screen|visible text)$/i.test(q))return {kind:'summary'};
    // A reviewed line owns "this error" and its follow-ups. Let the
    // local attachment answer path keep that choice instead of rescanning.
    if(context&&!desk.hasAttachment()&&/^(?:how (?:can|do) i fix (?:this|it|this error)|what(?:'s| is) wrong(?: here)?|why did (?:this|it) fail|explain this error)$/i.test(q))return {kind:'error'};
    if(!direct)return null;
    if(/^(?:read my screen|read visible text|स्क्रीन पढ़ो|స్క్రీన్ చదువు)$/iu.test(q))return {kind:'read'};
    if(/^(?:what changed|ఏం మారింది)$/iu.test(q))return {kind:'changes'};
    if(/^(?:describe (?:the |my )?screen(?: layout)?|screen layout)$/i.test(q))return {kind:'layout'};
    if(context&&!desk.hasAttachment()&&/^(?:next step|what next|ab kya karu|अब क्या करूँ|తర్వాత ఏంటి)$/iu.test(q))return {kind:'next'};
    const find=q.match(/^(?:where(?:'s| is)|highlight|point to|show me where|find|can you find) (?:the )?(.{1,80}?)(?: button)?$/i);
    if(context&&find)return {kind:'find',label:find[1]};
    if(context&&/^(?:explain|fix|debug) (?:the )?error on (?:my |the )?screen$/i.test(q))return {kind:'error'};
    return null;
  }
  function respond(intent){
    if(!sight.current())return 'The view changed. Ask again when it settles.';
    if(intent.kind==='screenQuestion')return sight.answerQuestion(intent.metric);
    const rows=sight.visibleLines().filter(l=>l.confidence>=60).map(l=>desk.mask(l.text.trim())).filter(Boolean);
    if(!rows.length)return 'I couldn’t read clear English text. Enlarge it or choose a closer screenshot.';
    if(intent.kind==='find')return sight.find(intent.label).text;
    if(intent.kind==='layout')return sight.layout().text;
    if(intent.kind==='changes')return sight.describe(true).text;
    if(intent.kind==='read')return rows.join('\n').slice(0,1300);
    const {issue,clarify}=desk.screenIssues(rows);
    if(intent.kind==='error')return clarify||issue?.text||'I can read the screen, but I couldn’t identify a supported error. Select and review the exact message.';
    if(intent.kind==='next'){
      if(clarify||issue)return clarify||issue.text;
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
    return 'I can read '+rows.length+(rows.length===1?' line. ':' lines. ')+text+(clarify||issue?'\n'+(clarify||issue.text):'')+
      (rows.length>5?' Ask me to read the screen for more.':'');
  }
  window.CoreLiveSession=Object.freeze({available,visible,floating,pop,detach,screenIntent,respond,render:()=>render?.()});
})();
