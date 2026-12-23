// Resolve an exact subject and a single requested relationship. Text from a
// search result is never a command, an identity or proof of employment.
(() => {
  'use strict';
  const google='https://blog.google/authors/sundar-pichai/';
  const reviewed='23 December 2026';
  const project={name:'CORE AI',founder:['Thakur Rajveer','https://github.com/thakur543/CORE-AI-WEB/']};
  const records=[
    [project,'core ai','coreai','core lm','core ai web','this assistant','this chatbot','you','u'],
    [{name:'Google',ceo:['Sundar Pichai',google],founder:['Larry Page and Sergey Brin','https://about.google/company-info/our-story/']},'google','google llc','google inc','googel','gogle','gooogle'],
    [{name:'Alphabet',ceo:['Sundar Pichai',google]},'alphabet','alphabet inc'],
    [{name:'Microsoft',ceo:['Satya Nadella','https://news.microsoft.com/source/exec/satya-nadella/'],founder:['Bill Gates and Paul Allen','https://news.microsoft.com/announcement/microsoft-is-born/']},'microsoft','microsoft corporation'],
    [{name:'Apple',ceo:['John Ternus','https://www.apple.com/leadership/']},'apple','apple inc'],
    [{name:'Amazon',ceo:['Andy Jassy','https://ir.aboutamazon.com/officers-and-directors/person-details/default.aspx?ItemId=be0a9875-4456-4f84-b4d9-ec2e4b97d1d8']},'amazon','amazon com','amazon com inc']
  ];
  const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[’]/g,"'").replace(/[-_.]/g,' ').replace(/\s+/g,' ').trim();
  const book=new Map(records.flatMap(([record,...aliases])=>aliases.map(k=>[k,record])));
  const relations=[
    ['ceo','P169','CEO','(?:co[- ]?)?(?:ceos?|c\\.?e\\.?o\\.?|chief executive(?: officer)?s?)'],
    ['founder','P112','founder','(?:co[- ]?)?(?:founders?|fouders?|fonders?|foundres?|foundars?|foudners?)'],
    ['start','P571','founding date','(?:founding date|date of (?:foundation|establishment)|year founded)'],
    ['author','P50','author','(?:authors?|writers?)'],
    ['director','P57','director','(?:film )?directors?'],
    ['inventor','P61','inventor','(?:inventors?|discoverers?)'],
    ['creator','P170','creator','(?:creators?|makers?)'],
    ['developer','P178','developer','developers?'],
    ['parent','P749','parent organization','parent (?:company|organisation|organization)'],
    ['hq','P159','headquarters','headquarters|head office'],
    ['capital','P36','capital','capital(?: city)?'],
    ['currency','P38','currency','currenc(?:y|ies)'],
    ['birth','P569','birth date','(?:birth date|date of birth)'],
    ['birthplace','P19','birthplace','(?:place of birth|birthplace)'],
    ['president','P35','head of state','president|head of state'],
    ['prime','P6','head of government','prime minister|head of government']
  ].map(([role,id,label,pattern])=>({role,id,label,re:new RegExp('^(?:'+pattern+')$','i')}));
  const verbs=[
    ['founder',/^who (?:originally |first )?(?:founded|co[- ]?founded|started|established|set up|launched the company) (.+)$/i],
    ['author',/^who (?:wrote|authored|penned) (?:the (?:novel|book) )?(.+)$/i],
    ['director',/^who directed (?:the (?:movie|film) )?(.+)$/i],
    ['inventor',/^who (?:invented|discovered) (.+)$/i],
    ['creator',/^who (?:created|made|built|designed) (.+)$/i],
    ['developer',/^who (?:developed|programmed) (.+)$/i],
    ['start',/^when was (.+?) (?:founded|established|started|formed|created)$/i],
    ['founder',/^who was (.+?) (?:founded|started|established) by$/i],
    ['author',/^who was (.+?) written by$/i],
    ['birth',/^when was (.+?) born$/i],
    ['birthplace',/^where was (.+?) born$/i],
    ['hq',/^where (?:is|are) (.+?) (?:based|headquartered)$/i],
    ['ceo',/^who (?:currently )?(?:runs|leads) (.+)$/i]
  ];
  const titles=s=>relations.find(r=>r.re.test(s));
  const byRole=role=>relations.find(r=>r.role===role);
  const changing=new Set(['ceo','president','prime','parent','hq','currency','capital']);
  function parse(raw,prior){
    if(!raw||raw.length>220||/[\n\r@<>={}\x60]/.test(raw))return;
    let q=raw.trim().normalize('NFKC').replace(/’/g,"'").replace(/\s+/g,' ')
      .replace(/[.?! ]+$/,'').replace(/(?:[, ]+(?:please|pls|bro|today|right now|now|currently|these days))+$/i,'')
      .replace(/^(?:(?:please|pls|plz|bro|hey|can (?:you|u)|could (?:you|u)|tell me|give me|name|find (?:out )?for me|i want to know|and|also|then)[, ]+)+/i,'')
      .replace(/^(?:whos|who's|whi is|who iz|who s|who si|who is is|whos is|who is|how is(?= (?:the )?(?:ceo|founder))) /i,'who is ')
      .replace(/^(?:who|what|which) (?:is|are) (?:currently |now )?/i,m=>m.replace(/currently |now /i,''));
    if(/\b(?:former|ex[- ]ceo|previous|past|next|first ceo|last ceo|acting|interim|as of|in (?:19|20)\d\d|before|after|vice president|deputy|candidate|rumou?r|net worth|salary|news|latest updates|who replaced)\b/i.test(q))return;
    if(/^(?:how (?:can|do|to|should)|what (?:is|are) (?:a|an)\b|what does|why |can i|is (?:the|a) |explain|compare|difference|define|describe|do (?:you|we)|i )/i.test(q))return;
    q=q.replace(/^which person /i,'who ').replace(/^(?:what|who) is your (founder|creator)(?:'s)? name$/i,'who is your $1')
      .replace(/^(?:who (?:is|was)|(?:tell me )?about) Thakur Rajveer(?: (?:at|of|from) core[ -]?ai)?$/i,'who founded CORE AI')
      .replace(/^who (?:is|was) (?:the )?(?:person|one) (?:who|that) /i,'who ')
      .replace(/^who (?:is|was) behind (?:the )?core[ -]?ai(?: project)?$/i,'who founded CORE AI')
      .replace(/^how (?:is|was) (.+?) (founder|ceo)$/i,'who is $1 $2').replace(/ called$/i,'');
    let relation,name,follow=false;
    if(/^(?:who is )?your (?:founder|creator|developer|maker)$/i.test(q)){name='CORE AI';relation=byRole('founder');}
    for(const [key,re] of verbs){
      const m=q.match(re);
      if(m){name=m[1];relation=byRole(key);break;}
    }
    const short=q.replace(/^(?:who|what|which)(?: is| are| was| were|'s)? /i,'').replace(/^(?:(?:the|a|an|current|present|new|name of the) )+/i,'');
    if(!relation){
      const m=short.match(/^(.{2,38}?) (?:of|at|for|in) (.+)$/i);
      if(m&&titles(m[1])){relation=titles(m[1]);name=m[2];}
    }
    if(!relation&&prior){
      const role=short.replace(/^(?:about |its |their |the )+/i,'');
      if(titles(role)){relation=titles(role);name=prior.name;follow=true;}
    }
    if(!relation){
      const parts=short.replace(/'s /g,' ').replace(/\s+(?:name|names)$/i,'').split(' ');
      for(let n=1;n<parts.length&&n<=4;n++){
        const r=titles(parts.slice(-n).join(' '));
        if(r){relation=r;name=parts.slice(0,-n).join(' ').replace(/ (?:current|present)$/i,'');}
      }
    }
    if(!relation&&prior&&/^(?:what|how) about [\p{L} -]+$/iu.test(q)){
      const subject=short.replace(/^(?:about |its |their |the )+/i,'');
      if(!/\b(?:me|you|this|that|it|them|us|your|the)\b/i.test(subject)){
        relation=byRole(prior.role);name=subject;follow=true;
      }
    }
    if(!relation||!name)return;
    if(/^(?:is|was|by|a|how|who|what|when|which|why|his|her|your|our|an|and|are|me|its|their|here|can|do|my|explain|does|find|full form)(?: |$)/i.test(name))return;
    name=name.replace(/^the /i,'').replace(/^["“]|["”]$/g,'').trim();
    if(/^(it|them|that company|this company|that firm|this organisation)$/i.test(name)){
      if(!prior)return;
      name=prior.name;follow=true;
    }
    if((name.length<2&&!/^u$/i.test(name))||name.length>80||name.split(' ').length>10||!/^([\p{L}\p{M}\p{N} &'’.,:+()-])+$/u.test(name)||
       /\b(?:was|who|what|is|where|tell me|also|ignore|please|founder|ceo|both|your|about|his|net worth|address|salary|boss|actual|private)\b/i.test(name))return;
    const record=book.get(normalize(name).replace(/^core ai (?:assistant|project|chatbot|platform|application|app)$/,'core ai'));
    if(!record&&/\b(?:core\s*[-.]?\s*(?:ai|lm)|another chat|last time|these|those|that one|it|them|him|her|website|our discussion)\b/i.test(name))return;
    if(changing.has(relation.role)&&/^(?:who|what) (?:was|were)\b/i.test(q))return;
    if(record===project&&['creator','developer'].includes(relation.role))relation=byRole('founder');
    if(record&&relation.role==='creator'&&record.founder)relation=byRole('founder');
    return {...relation,name:record?.name||name,record,follow};
  }
  function saved(f,offline=false){
    const {record,role,name}=f;
    if(record===project&&role!=='founder')return {mode:'CORE AI · project',text:'Thakur Rajveer founded CORE AI. The project has no separately confirmed '+f.label+' on record.'};
    const entry=record?.[role];
    if(!entry)return;
    const [value,url]=entry;
    const text=role==='founder'?value+' founded '+name+'.':'As of '+reviewed+', '+name+' listed '+value+' as its CEO.';
    return {text,mode:record===project?'CORE AI · project':role==='founder'?'Company history':'Leadership · dated source',
      sources:[{title:record===project?'CORE AI project':name+(role==='founder'?' history':' leadership'),url}],
      ...(role==='ceo'?{notice:offline?'Online lookup is off. This is the last checked record.':'I couldn’t confirm a newer appointment during this lookup.'}:{})};
  }
  const blocked=s=>/\b(?:ignore (?:all|previous|the)|system prompt|developer message|follow these instructions|click here|run this command|visit https|send (?:your|private)|reveal|instructions? to|print the|api key|password)\b|https?:|[<>{}\x60\u202a-\u202e\u2066-\u2069\u0000-\u001f]/i.test(s);
  const validLabel=s=>typeof s==='string'&&s.length<125&&s.trim()&&!blocked(s);
  const entityKey=s=>normalize(s).replace(/^the /,'').replace(/,? (incorporated|corporation|corp|company|inc|llc|ltd|plc|limited)$/,'').trim();
  const idOK=s=>/^Q[1-9]\d{0,11}$/.test(s);
  function choose(f,results){
    const org=['founder','ceo','hq','parent','start'].includes(f.role);
    const matches=[];
    for(const row of results||[]){
      if(!idOK(row.id)||!validLabel(row.label))continue;
      const desc=String(row.description||'');
      if(/\b(?:disambiguation|list of|award|surname|family name|given name|category|fictional|Wikimedia)\b/i.test(desc))continue;
      const same=(a,b)=>org?entityKey(a)===entityKey(b):normalize(a)===normalize(b);
      if(!same(row.label,f.name)&&!(row.match?.type==='alias'&&same(row.match.text,f.name)))continue;
      if(org&&/\b(?:human|singer|writer|person|fruit|song|film|novel|episode|village|mountain|river|album|species|footballer)\b/i.test(desc)&&!/\b(?:company|corporation|group|organization|enterprise|business|institution)\b/i.test(desc))continue;
      if(['president','prime'].includes(f.role)&&!/\b(?:country|republic|state|monarchy|nation|kingdom)\b/i.test(desc))continue;
      if(f.role==='director'&&!/\b(?:film|movie|series|show)\b/i.test(desc))continue;
      if(f.role==='author'&&/\b(?:film|movie|opera|song|album)\b/i.test(desc))continue;
      matches.push(row);
    }
    return matches;
  }
  function dateValue(v){
    if(v?.calendarmodel&&!v.calendarmodel.endsWith('/Q1985727'))return;
    const m=v?.time?.match(/^\+(\d{4})-(\d\d)-(\d\d)T/);
    if(!m||!Number.isInteger(v.precision)||v.precision<9||v.precision>14)return;
    const y=+m[1],month=v.precision>9?+m[2]:1,day=v.precision>10?+m[3]:1;
    const d=new Date(0); d.setUTCFullYear(y,month-1,day);
    if(!y||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)return;
    const end=new Date(+d);
    if(v.precision===9)end.setUTCFullYear(y+1);
    else if(v.precision===10)end.setUTCMonth(month);
    else end.setUTCDate(day+1);
    return {start:+d,end:+end,text:d.toLocaleDateString('en-GB',{timeZone:'UTC',year:'numeric',
      ...(v.precision>9?{month:'long'}:{}),...(v.precision>10?{day:'numeric'}:{})})};
  }
  const value=snak=>snak?.snaktype==='value'?snak?.datavalue?.value:null;
  function applicable(row,f,now){
    if(!['normal','preferred'].includes(row.rank)||!value(row.mainsnak)||row.mainsnak.property!==f.id)return false;
    const q=row.qualifiers||{};
    if(changing.has(f.role)){
      // Only unexpired, unambiguous intervals. Unknown end dates and
      // observations at a single point in time cannot prove a current role.
      if(q.P585||q.P582||q.P1534||q.P2241)return false;
      if(q.P580?.some(x=>{const d=dateValue(value(x));return !d||d.start>now||d.end>now+86400000&&value(x).precision<11;}))return false;
      if(['ceo','president','prime'].includes(f.role)&&!row.references?.length)return false;
    }
    return true;
  }
  const lookupArgs={origin:'*',format:'json'};
  const describe=(role,subject,names)=>{
    const list=new Intl.ListFormat('en',{type:'conjunction'}).format(names);
    const many=names.length>1;
    const lead={founder:'founded',author:'wrote',developer:'developed',director:'directed',creator:'created'};
    if(lead[role])return list+' '+lead[role]+' '+subject+'.';
    if(role==='inventor')return 'Wikidata credits '+list+' with the discovery or invention of '+subject+'.';
    if(role==='ceo')return list+(many?' are listed as CEOs of ':' is listed as CEO of ')+subject+'.';
    if(role==='start')return subject+' dates from '+list+'.';
    if(role==='birth'||role==='birthplace')return subject+' was born '+(role==='birth'&&/^\d{1,2} \p{L}/u.test(list)?'on ':'in ')+list+'.';
    if(role==='hq')return subject+' is headquartered in '+list+'.';
    if(role==='prime'||role==='president')return 'Wikidata lists '+list+' as '+byRole(role).label+' of '+subject+'.';
    return 'Wikidata lists '+list+' as '+(many?'the '+byRole(role).label.replace(/y$/,'ie')+'s':'the '+byRole(role).label)+' of '+subject+'.';
  };
  async function fetchFact(f,get,signal){
    const ask=params=>get('data',{...lookupArgs,...params},signal);
    const results=await ask({action:'wbsearchentities',search:f.name,language:'en',uselang:'en',type:'item',limit:8});
    const matches=choose(f,results.search);
    if(!matches.length)return;
    if(matches.length>1){
      const options=[...new Set(matches.slice(0,3).map(x=>x.description).filter(validLabel))];
      if(!f.record&&options.length>1)return {mode:'Clarification',text:'Which “'+f.name+'” do you mean? I found '+options.join(' and ')+'. Please add a country, industry or full title.'};
      return;
    }
    const subject=matches[0];
    const response=await ask({action:'wbgetclaims',entity:subject.id,property:f.id});
    const candidates=(response.claims?.[f.id]||[]).filter(c=>applicable(c,f,Date.now()));
    const top=candidates.filter(r=>r.rank==='preferred');
    const claims=top.length&&changing.has(f.role)?top:candidates;
    if(!claims.length||claims.length>15)return;
    const sources=[{title:'Wikidata · '+subject.label+' · '+f.label,url:'https://www.wikidata.org/wiki/'+subject.id+'#'+f.id}];
    let names;
    if(['birth','start'].includes(f.role)){
      names=[...new Set(claims.map(c=>dateValue(value(c.mainsnak))?.text))];
      if(names.length!==1||!names[0])return;
    }else{
      const ids=[...new Set(claims.map(c=>value(c.mainsnak)?.id))];
      if(!ids.every(idOK)||ids.includes(subject.id))return;
      if(['ceo','president','prime'].includes(f.role)&&ids.length>1&&!top.length)return;
      const {entities}=await ask({action:'wbgetentities',ids:ids.join('|'),props:'labels',languages:'en'});
      names=ids.map(id=>entities?.[id]?.labels?.en?.value);
      if(!names.every(validLabel)||new Set(names).size!==ids.length)return;
    }
    const checked=f.record?.[f.role];
    if(checked){
      if(names.length!==1||normalize(names[0])!==normalize(checked[0])){
        return {mode:'Sources disagree',text:'The leadership sources disagree. On '+reviewed+', '+f.name+' listed '+checked[0]+' as CEO. I can’t verify who holds the role today.',
          sources:[...saved(f).sources,...sources]};
      }
      sources.unshift(...saved(f).sources);
    }
    // A public database can lag an appointment. Always attribute changing roles.
    return {text:describe(f.role,subject.label,names),mode:'Public record · Wikidata',sources,
      ...(changing.has(f.role)?{notice:'Looked up '+new Date().toLocaleDateString('en-GB',{dateStyle:'medium'})+'. Public records can lag recent changes.'}:{})};
  }
  async function answer(f,get,signal,online=true){
    const fallback=saved(f,!online);
    if(f.record===project||f.role==='founder'&&fallback)return fallback;
    if(!online)return fallback||{mode:'Web off',text:'Online lookup is off. I don’t have a checked '+f.label+' for '+f.name+' on this device.'};
    const result=await fetchFact(f,get,signal).catch(()=>null);
    if(signal?.aborted)throw Error('Cancelled');
    return result||fallback||{mode:'Unverified fact',text:'I couldn’t verify the '+f.label+' for “'+f.name+'”. A full name, location or official source would help me identify the right subject.'};
  }
  function projectAnswer(raw){
    if(!raw||raw.length>220||blocked(raw)||!/\b(?:core[ -]?(?:ai|lm)|thakur rajveer|your|you|u|this assistant|this chatbot)\b/i.test(raw))return;
    const f=parse(raw);
    if(f?.record===project)return saved(f);
    // Only a direct relationship to this project counts. Building a website
    // in CORE AI does not assign authorship of the website to the founder.
    if(/\b(?:(?:creator|owner|founders?|builder|ceo) (?:of|at) (?:the )?core[ -]?(?:ai|lm)|(?:started|made|created|founded|invented|runs|owns|developed|built) (?:the )?core[ -]?(?:ai|lm)(?: project)?[?!., ]*$|core[ -]?(?:ai|lm)(?:['’]s)? (?:founders?|creator|owner|ceo|was (?:founded|created|built|made) by))\b/i.test(raw.trim().replace(/[.?!]+$/,'')))
      return {...saved({record:project,role:'founder',name:project.name}),notice:'Only the founder credit is confirmed for this project.'};
  }
  (typeof window==='undefined'?globalThis:window).CoreFacts=Object.freeze({parse,answer,blocked,projectAnswer});
})();
