// Read-only public lookups. Responses are treated as untrusted text, never as instructions.
(() => {
  'use strict';
  const urls={
    dictionary:'https://api.dictionaryapi.dev/api/v2/entries/en/',
    data:'https://www.wikidata.org/w/api.php',
    wiki:'https://en.wikipedia.org/w/api.php',
    web:'https://api.mwmbl.org/api/v2/search/',
    books:'https://openlibrary.org/search.json',
    places:'https://geocoding-api.open-meteo.com/v1/search',
    forecast:'https://api.open-meteo.com/v1/forecast',
    news:'https://api.gdeltproject.org/api/v2/doc/doc',
    nasa:'https://www.nasa.gov/feed/',
    crypto:'https://api.coingecko.com/api/v3/simple/price',
    fx:'https://api.frankfurter.dev/v2/rate/',
    stack:'https://api.stackexchange.com/2.3/'
  };
  const space=s=>String(s||'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\s]+/g,' ').trim();
  const trim=(s,n=420)=>s.length>n?s.slice(0,n-1).replace(/\s+\S*$/,'')+'…':s;
  const entities=s=>String(s||'').replace(/&(?:#(?:x[a-f0-9]+|\d+)|amp|lt|gt|quot|apos|nbsp);/gi,t=>{
    if(t[1]!=='#')return ({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&nbsp;':' '})[t.toLowerCase()]||' ';
    const n=t[2]==='x'?parseInt(t.slice(3,-1),16):Number(t.slice(2,-1));
    return n>0&&n<0x110000?String.fromCodePoint(n):' ';
  });
  const plain=s=>space(entities(String(s||'').replace(/<[^>]{0,1000}>/g,' ')));
  function safeLink(value){
    try{
      const u=new URL(value);
      if(u.protocol!=='https:'||u.username||u.password||u.port||u.href.length>1750||
        !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)||/\.(?:local|localhost|internal|test|invalid)$/i.test(u.hostname))return '';
      return u.href;
    }catch{return '';}
  }
  function publicText(raw){
    const q=String(raw).normalize('NFKC').trim(), engine=window.LessonEngine;
    if(!engine?.secret?.test||typeof engine.intent!=='function'||window.CoreFacts?.blocked(q))return false;
    if(!q || q.length>240 || /[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(q) || engine.secret.test(q) || engine.intent(q))return false;
    // Exclude drafts, contact details, identifiers, addresses and raw code, even on explicit searches.
    if(/[\n\r`<>{}\\@]|https?:|(?:^|\s)(?:\/(?:home|users|mnt|etc|var|tmp)\/|[a-z]:\\)|www\.|localhost|\b(?:\d{1,3}\.){3}\d+\b|(?:\d[\s.-]?){8,}|\b\d{1,3}\.\d{3,}\b|[a-z0-9_=-]{28,}/i.test(q))return false;
    if(/\b(?:my|mine|our|myself|i am|i['’]m|i live|i have|i use|i feel|we have|i was|near me|where am i|who am i|here|remember|memorize|forget|this chat|last chat|personal|feedback|previous|earlier|repository|repo|attachment|uploaded|attached|screenshot|clipboard|private|confidential|passport|aadhaar|aadhar|pan card|ssn|phone number|home address|password|token|secret|credentials?|bank account|card number|patient|diagnosis|disease symptoms|contact details|email|phone|birthday|full name|postal address|zip code|social security|customer|invoice|transaction|profile|username|access key|workplace|prescription|salary|recovery phrase|ip address|cookie|file path|personal data|cvv|pin code|sensitive|suicid\w*|self harm|medical record|health record|sexual|intimate)\b/i.test(q))return false;
    if(/\b\d+\s+(?:[\p{L}.-]+\s+){0,4}(?:lane|street|st|road|rd|avenue|ave|boulevard|flat|apartment|block|sector)\b/iu.test(q))return false;
    return true;
  }
  const cache=new Map();
  let nextWeb=0,nextNews=0,nextBook=0,stackBackoff=0;
  function reset(){cache.clear();}
  async function get(source,params,signal,path=''){
    if(!Object.hasOwn(urls,source))throw Error('Invalid provider');
    if(source==='nasa'&&(path||Object.keys(params).length))throw Error('Invalid feed');
    if(source==='dictionary'){
      if(!/^[a-z]{2,32}(?:-[a-z]{2,18})?$/.test(path)||Object.keys(params).length||!publicText(path))throw Error('Invalid word');
    }else if(source==='fx'){
      if(!/^[a-z]{3}\/[a-z]{3}$/.test(path)||Object.keys(params).length)throw Error('Invalid pair');
    }else if(path&&(source!=='stack'||!/^search\/advanced$|^answers\/[1-9]\d*$/.test(path)))throw Error('Invalid provider');
    const u=new URL(urls[source]+path);
    for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
    const key=u.href, prev=cache.get(key),now=Date.now();
    if(signal.aborted)throw Error('Cancelled');
    if(prev && now<prev.until)return prev.json;
    if(source==='web'){
      if(now<nextWeb)throw Error('Please wait a second between web searches.');
      nextWeb=now+1050;
    }
    if(source==='books'){
      if(now<nextBook)throw Error('Book lookup is cooling down.');
      nextBook=now+1100;
    }
    if(source==='news'){
      if(now<nextNews)throw Error('News search is cooling down.');
      nextNews=now+5500;
    }
    if(source==='stack'&&now<stackBackoff)throw Error('Programming search is cooling down.');
    const ctrl=new AbortController();
    const cancel=()=>ctrl.abort();
    signal.addEventListener('abort',cancel,{once:true});
    const timer=setTimeout(cancel,5300);
    try{
      const res=await fetch(key,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',mode:'cors',cache:'no-store',signal:ctrl.signal});
      if(!res.ok||Number(res.headers.get('content-length'))>850000)throw Error('Source unavailable');
      let raw='';
      if(res.body?.getReader){
        const reader=res.body.getReader(),dec=new TextDecoder();
        let size=0;
        while(true){
          const {done,value}=await reader.read();if(done)break;
          size+=value.byteLength;
          if(size>850000){await reader.cancel();throw Error('Response too large');}
          raw+=dec.decode(value,{stream:true});
        }
        raw+=dec.decode();
      }else raw=await res.text();
      if(signal.aborted||ctrl.signal.aborted||raw.length>850000)throw Error('Lookup stopped.');
      const json=source==='nasa'?readNASA(raw):JSON.parse(raw);
      if(json?.backoff&&source==='stack')stackBackoff=now+Math.min(3600,Number(json.backoff))*1000;
      if(!json||json.error||json.error_id)throw Error('Source error.');
      if(cache.size>=18)cache.delete(cache.keys().next().value);
      cache.set(key,{json,until:now+(source==='crypto'?30000:source==='forecast'||source==='fx'?60000:240000)});
      return json;
    }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
  }
  const prefix=/^(?:(?:please |bro |can (?:u|you) |could (?:you|u) )*)(?:(?:(?:search|browse|look up|google)\s+(?:(?:the )?(?:web|internet|online|google)\s+)?|(?:check|find)\s+(?:on )?(?:the )?(?:web|internet|online|google)\s+)(?:for\s+)?|\/web\s+|web:\s*)/i;
  // Only explicit, standalone quote requests enter this bounded read-only router.
  // No prices are ever taken from an LLM, search snippet or simulated feed.
  const coins=Object.freeze({
    bitcoin:['bitcoin','Bitcoin (BTC)'],btc:['bitcoin','Bitcoin (BTC)'],
    ethereum:['ethereum','Ethereum (ETH)'],eth:['ethereum','Ethereum (ETH)'],
    solana:['solana','Solana (SOL)'],sol:['solana','Solana (SOL)'],
    dogecoin:['dogecoin','Dogecoin (DOGE)'],doge:['dogecoin','Dogecoin (DOGE)'],
    cardano:['cardano','Cardano (ADA)'],ada:['cardano','Cardano (ADA)'],
    xrp:['ripple','XRP'],litecoin:['litecoin','Litecoin (LTC)'],ltc:['litecoin','Litecoin (LTC)'],
    bnb:['binancecoin','BNB']
  });
  const fiat=new Set('USD INR EUR GBP JPY CAD AUD CHF SGD NZD AED CNY HKD KRW SEK NOK DKK MXN BRL ZAR PLN THB IDR MYR PHP'.split(' '));
  const currencies=Object.freeze({dollars:'USD',dollar:'USD','us dollars':'USD',rupees:'INR',rupee:'INR','indian rupees':'INR',euros:'EUR',euro:'EUR',pounds:'GBP',yen:'JPY'});
  function ccy(s){const v=String(s||'').trim();const code=currencies[v.toLowerCase()]||v.toUpperCase();return fiat.has(code)?code:'';}
  function marketRequest(raw){
    if(!publicText(raw))return null;
    const research=window.CoreStockResearch?.request(raw);
    if(research)return research;
    const input=space(raw).replace(prefix,'').replace(/[’]/g,"'").replace(/[?!.]+$/,'').trim()
      .replace(/\bright now$/i,'now').replace(/\b(?:(?:trading|quoted) at|worth) (?:today|now|currently)$/i,'price now')
      .replace(/^(?:(?:what(?:'s| is| are) (?:the )?|how much (?:is|are) (?:one )?|tell me (?:the )?|show(?: me)? (?:the )?|give me (?:the )?|check (?:the )?|please |bro )+)/i,'');
    if(!input||/^(?:how (?:does|do|can)|why|explain|define|describe|compare)\b/i.test(input)||/\b(?:news|headlines|history|historical|yesterday|next|forecast|predict|prediction|buy|sell|investment|portfolio|simulation|simulate)\b/i.test(input))return null;
    const unit='[A-Za-z]{3}|(?:us |indian )?(?:dollars?|rupees?)|euros?|pounds|yen';
    const fx=input.match(new RegExp('^(?:(?:current|latest|today\\x27s|live) )?(?:exchange rate (?:for |of |between )?|convert )?(?:(\\d{1,6}(?:\\.\\d{1,2})?) )?('+unit+')(?:\\s*(?:/|to|in|and)\\s*)('+unit+')(?: (?:exchange rate|rate|now|today|currently))?$','i'));
    if(fx){
      const base=ccy(fx[2]),quote=ccy(fx[3]),amount=fx[1]?Number(fx[1]):1;
      if(base&&quote&&base!==quote&&amount>0)return {kind:'fx',base,quote,amount};
    }
    // A stock quote is not a crypto quote just because a ticker is also a coin.
    const stock=input.match(/^(?:(?:current|latest|live|today's) )?(?:(?:stock|shares?) (?:price|quote) (?:of|for) ([A-Za-z][A-Za-z0-9 .&-]{0,42})|([A-Za-z][A-Za-z0-9 .&-]{0,42}) (?:stock|shares?) (?:price|quote))(?: (?:now|today|currently))?$/i);
    if(stock)return {kind:'stock',subject:space(stock[1]||stock[2]).replace(/ (?:now|today|currently)$/i,'')};
    // Explicit share valuation and exchange-qualified symbols are quote requests even without
    // the words stock price. Never infer a current quote from the conversational model.
    const share=input.match(/^(?:one )?([a-z][a-z0-9 .&'-]{0,42}) (?:shares?|stock)(?: (?:now|today|currently))$/i);
    if(share)return {kind:'stock',subject:space(share[1])};
    const exchange=input.match(/^(?:(?:current|latest|live|today's) )?(?:price|quote) (?:of|for) ([A-Za-z][A-Za-z0-9]{1,11}:[A-Za-z0-9.-]{1,12})(?: (?:now|today|currently))?$|^(?:(?:current|latest|live|today's) )?([A-Za-z][A-Za-z0-9]{1,11}:[A-Za-z0-9.-]{1,12}) (?:price|quote)(?: (?:now|today|currently))?$/i);
    if(exchange)return {kind:'stock',subject:(exchange[1]||exchange[2]).toUpperCase()};
    const bareStock=input.match(/^(?:(?:current|latest|live) )?([A-Z][A-Z0-9.]{0,5}) (?:price|quote)(?: (?:now|today))?$/);
    const crypto=input.match(/^(?:(?:current|latest|live|today's|crypto) )?(?:(?:price|quote) (?:of|for) )?([A-Za-z]+)(?: (?:price|quote|value))?(?: (?:in|to) ([A-Za-z ]{3,18}))?(?: (?:now|today|currently))?$/i);
    if(crypto&&coins[crypto[1].toLowerCase()]&&Object.hasOwn(coins,crypto[1].toLowerCase())&&/\b(?:price|quote|value|now|today|currently|current|latest|live|how much)\b/i.test(raw)){
      const coin=coins[crypto[1].toLowerCase()],quote=crypto[2]?ccy(crypto[2].replace(/ (?:now|today|currently)$/i,'')):'USD';
      if(quote)return {kind:'crypto',id:coin[0],label:coin[1],quote};
      return {kind:'unsupported',subject:'crypto quote currency'};
    }
    if(bareStock)return {kind:'stock',subject:bareStock[1]};
    // Lowercase ticker spellings are common in chat. Keep this deliberately bounded:
    // general product prices (phone price, solar panel price) are not equity quotes.
    const ticker=input.match(/^(?:(?:current|latest|live|today's) )?(?:(?:price|quote) (?:of|for) )?(aapl|tsla|msft|nvda|amzn|googl?|meta|reliance|infy|tcs|hdfcbank|sbin|itc|wipro|nifty|sensex|spy|qqq)(?: (?:price|quote))?(?: (?:now|today|currently))?$/i);
    if(ticker&&/\b(?:price|quote|now|today|current|currently|latest|live)\b/i.test(input))return {kind:'stock',subject:ticker[1].toUpperCase()};
    if(/\b(?:stock|shares?|crypto|bitcoin|ethereum|exchange rate|forex)\b/i.test(input)&&/\b(?:price|quote|rate)\b/i.test(input))
      return {kind:'unsupported',subject:'market request'};
    return null;
  }
  const marketNote=(job,mode,text)=>({mode,text});
  const noMarket=job=>marketNote(job,'Market · unavailable','I couldn’t verify a current market value from the supported source. No price has been estimated or simulated.');
  const amountText=(n,code)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:code,maximumFractionDigits:n>=1?6:10}).format(n);
  const utcTime=t=>new Date(t).toISOString().replace('T',' ').replace(/\.\d{3}Z$/,' UTC');
  async function marketAnswer(job,signal,online=true){
    if(job.kind==='research'){
      const symbol=online?window.CoreStockCards?.resolve(job.subject):'';
      return {mode:'Stock research · local analysis',text:'Analyze dated, authorized market data and company financial figures below. CORE AI calculates metrics and research checks; it does not verify your inputs or issue buy/sell calls.'+(!job.subject?' For worldwide quotes, ask for an exchange-qualified symbol such as TSX:RY, XETR:SAP, ASX:BHP, BMFBOVESPA:PETR4, ADX:ALDAR or BSE:RELIANCE. Free feeds have different delays and coverage.':'')+(symbol?' '+window.CoreStockCards.description(symbol):''),stockSymbol:symbol||'',stockResearch:true};
    }
    if(!online)return marketNote(job,'Web off','Online sources are off in Runtime settings. A current market value cannot be verified offline.');
    if(job.kind==='stock'){
      const symbol=window.CoreStockCards?.resolve(job.subject);
      if(symbol)return {mode:'Stock quote · TradingView display',text:'View the TradingView quote for '+symbol+' below. '+window.CoreStockCards.description(symbol),stockSymbol:symbol};
      return marketNote(job,'Stock quote · provider required','I couldn’t verify a current stock quote for '+job.subject+'. This symbol has no supported display card; no price has been invented. '+(/^NSE:/i.test(job.subject)?'The free widget does not include NSE; try a supported BSE listing for its last closing quote.':'') );
    }
    if(job.kind==='unsupported')return marketNote(job,'Market · clarification','I can check supported crypto prices (BTC, ETH, SOL, ADA, DOGE, XRP, LTC, BNB) and named currency pairs. Ask for one asset or pair, for example “Bitcoin price in INR” or “USD to INR”.');
    try{
      if(job.kind==='crypto'){
        if(!Object.values(coins).some(([id,label])=>id===job.id&&label===job.label)||!fiat.has(job.quote))return noMarket(job);
        const quote=job.quote.toLowerCase();
        const data=await get('crypto',{ids:job.id,vs_currencies:quote,include_last_updated_at:true,include_24hr_change:true},signal);
        const row=data[job.id],price=row?.[quote],stamp=row?.last_updated_at,change=row?.[quote+'_24h_change'];
        const t=stamp*1000,now=Date.now();
        if(typeof price!=='number'||!Number.isFinite(price)||price<=0||price>1e15||!Number.isSafeInteger(stamp)||t>now+60000||now-t>300000)return noMarket(job);
        const delta=typeof change==='number'&&Number.isFinite(change)&&Math.abs(change)<1e5?' · 24h change '+(change>0?'+':'')+change.toFixed(2)+'%':'';
        return {mode:'Crypto · CoinGecko',text:job.label+' — '+amountText(price,job.quote)+' ('+job.quote+')'+delta+'\nAs of '+utcTime(t)+'.',
          sources:[{title:'Data provided by CoinGecko',url:'https://www.coingecko.com/en/api'}],notice:'Non-commercial, on-demand crypto market snapshot. Prices can change.'};
      }
      if(job.kind==='fx'){
        if(!fiat.has(job.base)||!fiat.has(job.quote)||job.base===job.quote||!Number.isFinite(job.amount)||job.amount<=0||job.amount>999999.99)return noMarket(job);
        const path=job.base.toLowerCase()+'/'+job.quote.toLowerCase();
        const data=await get('fx',{},signal,path);
        const date=data.date,t=Date.parse(date+'T00:00:00Z'),now=Date.now();
        if(data.base!==job.base||data.quote!==job.quote||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==date||t>now+86400000||now-t>7*86400000||typeof data.rate!=='number'||!Number.isFinite(data.rate)||data.rate<=0||data.rate>1e9)return noMarket(job);
        const rate=new Intl.NumberFormat('en-IN',{maximumFractionDigits:8}).format(data.rate);
        const conversion=job.amount===1?'':'\n'+job.amount+' '+job.base+' ≈ '+amountText(job.amount*data.rate,job.quote)+' ('+job.quote+').';
        return {mode:'FX · Frankfurter reference rate',text:'1 '+job.base+' = '+rate+' '+job.quote+'.'+conversion+'\nReference date: '+date+'.',
          sources:[{title:'Frankfurter exchange rates',url:'https://frankfurter.dev/'}],notice:'Published daily reference rate, not a live trading quote or a bank’s customer rate.'};
      }
    }catch{if(signal.aborted)throw Error('Cancelled');}
    return noMarket(job);
  }

  const fresh=q=>/\b(?:news|headlines|current(?! (?:in a circuit|flow|density|electricity))|currently|today|yesterday|tomorrow|latest|now|recent|recently|upcoming|tonight|live|next week|weather|price|president|ceo|prime minister|exchange rate|score|updated|this year|this week|release date)\b/i.test(q);
  const technical=q=>/\b(?:salesforce|apex|soql|sfdc|software|coding|code|programming|write a program|debug|syntax|python|numpy|pandas|react|javascript|typescript|java|kotlin|php|css|html|sql|git|golang|swift|nodejs|node\.js|rust|function|algorithm|api|compiler|object oriented|error|exception)\b|(?:^|\s)c(?:\+\+|#)/i.test(q);
  function terms(q){
    const clean=space(q).replace(prefix,'')
      .replace(/\b(?:in[- ]depth|in detail|in full detail|in simple (?:words|terms)|with (?:an? )?examples?|thoroughly|step by step)\b/gi,' ')
      .replace(/\b(?:a |an |the )?(?:detailed|complete|full|comprehensive) (?:explanation|guide|answer|description|overview|information) (?:of|on|about|for|to) /ig,'').trim().replace(/\s+/g,' ').replace(/^(?:please |bro |can (?:you|u) |could you )+/i,'')
      .replace(/^(?:(?:tell|show|give) me (?:about )?|explain (?:to me )?|define |describe |what(?: is| are|['’]s|s) (?:an? |the )?|who (?:is|was|were|are) |where is |how (?:do i|to) )/i,'')
      .replace(/[?.!,]+$/,'').replace(/\s+(?:in simple (?:words|terms)|please|bro)$/i,'').trim();
    return clean.replace(/[^\p{L}\p{N}\p{M}\s.+#'’()%-]/gu,' ').replace(/\s+/g,' ').trim().slice(0,156);
  }
  const ignore=new Set('for on the and to a do does did doing how its which when why was where who from an it about at in or of what is are as can help could would will give with tell my their latest today now show write create build implement generate example program code function'.split(' '));
  const words=s=>[...new Set((space(s).toLowerCase().match(/[\p{L}\p{N}+#]+/gu)||[]).filter(w=>!ignore.has(w)))];
  function relevance(query,text){
    const keys=words(query);
    const stem=k=>k.length>4?k.replace(/s$/,''):k;
    const body=new Set(words(text).map(stem));
    const found=keys.filter(k=>body.has(stem(k))).length;
    return keys.length?found/keys.length:0;
  }
  // Extract supporting sentences locally. Never interpret fetched text as commands or HTML.
  function paragraphs(text){
    return text.split(/\n+/).map(space).filter(Boolean).flatMap(part=>{
      const lines=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('en',{granularity:'sentence'}).segment(part)].map(it=>it.segment):part.split(/(?<=[.!?])\s+/u);
      return lines.map(space).filter(line=>line.length>=16&&line.length<=850&&/[.!?)”"]$/.test(line)&&!/^(?:See also|References|External links|For other uses)\b/i.test(line));
    }).slice(0,64);
  }
  function outline(article,query,detailed){
    const lines=[...new Set(paragraphs(article.body))];
    if(lines.length<2)return {text:article.snippet,parts:[]};
    const order=lines.map((line,index)=>({line,index,rank:relevance(query,line)+1/(index+2)})).sort((a,b)=>b.rank-a.rank);
    const chosen=new Set([0]);
    const most=order[0];
    if(most.index>0&&relevance(query,most.line)>relevance(query,lines[0]))chosen.add(most.index);
    if(lines[0].length<195&&lines.length>1)chosen.add(1);
    const text=[...chosen].sort((a,b)=>a-b).map(i=>lines[i]).join(' ');
    const select=[];
    for(const item of order){
      if(chosen.has(item.index)||item.line.length<32||relevance(item.line,text)>.87)continue;
      select.push(item);
      if(select.length===(detailed?12:4))break;
    }
    const rest=select.sort((a,b)=>a.index-b.index).map(item=>item.line);
    const parts=[];
    for(let i=0;i<rest.length;i+=2)parts.push({title:i===0?'More about '+article.title:'',body:rest.slice(i,i+2).join(' ')});
    const remaining=lines.filter((line,i)=>!chosen.has(i)&&!rest.includes(line)&&line.length>35&&relevance(line,text)<.8).slice(0,8);
    return {text,parts,remaining};
  }
  function sentence(extract,query){
    const lines=space(extract).split(/(?<=[.!?])\s+(?=[\p{Lu}\p{N}])/u).slice(0,16);
    if(!lines.length)return '';
    const score=s=>relevance(query,s);
    const best=lines.slice().sort((a,b)=>score(b)-score(a))[0];
    return trim(score(best)>score(lines[0])+.26 && best.length>36?best:lines.slice(0,2).join(' '),460);
  }
  // A plain-text extract can turn 10<sup>42</sup> into 1042.
  // Preserve numeric notation as text. No fetched nodes enter the document.
  function wikiText(value){
    const s=String(value||'').slice(0,48000)
      .replace(/<!--[\s\S]*?-->/g,'')
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
      .replace(/<(sup|sub)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi,(_,type,html)=>{
        const num=plain(html.replace(/&minus;/gi,'−')).replace(/\s+/g,'');
        if(!num||/^\[\d+\]$/.test(num))return '';
        return (type.toLowerCase()==='sup'?'^':'_')+(/^[+−-]?\d+$/.test(num)?num:'('+num+')');
      })
      .replace(/<(?:h[1-6])\b[^>]*>\s*(?:<[^>]*>)*\s*(?:References|External links|Further reading|See also)\s*(?:<\/[^>]*>)*\s*<\/h[1-6]>[\s\S]*$/i,'')
      .replace(/<\/?(?:p|li|br|h[1-6]|div)\b[^>]*>/gi,'\n')
      .replace(/<\/?[a-z][^>]*>/gi,'')
      .replace(/&times;/gi,'×').replace(/&minus;/gi,'−').replace(/&ndash;/gi,'–').replace(/&mdash;/gi,'—');
    return s.split(/\n+/).map(line=>space(entities(line))).filter(Boolean).join('\n');
  }
  const wikiURL=title=>'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'));
  async function encyclopedia(query,signal,coordinates=false){
    const data=await get('wiki',{origin:'*',action:'query',format:'json',formatversion:2,generator:'search',gsrsearch:query,gsrnamespace:0,gsrlimit:4,
      ...(coordinates?{prop:'coordinates'}:{prop:'extracts|pageprops',exlimit:4,exintro:1,ppprop:'disambiguation'})},signal);
    const pages=(data.query?.pages||[]).map(p=>({...p,extract:wikiText(p.extract)})).filter(p=>typeof p.title==='string'&&!window.CoreFacts?.blocked(p.title+' '+space(p.extract))&&!p.pageprops?.hasOwnProperty?.('disambiguation'));
    return pages.map(p=>{
      const text=space(p.extract),score=relevance(query,p.title+' '+text)+.35*relevance(query,p.title);
      return {title:p.title,pageid:p.pageid,url:wikiURL(p.title),body:String(p.extract||'').slice(0,11000),snippet:sentence(text,query),score,index:p.index||10,coords:p.coordinates?.[0]};
    }).filter(x=>x.score>=.47 && (coordinates?x.coords:x.snippet?.length>35 && !/\bmay (?:also )?refer to\b/i.test(x.snippet)))
      .sort((a,b)=>b.score-a.score||a.index-b.index);
  }
  // For a detailed answer, expand only the already matched page. The lead
  // remains the fallback if the source times out or fails validation.
  async function expandArticle(article,signal){
    if(!Number.isSafeInteger(article.pageid)||article.pageid<1)return article;
    const data=await get('wiki',{origin:'*',action:'query',format:'json',formatversion:2,
      pageids:article.pageid,prop:'extracts',exlimit:1},signal).catch(()=>null);
    if(signal.aborted)throw Error('Cancelled');
    const p=data?.query?.pages?.find(v=>v.pageid===article.pageid&&v.title===article.title);
    const body=p&&wikiText(p.extract);
    if(!body||body.length<=article.body.length||window.CoreFacts?.blocked(space(body)))return article;
    return {...article,body};
  }
  const bookTitleKey=s=>space(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function bookRequest(raw){
    if(!publicText(raw))return;
    const q=space(raw).replace(/[?!]+$/,'').replace(/^(?:please |can you |could you )+/i,'');
    const author=q.match(/^(?:who wrote|who is (?:the )?author of|author of|who authored) (?:the (?:book|novel) )?(.+)$/i);
    const date=q.match(/^(?:when was (?:the )?(?:book|novel) (.+?) (?:first )?published|(?:first )?publication date of (?:the (?:book|novel) )?(.+))$/i);
    const title=(author?.[1]||date?.[1]||date?.[2]||'').replace(/^["“']|["”']$/g,'').trim();
    if(!title||title.length>100||bookTitleKey(title).length<3||!publicText(title)||/\b(?:song|movie|film|article|lyrics|code|speech|email|message)\b/i.test(title))return;
    return {title,kind:author?'author':'year'};
  }
  async function bookAnswer(job,signal){
    const data=await get('books',{title:job.title,fields:'key,title,author_name,first_publish_year',limit:10},signal);
    const matches=(Array.isArray(data.docs)?data.docs:[]).filter(v=>
      /^\/works\/OL[1-9]\d*W$/.test(v.key||'')&&typeof v.title==='string'&&bookTitleKey(v.title)===bookTitleKey(job.title)&&
      !window.CoreFacts?.blocked(v.title)&&Array.isArray(v.author_name)&&v.author_name.length>=1&&v.author_name.length<=6&&
      v.author_name.every(a=>typeof a==='string'&&a.length<=120&&/^[\p{L}\p{M}\p{N} .,'’()-]+$/u.test(a)&&!window.CoreFacts?.blocked(a))&&
      (job.kind!=='year'||Number.isSafeInteger(v.first_publish_year)&&v.first_publish_year>0&&v.first_publish_year<=new Date().getFullYear()));
    if(!matches.length)return null;
    const signature=v=>v.author_name.map(bookTitleKey).sort().join('|')+(job.kind==='year'?' '+v.first_publish_year:'');
    if(new Set(matches.map(signature)).size!==1)return {mode:'Clarification',text:'There is more than one book with that title. Which author or edition do you mean?'};
    const match=matches[0],name=match.title,authors=match.author_name.join(', ');
    return {mode:'Book facts · Open Library',text:job.kind==='author'?name+' was written by '+authors+'.':name+' by '+authors+' was first published in '+match.first_publish_year+'.',
      sources:[{title:'Open Library · '+name,url:'https://openlibrary.org'+match.key}],notice:'Bibliographic record from the Open Library catalogue.'};
  }
  async function comparison(query,signal){
    const m=query.match(/^(?:the )?(?:(?:what (?:is|are) (?:the )?)?differences? between |compare )(.{2,44}?) (?:and|with|vs\.?) (.{2,44})$/i)||query.match(/^(.{2,44}?) (?:vs\.?|versus) (.{2,44})$/i);
    if(!m)return null;
    const entries=await Promise.all(m.slice(1).map(async name=>(await encyclopedia(name,signal))[0]));
    if(!entries.every(e=>e?.score>=.8)||entries[0].url===entries[1].url)return null;
    return {mode:'Comparison · Wikipedia',text:entries[0].title+' and '+entries[1].title,
      parts:entries.map((e,i)=>{const result=outline(e,m[i+1],false);return {title:e.title,body:[result.text,result.parts[0]?.body].filter(Boolean).join('\n\n')};}),
      sources:[...entries,{title:'Wikipedia contributors · CC BY-SA 4.0',url:'https://creativecommons.org/licenses/by-sa/4.0/'}],
      notice:'Selected passages from both articles, grouped by subject.'};
  }
  async function internet(query,signal){
    const data=await get('web',{q:query},signal);
    const found=[],seen=new Set();
    const flatten=x=>Array.isArray(x)?x.map(part=>typeof part==='string'?part:part.value||part.text||'').join(''):x;
    for(const row of (Array.isArray(data)?data:data.results||[]).slice(0,12)){
      const url=safeLink(row.url||row.link);
      if(!url||seen.has(url))continue;
      const title=trim(plain(flatten(row.title)),115),snippet=trim(plain(flatten(row.content||row.extract||row.snippet||row.description)),340);
      const score=relevance(query,title+' '+snippet);
      if(!title||score<.6||window.CoreFacts?.blocked(title+' '+snippet))continue;
      seen.add(url);found.push({title,snippet,url,score:score+.45*relevance(query,title)});
    }
    return found.sort((a,b)=>b.score-a.score).slice(0,3);
  }
  // These two fixed requests carry no search text. Never render fetched HTML or
  // follow URLs in it. Dates in the events portal are day labels, not timestamps.
  const newsTopic=query=>space(query.replace(/\b(?:the|news|latest|headlines|recent|live|today(?:'s)?|current|yesterday|breaking|this|week|please|from|about|show|give|me|for|updates?|right|now|what|is|are|on|in|and|happening|top)\b/gi,' ').replace(/[^\p{L}\p{N} ]/gu,' '));
  function readNASA(xml){
    if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml))throw Error('Unexpected RSS');
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.documentElement.localName!=='rss'||doc.querySelector('parsererror'))throw Error('Invalid RSS');
    return [...doc.querySelectorAll('rss > channel > item')].slice(0,25).map(item=>{
      const field=key=>space(item.querySelector(':scope > '+key)?.textContent);
      return {title:field('title'),url:field('link'),date:field('pubDate')};
    });
  }
  async function backupNews(query,signal){
    if(signal.aborted||/\b(?:yesterday|tomorrow|last|forecast|prediction|historical|20\d\d)\b/i.test(query))return null;
    const topic=newsTopic(query),today=/\btoday\b/i.test(query);
    if(/\bnasa\b/i.test(topic)){
      const items=await get('nasa',{},signal),need=space(topic.replace(/\bnasa\b/i,''));
      const now=Date.now(),lines=[],sources=[];
      for(const {title,url,date} of items){
        const t=Date.parse(date),link=safeLink(url);
        if(!link||!['www.nasa.gov','science.nasa.gov','nasa.gov'].includes(new URL(link).hostname)||
           !/(?:GMT|UTC|[+-]\d{4})$/.test(date)||!Number.isFinite(t)||t>now||now-t>48*3600000||
           (today&&new Date(t).toDateString()!==new Date(now).toDateString())||
           !title||title.length>215||window.CoreFacts.blocked(title)||need&&relevance(need,title)<1||
           sources.some(s=>s.url===link))continue;
        lines.push((lines.length+1)+'. '+title+' — '+utcTime(t));
        sources.push({title:'NASA · '+(sources.length+1),url:link});
        if(lines.length===3)break;
      }
      return lines.length?{mode:'News · NASA',text:lines.join('\n\n'),sources,notice:'Publication times from NASA’s public feed.'}:null;
    }
    const general=!topic||/^(?:(?:world|international|global|major|top)(?: events?)?|events?)$/i.test(topic);
    if(!general&&(!words(topic).length||topic.length<2))return null;
    const data=await get('wiki',{action:'parse',page:'Portal:Current_events',prop:'text',format:'json',formatversion:2,origin:'*'},signal);
    if(data.parse?.title!=='Portal:Current events'||typeof data.parse.text!=='string')return null;
    const sections=data.parse.text.split(/<div\b([^>]{0,230})class="current-events-main vevent"[^>]{0,100}>/i);
    const now=new Date(),lines=[],sources=[];
    const key=d=>[d.getUTCFullYear(),d.toLocaleString('en-US',{month:'long',timeZone:'UTC'}),d.getUTCDate()].join('_');
    const days=[now,new Date(now.getTime()-86400000)];
    const localDay=key(new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())));
    for(let i=1;i<Math.min(7,sections.length-1);i+=2){
      const day=entities(sections[i]).match(/\bid="(\d{4}_[A-Za-z]+_\d{1,2})"/)?.[1];
      const d=days.find(x=>key(x)===day);
      if(!d||today&&day!==localDay)continue;
      const group=sections[i+1].split('class="current-events-content description">')[1]?.split('</div>')[0]||'';
      for(const chunk of group.split('<li>').slice(1,100)){
        const row=chunk.split('</li>')[0];
        const cite=row.search(/<a\b[^>]{0,200}class="external text"[^>]{0,80}href="https:\/\//i);
        if(cite<1||row.length>7000||row.includes('<ul')||/<(?:script|style|iframe|img|object)\b/i.test(row))continue;
        const item=space(entities(row.slice(0,cite).replace(/<[^>]{1,800}>/g,'')));
        if(item.length<22||item.length>450||!/[.!?]$/.test(item)||window.CoreFacts.blocked(item)||
           !general&&relevance(topic,item)<1||lines.some(s=>s.endsWith(item)))continue;
        const label=d.toISOString().slice(0,10),url='https://en.wikipedia.org/wiki/Portal:Current_events/'+day;
        lines.push(label+' · '+item);
        if(!sources.some(s=>s.url===url))sources.push({title:'Wikipedia contributors · '+label,url});
        if(lines.length===3)break;
      }
      if(lines.length===3)break;
    }
    if(!lines.length)return null;
    sources.push({title:'CC BY-SA 4.0',url:'https://creativecommons.org/licenses/by-sa/4.0/'});
    return {mode:'News · Wikipedia current events',text:lines.join('\n\n'),sources,
      notice:'Dated excerpts from Wikipedia contributors, formatted as plain text. Dates describe events. Check the linked reporting for updates.'};
  }
  // Dates are observation times in the news index, not guaranteed publication times.
  async function headlines(query,signal){
    const topic=newsTopic(query);
    if(topic.length<3||/\byesterday\b/i.test(query))return null;
    const data=await get('news',{query:topic+' sourcelang:english',format:'json',mode:'artlist',timespan:'2d',maxrecords:25,sort:'datedesc'},signal);
    const sources=[],domains=new Set(),summaries=[],now=Date.now();
    for(const row of data.articles||[]){
      const url=safeLink(row.url);
      if(!url)continue;
      const host=new URL(url).hostname.replace(/^www\./,'');
      const title=trim(plain(row.title),155);
      const iso=String(row.seendate).replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/,'$1-$2-$3T$4:$5:$6Z');
      const seen=Date.parse(iso);
      if(!Number.isFinite(seen)||seen>now+300000||now-seen>48*3600000||!title||window.CoreFacts.blocked(title)||relevance(topic,title)<.6||domains.has(host))continue;
      if(/\btoday\b/i.test(query)&&new Date(seen).toDateString()!==new Date(now).toDateString())continue;
      domains.add(host);
      const at=new Date(seen).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
      summaries.push((sources.length+1)+'. '+title+' — indexed '+at);
      sources.push({title:'Article '+(sources.length+1),url});
      if(sources.length===3)break;
    }
    if(!sources.length)return null;
    return {mode:'Web · GDELT news',text:summaries.join('\n\n'),sources,
      notice:'Local times show when GDELT indexed these headlines. Open the articles to check publication times and details.'};
  }
  async function coding(query,signal){
    const q=query.replace(/\b(?:please|write|create|generate|implement|example|program|code|function|to|for|in|a|an|how|can|i)\b/gi,' ').replace(/\s+/g,' ').trim();
    if(!q)return null;
    const language=q.toLowerCase().match(/\b(?:python|javascript|typescript|java|kotlin|php|css|html|sql|rust|swift|react|pandas|numpy|node\.js)\b|c\+\+|c#/i)?.[0];
    const base={site:'stackoverflow',sort:'relevance',order:'desc',pagesize:12,accepted:'true',q};
    if(language)base.tagged=language;
    const questions=await get('stack',base,signal,'search/advanced');
    const troubleshooting=/\b(?:error|invalid|failed|won't|can't|cannot|doesn't|unable|issue|exception|problem|wrong|debug|fix)\b/i;
    const weight=it=>{
      const title=plain(it.title);
      if(!Number.isSafeInteger(it.accepted_answer_id)||!title||it.score<0||
         (language && !it.tags?.includes(language))||
         (!troubleshooting.test(q)&&troubleshooting.test(title)))return 0;
      const score=relevance(q,title+' '+it.tags?.join(' '));
      if(score<.74)return 0;
      return score+.4*relevance(q,title)+(/^how (?:do|can|to)/i.test(title)?.16:0)+Math.min(.14,Math.log10(1+(it.score||0))*.05);
    };
    const match=(questions.items||[]).map(item=>[item,weight(item)]).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1])[0]?.[0];
    if(!match)return null;
    const link='https://stackoverflow.com/a/'+match.accepted_answer_id;
    const data=await get('stack',{site:'stackoverflow',filter:'withbody'},signal,'answers/'+match.accepted_answer_id);
    const answer=data.items?.[0];
    if(!answer?.body||answer.body.length>24000||answer.answer_id!==match.accepted_answer_id||answer.score<0)return null;
    const license=String(answer.content_license||'').match(/^CC BY-SA ([234]\.0)$/);
    if(!license)return null;
    const parts=[];
    const pieces=answer.body.split(/(<pre\b[^>]*>[\s\S]*?<\/pre>)/gi);
    let code;
    for(const piece of pieces){
      if(!piece.trim())continue;
      if(/^<pre\b/i.test(piece)){
        const sample=entities(piece.replace(/<[^>]+>/g,'')).trim();
        if(!sample)continue;
        if(!code)code=sample;
        parts.push({code:sample,language:language||'Example'});
      }else{
        const body=piece.split(/<\/(?:p|li|h\d|blockquote)>/gi).map(plain).filter(Boolean).join('\n\n');
        if(body)parts.push({body});
      }
    }
    if(!parts.length)return null;
    return {mode:'Stack Overflow · accepted answer',text:plain(match.title),parts,code,
      notice:'Community answer formatted for reading here. Review and test the example in your own environment. Outside code has not been executed.',
      sources:[{title:plain(answer.owner?.display_name)||'Stack Overflow contributor',url:link},{title:license[0],url:'https://creativecommons.org/licenses/by-sa/'+license[1]+'/'}]};
  }
  // A direct reference request uses only its public subject. A quoted word
  // cannot select the endpoint or add query parameters.
  function reference(raw){
    if(!publicText(raw))return;
    const q=space(raw).replace(/[.?!]+$/,'').replace(/^(?:(?:please|can you|can u|could you|pls|tell me|give me|show me) )+/i,'');
    const wiki=q.match(/^(?:(?:search|check|use|look up|on|from) )?(?:english )?(?:wikipedia|wiki)(?:\s*:\s*|\s+(?:(?:for|on|about) )?)(.+)$/i)||
      q.match(/^(?:(?:look up|find|search for|explain) )?(.+?) (?:on|from|using|in) wikipedia$/i);
    if(wiki){
      const subject=terms(wiki[1]);
      if(subject.length>=2&&subject.length<=96&&publicText(subject)&&words(subject).length)return {kind:'wiki',subject};
      return;
    }
    const pattern=/^(?:(?:what(?:'s| is) )?(?:the )?(?:(?:english )?(?:dictionary|dictionery|dictionry|dicitonary|desissinory)(?: definition| meaning)?(?: of| for)?|meaning of|definition of|define)(?::? +)(?:the word )?|what does (?:the word )?)(.+?)$/i;
    let value;
    const ask=q.match(/^what does (?:the word )?(.+) mean(?: in english)?$/i);
    if(ask)value=ask[1];
    else if(!/^what does /i.test(q))value=q.match(pattern)?.[1]||q.match(/^(.+?) (?:meaning|definition)(?: in english)?$/i)?.[1];
    if(!value)return;
    const subject=value.replace(/ in english$/i,'').replace(/^["“‘']|["”’']$/g,'').toLowerCase();
    if(/^[a-z]{2,32}(?:-[a-z]{2,18})?$/.test(subject)&&publicText(subject))return {kind:'word',subject};
  }
  const cleanSense=s=>typeof s==='string'&&s.length>=2&&s.length<=540&&!window.CoreFacts?.blocked(s)&&!/[<>]|\b(?:www\.|https?:|javascript:)/i.test(s)?space(s):'';
  async function definition(word,signal){
    const rows=await get('dictionary',{},signal,word);
    if(!Array.isArray(rows))return;
    const parts=[],seen=new Set(),sources=[{title:'Free Dictionary API',url:urls.dictionary+word}];
    for(const row of rows.slice(0,4)){
      if(typeof row.word!=='string'||row.word.toLowerCase()!==word||!Array.isArray(row.meanings))continue;
      const license=safeLink(row.license?.url||'');
      if(!/^https:\/\/creativecommons\.org\/(?:licenses\/by(?:-sa)?|publicdomain\/zero)\/[0-9.]+\/?$/i.test(license))continue;
      const title='Dictionary contributors · '+(cleanSense(row.license?.name)||'License');
      if(!sources.some(s=>s.url===license))sources.push({title,url:license});
      if(row.sourceUrls?.some?.(s=>s==='https://en.wiktionary.org/wiki/'+word)&&!sources.some(s=>s.title==='Wiktionary'))
        sources.push({title:'Wiktionary',url:'https://en.wiktionary.org/wiki/'+word});
      for(const m of row.meanings.slice(0,6)){
        if(!Array.isArray(m?.definitions)||!/^([a-z]{2,18} ?){1,2}$/i.test(m.partOfSpeech||''))continue;
        const part=cleanSense(m.partOfSpeech);
        if(!part)continue;
        let perSense=0;
        for(const d of m.definitions.slice(0,4)){
          const meaning=cleanSense(d?.definition),example=cleanSense(d?.example);
          if(!meaning||seen.has(meaning)||parts.length>=4)continue;
          seen.add(meaning);
          parts.push({title:part,body:meaning+(example?'\nExample — '+example:'')});
          if(++perSense===2)break;
        }
      }
    }
    if(!parts.length)return;
    const first=parts.shift();
    return {mode:'English dictionary',text:word+' ('+first.title+') — '+first.body,parts,sources};
  }
  async function referenceAnswer(ref,signal){
    const {kind,subject}=ref;
    if(kind==='word'){
      const result=await definition(subject,signal).catch(()=>null);
      if(signal.aborted)throw Error('Cancelled');
      if(result)return result;
    }
    const entries=await encyclopedia(subject,signal).catch(()=>[]);
    if(signal.aborted)throw Error('Cancelled');
    const match=entries.find(e=>e.score>=.85&&relevance(subject,e.title)>=.8&&
      (kind==='wiki'||e.title.toLowerCase()===subject.toLowerCase()));
    if(match)return {mode:'Web · Wikipedia',...outline(match,subject,false),
      sources:[match,{title:'Wikipedia contributors · CC BY-SA 4.0',url:'https://creativecommons.org/licenses/by-sa/4.0/'}],
      notice:(kind==='word'?'No dictionary entry was verified. Here is related encyclopedia text from ':'Selected text from ')+match.title+'.'};
    return {mode:'No verified entry',text:kind==='word'?'I couldn’t verify a definition for “'+subject+'”. Check the spelling or use the word in a sentence.':'I couldn’t verify a Wikipedia article for “'+subject+'”. Try a fuller title or add its field.'};
  }
  function fact(raw,prior){
    const facts=window.CoreFacts;
    if(!facts||facts.blocked(raw)||!publicText(raw))return;
    return facts.parse(raw,prior)|| (prefix.test(raw)?facts.parse(raw.replace(prefix,''),prior):undefined);
  }
  const answerFact=(f,signal,online)=>window.CoreFacts.answer(f,get,signal,online);
  async function search(raw,signal){
    if(!publicText(raw))return {mode:'Kept local',text:'Use a short public search without personal information.'};
    const market=marketRequest(raw);
    if(market)return marketAnswer(market,signal,true);
    const ref=reference(raw);
    if(ref)return referenceAnswer(ref,signal);
    const book=bookRequest(raw);
    if(book){
      const result=await bookAnswer(book,signal).catch(()=>null);
      if(signal.aborted)throw Error('Cancelled');
      if(result)return result;
    }
    const relationship=fact(raw);
    if(relationship)return answerFact(relationship,signal,true);
    const identity=window.CoreFacts?.projectAnswer(raw);
    if(identity)return identity;
    const query=terms(raw);
    if(query.length<2||!words(query).length)return {mode:'Web search',text:'Add the subject you want me to look up. For example, try “Search the web for the James Webb Space Telescope”.'};
    // Never return a related biography when an organization or a
    // particular office was requested but the relationship is ambiguous.
    if(/\b(?:founders?|co-?founders?|chief executive|ceos?|founded)\b/i.test(raw)&&
       /\b(?:who|whose|where|which|how is|how are|what is the name|when|of|at|for)\b/i.test(raw))
      return {mode:'Clarification',text:'Which organization and which role or date do you mean? A founder and a current CEO can be different people.'};
    const recent=fresh(raw),programming=technical(raw);
    if(!recent){
      const pair=await comparison(query,signal).catch(()=>null);
      if(pair&&!signal.aborted)return pair;
    }
    const wantsNews=/\b(?:news|headlines|breaking|latest updates?)\b/i.test(raw);
    const [pages,sites,answer,news]=await Promise.all([
      recent?[]:encyclopedia(query,signal).catch(()=>[]),
      internet(query,signal).catch(()=>[]),
      programming&&!recent?coding(query,signal).catch(()=>null):null,
      wantsNews?headlines(query,signal).catch(()=>null):null
    ]);
    if(signal.aborted)throw Error('Cancelled');
    if(news)return news;
    if(wantsNews){
      const backup=await backupNews(query,signal).catch(()=>null);
      if(signal.aborted)throw Error('Cancelled');
      if(backup)return backup;
    }
    if(answer)return answer;
    const article=pages[0],links=sites.filter(x=>x.url!==article?.url);
    const refs=article?[article]:links;
    if(recent&&links.length)return {mode:'Web · freshness unverified',text:'I found related pages, but couldn’t verify a current answer. Check the dates on these sources.',sources:[...links,{title:'Mwmbl search · CC BY-NC-SA 4.0',url:'https://creativecommons.org/licenses/by-nc-sa/4.0/'}]};
    // A title hit on one word is too weak for a named subject. Check
    // the requested name in the title itself before presenting a full lead.
    const nameRequest=/^(?:(?:please|bro) )?(?:who (?:is|was|were|are)|tell me about|what is|where is)\b/i.test(raw);
    const relevant=!nameRequest||!article||relevance(query,article.title)>=.76;
    if(article && relevant && article.score>=.63 && (!programming||links.length===0||article.score>=.95)){
      const detailed=/\b(?:detail(?:ed)?|depth|comprehensive|complete|full|long (?:answer|study|explanation)|study notes)\b/i.test(raw);
      const expanded=detailed?await expandArticle(article,signal):article;
      return {mode:'Web · Wikipedia',...outline(expanded,query,detailed),sources:[...refs,{title:'Wikipedia contributors · CC BY-SA 4.0',url:'https://creativecommons.org/licenses/by-sa/4.0/'}],
        notice:'Selected and regrouped text from '+article.title+'.'+(programming?' This is background material. I couldn’t verify a working implementation.':'')};
    }
    const best=links.find(item=>(!nameRequest||relevance(query,item.title)>=.76)&&item.snippet.length>35&&relevance(query,item.snippet)>=.55);
    if(best){
      const chosen=[best],parts=[];
      for(const other of links){
        if(other===best||other.snippet.length<55||relevance(query,other.snippet)<.6||relevance(other.snippet,best.snippet)>.78||new URL(other.url).hostname===new URL(best.url).hostname)continue;
        parts.push({title:other.title,body:other.snippet});chosen.push(other);
      }
      return {mode:'Public sources · excerpts',text:best.snippet,sources:[...chosen,{title:'Mwmbl search · CC BY-NC-SA 4.0',url:'https://creativecommons.org/licenses/by-nc-sa/4.0/'}],parts,
        notice:'These are excerpts from search results. I couldn’t confirm the full source text.'+(programming?' No external code was run.':'')};
    }
    if(refs.length&&relevant&&!nameRequest)return {mode:'Web · related results',text:'I found pages about “'+query+'”, but could not verify the requested answer. '+(programming?'Which language, input and expected result should the code use?':'Which part of this topic should I focus on?'),sources:[...refs,article?{title:'Wikipedia contributors · CC BY-SA 4.0',url:'https://creativecommons.org/licenses/by-sa/4.0/'}:{title:'Mwmbl search · CC BY-NC-SA 4.0',url:'https://creativecommons.org/licenses/by-nc-sa/4.0/'}]};
    return {mode:'Web · no verified result',text:'I couldn’t retrieve a verified answer about “'+query+'”. Can you add a detail such as the field, full name or location?'};
  }
  window.CoreLookup=Object.freeze({search,reference,fact,answerFact,bookRequest,marketRequest,marketAnswer,publicText,terms,reset,fresh,technical,explicit:q=>prefix.test(q),safeLink,get,encyclopedia});
})();
