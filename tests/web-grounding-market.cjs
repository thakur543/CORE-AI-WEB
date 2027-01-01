'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const calls=[];
let reply;
const runtime=vm.createContext({URL,URLSearchParams,AbortController,DOMException,addEventListener:()=>{},TextDecoder,Date,Intl,setTimeout,clearTimeout,
  fetch:async(url,options)=>{calls.push({url:String(url),options});return new Response(JSON.stringify(reply),{headers:{'content-type':'application/json'}});}});
runtime.window=runtime;
for(const file of ['facts','decoder','programs','reason','study','workbench','engine','lesson-engine','stock-cards','stock-research','web-lookup','live-tools','live-answers'])
  vm.runInContext(fs.readFileSync(file+'.js','utf8'),runtime,{filename:file+'.js'});
const l=runtime.CoreLookup,signal=()=>new AbortController().signal;
function job(q,k){const j=l.marketRequest(q);assert.equal(j?.kind,k,q);return j;}
async function main(){
  for(const q of ['Bitcoin price now','What is the current Bitcoin price?','ETH price','BTC price in INR today','live SOL price','How much is Dogecoin today?','search web for Bitcoin price in EUR'])job(q,'crypto');
  for(const q of ['USD to INR','What is the exchange rate USD to INR?','100 USD to INR','EUR/GBP','convert 50 dollars to rupees'])job(q,'fx');
  const paraphrases=['aapl price now','What are Apple shares trading at today?','What’s TSLA trading at right now?','NSE:RELIANCE price now','How much is one Apple share right now?','Price of NYSE:IBM today','What is the share price of Tata Motors?','What are Microsoft shares worth today?','msft quote today','NSE:UNKNOWN price now'];
  for(const q of paraphrases)job(q,'stock');
  job('What is BTC trading at today?','crypto');
  job('How much is one Bitcoin right now?','crypto');
  for(const q of ['What is the AAPL stock price?','TSLA price now','Stock quote for Microsoft','current Tesla share price'])job(q,'stock');
  for(const q of ['what is a stock market','latest stock market news','my bitcoin wallet price','password 12345678 Bitcoin price','Bitcoin price prediction','price of solar panels','phone price now','latest Apple news','What are Apple shares trading at yesterday?','show the latest news about Ethereum','constructor price','how does exchange rate affect trade'])assert.equal(l.marketRequest(q),null,q);
  const j=job('BTC price in INR today','crypto');assert.equal(j.quote,'INR');
  const now=Math.floor(Date.now()/1000);reply={bitcoin:{inr:1450000,inr_24h_change:-2.25,last_updated_at:now}};
  const good=await l.marketAnswer(j,signal());assert.match(good.text,/14,50,000/);assert.match(good.text,/-2.25%/);assert.match(good.text,/As of .* UTC/);assert.equal(good.sources[0].title,'Data provided by CoinGecko');
  const u=new URL(calls.at(-1).url);assert.equal(u.host,'api.coingecko.com');assert.equal(u.searchParams.get('ids'),'bitcoin');assert.equal(u.searchParams.get('vs_currencies'),'inr');assert.equal(calls.at(-1).options.credentials,'omit');
  for(const bad of [{bitcoin:{inr:99,last_updated_at:now-301}},{bitcoin:{inr:99,last_updated_at:now+300}},{bitcoin:{inr:'99',last_updated_at:now}},{bitcoin:{inr:0,last_updated_at:now}},{other:{inr:42,last_updated_at:now}},{bitcoin:{inr:99}}]){
    l.reset();reply=bad;const a=await l.marketAnswer(j,signal());assert.equal(a.mode,'Market · unavailable');assert.doesNotMatch(a.text,/99|42/);
  }
  const f=job('100 USD to INR','fx');reply={date:new Date().toISOString().slice(0,10),base:'USD',quote:'INR',rate:90.45};l.reset();
  const fx=await l.marketAnswer(f,signal());assert.match(fx.text,/90.45/);assert.match(fx.text,/9,045/);assert.match(fx.notice,/not a live trading quote/);assert.equal(new URL(calls.at(-1).url).pathname,'/v2/rate/usd/inr');assert(!calls.at(-1).url.includes('100'));
  for(const bad of [{date:'2020-01-01',base:'USD',quote:'INR',rate:90},{date:new Date().toISOString().slice(0,10),base:'EUR',quote:'INR',rate:90},{date:'2026-02-30',base:'USD',quote:'INR',rate:90}]){
    l.reset();reply=bad;assert.equal((await l.marketAnswer(f,signal())).mode,'Market · unavailable');
  }
  const n=calls.length;assert.equal((await l.marketAnswer(j,signal(),false)).mode,'Web off');assert.equal((await l.marketAnswer(job('AAPL stock price','stock'),signal())).mode,'Stock quote · TradingView display');assert.equal(calls.length,n);
  assert.equal(runtime.CoreStockCards.resolve('AAPL'),'NASDAQ:AAPL');
  assert.equal(runtime.CoreStockCards.resolve('Apple'),'NASDAQ:AAPL');
  assert.equal(runtime.CoreStockCards.resolve('BSE:RELIANCE'),'BSE:RELIANCE');
  for(const invalid of ['NSE:UNKNOWN','NSE:RELIANCE','<script>','https://example.com','constructor','NASDAQ:AAPL?x=1'])assert.equal(runtime.CoreStockCards.resolve(invalid),'');
  const countries=[['TSX:RY','Delayed'],['XETR:SAP','End-of-day'],['ASX:BHP','Delayed'],['BMFBOVESPA:PETR4','Delayed'],['ADX:ALDAR','Delayed'],['BSE:RELIANCE','End-of-day'],['GETTEX:SAP','Real-time tier']];
  for(const [symbol,tier] of countries){
    const result=await l.marketAnswer(job(symbol+' price now','stock'),signal());
    assert.equal(result.stockSymbol,symbol);assert.equal(runtime.CoreStockCards.tier(symbol),tier);
    assert.equal((await l.marketAnswer(job(symbol+' price now','stock'),signal(),false)).stockSymbol,undefined);
  }
  assert.equal(runtime.CoreStockCards.resolve('BSE:123456789'),'');
  const research=runtime.CoreStockResearch;
  for(const prompt of ['stock market analysis','Analyze NASDAQ:AAPL','should I buy Apple stock','world stock data','analyze XETR:SAP']){
    const r=await l.marketAnswer(job(prompt,'research'),signal(),false);
    assert.equal(r.stockResearch,true);assert.equal(r.stockSymbol,'');
  }
  const inp={source:'Synthetic unit-test fixture',currency:'USD',date:'2026-12-30',priorDate:'2026-12-01',price:'120',prior:'100',eps:'6',revenue:'150',oldRevenue:'100'};
  const checked=research.analyze(inp,new Date('2027-01-01T00:00:00Z'));
  assert.deepEqual(Array.from(checked.metrics,m=>m.value),['20.00%','120 USD','50.00%','20.00×']);
  assert.equal(research.analyze({...inp,eps:'-1'},new Date('2027-01-01')).metrics.at(-1).value,'Not meaningful with nonpositive earnings');
  for(const bad of [{price:'0'},{price:'Infinity'},{source:''},{date:'2027-02-31'},{date:'2027-02-01'},{priorDate:'2026-12-31'},{oldRevenue:''},{currency:'US'}])assert.throws(()=>research.analyze({...inp,...bad},new Date('2027-01-01')));
  console.log('PASS global exchange routing, dated research metrics and invalid inputs');
  let modelCalls=0;runtime.BrowserLM={ask:async()=>{modelCalls++;return {text:'UNVERIFIED 123'};}};
  l.reset();reply={bitcoin:{usd:38000,last_updated_at:now}};
  const live=await runtime.CoreLiveAnswers.reply({raw:'Bitcoin price now',online:true,auto:true,signal:signal()});
  assert.match(live.text,/38,000/);assert.equal(modelCalls,0);
  const offline=await runtime.CoreLiveAnswers.reply({raw:'Bitcoin price now',online:false,auto:true,signal:signal()});
  assert.equal(offline.mode,'Web off');assert.equal(modelCalls,0);
  const privateScreen=await runtime.CoreLiveAnswers.reply({raw:'Bitcoin price now',online:true,auto:true,isolated:true,signal:signal()});
  assert.match(privateScreen.text,/Kept local/);assert.equal(modelCalls,0);
  const beforeParaphrases=calls.length;
  for(const raw of paraphrases){
    for(const [online,auto] of [[false,false],[true,false],[true,true]]){
      const result=await runtime.CoreLiveAnswers.reply({raw,online,auto,signal:signal()});
      const symbol=runtime.CoreStockCards.resolve(l.marketRequest(raw).subject);
      assert.equal(result.mode,online&&auto?(symbol?'Stock quote · TradingView display':'Stock quote · provider required'):'Web off',raw);
      assert.equal(result.stockSymbol,online&&auto&&symbol?symbol:undefined,raw);
      assert.equal(modelCalls,0,raw);
    }
    const screen=await runtime.CoreLiveAnswers.reply({raw,online:true,auto:true,isolated:true,signal:signal()});
    assert.match(screen.text,/Kept local/,raw);
  }
  assert.equal(calls.length,beforeParaphrases,'unconfigured equities must never make a network request');
  const researchLive=await runtime.CoreLiveAnswers.reply({raw:'analyze XETR:SAP',online:false,auto:false,signal:signal()});
  assert.equal(researchLive.stockResearch,true);assert.equal(modelCalls,0);
  console.log('PASS',paraphrases.length*4,'stock quote paraphrase permission/isolation cases');
  console.log('PASS market intent routing, provenance, freshness, malformed and stale data, currency conversion, private/offline handling, and Live bypass of model guesses');
}
main().catch(e=>{console.error(e);process.exitCode=1});
