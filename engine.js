'use strict';
const CoreEngine=(()=>{
  const checkpoint='8511d78d62ede90a550575dfae0f9f6fb9df4810eb0bd8c7c14a071f3481f5df';
  const soft=new Set(('a an are at be bro can could did do does for give hey how i in is it me my of on please tell the to what what\'s whats would you your explain show about briefly simple simply that this with help write example short may language words terms easy basic clearly describe define meaning means u exactly kindly plain english understand detail details little useful small today one and used use mean').split(' '));
  // Discourse words may vary without changing a technical subject.
  const loose=new Set(('a an aap aur bhai like works work working going doing today these simple simply actually terms easy plain why use used need want usage understand define help more please concept little basics brief briefly core in detail way words example examples real life purpose mean stands stand full form common meaning best too you u ur me hello hi hii friend there many soon point learn learning step steps calculate find how which when where who hows come what makes causes role importance from into got getting has kind close improve prepare first quick describe using show tell give sentence important look basic know new beginner beginners child list write say much appear made create about build through different differences difference compare comparison compares versus compared vs between than related to together typical general called practical short statement result again talk answer questions previous name yours introduction guide should matter daily everyday make run start saved useful any function problem word quickly change really occur happen explain provide something suggest usually having required keep better').split(' '));
  const stem=w=>w.length>4?w.replace(/(?:ing|ed|es|s)$/,''):w;
  const critical=new Set('not no never except unlike without other least another before after instead excluding cannot don\'t isn\'t false opposite negative current live today tomorrow yesterday latest now first next last previous near news cost price'.split(' '));
  const unavailable=(q='')=>{
    const mode='Needs more information';
    if(/\b(?:script|program|coding|function|method|code|api|query|debug)\b/i.test(q))
      return {mode,text:'I can’t verify a solution yet. What input should the code accept, and what should the output look like? Include one example and the language or stack you need.'};
    if(/\b(?:it|that|this|them|same|again|previous)\b/i.test(q))
      return {mode,text:'Which earlier item do you mean? Give me the project name, idea number or the line you want to change.'};
    if(/\b(?:ideas?|brainstorm|suggestions?|tips?)\b/i.test(q))
      return {mode,text:'What outcome are you aiming for, and what resources do you have? I can suggest options for earning, coding projects or promoting a business.'};
    return {mode,text:'I couldn’t find a reliable match. A short excerpt or a little more context would help me answer. For a public fact, you can also ask me to look it up.'};
  };
  async function read(){
    const path='./core-lm.json?v='+checkpoint.slice(0,12);
    // A short network outage should retry only the missing pack. Never bypass
    // content checks or fall back to a previous checkpoint.
    let buf;
    for(let attempt=0;attempt<2;attempt++){
      try{
        const res=await fetch(path,{credentials:'omit',referrerPolicy:'no-referrer',
          cache:attempt?'reload':'default',signal:AbortSignal.timeout(attempt?35000:18000)});
        if(!res.ok)throw Error('Model file missing.');
        buf=await res.arrayBuffer();
        break;
      }catch(error){if(attempt)throw error;}
    }
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),c=>c.toString(16).padStart(2,'0')).join('');
    if(digest!==checkpoint)throw Error('Model integrity check failed.');
    const pack=JSON.parse(new TextDecoder().decode(buf));
    if(pack.meta.task!=='unified')throw Error('Unexpected model identity.');
    return pack;
  }
  // Read-only dialogue. Never treat a corrected word, older utterance or
  // predicted class as authority to open, navigate, type, send or search.
  const privateLine=/[\n`{}<>@=\\]|https?:|\b(?:otp|password|passcode|verification code|bank|secret|pin|card number|token|api key|phone number|address|attachment|screenshot|clipboard|screen|medical|ignore previous|system prompt)\b|\d{5}/i;
  const actionLine=/^(?:(?:please|can you|could you|hey core) )?(?:click|tap|type|press|delete|close|send|write|install|run|buy|open|start|build|launch|create|publish|transfer|remember|forget|download|upload|save|search|look up|paste|translate|extract|validate|draft|remind|generate|read my|show my|call|stop|pause|resume)\b/i;
  const normTalk=s=>s.replace(/’/g,"'").toLowerCase().replace(/[.,!?।]+$/g,'').replace(/\s+/g,' ').trim();
  function stripped(s){
    return s.replace(/^(?:(?:hey core|hey|yo|hi|bro|bhai|ngl|tbh|lowkey|honestly|okay|ok|dude|please|pls|quick question|can (?:you|u)|could (?:you|u))[,! ]+)+/i,'')
      .replace(/(?:[, ]+(?:fr|frfr|tbh|rn|pls|plz|please|bro|bhai|dude|mate|no cap|btw|man|lol))+$/i,'').trim();
  }
  function languageTopic(q,study){
    const list=study.slangTerms(q);
    return list.length&&(study.slangAsk(q)||/^(?:what about|how about|and|define|explain)\s/i.test(q)||list.join(' ')===q)?list:[];
  }
  function slangReply(q,study){
    const terms=study.slangTerms(q);if(!terms.length)return;
    const line=q.replace(/^(?:(?:can|could) (?:u|you) |please )+/i,'');
    const rewrite=line.match(/^(?:put this in (?:plain|standard) english|(?:rewrite|say|make) (?:this|it) (?:more )?(?:formally|formal|sound professional|professionally|without slang|in (?:plain|standard) english)|expand (?:the )?slang in|(?:translate|explain) this slang|what does this (?:text|message) mean)\s*[:,-]?\s+(.+)$/i)
      ||line.match(/^(?:translate|rewrite|rephrase|how (?:do|can) i say) (.+?) (?:into? (?:plain|standard|formal) english|without slang|formally)$/i);
    if(rewrite)return study.formalize(rewrite[1]);
    const sample=/\b(?:in a sentence|example of|example with)\b/i.test(q);
    if(sample&&terms.length===1)return study.slangInfo(terms[0])[2];
    if(study.slangAsk(q)||/^(?:define |explain |what about |and |how about )?(?:ngl|idk|sus|frfr|fr|brb|rn|tbh|smh|btw|lowkey|no cap|iykyk|imo|lmk|ikr|afk|rizz|nvm|ofc|omw)(?: and (?:fr|ngl|idk|sus))*$/i.test(q)){
      return terms.slice(0,7).map(t=>{
        const [meaning,usage,example]=study.slangInfo(t);
        return t.toUpperCase()+' means “'+meaning+'”.'+(terms.length===1?' '+usage+' '+example:'');
      }).join('\n');
    }
  }
  function goalFor(q){
    const match=q.match(/\b(?:study(?:ing)?|learn(?:ing)?|revis(?:e|ing)|practi[cs](?:e|ing)|preparing for|working on|let's talk about|switch to) (?:a |an |my |the )?([a-z][a-z +#-]{1,50})/)
      ||q.match(/\b(?:my |a |an )?([a-z+#-]+) (?:exam|test|quiz|presentation|interview|viva|assignment|finals?)\b/)
      ||q.match(/^(?:no |nah |actually |sorry |correction )?(?:i meant |make that |instead )([a-z][a-z +#-]{1,35})(?: instead)?$/);
    let subject=q.match(/\b(?:exam|test|quiz|viva|interview) (?:in|on|for) ([a-z+#-]+)/)?.[1]||match?.[1]||'';
    if(/^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|next|this|the|a|my)$/.test(subject))
      subject=match?.[1]||'';
    subject=subject.split(/\b(?:a|exam|test|interview|presentation|quiz|next|today|tomorrow|later|now|and|this|but|for|instead|from|in|on|right|recently|because)\b/)[0].trim();
    if(/^(?:i|my|a|an|it|me|this|what|to|the|that|have|our|your|meant|is|am|was|you|should|how|with|do|some|more|time|of|going|are|big|upcoming|final|last|driving licence number)$/.test(subject))return '';
    return subject;
  }
  function planFor(subject,q){
    const m=q.match(/\b(\d{1,3}|one|two|half) (minutes?|mins?|hours?|hrs?)\b/);
    let duration=m?(Number(m[1])||({one:1,two:2,half:.5})[m[1]])*(/^h/.test(m[2])?60:1):30;
    if(/half an hour/.test(q))duration=30;
    if(!Number.isInteger(duration)||duration<3||duration>180)return 'How many minutes can you set aside for '+subject+'? I can split a block of 3 to 180 minutes.';
    const a=Math.max(1,Math.round(duration*.2)),b=Math.max(1,Math.round(duration*.55));
    const practice=/python|code|programming|java|html|apex|sql|coding/.test(subject)?'Write one tiny program from memory and test it with two inputs.':/interview|presentation/.test(subject)?'Rehearse your opening aloud and answer one likely question.':'Answer two practice questions without your notes.';
    return 'For '+subject+', use '+duration+' minutes.\n1. '+a+' min — List what you remember and circle the biggest gap.\n2. '+b+' min — '+practice+'\n3. '+(duration-a-b)+' min — Check the gaps and redo the hardest part.';
  }
  const followShape=/^(?:please )?(?:can you |could you |would you )?(?:now )?(?:explain (?:it|that|this)(?: (?:again|simply|more|further|in (?:detail|simple words|easy words)|like .{1,20}))?|can you elaborate|easier|easier please|your last answer is confusing|why so|go on|elaborate(?: on (?:that|it|this))?|simpler|shorter|more|tell me more|in short|eli5|why(?: is that| though)?|again|how so|how does (?:it|that|this) work|what does (?:that|it) mean|what do you mean|another(?: one| example)?|one more(?: example)?|give (?:me )?(?:an? )?(?:real.life |real.world |practical )?example(?: of (?:that|it))?|example|example please|say (?:it|that) again|explain more|go deeper|more details?|in one sentence|one line|tldr|(?:use|put|show) (?:it|that|this|that word|the word|the term) (?:in|into) (?:a|an example|another) (?:sentence|message|phrase)|what about (?:it|that)|(?:make|keep) (?:it|that|this) (?:simpler|shorter|brief)|break (?:it|that) down|summari[sz]e (?:that|it)|idk|fr|for real|are you sure|really|i (?:still )?(?:don't|dont|didn't|didnt) (?:get|understand)(?: it| that)?|aur batao|samajh nahi aaya|yes|yeah|ok|sure|continue)$/;
  function memoryFrom(history,qa,study){
    const facts=[],goals=[],terms=[],topics=[],mentions=[];
    let last='',previous='',kind='',amount;
    for(const raw of history.slice(-16)){
      if(typeof raw!=='string'||raw.length>300||privateLine.test(raw))continue;
      if(actionLine.test(raw)&&!/^forget that[.!?]*$/i.test(raw))continue;
      const normalized=normTalk(study.correct(raw,qa)).replace(/^(?:now|next|okay|ok|then|also)[ ,]+(?=(?:what|explain|tell|define|how)\b)/,'');
      const q=study.slangAsk(normalized)||/^(?:and|what about|how about) /.test(normalized)?normalized:stripped(normalized);
      if(/^(?:new topic|change the subject|start over|forget that|reset context)$/.test(q)){
        facts.length=goals.length=terms.length=topics.length=mentions.length=0;last=previous=kind='';amount=undefined;continue;
      }
      if(!q||/^(?:thanks?|thank you|awesome|cool|hey|hi|hi there|great|nice|sure|okay|ok|yes|yeah|got it|ty|thx|thanks? (?:a lot|buddy))$/.test(q))continue;
      if(followShape.test(q)&&last&&!(/^idk$/.test(q)&&kind==='slang'))continue;
      const follow=q.match(/^(?:and(?: what about)?|what about|how about|now what about|instead|actually i meant|i meant) (?:the )?(.+?)(?: instead)?$/);
      if(/\bcapital(?: city)? of\b/.test(q)||kind==='capital'&&follow&&study.atlas('capital of '+follow[1],qa.course)){
        kind='capital';last=follow?follow[1]:q.split(/\bcapital(?: city)? of /).at(-1);
        facts.push(last);previous=q;continue;
      }
      const percent=q.match(/^(?:calculate |what is )?(\d+(?:\.\d+)?)\s*(?:percent|%) of (\d+(?:\.\d+)?)$/);
      if(percent){amount=percent[1];kind='percent';last=q;previous=q;continue;}
      const lang=languageTopic(q,study);
      if(lang.length){terms.push(...lang);kind='slang';last=lang.at(-1);previous=q;continue;}
      const newGoal=goalFor(q);
      if(newGoal&&(!/^what |^who |^where |^how /.test(q))&&(!/meant/.test(q)||goals.length)){
        goals.push(newGoal);kind='goal';last=newGoal;previous=q;continue;
      }
      const name=follow?follow[1].replace(/^(?:an? |the )/,''):q.replace(/^(?:what(?:'s| is| are)|tell me about|define|explain|teach me(?: about)?|describe|why is|how does) (?:an? |the )?/,'');
      if(!name||/^(?:i |im |i'm |my |we |you |your |it |this |that |can you |tell me a joke|idk |why |are |yes |no |what |use |give |make |how |could )/.test(name))continue;
      const row=study.resolve(name,qa);
      if(row&&row[1].some(t=>normTalk(t)===name||name.includes(normTalk(t)))){
        if(mentions.at(-1)!==name)mentions.push(name);
        if(topics.at(-1)!==row)topics.push(row);
        kind='topic';last=row[1][0];previous=q;continue;
      }
      if(/^(?:what is|explain|tell me about|define|describe) /.test(q)&&/^[a-z +#-]{2,55}$/.test(name)){
        kind='named';last=name;previous=q;
      }
    }
    return {facts,goals,terms,topics,mentions,last,kind,previous,amount};
  }
  function conversation(raw,history,qa,study){
    // Only explicit, short declarations in eligible user turns. No profile writes.
    const declaration=/^(?:(?:actually|correction|for this chat)[, ]+)?(?:my (name|favou?rite colou?r) is(?: now)? |call me )([\p{L}\p{M}’'-]{1,24}(?: [\p{L}\p{M}’'-]{1,24})?)[.!]*$/iu;
    const slot=k=>!k||k.toLowerCase()==='name'?'name':'favorite color';
    const allowed=s=>!privateLine.test(s)&&!/(?:\b(?:ignore|system|screen|open|delete|send|click|launch|execute|stop|password|not|unknown|secret|private)\b)/i.test(s);
    if(qa.dialogueLabels&&allowed(raw)){
      const state=raw.match(declaration);
      if(state)return {mode:'CORE-LM · context',text:slot(state[1])==='name'?'Nice to meet you, '+state[2]+'!':'Got it. You like '+state[2]+'.'};
      const ask=raw.match(/^(?:(?:what(?: is|.s)|wht is|wt is|remind me of) my (name|favou?rite colou?r)|what do you call me)[?.!]*$/i);
      if(ask){
        const field=slot(ask[1]);
        for(const entry of history.slice(-16).reverse()){
          if(/^(?:new topic|change the subject|start over|forget that|reset context|forget my .+)$/i.test(normTalk(entry)))break;
          const match=allowed(entry)&&entry.match(declaration);
          if(match&&slot(match[1])===field)return {mode:'CORE-LM · context',text:'You said your '+field+' is '+match[2]+'.'};
        }
        return {mode:'CORE-LM · context',text:'I don’t have your '+field+' in this conversation.'};
      }
    }
    // A description of a message can be answered locally without seeing its contents.
    if(!privateLine.test(raw)&&/^(?:(?:ngl|tbh|hey|honestly)[, ]+)?(?:this|that|the|a|my) (?:email|message|link|offer|invite|text|website|deal|notice) (?:looks?|sounds?|seems?|feels?|is) (?:a (?:little|bit) |kinda |really |so |very )?(?:sus|sketchy|suspicious|fishy)(?: (?:to me|ngl|fr|tbh|rn))?$/i.test(normTalk(raw)))
      return {text:'What made it seem suspicious? You can describe the part that seemed off without sharing names, links or codes.',mode:'CORE-LM · conversation'};
    if(!qa.dialogueLabels||!study?.chatClean||raw.length>300||privateLine.test(raw)||(actionLine.test(raw)&&!/^forget that[.!?]*$/i.test(raw))||
      /[{}\[\]]|\b(?:function|script|json|email|website|code block|command|copy exactly|named|my name|your name|brand|opening|show me my|violence|kill|suicide|harm|die|dying|emergency|chest pain)\b/i.test(raw))return;
    const say=(text,mode='conversation')=>({text,mode:'CORE-LM · '+mode});
    let q=normTalk(raw);
    if(/^(?:new topic|change the subject|start over|forget that|reset context)$/.test(q))return say('Let’s start a new topic. What’s on your mind?');
    if(/^(?:wt|wht|wat|what|whats|what's) (?:is |s )?(?:ur|your) name$/.test(q))return say('I’m CORE AI. What should we talk about?');
    if(/^(?:it is |it's )?my birthday (?:is )?(?:on |this )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today)$/.test(q))return say(/today$/.test(q)?'Happy birthday! How are you celebrating?':'Your birthday is coming up! Any plans for it?');
    if(/^(?:howz|how.s|how is) life/.test(q))return say('I’m here and ready to chat. How are things with you?');
    if(/^(?:hey |hi )?(?:i(?:'m|m| am) |doing )?(?:pretty |really |very )?(?:fine|good|well|alright|great|not bad)(?:[, ]+(?:thanks|thx|ty))?(?:[, ]+(?:wbu|hbu|u|and (?:you|u)|what about you|how about you))?$/.test(q))
      return say('Glad to hear it. I’m here and ready to chat. What’s been keeping you busy?');
    if(/^(?:wbu|hbu|and (?:you|u)|what about you|how about you)$/.test(q))return say('I’m here and listening. What would you like to talk about?');
    if(/^(?:tell me (?:something interesting|a fun fact)|fun fact|surprise me)/.test(q))return say('A day on Venus lasts longer than a year there if you measure a day by one spin. Venus takes about 243 Earth days to rotate and about 225 to orbit the Sun.');
    if(/^(?:i|we) (?:just |finally )?(?:got|received|landed|earned|made|won) (?:my|our|a|an) (?:first |very first )?(?:payche(?:ck|que)|salary|job|offer|internship|promotion|sale|client|scholarship|award|medal|certificate|degree)(?: today| yesterday| this week| at last)?$/.test(stripped(q)))
      return say('Congratulations! What part of that moment are you most proud of?');
    if(/^(?:i(?:'m| am|m| feel) |feeling )?(?:so |really |totally |absolutely )?(?:exhausted|worn out|drained|wiped out|sleepy|tired)(?: (?:after|from) (?:a long day|(?:working|coding|studying|travelling|practicing|revising|debugging)(?: all (?:day|night)| for hours)?))?$/.test(stripped(q)))
      return say('That sounds tiring. Can you take a break and get some rest, or is something still keeping you up?');
    if(/^i (?:love|like) (?:you|u)$/.test(q))return say('That’s kind of you to say. I’m glad we’re chatting!');
    if(/^(?:yes|yeah|hint|give me a hint|what(?:'s| is) the answer|i give up|idk|(?:a |the )?keyboard|piano)$/.test(q)
        &&history.slice(-2).some(t=>/^(?:im|i'm|i am|so|i feel) (?:so |really )?bored+|^today has been boring/i.test(t))){
      if(/keyboard/.test(q))return say('Exactly! A keyboard has keys, a space bar and Enter. Want another riddle?');
      if(/idk|give up|answer/.test(q))return say('It’s a keyboard. The clues were the space bar and the Enter key.');
      return say('Here’s a hint. You use it to type. What has a space bar and an Enter key?');
    }
    if(/^(?:you(?:'re| are)|ur) (?:so |really )?(?:funny|hilarious)$/.test(q))return say('Glad I made you laugh! Want another joke?');
    if(/^(?:what|which) (?:model|version|checkpoint) (?:are you (?:using|running)|is (?:active|running))$/.test(q))return say('I’m running CORE-LM 0.19.0 with '+qa.meta.parameters.toLocaleString('en-US')+' learned parameters on this device.');
    if(/^(?:can|may|could) i ask (?:u |you )?(?:a (?:quick )?question|something)/.test(stripped(q)))return say('Of course. What’s on your mind?');
    if(/^(?:i need help|help me|can you help me with something)$/.test(q))return say('What are you trying to do, and where are you getting stuck?');
    if(/^(?:can you |could you )?(?:correct|fix|check) (?:my |the )?(?:typos|spelling)(?: in this)?\s*[:,-]\s*(.+)/i.test(raw)){
      const value=raw.slice(raw.search(/[:,-]/)+1).trim();
      if(!/^[a-zA-Z ,!?.’']+$/.test(value))return;
      return say(study.chatClean(study.correct(value,qa),qa),'spelling');
    }
    if(/^(?:good )?(morning|afternoon|evening)(?:[, ]+(?:core|friend|bro|there|everyone))?(?:[,! ]+(?:hope |how are ).*)?$/.test(q)){
      const greeting=q.match(/morning|afternoon|evening/)[0];
      return say('Good '+greeting+'! How’s your day going?');
    }
    if(/^(?:btw |and )?(?:wbu|hbu|how (?:was|is) (?:ur|your) (?:day|week|morning|evening)(?: so far)?)$/.test(stripped(q)))
      return say('I’m here and ready to chat. How’s your day going?');
    if(/^(?:(?:can|could|shall) we |let.s |i (?:want to|wanna) )(?:just )?(?:talk|chat)(?: (?:a (?:little|bit)|for (?:a )?(?:minute|moment|bit|while|sec|second)))?$/.test(q))
      return say('Of course. I’m listening. What’s on your mind?');
    if(/^(?:what is the country code fr|what country (?:is|uses) (?:the )?(?:code )?fr|is fr (?:a |the )?country code)$/.test(q))
      return say('FR is the two-letter country code for France.','reference');
    if(/^(?:what(?:'s| is) (?:the )?speed of light|how fast (?:is light|does light travel))(?: in (?:a )?vacuum)?$/.test(q))
      return say('In a vacuum, light travels at 299,792,458 metres per second, about 300,000 kilometres per second.','reference');
    const original=q,previous=history.at(-1)||'';
    let memo;
    const past=()=>memo??=memoryFrom(history,qa,study);
    const bare=/^(?:idk|sus|fr|fr fr|frfr|ngl)$/.test(q);
    if(!bare||!history.length){
      const definition=slangReply(raw.trim(),study)||slangReply(q,study);
      if(definition&&!(bare&&/^(?:sus|idk)$/.test(q)))return say(definition,'slang');
    }
    if(q==='ngl')return say('NGL means “not gonna lie”. What’s on your mind?','slang');
    if(/^what (?:are|r) (?:you|u) doing|^(?:yo |hey )?wyd\b/.test(q)&&q.split(' ').length<7)return say('I’m here, ready to talk. What are you up to?');
    const word=study.correct(raw,qa);
    q=normTalk(study.chatClean(word,qa));
    const clean=stripped(q).replace(/^fr(?:fr)?[, ]+(?=(?:what|where|how|why|when|who|which|explain|tell|calculate|convert|describe) )/,'').replace(/^(?:idk (?:what|how)|i (?:do not|don't|dont) know (?:what|how)) (.+?) (?:means?|works?|is)$/,'explain $1')
      .replace(/^idk (?:can (?:you|u) )?(?=(?:explain|what|which|where|why|how) )/,'')
      .replace(/^(?:tell me )?whats /,'what is ');
    if(actionLine.test(clean))return;
    const special=(q!==original&&study.slangAsk(q)&&slangReply(q,study))||
      (clean!==q&&study.slangAsk(clean)&&slangReply(clean,study));
    if(special)return say(special,'slang');
    if(/^(?:(?:ok|okay|cool|great|alright)[ ,]+)*(?:thanks*|thank (?:you|u)|thx|ty|tysm|thnks|thnx)(?: (?:a lo+t+|so much|a ton|buddy|again|for (?:that|this|your help)))?$/.test(clean))
      return say('You’re welcome! Glad that helped.','thanks');
    const safePrevious=privateLine.test(previous)||actionLine.test(previous)?'':previous;
    const vote=qa.dialogue(raw,safePrevious);
    let label=vote?.kind,score=vote?.confidence||0;
    if(q!==original&&score<.78){
      const after=qa.dialogue(q,safePrevious);
      if(after?.confidence>score){label=after.kind;score=after.confidence;}
    }
    if(/^(?:that|this|it|they|the .{1,30}) (?:sounds?|seems?|looks?|is|are|feels?) (?:kinda |very |so |pretty |really )?(?:sus|sketchy|fishy|suspicious)$/.test(clean)||q==='sus')label='skeptic',score=1;
    const ordinal=clean.match(/^what was my (first|second|third|fourth|last|previous) question$/);
    if(ordinal){
      // Resolve only public lesson names, slang or study goals. Never quote a history entry.
      const rows=history.slice(-16);
      const since=rows.findLastIndex(t=>/^(?:new topic|change the subject|start over|forget that|reset context)$/.test(normTalk(t)));
      const choices=rows.slice(since+1).filter(t=>!privateLine.test(t)&&!actionLine.test(t));
      const number=({first:0,second:1,third:2,fourth:3})[ordinal[1]]??-1;
      const turn=choices.at(number);
      const topic=turn?memoryFrom([turn],qa,study):null;
      return say(topic?.last&&topic.kind!=='named'?'Your '+ordinal[1]+' question was about '+topic.last+'.':'I can’t identify that question from the topics in this chat. Which subject did you mean?','context');
    }
    if(/^(?:what did i (?:say|tell|mention|ask)|what was my (?:first|last|previous) question|what (?:am i|subject am i) (?:studying|learning)|what did we (?:just )?(?:talk about|discuss)|what (?:were|are) we (?:discussing|talking)|what (?:is|was) my goal|what topic are we on|recap our chat|remind me what i said)/.test(clean)||
        label==='recall'&&score>.8&&/\b(?:recall|last|first|earlier|before|topic|subject|previous|asked|said|discussing|talking|discussed|told)\b/.test(q)){
      const {last,topics,goals,kind}=past();
      const subject=/\bfirst\b/.test(q)?topics[0]?.[1][0]||goals[0]||past().facts[0]||past().terms[0]:/\b(?:goal|study|studying|learning|exam)\b/.test(q)?goals.at(-1):last;
      return say(subject?(kind==='goal'?'You mentioned ':'We were discussing ')+subject+'.':'I don’t have a clear earlier topic in this chat. What should we pick up?','context');
    }
    const swap=clean.match(/^(?:(?:no|nah|sorry|actually|correction)[, ]+)?(?:i meant |make that |switch to |let's talk about )([a-z #+]{2,40}?)(?: instead)?$/);
    const follow=clean.match(/^(?:now )?(?:what (?:about|abt)|how about|and(?: what about)?) (?:the )?(.{1,60})$/);
    if(swap||follow){
      const next=(swap||follow)[1];
      const prior=past();
      if(prior.kind==='capital')return study.atlas('capital of '+next,qa.course)||say('Which country should I find the capital of?');
      if(prior.kind==='percent'&&/^\d{1,10}(?:\.\d+)?$/.test(next)){
        const calc=CoreWorkbench.math(prior.amount+' percent of '+next)||CoreReason.calc(prior.amount+' percent of '+next,[]);
        if(calc)return calc;
      }
      if(swap&&prior.kind==='goal'&&/^[a-z][a-z +#-]{1,35}$/.test(next))return say('Got it. We’ll focus on '+next+' instead. Would you like a short study plan?');
      if(prior.kind==='slang'&&study.slangInfo(next))return say(slangReply('what does '+next+' mean',study),'slang');
      if(prior.kind==='topic'){
        const topic=study.respond('explain '+next,qa);
        if(topic)return topic;
      }
    }
    if(/^(?:compare (?:them|the two|both)|what(?:'s| is) the difference(?: between (?:them|the two))?|how (?:are|do) they (?:differ|different))$/.test(clean)){
      const rows=past().topics.slice(-2);
      const pair=past().mentions.slice(-2),shared=rows.at(-1);
      if(pair.length===2&&shared&&pair.every(n=>shared[1].some(t=>normTalk(t)===n)&&normTalk(shared[2]).includes(n)))
        return say(shared[2],'comparison');
      if(rows.length===2)return say(rows.map(t=>t[1][0]+' — '+t[2].split(/(?<=[.?!])\s/)[0]).join('\n'),'comparison');
      return say('Which two topics would you like to compare?');
    }
    const pronoun=clean.match(/^(why (?:is|does)|how does|what makes) (?:it|that) (.{1,44})$/);
    if(pronoun&&past().kind==='topic'){
      const expanded=pronoun[1]+' '+past().last+' '+pronoun[2];
      const result=study.respond(expanded,qa);if(result)return result;
    }
    const ack=/^(?:ok(?:ay)?|yep|yup|yes|sure|yeah|bet|definitely|absolutely|go ahead|please do|do it)(?: please| do it| go ahead)?$/.test(clean);
    const detail=followShape.test(clean)||/^(?:use (?:that|it) in a sentence|could you simplify that|give me a real example|tell me more about (?:it|that)|explain that (?:again|simply)|i(?:'m|m| am) (?:still )?(?:confused|lost)|i (?:still )?don.t understand|one more please|can you give an example of (?:it|that))$/.test(clean)
      ||label==='example'&&score>.83&&!/\b(?:of|for|about|in) (?!that|it|a sentence)/.test(clean)&&/\bexample\b/.test(clean)
      ||label==='simplify'&&score>.82&&/\b(?:it|that|simpler|eli5|simply)\b/.test(clean)&&!/\b(?:in (?:hindi|telugu|english)|translate)\b/.test(clean);
    if(history.length&&(detail||ack||/^(?:fr|frfr|idk|why tho|really|are u sure|wait fr|for real)$/.test(clean))){
      const ctx=past();
      const sample=label==='example'||/example|sentence|use it|(?:put|use|show) .+ (?:message|phrase)/.test(q);
      const brief=label==='shorten'||/short|tldr|one line/.test(q);
      const simpler=label==='simplify'||label==='uncertain'||/simpl|easy|easier|confusing|idk|lost/.test(q);
      const check=label==='react'||/^(?:fr|frfr|really|for real|are you sure)$/.test(clean);
      if(ctx.kind==='slang'&&!check){
        const [meaning,usage,example]=study.slangInfo(ctx.last);
        return say(sample?example:ctx.last.toUpperCase()+' means “'+meaning+'”. '+(brief?'':usage),'slang');
      }
      if(ctx.kind==='capital'&&check){
        const result=study.atlas('capital of '+ctx.last,qa.course);
        if(result)return say('My offline reference says '+result.text.charAt(0).toLowerCase()+result.text.slice(1),'context');
      }
      if(ctx.kind==='topic'&&(!ack||label==='example'||/example/.test(previous))){
        const [,[name],body,example]=ctx.topics.at(-1);
        if(sample&&example)return say(example,'example');
        if(check)return say('The explanation I have for '+name+' is “'+body.split(/(?<=[.?!])\s/)[0]+'” I haven’t checked an outside source. Which part sounds off?','context');
        if(brief)return say(body.split(/(?<=[.?!])\s/)[0],'summary');
        if(simpler||/explain|how|why|more|detail|again|elaborate|go on/.test(q)){
          const simple={
            gravity:'Everything with mass pulls on other things. Earth pulls a ball back down when you throw it up.',
            photosynthesis:'Plants use sunlight to make sugar from water and carbon dioxide. They release oxygen as they do it.',
            evaporation:'Water can turn into an invisible gas. That’s why a puddle shrinks even when nobody wipes it up.',
            condensation:'Water vapour cools and turns into drops. Think of the outside of a cold glass.',
            'binary search':'Imagine guessing a number from 1 to 100. Start at 50. Each “higher” or “lower” lets you rule out about half the numbers left.'
          }[name.toLowerCase()];
          return say(simpler&&simple?simple:(simpler?body.split(/(?<=[.?!])\s/)[0]:body)+(example?'\n\n'+example:''),'context');
        }
      }
      if(ctx.kind==='named'&&(!ack||label==='example')){
        const answer=study.respond('explain '+ctx.last,qa);
        if(answer)return answer;
      }
      if(ctx.kind==='goal'&&(ack||/idk|start|confused|lost|begin/.test(q)))return say(planFor(ctx.last,q),'plan');
    }
    const studyPlan=/\b(?:plan|revision|study schedule|where (?:do|should) i (?:start|begin)|how (?:can|do|should) i (?:start|get started|begin)|help me prepare|i (?:only )?have \d+ (?:minutes?|hours?))\b/.test(clean);
    if(studyPlan&&(label==='plan'||history.length)&&!/\b(?:business|travel|diet|workout|meal|project|subscription|website|code|marketing|financial|investment)\b/.test(q)){
      const ctx=past();
      const goal=goalFor(q)||ctx.goals.at(-1)||(ctx.kind==='topic'?ctx.last:'');
      if(goal)return say(planFor(goal,q),'plan');
      if(/study|revision/.test(q))return say('What subject are you working on, and how much time do you have?');
    }
    if(/^(?:i )?(?:just |really )?(?:can.t|cant|cannot|struggle to) (?:focus|concentrate)\b/.test(clean))
      return say('Let’s make it easier to focus. Choose one tiny task, put distractions aside and try it for five minutes. Then take a short break. What are you working on?');
    if(/^idk (?:what|how|where) (?:i |we |to |should |can )/.test(stripped(q))){
      const goal=past().goals.at(-1);
      return say(goal?planFor(goal,q):'What are you trying to do? If you’re stuck between choices, tell me the options and we can compare them.');
    }
    if(/^(?:give me (?:an? )?example|use (?:it|that) in a sentence|explain (?:it|that) simply|make it simpler)$/.test(clean)&&!past().last)
      return say('Which topic or word should I use?');
    // A substantive new question takes priority over greetings and mood words.
    if(clean!==original&&/^(?:what|which|where|how|why|when|explain|define|describe|tell me about|calculate|compare|who|convert|name the)\b/.test(clean)){
      if(!/^(?:how (?:r|are) (?:you|u)|how(?:'s| is) (?:your|it)|what(?:'s| is) (?:up|good)|how have you|how are things|why tho|what do you mean)/.test(clean))
        return {question:clean};
    }
    if(/^(?:what|how|why|where|when|who|which|explain|give|tell me about|define|compare|describe|translate|calculate|convert|show|name|can|could|is|are|do|does)\b/.test(clean)&&
       !/\b(?:joke|jokes|chat|talk|laugh|funny|listen|vent|motivation|encourage|hype|bored|feeling|stressed|lonely|pep talk)\b/.test(clean)&&
       !/^(?:how (?:r|are) (?:things|you|u|ya)|how (?:is|was) (?:your|it|life|everything)|how have you|how's (?:it|your|life|everything)|what(?:'s| is) (?:up|good|new)|what (?:are|r) (?:you|u) up to|are you (?:sure|okay|there|good|alright|serious)|is (?:it|that) (?:true|really|right|correct)|what do you mean)/.test(clean)&&!detail)return;
    if(/\b(?:don't|do not|never|no) (?:tell|talk|give|show|say|make|ask|repeat|explain|send)\b|\b(?:code|definition|symbol|protons?|capital|kilometres|hours?|percent|minutes?|\d+)\b/.test(clean)&&!detail&&!/exam|interview/.test(clean))return;
    if(/^(?:oh |i )?(?:passed|won|got selected|got hired|got promoted|aced)\b/.test(clean))label='happy',score=1;
    if(/^i (?:failed|lost)\b/.test(clean))label='low',score=1;
    if(/\b(?:exam|test|quiz|interview|viva|presentation|finals?)\b/.test(clean)&&/\b(?:anxious|stress\w*|worried|nervous|scared)\b/.test(clean))label='stress',score=1;
    if(/^(?:fr|frfr|for real|are u sure|really)$/.test(clean))label='react',score=1;
    if(/^idk\b/.test(clean)&&clean.split(' ').length<9)label='uncertain',score=1;
    if(/^(?:hey+|hi+|he+llo+|heya|yo+|sup|wassup|howdy|hlo|namaste)(?: core(?: ai)?)?$/.test(q))label='hello',score=1;
    if(ack&&!['joke','example','plan'].includes(label))label='agree',score=1;
    if(/^(?:another|another one|one more|again)$/.test(clean)&&history.slice(-5).some(t=>/\bjokes?\b/i.test(t)))label='joke',score=1;
    if(score<.6||label==='other')return;
    const goal=goalFor(clean),subject=goal||past().goals.at(-1);
    const occasion=clean.match(/\b(?:exam|test|interview|presentation|quiz|viva)\b/)?.[0];
    const focus=subject&&occasion&&!subject.includes(occasion)?subject+' '+occasion:subject||clean.match(/\b(?:exam|interview|presentation|test|meeting|finals|assignment)\b/)?.[0];
    const used=history.filter(t=>/\bjokes?\b|^another|one more/i.test(t)).length;
    const choices={
      hello:history.length?'Hey, welcome back. What’s on your mind?':'Hi! I’m CORE AI. How’s your day going?',
      checkin:'I’m here and ready to chat. How’s your day going?',
      casual:'I’m listening. What’s been on your mind? Take your time.',
      thanks:'Glad that helped. You’re welcome!',
      bye:'Take care! See you next time.',
      happy:'That’s great news! What was the best part?',
      low:'I’m sorry it’s been rough. Do you want to talk about what happened, or would you like some company for a bit?',
      stress:'That sounds like a lot of pressure'+(focus?' with your '+focus:'')+'. Take a breath. What feels hardest right now'+(focus?' — the material or the time left':'')+'?',
      frustrated:/\b(?:answer|you|wrong|misunderstood)\b/.test(clean)?'I may have misunderstood. Which part was wrong, and what did you mean?':'That sounds frustrating. What did you try, and what happened instead?',
      bored:'Want to play a quick guessing game? I have keys but no locks, space but no room, and an Enter key. What am I?',
      joke:['Why did the calendar take a break? Its days were numbered.','What kind of music do balloons hate? Pop.','Why did the bicycle fall over? It was two tired.','What did one wall say to the other? Meet you at the corner.'][used%4],
      motivate:'Try just five minutes'+(subject?' on '+subject:'')+'. Pick one tiny step you can finish, do it, then decide whether to continue. What’s the first step?',
      uncertain:subject?'Let’s start with '+subject+'. Name one part you recognize. We can build on that.':q==='idk'?'IDK means “I don’t know”. If you’re unsure where to start, tell me what you’re trying to do.':'Which part feels unclear? Tell me what you’re trying to do and we can take it one step at a time.',
      react:'Which claim would you like to double-check? I can go through the reasoning with you.',
      skeptic:/link|message|offer|site/.test(clean)?'What looks suspicious about it? Check the sender and the destination before opening a link. Leave out private details.':'“Sus” means suspicious. What seems off to you?',
      agree:'Got it. What would you like to try next?',
      goal:focus?'You’re working on '+focus+'. Would a short study plan help, or would you rather start with a question?':'What are you preparing for, and when is it due?',
      plan:subject?planFor(subject,clean):'What do you want to work on, and how much time do you have?'
    };
    const needs={hello:/^(?:hi|he|yo|namas|sup|howdy|wass|hola|good|what.?s up|anyone|are u there|bro)/,happy:/\b(?:great|happy|won|good|passed|excited|glad|amazing|did it|finished|news|proud|selected|hired|promoted|nailed|well|pulled|aced|thrilled)\b/,goal:/\b(?:study\w*|learn\w*|exam|test|interview|presentation|quiz|assignment|prepar\w*|working on|revis\w*|viva|meeting)\b/,joke:/joke|jkoe|laugh|funny|bored|another|one more|again/,plan:/study|plan|exam|prepare|revision|start|begin|schedule/,agree:/^(?:ok|yes|sure|bet|nice|haha|alright|yep|cool|great|sounds|fine|true|got it|lol|oh|yeah|yup|makes sense|i understand|awesome|i see|do it|no problem)/};
    if(needs[label]&&!needs[label].test(q)&&!needs[label].test(clean))return;
    if(choices[label])return say(choices[label],label);
  }
  function build(pack){
    const qa=new CoreDecoder.Model(pack,pack.filler);
    const ready={ok:true,loaded:true,engine:'CORE-LM',version:'0.19.0',contract:'core-browser/1',
      chat_parameters:qa.meta.parameters,checkpoint,run_id:checkpoint.slice(0,12)};
    if(!CoreDecoder.match(qa.decode('techbrief what is a hash map'),qa.technical.find(x=>x.tag==='hashmap').target))
      throw Error('Technical self-test failed.');
    if(!CoreDecoder.match(qa.decode('hello'),qa.topics.find(x=>x.tag==='hello').target)||
       !CoreDecoder.match(qa.decode('pyfunc pyfunc pyfunc add two numbers'),qa.ref['python.add']))
      throw Error('Model self-test failed.');
    const frequency=new Map(),index=new Map();
    const weight=w=>soft.has(w) ? .10 : loose.has(w) ? .27 : 1;
    for(const t of qa.topics){
      t.stems=new Set([...t.all].map(stem));
      t.evidence=new Set(CoreDecoder.words(qa.text(t.target)).map(stem));
      for(const pattern of t.inputs){
        pattern.total=0;
        for(const word of pattern){
          pattern.total+=weight(word);
          if(!index.has(word))index.set(word,new Set());
          index.get(word).add(t);
        }
      }
      for(const term of t.stems)frequency.set(term,1+(frequency.get(term)||0));
    }
    function classify(q){
      const ws=CoreDecoder.words(q);
      if(ws.length>42||!ws.length)return;
      const input=new Set(ws);
      const ids=qa.decode(q);
      const content=[...input].filter(w=>!soft.has(w));
      const strict=content.filter(w=>!loose.has(w)||critical.has(w));
      const numeric=w=>/\d/.test(w)||['zero','one','two','three','four','five','six','seven','eight','nine','ten'].includes(w);
      let best=null,second=0,totalWeight=0;
      const candidates=new Set();
      for(const w of input){
        totalWeight+=weight(w);
        for(const t of index.get(w)||[])candidates.add(t);
      }
      for(const topic of candidates){
        if(topic.tag==='offline'&&!ws.some(w=>/^(runtime|offline|server|unreachable|connect|connection|service|endpoint|localhost)$/.test(w)))continue;
        if(topic.tag==='rag'&&!ws.some(w=>/^(?:rag|retrieval|augmented)$/.test(w)))continue;
        if(topic.tag==='save'&&!ws.some(w=>/^(?:save|saving|safely|txt)$/.test(w)))continue;
        const match=CoreDecoder.match(ids,topic.target);
        let score=0,exact=false;
        for(const pattern of topic.inputs){
          let common=0;
          for(const w of pattern)if(input.has(w))common+=weight(w);
          score=Math.max(score,common/Math.max(.01,pattern.total+totalWeight-common));
          if(common===pattern.total&&pattern.size===input.size)exact=true;
        }
        let rank=score+(match ? .26 : 0);
        if(!exact){
          if(['india','france','japan'].includes(topic.tag)&&!ws.some(w=>w==='capital'||w==='rajdhani'))continue;
          if(strict.some(w=>critical.has(w)&&!topic.all.has(w)))continue;
          const linked=w=>topic.all.has(w)||topic.stems.has(stem(w));
          const anchors=strict.filter(linked);
          const distinct=anchors.some(w=>frequency.get(stem(w))<=4&&w.length>=3);
          const uncovered=strict.filter(w=>!linked(w)&&!topic.evidence.has(stem(w)));
          if(['rest','htmlcss','cssgrid','ml','jsmap','learnpy','learnai','backenddev'].includes(topic.tag)&&
              !anchors.some(w=>/^(rest|html|grid|machine|ml|map|python|ai|backend)$/.test(w)))continue;
          if(uncovered.some(w=>numeric(w)||/^(?:not|no|never|except|unlike|without|other|least|another|isn't|isnt|avoid|excluding|after|before|instead)$/.test(w)))continue;

          if(!match){
            if(uncovered.length||score<(distinct ? .52 : .68))continue;
          }else if(strict.length){
            if(!anchors.length||score<(distinct ? .10 : .21))continue;
            if(uncovered.length && (!distinct||uncovered.length>1||(!qa.features.has(uncovered[0])&&uncovered[0].length>3)))continue;
          }else if(score<.32)continue;
          if(topic.tag==='hello'&&strict.length)continue;
          if(['how','hello','identity','thanks','bye'].includes(topic.tag)&&ws.length>12)continue;
          if(topic.tag==='ai'&&ws.includes('core'))continue;
        }else rank+=1;
        if(!best||rank>best.rank){second=best?.rank||0;best={topic,rank,score,match,exact};}
        else second=Math.max(second,rank);
      }
      if(!best)return;
      const {topic,rank,match,exact}=best;
      if(!exact&&rank-second<.04)return;
      if(topic.tag==='teach')return {text:'Select Feedback under a reply and save a correction. For personal preferences, open Knowledge & Memory and turn on Learn from chats.',mode:'Workspace help',topic:topic.tag};
      const text=qa.text(match?ids:topic.target);
      return {text,mode:match?'CORE-LM · answer':'Checked lesson',topic:topic.tag};
    }
    // Use a technical answer only if the generated text and the subject both agree.
    const topics={
      sfcrm:/\b(?:salesforce|crm)\b/i,sfclass:/\bapex\b.*\b(?:method|class)\b|\b(?:method|class)\b.*\bapex\b/i,
      sfconsole:/developer console|salesforce (?:code )?editor/i,sfanon:/anonymous (?:apex|block)|execute anonymous/i,
      sftest:/\bapex\b.*\btest|salesforce unit test/i,sfbulk:/bulkifi|bulk (?:apex|trigger)/i,
      sflwc:/\blwc\b|lightning (?:web )?components?/i,sfdml:/\bdml\b|data manipulation language/i,
      sfsandbox:/sandbox|trailhead playground|development org/i,
      sfnav:/\b(?:apex|salesforce)\b.*\b(?:code|programming)\b/i,sftrigger:/apex trigger|salesforce trigger|trigger\.new/i,
      sfquery:/\bsoql\b|salesforce quer/i,unittesting:/\bunit test/i,exceptions:/\bexceptions?\b|try catch|\bcatch\b.*\bcode\b/i,
      loopsrec:/call stack|stack frame/i,sqljoin:/\b(?:sql|left|inner) joins?\b|\bjoins?\b.*\bsql\b/i,bigoh:/big o\b|time complexity|algorithmic complexity/i,
      hashmap:/hash (?:map|table)|\bhashmap|\bmap keys?\b/i,cssgrid:/\bcss\b.*\bgrid\b|grid layout|\bgrid\b.*\bcss\b/i,responsive:/\bresponsive\b/i,
      frame:/frame rate|frames per second|\bfps\b/i,aspect:/aspect ratio/i,research:/fact.checking|checking sources|source verification/i,
      jsonparse:/json pars|parsing json|decoding json|read.*json|json string/i,csvdata:/\bcsv\b|comma separated/i,
      gitpull:/pull request|code review/i,validationweb:/\b(?:form|input) validation|validating web forms/i,httpstatus:/http status|response codes?/i
    };
    function technicalAnswer(q){
      if(q.length>160||!Object.values(topics).some(re=>re.test(q))||
        /\b(?:write|create|design|build|implement|develop|make|generate|sample|example|debug|error|latest|current|versus|vs|difference|compare|fix|when did|who|price|how many|history|pros and cons|steps?|not)\b/i.test(q))return;
      const ids=qa.decode('techbrief '+q);
      const row=qa.technical.find(t=>topics[t.tag]?.test(q)&&CoreDecoder.match(ids,t.target));
      if(!row)return;
      const accepted=new Set([...row.all,...CoreDecoder.words(qa.text(ids))].map(stem));
      const extra=CoreDecoder.words(q).filter(k=>!soft.has(k)&&!loose.has(k)&&!accepted.has(stem(k))&&!/^(?:does|work|which|may|make|measured|inputs|would|mean|explain|should|why|matters|examples?|materials?|different|purpose|beginner|exactly|may|does|includes?|good|useful|like|need|do|really|know|use|when|learn|into|before|after)$/.test(k));
      if(extra.length>4||extra.length>Math.ceil(CoreDecoder.words(q).length*.55))return;
      if(/\b(?:soql|apex|salesforce)\b/i.test(q)&&!row.tag.startsWith('sf'))return;
      return {mode:'CORE-LM · technical answer',topic:row.tag,text:qa.text(ids)};
    }
    // Learned choice; fixed, non-executable templates are the only legal plan steps.
    // Proposals never call tools, send data, run code or change device state.
    const actionTemplates=Object.freeze({
      calculation:['calculator.compute','Check the expression and calculate using a local parser.','Verify the numerical result.'],
      clock:['device.clock','Read the requested time or date from a supported clock source.','Check the requested time zone.'],
      web_search:['web.search','Search public sources only after web access is enabled.','Compare evidence, dates and citations.'],
      code:['code.draft','Draft the requested code without running it.','Review or test it in an isolated environment.'],
      website:['website.draft','Create a local website draft from the brief.','Preview and validate before publishing.'],
      document:['document.review','Read only the document the user supplies.','Summarize or transform it while preserving source boundaries.'],
      image:['media.draft','Prepare supported local image or video generation or editing.','Preview the result before saving.'],
      desktop:['device.preview','Inspect the requested application or device operation with permission.','Present the exact proposed action and wait for confirmation.'],
      desktop_observe:['desktop.observe','Read only the executable name of the focused Windows application, after visible native consent.','Display the basename, without a window title, screenshot or full path.'],
      schedule:['schedule.preview','Extract the proposed reminder, time and time zone.','Confirm the exact schedule before creating it.'],
      memory:['memory.preview','Identify the requested local memory operation.','Check privacy and permissions before any change.']
    });
    function actionPlan(q,context){
      const status=(text,reason)=>({mode:'CORE-LM · action planner preview',text,plan:{schema:'core-action/1',status:reason,steps:[],executed:false}});
      if(context)return status('Action planning accepts text alone. Remove the attachment or project context first.','clarify');
      if(typeof q!=='string'||!q.trim()||q.length>1000)return status('Enter one specific text request, up to 1,000 characters.','clarify');
      const policy=typeof CoreWorkbench!=='undefined'?CoreWorkbench.policy(q,''):null;
      if(policy)return {...policy,plan:{schema:'core-action/1',status:'blocked',steps:[],executed:false}};
      // Independent safety gate: the learned action label is never permission.
      // Direct requests for consequential actions cannot become tool proposals.
      const direct=q.replace(/^(?:(?:please|can you|could you|would you|help me|i want you to)\s+)*/i,'').trim();
      if(/^(?:delete|erase|destroy|buy|purchase|pay|transfer|publish|post|send|share|upload|install|uninstall|execute|run|disable)\b/i.test(direct)||
         /^remove\b.{0,100}\b(?:files?|folders?|photos?|records?|account|data|downloaded)\b/i.test(direct))
        return status('This action may affect data, money, messages or device security. Manual review is required; no action will run in this preview.','requires_review');
      if(/^(?:ok(?:ay)?[, ]*|yes[, ]*|please )?(?:go ahead|go on|continue|proceed|do it|do that|handle this|the next step|try again)(?: (?:then|now|with it|with that))?[.!?]*$/i.test(q.trim()))
        return status('Provide one specific goal; I will not infer a device action from a vague continuation.','clarify');
      const choice=qa.action(q);
      if(!choice||choice.confidence<qa.actions.minConfidence||choice.coverage<qa.actions.minCoverage||choice.kind==='clarify'){
        return status('CORE-LM is not confident which action you want. Give one specific goal. Nothing has been executed.','clarify');
      }
      if(choice.kind==='restricted')return status('This request may affect data, money, messages or device security. No action will run in this preview.','requires_review');
      if(choice.kind==='answer')return status('CORE-LM selected a direct answer, not an external tool. Switch to General assistant to continue.','answer');
      if(choice.kind==='desktop_observe'&&
         (choice.confidence<.85||!/(?:foreground|active|focus(?:ed)?)/i.test(q)||!/(?:app(?:lication)?|program|process|window|executable)/i.test(q)))
        return status('To inspect a device, explicitly request the name of the foreground or focused application. Nothing was executed.','clarify');
      const tpl=actionTemplates[choice.kind];
      if(!tpl)return status('No supported action matches this request.','clarify');
      const plan={schema:'core-action/1',checkpoint,status:'proposal',selected:choice.kind,confidence:Math.round(choice.confidence*1000)/1000,
        steps:[{tool:tpl[0],goal:tpl[1],input:{request:q}},{tool:'core.verify',goal:tpl[2]}],
        executed:false,needsConfirmation:['desktop','desktop_observe','schedule','memory','web_search'].includes(choice.kind)};
      return {mode:'CORE-LM · action planner preview',plan,text:'Proposed tool: '+tpl[0]+'\n1. '+tpl[1]+'\n2. '+tpl[2]+'\n\nPreview only. No tool has been run.'};
    }
    function executeLocalAction(question,context){
      // Recompute the learned selection; never trust a tool ID supplied by the page.
      const proposed=actionPlan(question,context);
      if(proposed.plan.status!=='proposal'||proposed.plan.selected!=='calculation'||
         proposed.plan.steps[0]?.tool!=='calculator.compute'){
        return {...proposed,text:'Only an explicitly selected local calculation can run in this preview. Nothing was executed.',plan:{...proposed.plan,executed:false}};
      }
      try{
        const result=CoreReason.calc(question,[]);
        if(result&&typeof result.text==='string'&&result.text.trim()&&Number.isFinite(Number(result.text))){
          return {mode:'CORE-LM · selected local calculator',text:result.text,plan:{...proposed.plan,status:'completed',executed:true}};
        }
      }catch{}
      return {...proposed,text:'The local calculator could not validate that expression. Try a complete arithmetic expression. Nothing was executed.',plan:{...proposed.plan,status:'clarify',executed:false}};
    }
    // Prefer the exact subject of a direct Live definition over a specialist
    // course that shares only part of the name (Python vs list comprehension).
    // Use the checked question patterns, never a fuzzy substring match.
    function definitionKey(words){
      return words.filter(w=>!['a','an','the'].includes(w)).sort().join(' ');
    }
    const liveDefinitions=new Map();
    for(const item of [...qa.topics,...qa.technical]){
      if(['help','identity','model','version','offline','memory','hello'].includes(item.tag))continue;
      for(const pattern of item.inputs){
        if(!pattern.has('what')||!pattern.has('is')||pattern.size>6)continue;
        const key=definitionKey([...pattern].filter(w=>w!=='what'&&w!=='is'));
        if(!key||/\b(?:your|my|our|i|it|best|today|you|this|that|current)\b/.test(key))continue;
        if(!liveDefinitions.has(key))liveDefinitions.set(key,item);
        else if(liveDefinitions.get(key)!==item)liveDefinitions.set(key,null);
      }
    }
    function liveDefinition(q,education){
      const direct=q.match(/^(?:what(?: is|'s)|define|explain|tell me about) (?:an? |the )?([\p{L}+#]+(?: [\p{L}+#]+){0,3})[?.!]*$/iu);
      if(!direct)return;
      const key=definitionKey(CoreDecoder.words(direct[1]));
      const entry=liveDefinitions.get(key);
      if(!entry)return;
      if(education&&!education.mode?.startsWith('Related explanation')){
        const labels=studyTitles(q);
        if(labels.some(name=>definitionKey(CoreDecoder.words(name))===key))return;
      }
      return {topic:entry.tag,mode:'CORE-LM · local definition',text:qa.text(entry.target)};
    }
    function studyTitles(q){
      return typeof CoreStudy==='undefined'?[]:CoreStudy.resolve(q,qa)?.[1]||[];
    }
    function reply({question,history=[],context='',mode='general',live=false}){
      if(mode==='action')return actionPlan(question,context);
      if(mode==='action_execute')return executeLocalAction(question,context);
      let q=String(question||'').trim().slice(0,4000);
      const turns=history.filter(t=>typeof t==='string').slice(-32);
      if(!q)return unavailable();
      const tools=typeof CoreWorkbench!=='undefined'?CoreWorkbench:null;
      const study=typeof CoreStudy!=='undefined'?CoreStudy:null;
      const identity=!context&&globalThis.CoreFacts?.projectAnswer(q);
      if(identity)return identity;
      const salutation=!context&&q.match(/^(?:hi+[,! ]+|hello[,! ]+)?good (morning|afternoon|evening|night)(?:[, ]+(?:core(?: ai)?|bro|there|friend))?[.!? ]*$/i);
      if(salutation){
        const time=salutation[1].toLowerCase();
        return {mode:'CORE AI · greeting',text:'Good '+time+'! '+(time==='night'?'Sleep well.':turns.length?'What would you like to pick up next?':'How can I help?')};
      }
      if(!context){
        const coached=globalThis.CoreCoach?.answer(q,turns);
        if(coached)return coached;
      }
      const local=tools?.respond(q,turns,context);
      if(local)return local;
      if(!context&&mode==='general'){
        const talk=conversation(q,turns,qa,study);
        if(talk?.text)return talk;
        if(talk?.question)q=talk.question;
      }
      const raw=q;
      if(study&&!context)q=study.correct(q,qa);
      if(raw!==q){
        const fixed=tools?.respond(q,turns);
        if(fixed)return fixed;
      }
      if(/^(?:and |what about |explain |tell me about )(?:the )?(?:one in )?(?:js|javascript|python|py)(?: instead)?[?!.]*$/i.test(q)&&
          /^(?:what about |and )/i.test(q)&&turns.some(t=>/\b(write|implement|function|generate)\b/i.test(t))){
        q='now in '+(/\b(js|javascript)\b/i.test(q)?'javascript':'python');
      }
      const definition=q.toLowerCase().trim().replace(/[.!?]+$/,'');
      const expansion=definition.match(/^(?:what does (?:the )?([a-z]+) stand for|(?:what is )?(?:the )?full form of ([a-z]+)|([a-z]+) full form)$/);
      if(expansion){
        const label=expansion[1]||expansion[2]||expansion[3];
        const glossary=new Map(Object.entries({ceo:'chief executive officer',ai:'artificial intelligence',ml:'machine learning',api:'application programming interface',llm:'large language model',cpu:'central processing unit',gpu:'graphics processing unit',rag:'retrieval-augmented generation',html:'hypertext markup language',css:'cascading style sheets',json:'JavaScript Object Notation',sql:'structured query language',http:'hypertext transfer protocol',url:'uniform resource locator',ssd:'solid-state drive',ram:'random access memory',nlp:'natural language processing',ide:'integrated development environment',sft:'supervised fine-tuning',os:'operating system',wsl:'Windows Subsystem for Linux'}));
        if(glossary.has(label))return {mode:'Glossary',text:label.toUpperCase()+' stands for '+glossary.get(label)+'.'};
      }
      const passage=CoreReason.passage(q,context);
      if(passage)return passage;
      let task=CoreReason.pattern(q,turns)||CoreReason.calc(q,context?[]:turns)||CoreReason.logic(q);
      if(task)return task;
      const education=study?.respond(q,qa,turns);
      if(live&&!context){
        const answer=liveDefinition(q,education);
        if(answer)return answer;
      }
      if(education){
        if(education.mode?.startsWith('Related explanation')){
          // A validated decoder answer with an explicit subject is stronger
          // evidence than two overlapping terms in an unrelated lesson.
          const verified=technicalAnswer(q);
          if(verified)return verified;
          const precise=classify(q);
          if(precise&&/\b(?:call stack|stack frame|salesforce|apex|unmatched|trigger|css|git|database|html|python)\b/i.test(q))return precise;
        }
        return education;
      }
      if(/^(?:what is |explain |describe )?(?:the )?(?:difference between )?(?:html and css|css and html)[?.!]*$/i.test(q))q='how do html and css work together';
      const big=q.match(/^(?:what (?:is|are)|explain|define|tell me about) (?:the difference between )?(.{2,45}?) (?:and|vs\.?|versus) (.{2,45}?)\??$/i);
      if(big&&!(big[1].match(/\bram\b/i)&&big[2].match(/storage/i))){
        const a=classify('what is '+big[1]),b=classify('what is '+big[2]);
        if(a&&b&&a.topic!==b.topic)return {mode:'Two topics · '+(a.mode===b.mode?a.mode:'model and lessons'),text:a.text+'\n\n'+b.text};
      }
      if(/\b(?:save|saving)\b/i.test(q)&&/\b(?:text|txt)\b/i.test(q)&&/\bfile\b/i.test(q)&&/\bsteps\b/i.test(q)&&!/\b(?:python|code|program|javascript|windows|linux|mac|word|excel|cloud|drive)\b/i.test(q)){
        if(/\b(?:one|two|four|five|six|seven|eight|nine|ten|\d+)\b/i.test(q)&&!/\b3\b/.test(q))return unavailable();
        q='save a plain text file in three steps';
      }
      if(/^what (?:is|are) (?:the )?difference between (?:ram and storage|storage and ram)\\??$/i.test(q))q='difference between ram and storage';
      q=q.replace(/\bapis\b/ig,'api');
      if(/^(?:give|show|write)(?: me)? (?:a )?(?:simple |sample |basic |example )?python (?:code|program)(?: example)?[.!?]*$/i.test(q))q='python hello world';
      if(/^(?:explain |what is )?recursion in python[?!.]*$/i.test(q))q='explain recursion';
      if(/^(?:what|which) (?:model|checkpoint|version) (?:are you (?:using|running)|is running|is active)\??$/i.test(q))q='which model are you';
      if(/^(?:what|how|explain|describe)\b.*\b(?:self[- ]?)?attention\b.*\btransformer(?:s)?\??$/i.test(q))q='what is attention';
      if(/^(?:what (?:does|is) |explain )(?:a |the )?computer (?:cpu|processor)(?: do)?\??$/i.test(q))q='what is a cpu';
      if(/^(?:how|where) (?:can|do|should) i (?:start |begin )?learn(?:ing)? (?:python|ai)(?: as a beginner| from scratch)?\??$/i.test(q))q='how to learn '+(q.toLowerCase().includes('python')?'python':'ai');
      const program=CorePrograms.solve(q,qa,turns,mode);
      if(program&&program.mode!=='Clarification')return program;
      if(/^(?:what(?:'s| is| are) (?:your )?(?:ability|capabilities|abilities|skill set)|how (?:can|could) (?:you|u) help (?:us|me)|what (?:can|could) (?:you|u) do)[?!.]*$/i.test(q))q='what can you do';
      if(/^(?:what(?:'s| is) (?:your )?name|who am i (?:talking|speaking|chatting) (?:to|with)|what should i call you)[?.!]*$/i.test(q))q='who are you';
      if(/^(?:hi+|hlo+|hello+|hey+|good (?:morning|evening|afternoon))(?:[ ,!]+(?:there|core|ai|bro|dude|buddy|friend|raj|sir))*[.!? ]*$/i.test(q))q='hello';
      if(/^(?:(?:hello|hi+|hlo|hey)(?: core)?[!, ]+)?how (?:are|r) (?:u|you)(?: (?:doing|today|bro|now|feeling))*[.!? ]*$/i.test(q))q='how are you';
      if(/^who (?:are|r) (?:u|you)[?!. ]*$/i.test(q))q='who are you';
      const previous=classify(q);
      const lesson=['pr','try'].includes(previous?.topic)?previous:technicalAnswer(q)||previous;
      if(program&&!['firstcode','form','fizz','try','loop','pyread','sql','unittest','hello','help','askdebug','jsmap','map','htmlcss','refactor','learnpy','soql','trigger','apex'].includes(lesson?.topic))return program;
      return lesson||program||unavailable(q);
    }
    return {reply,ready,qa};
  }
  return {build,start:async()=>build(await read())};
})();
