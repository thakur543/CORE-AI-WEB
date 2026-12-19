'use strict';
const CoreEngine=(()=>{
  const files={
    qa:'9156c14d0584ebf291987f5e03f97ab379041131e92fa9f410c658c6a4594477',
    code:'9912eb3b4b534610fdf6e55bbe7ba3b1b350d21c4b8360c3656214177657a624'
  };
  const soft=new Set(('a an are at be bro can could did do does for give hey how i in is it me my of on please tell the to what what\'s whats would you your explain show about briefly simple simply that this with help write example short may language words terms easy basic clearly describe define meaning means u exactly kindly plain english understand detail details little useful small today one and used use mean').split(' '));
  // Discourse words may vary without changing a technical subject.
  const loose=new Set(('a an aap aur bhai like works work working going doing today these simple simply actually terms easy plain why use used need want usage understand define help more please concept little basics brief briefly core in detail way words example examples real life purpose mean stands stand full form common meaning best too you u ur me hello hi hii friend there many soon point learn learning step steps calculate find how which when where who hows come what makes causes role importance from into got getting has kind close improve prepare first quick describe using show tell give sentence important look basic know new beginner beginners child list write say much appear made create about build through different differences difference compare comparison compares versus compared vs between than related to together typical general called practical short statement result again talk answer questions previous name yours introduction guide should matter daily everyday make run start saved useful any function problem word quickly change really occur happen explain provide something suggest usually having required keep better').split(' '));
  const stem=w=>w.length>4?w.replace(/(?:ing|ed|es|s)$/,''):w;
  const critical=new Set('not no never except unlike without other least another before after instead excluding cannot don\'t isn\'t false opposite negative current live today tomorrow yesterday latest now first next last previous near news cost price'.split(' '));
  const unavailable=()=>({mode:'Needs more information',text:"I don’t have a reliable answer for that yet. Try a specific concept, a short calculation, or a Python or JavaScript function with an example. You can also teach a checked answer."});
  async function read(task){
    const path='./core-'+task+'.json?v='+files[task].slice(0,12);
    const res=await fetch(path,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
    if(!res.ok)throw Error('Model file missing.');
    const buf=await res.arrayBuffer();
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),c=>c.toString(16).padStart(2,'0')).join('');
    if(digest!==files[task])throw Error('Model integrity check failed.');
    const pack=JSON.parse(new TextDecoder().decode(buf));
    if(pack.meta.task!==task)throw Error('Unexpected model identity.');
    return pack;
  }
  function build(qaPack,codePack){
    const qa=new CoreDecoder.Model(qaPack,qaPack.filler),code=new CoreDecoder.Model(codePack,qaPack.filler);
    const count=qa.meta.parameters+code.meta.parameters;
    const ready={ok:true,loaded:true,engine:'CORE-LM',version:'0.9.8',contract:'core-browser/1',chat_parameters:count,
        checkpoint:files.qa,run_id:files.qa.slice(0,12),coding:{run:files.code.slice(0,12)}};
    if(!CoreDecoder.match(qa.decode('hello'),qa.topics.find(x=>x.tag==='hello').target)||
       !CoreDecoder.match(code.decode('pyfunc pyfunc pyfunc add two numbers'),code.ref['python.add']))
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
      const text=qa.text(match?ids:topic.target);
      return {text,mode:match?'CORE-LM · answer':'Checked lesson',topic:topic.tag};
    }
    function reply({question,history=[],context='',mode='general'}){
      let q=String(question||'').trim().slice(0,4000);
      const turns=history.filter(t=>typeof t==='string').slice(-4);
      if(!q)return unavailable();
      if(/^(?:and |what about |explain |tell me about )(?:the )?(?:one in )?(?:js|javascript|python|py)(?: instead)?[?!.]*$/i.test(q)&&
          /^(?:what about |and )/i.test(q)&&turns.some(t=>/\b(write|implement|function|generate)\b/i.test(t))){
        q='now in '+(/\b(js|javascript)\b/i.test(q)?'javascript':'python');
      }
      const definition=q.toLowerCase().trim().replace(/[.!?]+$/,'');
      const expansion=definition.match(/^(?:what does (?:the )?([a-z]+) stand for|(?:what is )?(?:the )?full form of ([a-z]+)|([a-z]+) full form)$/);
      if(expansion){
        const label=expansion[1]||expansion[2]||expansion[3];
        const glossary=new Map(Object.entries({ai:'artificial intelligence',ml:'machine learning',api:'application programming interface',llm:'large language model',cpu:'central processing unit',gpu:'graphics processing unit',rag:'retrieval-augmented generation',html:'hypertext markup language',css:'cascading style sheets',json:'JavaScript Object Notation',sql:'structured query language',http:'hypertext transfer protocol',url:'uniform resource locator',ssd:'solid-state drive',ram:'random access memory',nlp:'natural language processing',ide:'integrated development environment',sft:'supervised fine-tuning',os:'operating system',wsl:'Windows Subsystem for Linux'}));
        if(glossary.has(label))return {mode:'Glossary',text:label.toUpperCase()+' stands for '+glossary.get(label)+'.'};
      }
      const passage=CoreReason.passage(q,context);
      if(passage)return passage;
      let task=CoreReason.calc(q,turns)||CoreReason.logic(q);
      if(task)return task;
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
      const program=CorePrograms.solve(q,code,turns,mode);
      if(program&&program.mode!=='Clarification')return program;
      if(/^(?:what(?:'s| is| are) (?:your )?(?:ability|capabilities|abilities|skill set)|how (?:can|could) (?:you|u) help (?:us|me)|what (?:can|could) (?:you|u) do)[?!.]*$/i.test(q))q='what can you do';
      if(/^(?:what(?:'s| is) (?:your )?name|who am i (?:talking|speaking|chatting) (?:to|with)|what should i call you)[?.!]*$/i.test(q))q='who are you';
      if(/^(?:hi+|hlo+|hello+|hey+|good (?:morning|evening|afternoon))(?:[ ,!]+(?:there|core|ai|bro|dude|buddy|friend|raj|sir))*[.!? ]*$/i.test(q))q='hello';
      if(/^(?:(?:hello|hi+|hlo|hey)(?: core)?[!, ]+)?how (?:are|r) (?:u|you)(?: (?:doing|today|bro|now|feeling))*[.!? ]*$/i.test(q))q='how are you';
      if(/^who (?:are|r) (?:u|you)[?!. ]*$/i.test(q))q='who are you';
      const lesson=classify(q);
      if(program&&!['firstcode','form','fizz','try','loop','pyread','sql','unittest','hello','help','askdebug','jsmap','map','htmlcss','refactor','learnpy','soql','trigger','apex'].includes(lesson?.topic))return program;
      return lesson||program||unavailable();
    }
    return {reply,ready,qa,code};
  }
  return {build,start:async()=>build(...await Promise.all([read('qa'),read('code')]))};
})();
