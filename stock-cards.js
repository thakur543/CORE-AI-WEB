// Display-only TradingView widgets; no data is extracted, sent to CORE-LM, or cached.
(() => {
  'use strict';
  const groups={
    NASDAQ:{AAPL:['Apple'],MSFT:['Microsoft'],TSLA:['Tesla'],NVDA:['Nvidia'],AMZN:['Amazon'],GOOG:['Alphabet Class C'],GOOGL:['Alphabet','Google','Alphabet Class A'],META:['Meta','Meta Platforms','Facebook'],AMD:['Advanced Micro Devices'],NFLX:['Netflix'],INTC:['Intel'],QQQ:['Invesco QQQ']},
    NYSE:{IBM:['International Business Machines'],JPM:['JPMorgan','JPMorgan Chase'],KO:['Coca Cola','Coca-Cola'],DIS:['Disney','Walt Disney'],ORCL:['Oracle'],BA:['Boeing']},
    BSE:{RELIANCE:['Reliance','Reliance Industries'],INFY:['Infosys'],TCS:['Tata Consultancy Services'],HDFCBANK:['HDFC Bank'],SBIN:['State Bank of India','SBI'],ITC:[],WIPRO:[],ICICIBANK:['ICICI Bank'],TMPV:['Tata Motors Passenger Vehicles'],BHARTIARTL:['Bharti Airtel'],SENSEX:['Sensex']}
  };
  // TradingView's public widget market list, checked 2027-01-01. These labels describe
  // the free widget data tier, not all market entitlements.
  const markets=Object.freeze({
    NASDAQ:'Delayed',NYSE:'Delayed',OTC:'Delayed',TSX:'Delayed',TSXV:'Delayed',NEO:'Delayed',
    BSE:'End-of-day',MSEI:'Real-time tier',ASX:'Delayed',CHIXAU:'Real-time tier',HNX:'End-of-day',UPCOM:'End-of-day',SSE:'End-of-day',SZSE:'End-of-day',IDX:'End-of-day',TPEX:'Delayed',
    ATHEX:'Delayed',BER:'End-of-day',BET:'Delayed',BME:'Delayed',BVB:'Delayed',BX:'Real-time tier',CSECY:'Delayed',DUS:'End-of-day',FWB:'End-of-day',XETR:'End-of-day',GETTEX:'Real-time tier',GPW:'End-of-day',NEWCONNECT:'End-of-day',HAM:'End-of-day',HAN:'End-of-day',MUN:'End-of-day',MIL:'End-of-day',NGM:'Delayed',OMX:'Delayed',SWB:'Delayed',SIX:'End-of-day',TRADEGATE:'Delayed',TURQUOISE:'Delayed',PSECZ:'Delayed',VIE:'Delayed',
    BMFBOVESPA:'Delayed',BIVA:'Delayed',BCBA:'Delayed',BCS:'Delayed',ADX:'Delayed',EGX:'Delayed',KSE:'Delayed',TASE:'Delayed'
  });
  const aliases=new Map(),symbols=new Set();
  for(const [exchange,items] of Object.entries(groups))for(const [ticker,names] of Object.entries(items)){
    const symbol=exchange+':'+ticker;symbols.add(symbol);
    for(const alias of [ticker,...names])aliases.set(alias.toUpperCase(),symbol);
  }
  const resolve=value=>{
    const key=String(value||'').trim().toUpperCase().replace(/^B3:/,'BMFBOVESPA:');
    if(symbols.has(key))return key;
    const m=/^([A-Z][A-Z0-9]{1,11}):([A-Z0-9][A-Z0-9.-]{0,11})$/.exec(key);
    if(m&&Object.hasOwn(markets,m[1])&&!/\d{8}/.test(m[2])&&!/[.-]{2}/.test(m[2]))return key;
    return aliases.get(key)||'';
  };
  const tier=symbol=>markets[String(symbol).split(':')[0]]||'Unavailable';
  const description=symbol=>tier(symbol)==='End-of-day'?'End-of-day data (last close).':tier(symbol)==='Delayed'?'Delayed market data, not real-time.':'Real-time tier where available; actual timestamp and market status come from provider.';
  function render(host,symbol,permitted){
    // Only a bounded symbol on a documented public exchange; no raw prompt or remote URL.
    if(!symbol||resolve(symbol)!==symbol||!host)return;
    const card=document.createElement('section');card.className='core-stock-card';
    const label=document.createElement('strong');label.textContent=symbol+' · TradingView';
    const note=document.createElement('div');note.className='core-stock-note';
    note.textContent=description(symbol)+' '+'Display only; CORE AI cannot read or verify the numeric price.';
    const button=document.createElement('button');button.type='button';button.className='quiet-button stock-load';button.textContent='Show stock quote';
    const status=document.createElement('div');status.className='core-stock-status';status.setAttribute('role','status');
    const credit=document.createElement('a');credit.href='https://www.tradingview.com/symbols/'+symbol.replace(':','-')+'/';
    credit.textContent='TradingView ↗';credit.target='_blank';credit.rel='noopener noreferrer nofollow';credit.referrerPolicy='no-referrer';credit.hidden=true;
    let frame=null;
    function unload(){frame?.remove();frame=null;credit.hidden=true;button.textContent='Show stock quote';status.textContent='';}
    function allowed(){return card.isConnected&&navigator.onLine!==false&&permitted();}
    card.addEventListener('stock-unload',unload);
    button.onclick=()=>{
      if(frame){unload();return;}
      if(!allowed()){status.textContent='Enable online sources (and Live session lookup) before loading this quote.';return;}
      const dark=document.documentElement.dataset.theme!=='light';
      const options=JSON.stringify({symbol,width:'100%',isTransparent:false,colorTheme:dark?'dark':'light',locale:'en'});
      frame=document.createElement('iframe');frame.title='TradingView stock quote for '+symbol;
      frame.className='core-stock-frame';frame.setAttribute('sandbox','allow-scripts allow-same-origin');frame.referrerPolicy='no-referrer';
      // A data document has an intrinsically opaque origin, even with allow-same-origin.
      // Its nested provider iframe keeps its own real origin for the quote socket.
      // Never replace this data URL with srcdoc or a same-origin HTML path.
      const html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><style>body{margin:0;overflow:hidden;font:12px sans-serif}a{color:#2962ff}</style></head><body><div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div><div class="tradingview-widget-copyright"><a href="https://www.tradingview.com/" target="_blank" rel="noopener nofollow">Track all markets on TradingView</a></div><script type="text/javascript" src="https://s3.tradingview.com/external-embedding/embed-widget-single-quote.js" async>'+options+'</script></div></body></html>';
      frame.src='data:text/html;charset=utf-8,'+encodeURIComponent(html);
      card.append(frame);credit.hidden=false;button.textContent='Hide stock quote';
      status.textContent='TradingView loads the selected public symbol. If unavailable, no price is supplied by CORE AI.';
    };
    card.append(label,note,button,status,credit);host.append(card);
  }
  function renderPicker(host,permitted){
    const details=document.createElement('details');details.className='core-stock-research';
    const summary=document.createElement('summary');summary.textContent='Browse worldwide stock exchanges';details.append(summary);
    const note=document.createElement('p');note.textContent='Select a documented free exchange and enter its exact ticker. Symbol availability and data timing depend on TradingView. NSE is not included.';
    const form=document.createElement('form');form.className='stock-research-form';form.autocomplete='off';
    const market=document.createElement('select');market.setAttribute('aria-label','Exchange');
    for(const [code,status] of Object.entries(markets).sort(([a],[b])=>a.localeCompare(b))){const option=document.createElement('option');option.value=code;option.textContent=code+' · '+status;market.append(option);}
    market.value='NASDAQ';
    const ticker=document.createElement('input');ticker.type='text';ticker.maxLength=12;ticker.setAttribute('aria-label','Stock ticker');ticker.placeholder='e.g. AAPL';
    const button=document.createElement('button');button.type='submit';button.className='quiet-button';button.textContent='Prepare quote card';
    const output=document.createElement('div');output.setAttribute('role','status');
    form.append(market,ticker,button);details.append(note,form,output);host.append(details);
    form.onsubmit=e=>{e.preventDefault();output.replaceChildren();const symbol=resolve(market.value+':'+ticker.value.trim().toUpperCase());
      if(!symbol){output.textContent='Enter an exact valid ticker for the selected exchange.';return;}
      render(output,symbol,permitted);
    };
  }
  function unload(root=document){for(const card of root.querySelectorAll('.core-stock-card'))card.dispatchEvent(new Event('stock-unload'));}
  window.addEventListener('offline',()=>unload());
  window.CoreStockCards=Object.freeze({resolve,render,renderPicker,unload,tier,description,markets});
})();
