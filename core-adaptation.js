// Incremental categorical preferences. The vault stores only numbers and switches.
// No user text, screen content, media, generated replies, tools or executable values.
(() => {
  'use strict';
  const labels=Object.freeze({
    length:['brief','detailed'],
    frame:['1:1','16:9','9:16','4:3','4:5','3:2'],
    light:['Day','Sunset','Night','Blue','Violet']
  });
  const keys=Object.keys(labels);
  const limit=(x,n)=>Number.isFinite(x)?Math.max(-n,Math.min(n,x)):0;
  const clean=raw=>{
    const state={steps:Math.max(0,Math.trunc(limit(raw?.steps,1e6)))};
    for(const key of keys){
      const src=raw?.[key];
      state[key]={count:Math.max(0,Math.trunc(limit(src?.count,1e6))),
        weights:labels[key].map((_,i)=>limit(src?.weights?.[i],4))};
    }
    return state;
  };
  const read=raw=>({enabled:raw?.enabled===true,...clean(raw),previous:raw?.previous?clean(raw.previous):null});
  const softmax=s=>{const ex=s.weights.map(v=>Math.exp(v)),sum=ex.reduce((x,y)=>x+y,0);return ex.map(v=>v/sum);};
  function prediction(state,key){
    const s=state[key];
    if(!state.enabled||s.count<2)return null;
    const p=softmax(s),i=p.indexOf(Math.max(...p));
    // A mixed history shouldn't override normal defaults.
    const runner=Math.max(...p.filter((_,j)=>j!==i));
    return p[i]>.49&&p[i]-runner>.23?labels[key][i]:null;
  }
  function update(raw,action,sample={},recall=true){
    const model=read(raw);
    if(action==='clear')return read(null);
    if(action==='pause')return {...model,enabled:false};
    if(action==='undo')return model.previous?{...model.previous,enabled:model.enabled,previous:null}:model;
    if(!recall)throw Error('Turn on memory first.');
    if(action==='enable')return {...model,enabled:true};
    if(action!=='train'||!model.enabled)throw Error('Learning is off.');
    const observed=Object.keys(sample);
    if(!observed.length||!observed.every(k=>keys.includes(k)&&labels[k].includes(sample[k])))throw Error('Invalid preference.');
    model.previous=clean(model);
    for(const k of observed){
      const s=model[k],i=labels[k].indexOf(sample[k]),p=softmax(s);
      // One clipped online gradient step minimizing categorical cross-entropy.
      s.weights=s.weights.map((v,j)=>limit(.92*v+1.12*((i===j?1:0)-p[j]),4));
      s.count=Math.min(1e6,s.count+1);
    }
    model.steps=Math.min(1e6,model.steps+1);
    return model;
  }
  const state=()=>window.CoreProfile?.adaptation?.()||read(null);
  const generation=()=>window.CoreProfile?.current?.();
  const safe=text=>typeof text==='string'&&text.length<800&&!/[\r\n]|https?:|@|\b(?:token|secret|screen|screenshot|attached|upload|private|password|credential|account number|my inbox)\b/i.test(text)
    &&!window.LessonEngine?.secret?.test(text);
  const allowed=input=>(!input.mode||input.mode==='general')&&!input.context&&!input.noLearning&&!input.intentOnly&&safe(input.question);
  const eligible=text=>!/(?:\b(?:without|instead of|don.t|never|not|avoid|no|ignore|stop|disable|forget|speak|click|open|press|execute|translate|rewrite)\b|["“”])/i.test(text);
  function lengthChoice(q){
    if(!eligible(q))return;
    const short=/\b(?:briefly|in (?:one|two|a single|1|2) sentences?|short answer|short version|keep (?:it|this) short|in brief|be concise|shorter please|short mein)\b|संक्षेप में|సంక్షిప్తంగా/i.test(q);
    const deep=/\b(?:in (?:full |more )?detail|step by step|detailed (?:answer|explanation)|explain thoroughly|explain fully|detail mein)\b|विस्तार से|వివరంగా/i.test(q);
    return short===deep?null:short?'brief':'detailed';
  }
  async function observe(sample,token){
    if(!Object.keys(sample).length||token!==generation()||!state().enabled)return false;
    try{return await window.CoreProfile.adaptation('train',sample,token);}
    catch{notice('Could not save this preference.');return false;}
  }
  function imageChoices(q){
    if(!safe(q)||!eligible(q))return {};
    const clues={
      frame:[/\bsquare\b|1:1/i,/\b(?:wide|horizontal|landscape orientation)\b|16:9/i,/\b(?:vertical|phone wallpaper|portrait orientation)\b|9:16/i,/4:3/,/4:5/,/3:2/],
      light:[/\b(?:daylight|daytime|morning|sunny|noon)\b/i,/\b(?:sunset|sunrise|dusk|dawn|golden hour)\b/i,/\b(?:at night|midnight|nighttime|night sky)\b/i,/\b(?:blue hour|blue tones|blue palette)\b/i,/\b(?:violet|lavender|purple) (?:sky|palette|tones)\b/i]
    };
    const out={};
    for(const k of Object.keys(clues)){
      const hits=labels[k].filter((_,i)=>clues[k][i].test(q));
      if(hits.length===1)out[k]=hits[0];
    }
    return out;
  }
  function prepare(plan,q,again){
    if(!plan?.art||plan.demo||plan.video||plan.art.scene==='Logo'||!safe(q)||!eligible(q)||again)return plan;
    const s=state();if(!s.enabled)return plan;
    const frame=prediction(s,'frame'),light=prediction(s,'light'),out={...plan,art:{...plan.art}};
    if(frame&&out.ratio==='Original'&&!plan.width&&!plan.height&&!/\b(?:size|ratio|original|portrait|landscape|dimensions?|format)\b|\d+\s*[:x×]\s*\d+/i.test(q))out.ratio=frame;
    if(light&&['City','Forest','Ocean','Mountains','Desert','Street','Orbit'].includes(plan.art.scene)&&
      !/\b(?:night|day|nighttime|midnight|sunset|sunrise|dusk|dawn|golden|sunny|daylight|morning|daytime|noon|twilight|snow|dark|evening|light|moon|stars?|neon|bright|blue|purple|pink|green|red|yellow|violet|lilac|orange|teal|rain|storm|fog|shadows?|azure|cool|warm|black|white|monochrome)\b|[^\x00-\x7F]/i.test(q)){
      out.art.theme=light;out.art.learnedLight=light;
    }
    return out;
  }
  async function answer(input,generate){
    if(!allowed(input)||!state().enabled)return generate(input);
    const token=generation(),q=input.question,explicit=lengthChoice(q);
    const use=explicit||(!eligible(q)||/\b(?:sentences?|words?|long|short|detailed|brief|list|steps?|json|code|only|lines?|paragraphs?|bullet|format|summary|table|poem|story|essay|why|math|calculate|exact|complete|explain how)\b/i.test(q)?null:prediction(state(),'length'));
    let res=await generate(use?{...input,preferredLength:use}:input);
    if(token!==generation()||input.signal?.aborted||!res?.text||res.plan||res.sources||res.truncated||/Needs more information|Clarification|action|error|safety guide|^Local /i.test(res.mode||''))return res;
    if(explicit)await observe({length:explicit},token);
    // Compact replies can use an existing explanation when one is available.
    if(use==='detailed'&&typeof res.explanation==='string'&&res.explanation&&!res.text.includes(res.explanation)&&!res.text.includes('```'))
      res={...res,text:res.text+'\n\n'+res.explanation};
    return res;
  }
  function notice(msg){
    const e=document.getElementById('adaptStatus');if(e)e.textContent=msg;
  }
  function render(){
    const el=document.getElementById('adaptToggle');if(!el)return;
    const s=state();
    el.textContent=s.enabled?'On':'Off';el.setAttribute('aria-pressed',String(s.enabled));
    el.disabled=s.paused===true;
    const info=keys.map(k=>prediction({...s,enabled:true},k)).filter(Boolean);
    notice((s.paused?'Memory paused. ':s.saved?'This profile · ':'This tab · ')+s.steps+' updates'+(info.length?' · '+info.join(' · '):''));
    document.getElementById('adaptUndo').disabled=!s.previous;
    document.getElementById('adaptReset').disabled=!s.steps&&!s.enabled;
  }
  async function change(action){
    try{await window.CoreProfile.adaptation(action);render();}
    catch{notice('Could not save the change. Check the current profile.');}
  }
  window.CoreAdapt=Object.freeze({read,update,prediction,prepare,imageChoices,observe,answer,generation,enabled:()=>state().enabled});
  const button=document.getElementById('adaptToggle');
  if(button){
    button.onclick=()=>change(state().enabled?'pause':'enable');
    document.getElementById('adaptUndo').onclick=()=>change('undo');
    document.getElementById('adaptReset').onclick=()=>change('clear');
    window.addEventListener('coreprofile',render);render();
  }
})();
