// Only a final user command or reviewed draft can reach a tool. Tool output is always data.
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const clean=s=>s.normalize('NFKC').trim().replace(/^(?:hey\s+)?core(?: ai)?(?! code\b)[, ]+/i,'').replace(/^(?:please|(?:can|could|would) you(?: please)?)\s+/i,'');
  const protectedText=s=>/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(s)||
      /\b(?:password|passcode|secret|otp|token|api[ -]?key|private key|card number|cvv|bank account)\b/i.test(s)||
      !!window.LessonEngine?.secret.test(s);
  const forbidden=/\b(?:delete|wipe|transfer|withdraw|purchase|pay|publish|deploy|submit|send|sign in|log in|install|uninstall|run (?:a )?script)\b/i;
  const examples={
    store:'Create an e-commerce website for my mobile shop with a cart and search',
    apex:'Teach me how to create an Apex class in Salesforce',
    media:'Remove the background from my photo, improve the lighting and export in 4K',
    screen:'Describe the screen layout',
    workflow:'Open Projects then open Core Code then calculate 17 plus 8'
  };
  const tasks=new Set(['site','apex','media','revision','code']);
  function normalize(raw){
    const text=clean(raw);
    const aliases=new Map([
      ['build a mobile shop',examples.store],['create a mobile shop',examples.store],['make a mobile shop',examples.store],['build a shop',examples.store],['make me a shop',examples.store],['build my mobile shop',examples.store],
      ['learn apex',examples.apex],['teach me apex',examples.apex],['edit a photo',examples.media],
      ['मेरी स्क्रीन पर क्या है','what is on my screen'],['నా స్క్రీన్ మీద ఏముంది','what is on my screen'],
      ['नीचे स्क्रॉल करो','scroll down'],['नीचे जाओ','scroll down'],['ऊपर जाओ','scroll up'],['neeche jao','scroll down'],['upar jao','scroll up'],
      ['కిందకి వెళ్ళు','scroll down'],['పైకి వెళ్ళు','scroll up'],['स्क्रीन पढ़ो','read my screen'],['screen padho','read my screen'],
      ['screen pe kya hai','describe the screen layout'],['स्क्रीन पर क्या है','describe the screen layout'],['స్క్రీన్ మీద ఏముంది','describe the screen layout'],
      ['kya badla','what changed'],['क्या बदला','what changed'],['ఏమి మారింది','what changed'],
      ['मोबाइल दुकान की वेबसाइट बनाओ',examples.store],['mobile shop ki website banao',examples.store],['మొబైల్ షాప్ వెబ్సైట్ తయారు చేయి',examples.store],
      ['apex class banana sikhao',examples.apex],['एपेक्स क्लास बनाना सिखाओ',examples.apex]
    ]);
    return aliases.get(text.toLowerCase().replace(/[.!?।]+$/,''))||text;
  }
  function classify(raw){
    const t=normalize(raw).replace(/^(?:i (?:want|need) (?:you to )?|please |could you please |can you please )/i,'').replace(/^make me (?:an? )?/i,'make a ');
    if(/^(?:describe (?:my |the )?screen(?: layout)?|screen layout|what controls (?:can you see|are visible)|explain (?:my |the )?screen)$/i.test(t))return {kind:'layout'};
    if(/^(?:guide me through|teach me to use|show me how to use|give me a tour of) (?:core ai|core code|this app)$/i.test(t))
      return {kind:'tour'};
    if(/^(?:open|switch to) (?:my )?(?:preferred|favorite|favourite) (?:app|workspace)$/i.test(t))
      return {kind:'page',arg:$('livePreferred').value};
    if(/^(?:click|press|tap) (?:the )?(?:projects|core code|plugins|assistant|settings|memory|recent chats)(?: button)?$/i.test(t))
      return {kind:'navigate',arg:t.replace(/^(?:click|press|tap) (?:the )?/i,'').replace(/ button$/i,'')};
    if(/^(?:type|write|put) .+ (?:in|into) (?:the )?(?:assistant|chat)(?: draft| box)?$/i.test(t))
      return {kind:'draft',arg:t.replace(/^(?:type|write|put) /i,'').replace(/ (?:in|into) (?:the )?(?:assistant|chat)(?: draft| box)?$/i,'')};
    if(/^(?:wait[, ]+|actually[, ]+|instead[, ]+)?(?:change|make|update|edit|adjust|set|switch)\b/i.test(t)&&
       /\b(?:background|logo|dark (?:theme|mode)|light (?:theme|mode)|headline|website|site theme)\b/i.test(t))
      return {kind:'revision',arg:t.replace(/^(?:wait|actually|instead)[, ]+/i,'')};
    if(/^(?:create|build|design|make|develop|generate|write)\b/i.test(t)&&/\b(?:website|site|web ?page|landing page|e-?commerce|online shop)\b/i.test(t))
      return {kind:'site',arg:t};
    if(/\bapex class\b/i.test(t)&&/^(?:teach|guide|help|show|how|write|generate|create|build|make)\b/i.test(t))return {kind:'apex',arg:t};
    if(/^(?:remove|replace|improve|edit|brighten|crop|resize|trim|rotate|convert|mute)\b/i.test(t)&&
       (/\b(?:picture|video|image|photo|clip|lighting)\b/i.test(t)||/^(?:remove|replace) (?:this |the )?background/i.test(t)))return {kind:'media',arg:t};
    if(/^run (?:a )?(?:core code|coding) task[: ]+.+/i.test(t))return {kind:'code',arg:t.replace(/^run (?:a )?(?:core code|coding) task[: ]+/i,'')};
    return null;
  }
  function expand(s){
    if(s.kind==='tour')return [
      {kind:'locate',arg:'new chat',raw:'Find New chat to start a private conversation'},
      {kind:'locate',arg:'core code',raw:'Find Core Code for a local project'},
      {kind:'page',arg:'code',raw:'Open Core Code'},
      {kind:'locate',arg:'run task',raw:'Find Run task beside the project brief'}
    ].map(step=>({...step,manual:true}));
    if(!tasks.has(s.kind))return [s];
    if(forbidden.test(s.arg)||protectedText(s.arg))return [{kind:'blocked',raw:'Review required. Remove private details or external actions first.'}];
    const suffix={site:'Build and check desktop and phone previews',apex:'Prepare the class, tests and instructions',media:'Open a local preview. Choose a file yourself',revision:'Revise the last Live preview and check it again',code:'Generate code for review'}[s.kind];
    return [{kind:'page',arg:'code',raw:'Open Core Code'}, {...s,raw:suffix+' · '+s.arg}];
  }

  // Downloaded only on request. The local demo has no account, payment or order routes.
  function serverSource(html){
    const doc=new DOMParser().parseFromString(html,'text/html');
    const catalog=[...doc.querySelectorAll('button[data-product][data-price]')].map((b,id)=>({
      id,name:b.dataset.product,priceMinor:Math.round(Number(b.dataset.price)*100)
    }));
    const stock=doc.querySelector('#catalog-grid')?.dataset.stock;
    if(stock){
      const rows=JSON.parse(stock);
      if(!window.SiteBuild.inventory(rows))return '';
      for(const [name,,price] of rows)catalog.push({id:catalog.length,name,priceMinor:Math.round(price*100)});
    }
    if(!catalog.length||catalog.some(p=>!Number.isSafeInteger(p.priceMinor)||p.priceMinor<0))return '';
    const currency=doc.querySelector('#basket')?.dataset.currency||'';
    return `// Run with node store.cjs and visit the local address printed below.
'use strict';
const http=require('node:http');
const page=${JSON.stringify(html)};
const catalog=${JSON.stringify(catalog)};
const currency=${JSON.stringify(currency)};
const server=http.createServer((req,res)=>{
  function send(status,data,type='application/json'){
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});
    res.end(type==='text/html'?data:JSON.stringify(data));
  }
  if(req.headers.host!=='127.0.0.1:'+server.address().port)return send(403,{error:'Local access only'});
  if(req.method!=='GET')return send(405,{error:'Read only'});
  if(req.url==='/')return send(200,page,'text/html');
  if(req.url==='/api/products')return send(200,{currency,catalog});
  if(req.url.startsWith('/api/quote?')){
    const lines=new URLSearchParams(req.url.split('?')[1]).getAll('item');
    let totalMinor=0;
    if(!lines.length||lines.length>100)return send(400,{error:'Use item=id:quantity'});
    for(const line of lines){
      if(!/^[0-9]{1,4}:[1-9][0-9]?$/.test(line))return send(400,{error:'Invalid item'});
      const [id,n]=line.split(':').map(Number);
      if(!catalog[id])return send(400,{error:'Unknown item'});
      totalMinor+=catalog[id].priceMinor*n;
    }
    if(!Number.isSafeInteger(totalMinor))return send(400,{error:'Invalid total'});
    return send(200,{currency,totalMinor});
  }
  send(404,{error:'Not found'});
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
`;
  }
  function storefront(el){
    const html=()=>el.querySelector('.site-code code')?.textContent;
    if(!html()||!serverSource(html()))return;
    const details=document.createElement('details'),summary=document.createElement('summary'),help=document.createElement('p');
    summary.textContent='Local store server';
    help.textContent='Run node store.cjs to serve this snapshot and its read-only product and quote APIs on this computer. Try /api/products or /api/quote?item=0:2. The preview cart works locally. No checkout or publishing.';
    const download=document.createElement('button');download.className='quiet-button';download.textContent='Download store.cjs';
    download.onclick=()=>{
      const src=serverSource(html());
      if(!src){help.textContent='Check the catalog before exporting.';return;}
      const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
      link.download='store.cjs';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
    };
    details.append(summary,help,download);el.querySelector('.site-card').after(details);
  }
  function preview(raw){
    if(!raw.trim())return '';
    const step=classify(raw);
    if(step&&tasks.has(step.kind)){
      if(protectedText(step.arg)||forbidden.test(step.arg))return 'Review needed';
      // Speculative local preparation only. Always re-parse the final utterance.
      if(step.kind==='site'){
        const site=window.SitePlan.parse(step.arg);
        if(site)return 'Preview · '+site.sections.length+' sections'+(site.cart?' and cart':'');
      }
      if(step.kind==='apex'){
        const answer=window.CoreApex.reply(step.arg);
        if(answer?.parts)return 'Preview · '+answer.parts.length+' tutorial sections';
      }
      if(step.kind==='media'){
        const edit=window.CoreMedia.parse(step.arg,/\b(?:video|clip)\b/i.test(step.arg)?'video':'image');
        return 'Preview · '+(edit.video?'video':'photo')+(edit.width?' at '+edit.width+' px':'');
      }
      return 'Preparing a Core Code plan';
    }
    if(/^(?:open|show|switch|go to|click|scroll|find|highlight|verify|wait for)\b/i.test(raw))
      return 'Preparing a review';
    return '';
  }
  window.CoreLiveWorkflows=Object.freeze({normalize,classify,expand,examples,preview,storefront,protectedText,usesBoard:kind=>tasks.has(kind)});
})();
