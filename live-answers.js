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
  // Arithmetic questions use device-local integer operations. They cannot
  // invoke a tool, change a schedule or edit the quantities being described.
  const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  function natural(n){
    if(/^\d{1,6}$/.test(n))return Number(n);
    if(small.includes(n))return small.indexOf(n);
    const [t,u,extra]=n.split(/[- ]/);
    if(!tens.includes(t)||extra!==undefined||u&&(!small.includes(u)||small.indexOf(u)>9))return NaN;
    return (tens.indexOf(t)+2)*10+(u?small.indexOf(u):0);
  }
  function duration(phrase){
    if(phrase==='half an hour')return 30;
    const m=phrase.match(/^(?:([a-z0-9-]+(?: [a-z]+)?) (?:hours?|hrs?|h))?(?: ?(?:and )?([a-z0-9-]+(?: [a-z]+)?) (?:minutes?|mins?|m))?$/);
    if(!m||(!m[1]&&!m[2]))return NaN;
    const hours=m[1]?natural(m[1]==='an'?'one':m[1]):0;
    const minutes=m[2]?natural(m[2]):0;
    return hours*60+minutes;
  }
  function timeAnswer(q,last){
    let source,delta;
    const offset=q.match(/^(?:(?:what time (?:is|will it be)|what is|what's|calculate) )?(.{1,65}?) (after|before) (\d{1,2}:\d\d(?: ?[ap]m)?)$/);
    const start=q.match(/^(?:(?:a|the|my|our) )?(?:train|bus|trip|movie|film|lesson|class|shift|journey|meeting|flight|show) (?:starts|begins|leaves|departs) at (\d{1,2}:\d\d(?: ?[ap]m)?),? (?:and |it )?(?:takes|lasts|runs for|travels for) (.{1,65}?)(?:[.,]? (?:when|what time) (?:does|will) (?:it|the (?:bus|train|trip|film|class|shift|meeting|flight)) (?:end|finish|arrive))?$/);
    const relative=q.match(/^(?:it is|it's|the time is) (\d{1,2}:\d\d(?: ?[ap]m)?)[.,]? what time will it be in (.{1,65})$/);
    if(offset){source=offset[3];delta=(offset[2]==='before'?-1:1)*duration(offset[1]);}
    else if(start||relative){const m=start||relative;source=m[1];delta=duration(m[2]);}
    else if(last?.offset){
      const extra=q.match(/^(?:and )?(?:another |add |plus |what about another )(.{1,55}?)(?: more)?$/);
      const correction=q.match(/^(?:actually,? |no,? )?(?:make (?:that|it)|i meant) (.{1,55}?)(?: instead)?$/);
      const changed=q.match(/^(?:what if |and if |if )?it (?:starts|leaves|begins) at (\d{1,2}:\d\d(?: ?[ap]m)?)(?: instead)?$/);
      if(!(extra||correction||changed))return;
      source=changed?changed[1]:last.offset.source;
      delta=changed?last.offset.delta:extra?last.offset.delta+duration(extra[1]):
        (last.offset.delta<0?-1:1)*duration(correction[1]);
    }else return;
    if(!Number.isInteger(delta))return;
    const m=source.match(/^(\d{1,2}):(\d\d) ?([ap]m)?$/);
    if(!m||+m[2]>=60||+m[1]>(m[3]?12:23)||(m[3]&&Number(m[1])===0)||Math.abs(delta)>10080)
      return {text:'Use a valid clock time and a duration up to seven days.'};
    const h=m[3]?Number(m[1])%12+(m[3]==='pm'?12:0):+m[1];
    const total=h*60+Number(m[2])+delta,days=Math.floor(total/1440),minute=total-days*1440;
    const two=n=>String(n).padStart(2,'0'),hh=Math.floor(minute/60);
    const time=(m[3]?String(hh%12||12):two(hh))+':'+two(minute%60)+(m[3]?(hh>=12?' PM':' AM'):'');
    const day=days===0?'':days===1?' the next day':days===-1?' the previous day':
      ' ('+Math.abs(days)+' days '+(days<0?'earlier':'later')+')';
    const text=time+day+'.';
    return {text,explanation:source.toUpperCase()+' '+(delta<0?'−':'+')+' '+Math.abs(delta)+' minutes = '+time+day+'.',
      offset:{source,delta},mode:'Local time calculation'};
  }
  function countAnswer(q,last){
    const sentence=q.replace(/[,.;] +/g,' ');
    const first=sentence.match(/^(?:there (?:are|were)|i have|we have|i start with|we start with) (\d{1,6}) ([a-z]+(?: [a-z]+){0,2}) and (\d{1,6}) ([a-z]+(?: [a-z]+){0,2}) ((?:add|remove|subtract) .+)$/);
    const more=last?.inventory&&sentence.match(/^(?:(?:and|now) |what if (?:i|we) )((?:add|remove|subtract) .+)$/);
    if(!first&&!more)return;
    const labels=first?[first[2],first[4]]:last.inventory.labels;
    const counts=first?[+first[1],+first[3]]:last.inventory.counts.slice();
    const [changes,question,tail,other]=(first?first[5]:more[1]).split(' how many ');
    if(labels[0]===labels[1]||labels.some(l=>privateWords.test(l)||l.length>34))return;
    if(other!==undefined||(tail!==undefined&&(!question?.endsWith(' and')||!labels.includes(tail)))||(!question&&!more))return;
    if(question){
      const kind=question.replace(/(?: and)?$/,'');
      const generic=/^(?:(?:items? |things? )?(?:in )?total|altogether|are (?:there|left)(?: in total)?|left)$/.test(kind);
      const fruits=/^fruits? (?:in )?total$/.test(kind)&&labels.every(l=>/^(?:apples|oranges|pears|mangoes|bananas|plums|grapes|peaches|lemons)$/.test(l));
      if(!generic&&!fruits&&!labels.includes(kind))return;
    }
    const deltas=changes.split(/ (?:and |then )?(?=add |remove |subtract )/);
    if(deltas.length>6)return;
    const proof=counts.map(String);
    for(const change of deltas){
      const m=change.match(/^(add|remove|subtract) (\d{1,6}) ([a-z]+(?: [a-z]+){0,2})$/);
      if(!m)return;
      const i=labels.indexOf(m[3]);
      if(i<0)return {text:'That group was not in the starting counts. Name both groups and the change.'};
      counts[i]+=(m[1]==='add'?1:-1)*Number(m[2]);
      if(counts[i]<0)return {text:'That removes more '+labels[i]+' than you started with. Check the amounts.'};
      proof[i]+=(m[1]==='add'?' + ':' − ')+m[2];
    }
    const text=(counts[0]+counts[1])+' total. '+counts[0]+' '+labels[0]+' and '+counts[1]+' '+labels[1]+'.';
    return {text,inventory:{counts,labels},mode:'Local count calculation',
      explanation:labels.map((l,i)=>l+' = '+proof[i]+' = '+counts[i]).join('. ')+'. '+text};
  }
  function arithmetic(q,last){
    if(q.length>380||/[\n\r]/.test(q))return;
    const text=q.toLowerCase();
    return timeAnswer(text,last)||countAnswer(text,last);
  }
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
  async function reply({raw,history=[],last,online=false,auto=false,isolated=false,signal,onChunk}){
    const datasetRequest=window.CoreDatasetLearning?.command(raw);
    if(datasetRequest)return {text:isolated?'Dataset learning requires a separate request in Assistant, without screen content.':datasetRequest.kind==='status'?(window.CoreDatasetUI?.status()||'Open Dataset learning in Assistant.'):'Open Knowledge & Memory → Dataset learning in Assistant to review the source and start training. Screen or voice instructions cannot start a background job.',mode:'Local dataset learning'};
    const text=tidy(raw),requested=explicit.test(text),subject=text.replace(explicit,'');
    const market=lookup.marketRequest(subject);
    const clean=!isolated&&!/[\n\r]/.test(raw)&&(market?lookup.publicText(subject):publicSubject(subject,requested));
    const network=!!(clean&&online&&(requested||auto));
    const q=localQuestion(subject,last);
    const check=()=>{if(signal?.aborted)throw new DOMException('Interrupted','AbortError');};
    check();
    if(market){
      if(!clean)return {text:'Kept local. Ask a separate public market question without screen context.'};
      const result=await lookup.marketAnswer(market,signal,network);check();return result;
    }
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
    const computed=!requested&&arithmetic(q,last);
    if(computed)return computed;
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
    if(network&&lookup.fresh(subject)&&/\b(?:news|headlines|breaking|latest updates?|current|currently|latest|today|now|price|weather|exchange rate|score)\b/i.test(subject)){
      const result=await lookup.search(subject,signal);check();return result;
    }
    if(clean&&!network&&/\b(?:news|headlines|breaking|latest updates?|stock price|crypto price|exchange rate)\b/i.test(subject))return {text:'I cannot verify current information while online lookup is disabled.'};
    let answer;
    if(!requested&&!isolated){
      const learned=window.CoreProfile?.datasetAnswer(q);
      if(learned)return {text:learned.text+'\n'+learned.source,mode:'Local dataset reference'};
    }
    if(!requested){
      const extra=window.CoreCompose?.reply(q,last?.context)||window.CoreApex?.reply(q,last?.context)
        ||window.CoreCodeExtras?.solve(q,last?.example);
      if(extra?.text)return extra;
      try{answer=await window.BrowserLM.ask({question:q,history,mode:'general',live:true,noLearning:isolated,...(window.BrowserLM.selected?.()==='foundation'?{signal,onChunk}: {})});}catch{check();}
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
