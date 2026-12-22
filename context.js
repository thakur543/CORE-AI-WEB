// Local retrieval and planning. Never attach history to a web search or a connector.
(() => {
  'use strict';
  const tidy=s=>String(s||'').normalize('NFKC').replace(/\s+/g,' ').trim();
  const lower=s=>tidy(s).toLowerCase().replace(/[’]/g,"'");
  const clip=(s,n=190)=>tidy(s).length>n?tidy(s).slice(0,n)+'…':tidy(s);
  const reply=(text,mode='Local plan')=>({text,mode});
  const meaningful=s=>new Set((lower(s).match(/[\p{L}\p{N}+#]+/gu)||[]).filter(w=>w.length>=3&&!/^(?:can|and|that|the|for|are|how|you|your|our|with|were|was|what|did|about|tell|last|discuss|from|chat|chats|more|one|which|when|earlier|previous|please|what|remember|give|where|talk|said|ask|asked|conversation|recall|this|into|could|show|first|search|find|saved|again|time|discussed|name|called|remind|before|yesterday|old|talked)$/.test(w)));
  const nouns=s=>lower(s).replace(/\b(?:mony|monney|mnoney|moneey|monye|moeny)\b/g,'money').replace(/\b(?:onlin|onlne|onilne|onine)\b/g,'online').replace(/\b(?:ideass|idea's|idees|ideaas|idias|idaes)\b/g,'ideas').replace(/\b(?:ern|eern|eran)\b/g,'earn').replace(/\b(?:mak|maek)\b/g,'make').replace(/\b(?:genrate|genarate|genereate|genertae)\b/g,'generate');
  const safe=t=>t?.assistant&&t.assistant!=='Reply interrupted.'&&t.feedback!=='poor'&&!window.LessonEngine.secret.test(t.user+' '+t.assistant);
  const historyQuery=q=>/\b(?:last|other|old|earlier|previous|past|prior|older|saved)\s+(?:(?:phone|website|project|coding|business|design|sales|store)\s+)?(?:discussion|session|conversations?|chats?|threads?)\b|\blast time\b|\b(?:we|i|you) (?:discussed|mentioned|asked|talked about|built|said) (?:before|earlier|yesterday)\b/i.test(q);
  function collect(view,thread,history,ticket,q){
    // A current tab can use its own messages with history saving off.
    const saved=view.settings.recall&&(!view.profile||view.settings.history);
    const same=[],others=[];
    for(const t of view.turns){
      if((ticket&&t.id===ticket.id)||!safe(t))continue;
      if(t.threadId===thread)same.push(t);
      else if(saved)others.push(t);
    }
    const live=history.map(t=>t.turn).filter(safe);
    const here=(!saved||!same.length)?live:same;
    const explicit=historyQuery(q);
    const recent=others.at(-1)?.threadId;
    const previous=others.filter(t=>t.threadId===recent);
    let items=explicit?previous:here;
    if(explicit&&/\b(?:site|website|shop|store|logo|brand)\b/i.test(q)){
      const byName=others.filter(t=>t.site?.name&&lower(q).includes(lower(t.site.name)));
      const site=byName.at(-1)||others.findLast(t=>t.site);
      if(site)items=others.filter(t=>t.threadId===site.threadId);
    }
    // Resolve the nearest compatible visual subject. Do not carry a
    // generated logo, caption or prompt from another thread without a request.
    let subject;
    for(let i=items.length-1;i>=0;i--){
      const t=items[i];
      if(t.site){subject=t.site;break;}
      if(t.drawing?.art?.scene==='Logo'){
        const a=t.drawing.art;subject={name:a.brand,kind:a.kind,accent:a.accent};break;
      }
      const label=brandName(t.user);
      if(label){subject={name:label};break;}
    }
    // A name volunteered for this task may be present only in the open
    // conversation. Keep it out of saved facts, searches and other threads.
    if(!explicit){
      const lastDesign=history.findLast(t=>t.brandInChat||t.turn?.site||t.turn?.drawing?.art?.scene==='Logo');
      if(lastDesign?.brandInChat)subject={name:lastDesign.brandInChat};
    }
    return {here,items,others,explicit,saved,subject,site:items.findLast(t=>t.site)?.site,last:items.at(-1)};
  }
  function brandName(text){
    const m=tidy(text).match(/^(?:(?:actually|correction|update|for this chat)[,:]?\s+)?(?:(?:my|our|the) (?:business|company|brand|app|shop|store|product|cafe|project)(?: name)? (?:is(?: called| named)?|will be called)|(?:call|name|rename) (?:it|my brand|the brand|our brand) (?:to )?)\s*["“]?([\p{L}\p{N}][\p{L}\p{N}&.' -]{0,43}?)["”]?[.!]?$/iu)?.[1];
    return m&&!/\b(?:and|want|going|would|should|called|from|working|not|unknown|new|that|to|rename|now)\b/i.test(m)?m.trim():null;
  }
  function rank(pool,q){
    const wanted=meaningful(q);
    if(!wanted.size)return [];
    const docs=pool.map(t=>[t,meaningful(t.user),meaningful(t.assistant.slice(0,2200))]);
    const weight=new Map();
    for(const w of wanted)weight.set(w,1+Math.log((docs.length+1)/(docs.filter(([,a,b])=>a.has(w)||b.has(w)).length+1)));
    return docs.reverse().map(([t,a,b])=>{
      let score=0,hits=0;
      for(const [w,v] of weight){
        if(a.has(w)||b.has(w)){score+=v*(a.has(w)?2:1);hits++;}
      }
      return {t,score,hits};
    }).filter(d=>d.hits>=Math.min(2,wanted.size)).sort((a,b)=>b.score-a.score).map(d=>d.t);
  }
  function recall(raw,c){
    const q=lower(raw);
    const match=window.LessonEngine.intent(raw);
    const brand=brandName(raw);
    if(brand&&(!match||match.kind==='offered'&&/^(?:brand|store|business|shop|company|cafe|app)(?: name)?$/.test(match.label))){
      return {...reply('I’ll use “'+brand+'” in this open chat. You can ask for a logo or a short brand brief.','This chat'),brandInChat:brand};
    }
    if(/^(?:what(?: is| was|’s|'s)|remind me of) (?:our|the|my) (?:brand|store|business)(?: name)?(?: called)?[.!?]*$/.test(q)&&c.subject?.name&&(!match||match.kind==='ask'))return reply('The name we used was '+c.subject.name+'.','This chat');
    if(c.subject?.name&&/^(?:(?:please|can (?:you|u)) )?(?:(?:make|write|create|prepare|draft|give me) )?(?:a |the )?(?:short )?brand brief(?: for (?:it|that|this|the (?:shop|store|brand)))?[?.!]*$/.test(q)){
      const b=c.subject;
      return reply('Brand brief · '+b.name+'\n\n'+(b.kind==='phones'?'Audience — phone buyers comparing condition, specifications and price. Lead with clear photography and transparent pricing.':'Audience — define the first group you want to reach and their most common problem.')+'\n\nIdentity — a legible wordmark and a compact icon'+(b.accent?' using '+b.accent:'')+'. Keep the name readable on a phone screen.\n\nDeliverables — a transparent PNG, a square avatar and a light and dark preview. Test at 32 pixels and at full size.','Draft · this chat');
    }
    const summary=/\b(?:recap|summari[sz]e|summary|remind me|what (?:have|did|were) we (?:discuss|discussing|talk|talked|cover|working)|what were we doing|where did we leave off)\b/.test(q);
    const about=/\b(?:about|regarding|for)\s+(.+?)\s*(?:in (?:my |the |our )?(?:last|previous|old|earlier) (?:conversation|chat))?[.!?]*$/.exec(q)?.[1];
    const asksSite=/\b(?:site|website|brand|shop|store|business|project)\b/.test(q)&&/^(?:what|which|remind|do you remember|tell me|can you recall|recall)/.test(q)&&/\b(?:name|called|build|built|made|create|created|working on|choose|chose|did we|was my|did i)\b/.test(q)&&!/\b(?:should|suggest|could|ideas|can i|how to)\b/.test(q);
    const asksHistory=match?.kind==='history'||c.explicit||/\b(?:this chat|this conversation|so far|our discussion|earlier in|previous reply|last question|previous question|first question|first message|did (?:you|i) (?:say|ask|mention)|we discussed)\b/.test(q);
    if(!c.saved&&match?.kind==='history'&&c.explicit)return reply('Saved chat recall is off. Enable it in Knowledge & Memory to use earlier conversations.','Local history');
    const selected=q.match(/^(?:what|which) (?:was |is )?(?:the |my |our )?(?:idea|option|suggestion|project) (?:did (?:i|we) |(?:i|we) )?(?:pick|select|choose|chose|picked|selected)(?: earlier| last time)?[?.! ]*$/);
    if(selected){
      const note=c.items.findLast(t=>t.assistant.includes(' · first week')&&/\b(?:pick|choose|chosen|go with|start with|select|try)\b/i.test(t.user));
      return reply(note?'You chose '+note.assistant.split(' · first week')[0]+'. You said “'+clip(note.user)+'”':'I can’t find a definite choice in those messages. Which option do you want to pursue?','Local history');
    }
    const priorQuestion=q.match(/^(?:what|which) (?:did (?:i|we) (?:call|name|decide|choose|use|pick|say about)|was the name of)\s+(.+?)[.?!]*$/i);
    if(priorQuestion&&!asksSite){
      const found=rank(c.items,priorQuestion[1]).filter(t=>!t.assistant.startsWith('I couldn’t find'));
      if(found.length)return reply('The closest earlier message was “'+clip(found[0].user,270)+'”\n\n'+clip(found[0].assistant,300),'Local history · closest excerpt');
      return reply('I couldn’t find that in this conversation. Include a project name or ask about a previous chat.','Local history');
    }
    if(!asksSite&&!asksHistory&&!(summary&&/^(?:please )?(?:recap|where did we leave off|what were we doing)[?.!]*$/.test(q)))return;
    if(c.explicit&&!c.saved)return reply('Saved chat recall is off. Enable it in Knowledge & Memory to use earlier conversations.','Local history');
    if(asksSite&&c.site){
      const s=c.site;
      return reply('We built '+s.name+'. Its sections are '+s.sections.join(', ')+'.'+(s.editor?' The catalogue editor lets you update products, photos and prices.':'')+(s.dark?' It uses a dark theme.':''),c.explicit?'Previous site · local history':'This chat · website');
    }
    // A command referring to another thread can use a site locally without replaying text as a command.
    if(!asksSite&&!summary&&!match&&/^(?:make|draw|generate|design|build|create|produce|write)\b/.test(q))return;
    const term=match?.term||about;
    let hits=c.items;
    if(term){
      const pool=c.explicit||match?.term&&c.saved?[...c.others,...c.here]:c.here;
      hits=rank(pool,term).slice(0,3);
      if(!hits.length)return reply('I couldn’t find a matching conversation here. Try the project name or another distinctive word.','Local history');
    }
    if(!hits.length)return reply(c.explicit?'No earlier matching conversation is available in this profile on this device.':'There are no earlier replies in this chat yet.','Local history');
    if(asksSite&&!c.site&&!term)return reply('I couldn’t find a saved website in that chat. Mention its name or ask about your previous website chat.','Local history');
    if(summary&&!term){
      const highlights=hits.length>5?[hits[0],...hits.slice(-4)]:hits;
      return reply('Here’s a recap of '+(c.explicit?'the earlier chat':'this chat')+' ('+hits.length+' exchanges).\n\n'+highlights.map(t=>'• '+clip(t.user,95)+'\n  '+clip(t.assistant,165)).join('\n\n'), 'Local history · excerpts');
    }
    if(!term)hits=[/\bfirst\b/.test(q)?hits[0]:hits.at(-1)];
    return reply(hits.map(t=>'You asked “'+clip(t.user,250)+'”\nEarlier reply — '+clip(t.assistant,700)).join('\n\n'),'Local history · earlier replies may be wrong');
  }

  // A plan is composed from a goal, constraints, a concrete deliverable and a check.
  // Each selection can be addressed by number even after reopening its conversation.
  const catalog=[
    ['income','Short video editing','phone video reels editing creator social','Trim one minute of your own footage into a captioned vertical clip.','Show the before and after to a local creator and offer a small paid batch.','Check captions on mute and confirm the usage rights.'],
    ['income','Online tutoring','phone student school maths teach study hindi','Pick one skill you can explain well and prepare a ten-minute lesson with two practice questions.','Offer a short demo to a study group, then quote a price for a full session.','Check whether the learner can solve a new question on their own.'],
    ['income','Shop catalogue setup','phone shop product photo sales business','Use three items you own to make a sample catalogue with clear photos, prices and descriptions.','Show the sample to a small seller and quote for a fixed number of listings.','Ask the seller to verify prices, stock and photo rights before publication.'],
    ['income','One-page websites','computer programming code html css javascript development web','Build a mobile-friendly menu or booking enquiry page for a fictional business.','Share a preview with a business whose page is difficult to use on a phone. Agree on a fixed scope.','Test the links, form and mobile layout and price hosting separately.'],
    ['income','Spreadsheet cleanup','computer python data excel math spreadsheets','Create a fictional order sheet with duplicate rows, mixed dates and missing values. Show a cleaned copy.','Offer a fixed-size cleanup with a short summary of what changed.','Keep a copy of the original and reconcile row counts and totals.'],
    ['income','Caption and translation work','phone writing languages english hindi translation bilingual','Create a short bilingual caption sample using your own audio.','Offer timestamped captions to educators or podcasters who publish regularly.','Review names and numbers and get permission before handling recordings.'],
    ['income','Digital templates','phone design printable student art','Make a reusable study planner or invoice layout and fill in a realistic example.','Share a preview in a community that allows promotion. Offer the editable original for a stated price.','Use your own assets and ask a new user to try the template.'],
    ['income','Product photography','phone photo photography creative camera images','Take three consistent shots of an item by a bright window.','Show a local shop a simple three-photo package for one product.','Check colour accuracy and include one close-up of the actual finish.'],
    ['income','Editing and proofreading','phone writing english writer reading','Rewrite a rough product description and show the tracked changes.','Offer a focused edit for one short page to a seller or newsletter author.','Check each factual claim with the author and set a revision limit.'],
    ['projects','Expense tracker','python javascript app beginner','Start with amount, category and date fields. Show totals by month.','Save entries locally and add CSV export.','Test two months, a refund and an invalid amount.'],
    ['projects','Flashcard game','python javascript game education','Store questions with short answers and schedule missed cards sooner.','Add keyboard controls and an end-of-round score.','Verify a missed answer returns and an empty deck stays usable.'],
    ['projects','Inventory dashboard','website javascript web portfolio react','Build a searchable list with editable stock and low-stock alerts.','Add sorting and a preview of pending changes.','Check duplicate product IDs and reject negative stock.'],
    ['projects','Log analyzer','python data backend','Read a sample log line by line and count errors by type.','Add a date filter and a small report.','Cover empty files and malformed timestamps.'],
    ['projects','Travel journal','web website creative app','Create a searchable timeline of trips and notes.','Add a map-free location filter and a local export.','Check offline access and empty searches.'],
    ['venture','Local errand coordination','phone service local community','Ask neighbours which recurring pickup takes the most time.','Pilot one fixed route with clear fees and permission from everyone involved.','Track travel costs, time and missed pickups before taking more orders.'],
    ['venture','Niche digital guide','writing online digital hobby','Find a recurring question in a group you belong to.','Write a two-page starter guide and offer a sample to three readers.','Ask whether they would pay for the full edition before writing it.'],
    ['venture','Website maintenance','computer coding programming service','Review the public pages of three local businesses for outdated hours or broken links.','Offer a monthly update checklist with an agreed number of edits.','Use written access permission and test a backup before changing anything.'],
    ['venture','Personalized print designs','phone art design gifts creative','Create three original sample designs for one occasion.','Collect interest before ordering any inventory or materials.','Compare production and delivery costs with what buyers are willing to pay.'],
    ['growth','Before and after','content video marketing ads','Show the problem and a concrete improvement in two short shots.','End with one clear action such as asking for a sample.','Track genuine enquiries rather than views alone.'],
    ['growth','Buyer guide','store product shop marketing','Compare three products for different budgets and describe one tradeoff for each.','Publish the comparison next to the products.','Ask a new visitor which they would choose and why.'],
    ['growth','Behind the scenes','social video blog creator content','Show how a single order goes from enquiry to delivery.','Turn the footage into a short post and invite questions.','Remove customer names, faces and addresses.'],
    ['growth','Customer questions','content shop services','Take three real questions about delivery, quality or care.','Answer one per post with a concrete example.','Measure whether the same questions become less frequent.'],
    ['growth','Referral pilot','business clients marketing','Ask two satisfied customers for an introduction with permission.','Give them a shareable one-line description of your service.','Record which introductions turn into real enquiries.']
  ];
  const entries=xs=>xs.map(([,title,,first,next],i)=>(i+1)+'. '+title+' — '+first+' '+next).join('\n\n');
  const select=(q,goal,used,count)=>{
    const clues=meaningful(q);
    const phone=/(?:only|using|just|on|with|from|have).{0,15}(?:phone|mobile)|(?:mobile|phone) only|no (?:laptop|computer)/i.test(q);
    const list=catalog.filter(x=>x[0]===goal&&!(phone&&x[2].includes('computer')));
    const score=x=>x[2].split(' ').reduce((n,k)=>n+(clues.has(k)?1:0),0)-(used.has(x[1])?50:0);
    return list.sort((a,b)=>score(b)-score(a)).slice(0,count);
  };
  function brainstorm(raw,c,hint){
    const q=nouns(raw);
    if(q.length>600||/\b(?:don't|do not|never|not looking|stop|avoid|scam|fraud|hack|illegal|betting|gambling|trading|stocks?|crypto|guaranteed|launder|steal|spam|generate (?:a )?(?:logo|picture|image)|write (?:the )?(?:code|script))\b/.test(q))return;
    const last=c.items.findLast(t=>catalog.some(x=>t.assistant.includes('1. '+x[1]+' — ')));
    const list=last?catalog.filter(x=>last.assistant.includes('. '+x[1]+' — ')).sort((a,b)=>last.assistant.indexOf(a[1]+' — ')-last.assistant.indexOf(b[1]+' — ')):[];
    const ordinal=q.match(/\b(first|second|third|fourth|fifth|sixth|[1-9](?:st|nd|rd|th)?)\b/)?.[1];
    const n=parseInt(ordinal)||['','first','second','third','fourth','fifth','sixth'].indexOf(ordinal);
    const follow=last&&(last===c.last||c.last?.assistant.includes(' · first week')||/\b(?:idea|option|suggestion|side hustle|plan)s?\b/.test(q));
    const plan=/\b(?:how (?:can|do|should) i (?:get )?start|start with|tell me more|step by step|expand|explain|details|plan|more about|choose|go with)\b/.test(q);
    const byName=list.find(x=>q.includes(x[1].toLowerCase()));
    if(follow&&(byName||n>0&&/\b(?:one|point|number|idea|option|suggestion|about|more|start|explain|pick|choose)\b/.test(q)||plan&&/\b(?:it|that|this|start|which|them)\b/.test(q))&&!/\b(?:more ideas|different|hours?|minutes?|more options)\b/.test(q)){
      const x=byName||list[Math.max(0,n-1)];
      if(!x)return reply('That list has '+list.length+' options. Which one would you like to explore?');
      const [,title,,first,next,check]=x;
      const end=x[0]==='income'?'\n\nBefore accepting work, agree in writing on the price, deadline, revisions and payment milestone. Never pay to unlock a job.':'';
      return reply(title+' · first week\n\nDays 1–2. '+first+'\n\nDays 3–4. '+check+'\n\nDays 5–6. '+next+'\n\nDay 7. Ask for feedback, record the result and choose one improvement.'+end);
    }
    const requests=/\b(?:ideas?|ways?|suggest|brainstorm|tips?|how|what|recommend|help|need|want|start|find|side hustles?|options?|sources?|opportunities|income|jobs?|work|kaise)\b/.test(q);
    const learned=hint?.confidence>.75&&hint.coverage>.35?hint.kind:'';
    const money=/\b(?:(?:earn|make|earning|making|get|generate|extra|side|online|passive|additional)\b.{0,28}\b(?:money|cash|income|rupees|dollars|paid|livelihood)|side hustles?|freelanc(?:e|ing)|(?:online|remote|part time) (?:jobs?|work|earning)|work from home|moneti[sz]e|paise|paisa|kamaye)\b|पैसे.*कमा/.test(q);
    const ideas=/\b(?:ideas?|suggestions?|recommend|brainstorm|concepts?|inspiration|what (?:can|should) i (?:build|make|post)|projects? for beginners)\b/.test(q);
    let goal=(money&&(requests||/^(?:make|earn)|पैसे/.test(q))||learned==='income'&&requests&&/\b(?:beginner|home|laptop|phone|cash|earn|online|gig|paying|pocket|client|income|skills)\b/.test(q))?'income':
      ideas&&/\b(?:startups?|small business|new business|business ideas?|side business|microbusiness)\b/.test(q)&&!/\b(?:promote|advertise|marketing|grow)\b/.test(q)?'venture':
      ideas&&/\b(?:apps?|software|projects?|programming|python|coding|javascript|websites?|developer|code)\b/.test(q)?'projects':
      (ideas||/\b(?:promote|grow|attract|get (?:more )?customers)\b/.test(q))&&/\b(?:content|channel|promote|blog|videos?|posts?|marketing|business|customers|clients|store|shop|brand|launch)\b/.test(q)?'growth':'';
    if(/^(?:what (?:is|are)|explain|define|meaning of)\b/.test(q)&&!ideas&&!/\b(?:ways|options|some|best)\b/.test(q))return;
    const repeat=follow&&(/^(?:(?:please|give me|show me|suggest|any|some|a few) )*(?:different|more|other|new|another|alternatives)\b/.test(q)||/\b(?:only have|only a phone|no investment|no laptop|i am a student|i'm a student|without investment|hours? a day)\b/.test(q));
    if(!goal&&repeat)goal=list[0]?.[0];
    if(!goal)return;
    const other=!!last&&(lower(last.user)===lower(raw)||/\b(?:other|more|different|another|alternatives)\b/.test(q));
    const used=new Set(other?list.map(x=>x[1]):[]);
    const count=Math.min(8,Number(q.match(/\b([1-9])\s+(?:more |different )?(?:ideas?|ways?|tips?|options?|projects?)\b/)?.[1]|| (other?3:4)));
    const personal=c.items.slice(-10).map(t=>lower(t.user)).filter(s=>/\b(?:i (?:am|have|know|can)|i'm|only|without|no budget|student|laptop|mobile)\b/.test(s)).slice(-2).join(' ');
    const chosen=select((repeat?lower(last.user)+' ':'')+personal+' '+q,goal,used,count).filter(x=>!used.has(x[1]));
    const intro=goal==='income'?'Ways to earn online with a small first project':goal==='projects'?'Projects you can build and test':goal==='venture'?'Small business ideas to test before investing':'Ways to reach customers'+(c.site?' for '+c.site.name:'');
    const tail=goal==='income'?'Start with one sample. Never pay a deposit to get work or share a login code. Earnings depend on demand, skill and time.':'Pick one option and test it with a real user before expanding it.';
    if(!chosen.length)return reply('We’ve covered the options I can match to those constraints. Tell me a skill or a device you have so I can narrow it down.');
    return reply(intro+(other?' · more options':'')+'\n\n'+entries(chosen)+'\n\n'+tail+' Ask me to expand an option by number.');
  }
  window.CoreContext=Object.freeze({collect,recall,brainstorm,rank,nouns});
})();
