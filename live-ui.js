// A lookup uses only the current standalone question, never the thread or model output.
(() => {
  'use strict';
  const lookup=window.CoreLookup,live=window.CoreLive;
  const $=s=>document.querySelector(s);
  const setting='coreai.webAuto.v1';
  let enabled=true,pending=null,example='',clockTimer,cityPrompt=null;
  try{enabled=localStorage.getItem(setting)!=='off';}catch{}
  function reset(){
    pending?.abort();
    pending=null;
    example='';cityPrompt=null;
    lookup.reset();
  }
  function refresh(){
    for(const button of [$('#webToggle'),$('#webToggleSettings')]){
      button.textContent=enabled?'Web · Auto':'Web · Off';
      button.setAttribute('aria-pressed',String(enabled));
      button.title=enabled?'Web lookup is enabled. Click to turn it off.':'Turn on automatic public web lookup';
    }
    for(const el of document.querySelectorAll('.web-notice')){
      el.textContent=enabled?'Web Auto may send public questions to external sources. Keep sensitive details out.':'Web off · Use the header switch to enable public search.';
    }
    $('#webStatus').textContent=enabled?'Automatic search is on':'Automatic search is off';
  }
  for(const el of [$('#webToggle'),$('#webToggleSettings')])el.addEventListener('click',()=>{
    enabled=!enabled;
    if(!enabled)reset();
    try{localStorage.setItem(setting,enabled?'on':'off');}catch{}
    refresh();
  });
  refresh();
  function showClock(active){
    if(clockTimer)clearInterval(clockTimer);
    if(!active)return;
    const update=()=>{$('#liveClock').textContent=live.clock().text;};
    update();
    clockTimer=setInterval(update,1000);
  }
  const note=(mode,text)=>({mode,text});
  function plan(raw,{phase,blocked,research}){
    const q=window.LessonEngine.key(raw);
    if(blocked||!q||window.LessonEngine.secret.test(raw)){cityPrompt=null;example='';return null;}
    if(phase==='device'){
      const follow=cityPrompt;
      cityPrompt=null;
      const job=live.type(raw);
      if(!job&&follow&&enabled&&Date.now()-follow.when<90000&&lookup.publicText(raw)&&
          /^[\p{L}\p{M}.'’-]+(?:,? [\p{L}\p{M}.'’-]+){0,4}$/u.test(raw)&&
          !/^(?:hello|hii*|hlo|hey|forget|where|why|when|help|who|how|what|cancel|never mind|no|yes|ok|thank|thanks|sorry|i|stop|tell|give|only|write|please|find|start|new|show|weather|search|look|explain|not|none|don't|do)\b/i.test(q)){
        return {...follow,place:raw};
      }
      if(job && ((!job.place||job.kind==='time'&&live.zone(job.place)) || lookup.publicText(raw)))return job;
      if(/^(?:(?:can|do|are) (?:u|you|core ai) (?:have |use |connected to |access |search |browse |have access to )?(?:the )?(?:internet|web|online|internet access)|(?:what|how) (?:can|could) (?:u|you) (?:do|help me))$/i.test(q))
        return {reply:note('CORE AI · tools','I can answer familiar questions, use the device clock, write small programs and build a website from a brief. '+(enabled?'Web Auto is on. I can look up public topics, city coordinates, weather and coding references. Try “What is a quasar?”':'Web search is off. Use the Web switch in the header to enable it.'))};
      return null;
    }
    const explicit=lookup.explicit(q);
    if(phase==='first'){
      const last=example;
      example='';
      if(!explicit){
        const snippet=window.CoreCodeExtras.solve(raw,last);
        if(snippet){example=snippet.example;return {reply:snippet};}
      }
    }
    if(!lookup.publicText(raw)){
      return explicit?{reply:note('Kept local','I didn’t send this request to a search provider. Ask about a public topic without personal details, code, credentials or links.')} : null;
    }
    if(!explicit&&(/^(?:hii*|hlo|hello|hey|how (?:are|r) (?:u|you)|thanks?|thank you|good (?:morning|evening)|try again|explain more|tell me more|(?:now )?in (?:python|js|javascript)|now (?:write|in|do|convert|make|calculate|solve))\b/i.test(q)||
        /\b(?:your (?:version|name|model|training)|you|yourself|this (?:project|file|message|document|code|conversation)|that (?:answer|code)|these files|chat history|the above|as before|i (?:need|want) help with|fix this|continue|repeat that)\b/i.test(q.replace(/^(?:(?:please )?(?:can|could|will) you )/i,''))))return null;
    const technical=lookup.technical(q);
    const question=/^(?:(?:hi+|hey|bro|please|can (?:you|u)|could you|pls|plz)[ ,]+)*(?:who|why|when|which|how|what|where|whose|whats|is|does|do|did|can|are|will|tell me about|give me information|facts about|explain|define|describe|compare|list|meaning of|information about)\b/i.test(q);
    const fresh=lookup.fresh(q)&&!/^now\b/i.test(q);
    const wanted=explicit || research || fresh || (phase==='miss'&&(technical||question||/^[\p{L}\p{M} -]{2,50}\?$/u.test(raw)));
    if(!wanted)return null;
    if(!enabled)return explicit||research||fresh?{reply:live.paused()}:null;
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
    if(result.code){
      const pre=document.createElement('pre'),button=node('button','quiet-button','Copy code');
      pre.append(node('code','',result.code));button.type='button';
      button.onclick=async()=>{try{await navigator.clipboard.writeText(result.code);button.textContent='Copied ✓';}catch{toast('Select the code and copy it manually.');}};
      el.append(pre,button);
    }
    if(result.location)showLocation(el,current);
    if(result.notice)el.append(node('div','live-note',result.notice));
    if(result.sources?.length){
      const links=node('div','live-sources','');
      for(const source of result.sources){
        const url=lookup.safeLink(source.url);
        if(!url)continue;
        const host=new URL(url).hostname.replace(/^www\./,'');
        const a=node('a','',source.title+' · '+host+' ↗');
        a.href=url;a.target='_blank';a.rel='noopener noreferrer nofollow';a.referrerPolicy='no-referrer';
        links.append(a);
      }
      el.append(links);
    }
    el.append(node('div','live-label',result.mode));
  }
  async function handle(raw,opts){
    const job=plan(raw,opts);
    if(!job)return false;
    const {el,toast,current}=opts,controller=new AbortController();
    pending=controller;
    let result;
    try{
      if(job.reply)result=job.reply;
      else {
        el.textContent=job.kind==='search'?'Searching public sources…':'Checking time and place…';
        result=await (job.kind==='search'?lookup.search(raw,controller.signal):live.run(job,enabled,controller.signal));
      }
    }catch{result=note('Lookup unavailable','I couldn’t complete this lookup. Check the connection and try again.');}
    finally{if(pending===controller)pending=null;}
    if(!current())return true;
    if(result.askCity&&!controller.signal.aborted&&['weather','time','coordinates'].includes(job.kind))
      cityPrompt={kind:job.kind,shift:job.shift,tomorrow:job.tomorrow,when:Date.now()};
    if(controller.signal.aborted)result=note('Stopped','Web lookup stopped.');
    render(el,result,toast,current);
    return true;
  }
  window.CoreOnline=Object.freeze({handle,reset,showClock});
})();
