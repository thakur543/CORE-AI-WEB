// Live has its own short-lived context. No page contents, clips, history or model output
// may become a search term. Public lookup uses the current, separate utterance only.
(() => {
  'use strict';
  const tools=window.CoreLive, lookup=window.CoreLookup;
  const tidy=q=>q.normalize('NFKC').trim().replace(/’/g,"'").replace(/[.!?।]+$/,'').replace(/\s+/g,' ');
  const aliases=new Map([
    ['time kya hai','time'],['abhi kitne baje hain','time'],['समय क्या है','time'],['अभी कितने बजे हैं','time'],
    ['టైమ్ ఎంత','time'],['ఇప్పుడు సమయం ఎంత','time'],['aaj ki date kya hai','date'],
    ['आज कौन सा दिन है','day'],['ఈ రోజు తేదీ ఏమిటి','date'],['what day is it today','date'],
    ['what is the date today','date'],["what's the date today",'date'],["what is today's date",'date']
  ]);
  const question=/^(?:who|what|when|where|why|which|whose|how|does|do|are|is|can|explain|define|describe|compare|tell me about|meaning of|weather|forecast|temperature|time in|coordinates of|distance between)\b/i;
  const explicit=/^(?:search (?:the )?web for|look up(?: online)?|search online for|check public sources for)\s+/i;
  const privateWords=/\b(?:this|that|it|here|we|me|i|my|your|you|screen|visible|picture|passwords?|card|pin|account|messages?|code|files?|document|notes?|personal|medical|address|login|log in|chat|workplace|calendar|contacts?|device|history|attached|photos?|data on|secret|patient|access|private|copied|audio|heard|previous|above|underneath|ignore|execute|download|delete|upload|send|call|pay|open|click|press|tap|buy)\b/i;
  function publicSubject(text,requested){
    return text.length>=2&&text.length<=120&&/^[\p{L}\p{M} ,.'?&-]+$/u.test(text)
      &&(requested||question.test(text))&&!privateWords.test(text)&&lookup.publicText(text);
  }
  function localQuestion(raw,last){
    const cleaned=tidy(raw);
    const q=aliases.get(cleaned.toLowerCase())||cleaned;
    const after=q.match(/^(?:and(?: in)?|what about(?: in)?|how about(?: in)?) ([\p{L} .'-]{2,54})$/iu);
    if(after&&last?.clock&&tools.zone(after[1]))return 'time in '+after[1];
    if(after&&last?.fact?.role==='capital')return 'what is the capital of '+after[1];
    return q.replace(/^(?:can you |could you |please )?(?:tell me |give me )?(?:the )?(?:current )?time (?:over )?in /i,'time in ');
  }
  async function reply({raw,history=[],last,online=false,auto=false,isolated=false,signal}){
    const text=tidy(raw),requested=explicit.test(text),subject=text.replace(explicit,'');
    const clean=!isolated&&!/[\n\r]/.test(raw)&&publicSubject(subject,requested);
    const network=!!(clean&&online&&(requested||auto));
    const q=localQuestion(subject,last);
    const check=()=>{if(signal?.aborted)throw new DOMException('Interrupted','AbortError');};
    check();
    if(requested&&!network)return {text:!clean?'Kept local. Use a separate public topic without personal details or screen text.':'Online sources are off in Runtime settings.'};
    if(!requested){
      if(/^(?:help|what (?:can|do) you do|what (?:can|does) core live do|how (?:can|do) you help(?: me)?|can you help(?: me)?|your capabilities)$/i.test(q))
        return {text:'Ask a question, say “Open Projects”, or share a screen and ask “What changed?”. Say “Look up” and a public topic for a web answer. Say “Stop” to end the session.'};
      if(/^(?:what do you (?:remember|know) about me|what do you remember)$/i.test(q))
        return {text:'I use questions from this Live session. Say “recap” to hear them. Closing Live clears this session.'};
      if(/^(?:calculate |what is |what's )?-?\d+(?:\.\d+)?\s*(?:divided by|\/)\s*(?:zero|0(?:\.0+)?)$/i.test(q))
        return {text:'Division by zero is undefined.'};
    }
    if(!requested&&/^(?:what is|what.s|show|tell me|read)(?: me)? (?:my |the )?(?:password|pin|otp|passcode|private key)\b/i.test(q))
      return {text:'Keep passwords and codes private. This question stayed on your device.'};
    const job=tools.type(q);
    const fact=lookup.fact(q,last?.fact);
    const suggest=()=>({text:online?'I don’t have a verified local answer. Say “Look up '+subject+'” to check public sources.':'I couldn’t verify that locally. Online sources are off in Runtime settings.'});
    if(job){
      if(job.kind==='location')return {text:'I don’t have your device location in Live. Ask for a named city, or use the location permission in Assistant.'};
      const result=await tools.run(job,network,signal);check();
      if(result.mode==='Web off'&&clean)return suggest();
      if(result.mode==='Web off')return {text:'I need a public city name for that. Your device location stays private.'};
      return {...result,clock:job.kind==='time'};
    }
    if(fact&&fact.role!=='capital'){
      const answer=await lookup.answerFact(fact,signal,network&&!fact.follow);check();
      if(answer.mode!=='Web off')return {...answer,fact};
    }
    let answer;
    if(!requested){
      const extra=window.CoreCompose?.reply(q,last?.context)||window.CoreApex?.reply(q,last?.context)
        ||window.CoreCodeExtras?.solve(q,last?.example);
      if(extra?.text)return extra;
      try{answer=await window.BrowserLM.ask({question:q,history,mode:'general',live:true});}catch{check();}
      check();
      const missed=!answer?.text||answer.mode==='Needs more information'||answer.topic==='help'
        ||/^(?:I can explain programming concepts|I (?:can’t|couldn’t) find a reliable match)/i.test(answer.text)
        ||(answer.topic==='moon'&&/\b(?:distance|how far)\b/i.test(q));
      if(!missed)return fact?{...answer,fact}:answer;
    }
    if(network){
      const result=fact?.role==='capital'?await lookup.answerFact(fact,signal,true):await lookup.search(subject,signal);
      check();
      return result;
    }
    if(clean)return suggest();
    if(answer?.mode==='Needs more information'&&/\b(?:code|function|debug|input)\b/i.test(q))return answer;
    return {text:'I couldn’t verify an answer. Name the topic or share a readable screen. I kept this question on your device.'};
  }
  window.CoreLiveAnswers=Object.freeze({reply});
})();
