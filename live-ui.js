// A lookup uses only the current standalone question, never the thread or model output.
(() => {
  'use strict';
  const lookup=window.CoreLookup,live=window.CoreLive;
  const $=s=>document.querySelector(s);
  const setting='coreai.webAuto.v1';
  let enabled=true,pending=null,example='',cityPrompt=null,context=null;
  function forget(){example='';cityPrompt=null;context=null;}
  try{enabled=localStorage.getItem(setting)!=='off';}catch{}
  function reset(){
    pending?.abort();
    pending=null;
    forget();
    lookup.reset();
  }
  function refresh(){
    for(const button of [$('#webToggleSettings')]){
      button.textContent=enabled?'Enabled':'Disabled';
      button.setAttribute('aria-pressed',String(enabled));
      button.title=enabled?'Web lookup is enabled. Click to turn it off.':'Turn on automatic public web lookup';
    }
    for(const el of document.querySelectorAll('.web-notice')){
      el.textContent=enabled?'Public questions may be checked online. Keep private details out.':'Online sources are disabled.';
    }
    $('#webStatus').textContent=enabled?'Online sources enabled':'Online sources disabled';
  }
  for(const el of [$('#webToggleSettings')])el.addEventListener('click',()=>{
    enabled=!enabled;
    if(!enabled){reset();window.CoreStockCards?.unload();}
    try{localStorage.setItem(setting,enabled?'on':'off');}catch{}
    refresh();
  });
  refresh();
  const note=(mode,text)=>({mode,text});
  function usingBrowserEngine(){return $('#runtimeChoice')?.value==='browser';}
  function plan(raw,{phase,original,blocked,study,corrected}){
    const q=window.LessonEngine.key(raw);
    if(blocked||!q||window.LessonEngine.secret.test(raw)){forget();return null;}
    if(typeof CoreStudy!=='undefined'&&CoreStudy.slangAsk?.(raw)){forget();return null;}
    if(phase==='device'){
      const market=lookup.marketRequest(original||raw);
      if(market){forget();return {kind:'market',market};}
      const identity=window.CoreFacts.projectAnswer(original||raw);
      if(identity){
        forget();context={domain:'fact',name:'CORE AI',role:'founder'};
        return {reply:identity};
      }
      if(/^(?:(?:what|which) (?:model|version|checkpoint) (?:are you (?:using|running)|is (?:active|running))|(?:how many )?parameters (?:are|do) you (?:using|have)|how many parameters (?:does core ai have|do you have))$/i.test(q)){
        forget();
        return {reply:note('CORE AI · runtime',usingBrowserEngine()?'CORE-LM 0.19.0 runs on this device. One shared model with 3,856,154 parameters handles answers, programming and technical explanations. It also recognizes topics and selects local tools.':'Open Runtime settings to see the selected engine, checkpoint and training status.')};
      }
      if(/^(?:(?:do|can) (?:you|u) (?:use|know|speak|understand)|what|which) (?:all |different |other )?languages?\b|^how many languages\b/i.test(q)){
        forget();return {reply:note('CORE AI · language','Use Voice beside Send to select a language for dictation or spoken replies. Short local phrases work in several languages. On supported devices you can prepare optional browser translation packs. Vocabulary, translation and voice support vary by language.')};
      }
      if(/^(?:what|which) (?:model|language model)(?: do you use| is this| are you| do u use)$/.test(q)){
        forget();return {reply:note('CORE AI · runtime',usingBrowserEngine()?'CORE-LM 0.19.0 runs on this device. One shared model with 3,856,154 parameters handles answers, programming and technical explanations. It also recognizes topics and selects local tools.':'Open Runtime settings to check the selected engine.')};
      }
      const follow=cityPrompt;
      cityPrompt=null;
      const job=live.type(raw);
      if(corrected&&(!job||job.kind!=='time'||job.place&&!live.zone(job.place))){forget();return null;}
      if(job){context=null;example='';}
      if(!job&&follow&&enabled&&Date.now()-follow.when<90000&&lookup.publicText(raw)&&
          /^[\p{L}\p{M}.'’-]+(?:,? [\p{L}\p{M}.'’-]+){0,4}$/u.test(raw)&&
          !/^(?:hello|hii*|hlo|hey|forget|where|why|when|help|who|how|what|cancel|never mind|no|yes|ok|thank|thanks|sorry|i|stop|tell|give|only|write|please|find|start|new|show|weather|search|look|explain|not|none|don't|do)\b/i.test(q)){
        return {...follow,place:raw};
      }
      if(job && ((!job.place||job.kind==='time'&&live.zone(job.place)) || lookup.publicText(raw)))return job;
      if(/^(?:(?:can|do|are) (?:u|you|core ai) (?:have |use |connected to |access |search |browse |have access to )?(?:the )?(?:internet|web|online|internet access)|(?:what|how) (?:can|could) (?:u|you) (?:do|help me))$/i.test(q))
        return {reply:note('CORE AI · tools','I can answer familiar questions, use the device clock, write small programs and build a website from a brief. '+(enabled?'I check public sources when needed. I can also explain Salesforce navigation, generate Apex examples and edit local photos and video clips.':'Online sources are off in Runtime settings.'))};
      return null;
    }
    const explicit=lookup.explicit(q);
    if(phase==='first'){
      const last=example,prior=context;
      forget();
      // Keep a single verified public subject for immediate follow-ups.
      // Corrections must not turn a private prompt into a public search.
      const input=original||raw;
      const subject=prior?.domain==='fact'?prior:undefined;
      const ref=lookup.reference(input);
      if(ref){
        if(enabled)return {kind:'search',query:input};
        if(ref.kind==='wiki'||/dictionary|desissinory/i.test(input))return {reply:live.paused()};
        return null;
      }
      if(enabled&&lookup.bookRequest(input))return {kind:'search',query:input};
      const f=lookup.fact(input,subject);
      if(f&&(f.role!=='capital'||explicit||f.follow)){
        return {kind:'fact',fact:f};
      }
      if(!explicit){
        if(prior?.domain==='research'&&/^(?:please |can (?:u|you) )?(?:more|continue|explain more|explain (?:it |this )?in detail|more details?|tell me more|go on|expand(?: on that)?|give me more (?:details?|information))$/i.test(q)){
          const [first,...rest]=prior.remaining;
          if(!first)return {reply:note('Follow-up','I’ve covered the relevant material I could verify from this source. Ask about a specific part of '+prior.topic+' for a more focused answer.')};
          context={...prior,remaining:rest.slice(3)};
          return {reply:{mode:'Follow-up · '+prior.topic,text:first,parts:rest.slice(0,3).map(body=>({body})),sources:prior.sources,notice:'Additional selected text from the same article.'}};
        }
        const local=window.CoreCompose?.reply(raw,prior)||window.CoreApex?.reply(raw,prior);
        if(local){context=local.context||null;return {reply:local};}
        const snippet=window.CoreCodeExtras.solve(raw,last);
        if(snippet){example=snippet.example;return {reply:snippet};}
      }
    }
    if(['miss','related'].includes(phase)&&original&&corrected&&lookup.publicText(original)&&/^(?:what|where|why|which|who|when|how|explain|tell me about)\b/i.test(original)&&enabled){
      return {kind:'search',query:original};
    }
    if(corrected||study&&!explicit&&phase==='first')return null;
    if(phase==='miss'&&lookup.fact(raw))return {kind:'fact',fact:lookup.fact(raw)};
    if(!lookup.publicText(raw)){
      return explicit?{reply:note('Kept local','I didn’t send this request to a search provider. Ask about a public topic without personal details, code, credentials or links.')} : null;
    }
    if(!explicit&&(/^(?:hii*|hlo|hello|hey|how (?:are|r) (?:u|you)|thanks?|thank you|good (?:morning|afternoon|evening|night)|try again|explain more|tell me more|(?:now )?in (?:python|js|javascript)|now (?:write|in|do|convert|make|calculate|solve))\b/i.test(q)||
        /\b(?:your (?:version|name|model|training)|you|yourself|this (?:project|file|message|document|code|conversation)|that (?:answer|code)|these files|chat history|the above|as before|i (?:need|want) help with|fix this|continue|repeat that)\b/i.test(q.replace(/^(?:(?:please )?(?:can|could|will) you )/i,''))))return null;
    const technical=lookup.technical(q);
    const question=/^(?:(?:hi+|hey|bro|please|can (?:you|u)|could you|pls|plz)[ ,]+)*(?:who|why|when|which|how|what|where|whose|whats|is|does|do|did|can|are|will|tell me about|give me information|give me (?:some )?(?:ideas|tips|advice) (?:for|on|to|about)|suggest (?:ways|ideas|tips) (?:to|for)|facts about|explain|define|describe|compare|list|meaning of|information about)\b/i.test(q);
    const fresh=lookup.fresh(q)&&!/^now\b/i.test(q);
    const detailed=/\b(?:in detail|detailed|in depth|in-depth|thoroughly|full explanation|complete explanation|long (?:answer|study|explanation)|study notes)\b/i.test(q);
    const bare=/^[\p{L}\p{M}][\p{L}\p{M}\p{N} .,'’()-]{1,78}\??$/u.test(raw)&&q.split(/\s+/).length<=7&&
      !/^(?:make|create|write|build|generate|open|close|run|start|stop|send|delete|edit|change|update|save|set|move|rename|download|upload|install|uninstall|help|please|ok|yes|no|maybe|test|calculate|convert|solve|remember|forget)\b/i.test(q);
    const wanted=explicit || fresh || (enabled&&detailed&&question) || (['miss','related'].includes(phase)&&(technical||question||bare));
    if(!wanted)return null;
    if(!enabled)return explicit||fresh?{reply:live.paused()}:null;
    return {kind:'search'};
  }
  function showLocation(el,current){
    const b=document.createElement('button'),out=document.createElement('div');
    b.type='button';b.className='quiet-button';b.textContent='Use my location once';
    out.setAttribute('role','status');el.append(b,out);
    b.onclick=()=>{
      if(!current())return;
      const fail=()=>{if(current()){b.disabled=false;out.textContent='Location unavailable or permission denied. You can ask for the coordinates of a city instead.';}};
      if(!navigator.geolocation)return fail();
      b.disabled=true;out.textContent='Waiting for location permission…';
      try{navigator.geolocation.getCurrentPosition(({coords:c})=>{
        if(!current())return;
        if(!c||!live.valid(c.latitude,c.longitude))return fail();
        out.textContent=live.coordinates(c.latitude,c.longitude)+(Number.isFinite(c.accuracy)?'\nApproximate accuracy · '+Math.ceil(c.accuracy)+' m':'');
        b.textContent='Location shown only here';
      },fail,{enableHighAccuracy:false,maximumAge:0,timeout:12000});}catch{fail();}
    };
  }
  function render(el,result,toast,current){
    const node=(tag,cls,text)=>{
      const item=document.createElement(tag);item.className=cls;item.textContent=text;return item;
    };
    el.classList.add('browser-reply','live-answer');
    el.textContent=result.text;
    el.title=result.mode;
    if(result.code&&!result.parts){
      const pre=document.createElement('pre'),button=node('button','quiet-button','Copy code');
      pre.append(node('code','',result.code));button.type='button';
      button.onclick=async()=>{try{await navigator.clipboard.writeText(result.code);button.textContent='Copied ✓';}catch{toast('Select the code and copy it manually.');}};
      el.append(pre,button);
    }
    if(result.parts?.length){
      const copy=(source,b)=>navigator.clipboard.writeText(source).then(()=>{b.textContent='Copied ✓';},()=>toast('Select the text and copy manually.'));
      for(const part of result.parts){
        const area=node('section','answer-part','');
        if(part.title)area.append(node('h3','',part.title));
        if(part.body)area.append(node('p','',part.body));
        if(part.code){
          const actions=node('div','answer-actions','');
          const b=node('button','quiet-button','Copy code');
          b.type='button';
          b.onclick=()=>{if(navigator.clipboard)copy(part.code,b);else toast('Select the code and press Ctrl+C.');};
          actions.append(node('span','',part.language||'Code'),b);
          if(part.name&&/^[A-Za-z][A-Za-z0-9_]*\.(?:cls|apex|trigger|soql|py|js|cpp|java)$/.test(part.name)){
            const save=node('button','quiet-button','Download '+part.name);
            save.type='button';
            save.onclick=()=>{
              const url=URL.createObjectURL(new Blob([part.code+'\n'],{type:'text/plain;charset=utf-8'}));
              const link=document.createElement('a');link.href=url;link.download=part.name;link.click();
              setTimeout(()=>URL.revokeObjectURL(url),15000);
            };
            actions.append(save);
          }
          const pre=node('pre','answer-code','');pre.append(node('code','',part.code));
          area.append(actions,pre);
        }
        el.append(area);
      }
    }
    if(result.location)showLocation(el,current);
    if(result.stockSymbol)window.CoreStockCards?.render(el,result.stockSymbol,()=>enabled&&current());
    if(result.stockResearch)window.CoreStockCards?.renderPicker(el,()=>enabled&&current());
    if(result.stockResearch||result.stockSymbol)window.CoreStockResearch?.render(el);
    if(result.notice)el.append(node('div','live-note',result.notice));
    if(result.mode==='Crypto · CoinGecko'&&result.sources?.some(s=>s.url==='https://www.coingecko.com/en/api')){
      const credit=node('a','live-note','Data provided by CoinGecko');credit.href='https://www.coingecko.com/en/api';credit.target='_blank';credit.rel='noopener noreferrer nofollow';credit.referrerPolicy='no-referrer';el.append(credit);
    }
    if(result.sources?.length){
      const details=node('details','live-reference','');
      details.append(node('summary','','Sources and attribution'));
      const links=node('div','live-sources','');
      for(const source of result.sources){
        const url=lookup.safeLink(source.url);
        if(!url)continue;
        const host=new URL(url).hostname.replace(/^www\./,'');
        const a=node('a','',source.title+' · '+host+' ↗');
        a.href=url;a.target='_blank';a.rel='noopener noreferrer nofollow';a.referrerPolicy='no-referrer';
        links.append(a);
      }
      links.setAttribute('aria-label','References');
      if(links.childElementCount){details.append(links);el.append(details);}
    }
    el.append(node('div','live-label',result.mode));
  }
  async function handle(raw,opts){
    const job=plan(raw,opts);
    if(!job)return false;
    const {el,toast,current}=opts,controller=new AbortController();
    const buddy=window.CoreBuddy?.begin('lookup','research');
    pending=controller;
    let result;
    try{
      if(job.reply)result=job.reply;
      else if(job.kind==='market'){
        el.textContent='Checking the market data source…';
        result=await lookup.marketAnswer(job.market,controller.signal,enabled);
      }
      else if(job.kind==='fact'){
        el.textContent='Checking the subject and source…';
        result=await lookup.answerFact(job.fact,controller.signal,enabled);
      }
      else {
        el.textContent=job.kind==='search'?'Checking the answer…':'Checking time and place…';
        result=await (job.kind==='search'?lookup.search(job.query||raw,controller.signal):live.run(job,enabled,controller.signal));
      }
    }catch{result=note('Lookup unavailable','I couldn’t complete this lookup. Check the connection and try again.');}
    finally{if(pending===controller)pending=null;window.CoreBuddy?.end(buddy,!current()||controller.signal.aborted?'cancelled':result?.mode==='Lookup unavailable'?'error':'done');}
    if(!current())return true;
    if(job.kind==='fact'&&!controller.signal.aborted&&result.sources?.length&&result.mode!=='Sources disagree')
      context={domain:'fact',name:job.fact.name,role:job.fact.role};
    const incomplete=['Web · related results','Web · no verified result','Web · freshness unverified','Lookup unavailable'];
    if(job.kind==='search'&&(opts.phase==='related'||opts.phase==='first'&&!lookup.explicit(raw)&&!lookup.fresh(raw))&&!controller.signal.aborted&&incomplete.includes(result.mode))return false;
    if(!controller.signal.aborted&&result.mode==='Web · Wikipedia'&&result.sources?.[0]){
      context={domain:'research',topic:result.sources[0].title,remaining:result.remaining||[],sources:result.sources.map(({title,url})=>({title,url}))};
    }
    if(result.askCity&&!controller.signal.aborted&&['weather','time','coordinates'].includes(job.kind))
      cityPrompt={kind:job.kind,shift:job.shift,tomorrow:job.tomorrow,when:Date.now()};
    if(controller.signal.aborted)result=note('Stopped','Web lookup stopped.');
    // Keep source URLs out of the chat body, but retain bounded attribution in
    // the same encrypted local history record. A location button never saves coordinates.
    if(!result.location)opts.record?.([result.text,result.code,...(result.parts||[]).flatMap(p=>[p.title,p.body,p.code])].filter(Boolean).join('\n\n'),
      {mode:result.mode,notice:result.notice||'',stockSymbol:result.stockSymbol||'',stockResearch:!!result.stockResearch,sources:(result.sources||[]).slice(0,12).map(x=>({title:String(x.title||'').slice(0,160),url:lookup.safeLink(x.url)})).filter(x=>x.url)});
    render(el,result,toast,current);
    return true;
  }
  function renderSaved(el,text,meta,toast,current){
    if(!meta||typeof meta.mode!=='string'||!Array.isArray(meta.sources))return false;
    const sources=meta.sources.slice(0,12).filter(x=>x&&typeof x.title==='string'&&lookup.safeLink(x.url))
      .map(x=>({title:x.title.slice(0,160),url:lookup.safeLink(x.url)}));
    render(el,{text:String(text),mode:meta.mode.slice(0,100),notice:typeof meta.notice==='string'?meta.notice.slice(0,500):'',stockSymbol:meta.stockSymbol,stockResearch:meta.stockResearch===true,sources},toast,current);
    return true;
  }
  window.CoreOnline=Object.freeze({handle,reset,forget,renderSaved});
})();
