'use strict';
const CoreEngine=(()=>{
  const checkpoint='2751db1ee3a03d2cedd9aeb308b6285e3a7e675bd7e07d456904d376d18ed80c';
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
  function build(pack){
    const qa=new CoreDecoder.Model(pack,pack.filler);
    const ready={ok:true,loaded:true,engine:'CORE-LM',version:'0.17.0',contract:'core-browser/1',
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
      let task=CoreReason.pattern(q,turns)||CoreReason.calc(q,turns)||CoreReason.logic(q);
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
