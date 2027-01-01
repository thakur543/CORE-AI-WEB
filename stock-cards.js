// Display-only TradingView widgets; no data is extracted, sent to CORE-LM, or cached.
(() => {
  'use strict';
  const groups={
    NASDAQ:{AAPL:['Apple'],MSFT:['Microsoft'],TSLA:['Tesla'],NVDA:['Nvidia'],AMZN:['Amazon'],GOOG:['Alphabet Class C'],GOOGL:['Alphabet','Google','Alphabet Class A'],META:['Meta','Meta Platforms','Facebook'],AMD:['Advanced Micro Devices'],NFLX:['Netflix'],INTC:['Intel'],QQQ:['Invesco QQQ']},
    NYSE:{IBM:['International Business Machines'],JPM:['JPMorgan','JPMorgan Chase'],KO:['Coca Cola','Coca-Cola'],DIS:['Disney','Walt Disney'],ORCL:['Oracle'],BA:['Boeing']},
    BSE:{RELIANCE:['Reliance','Reliance Industries'],INFY:['Infosys'],TCS:['Tata Consultancy Services'],HDFCBANK:['HDFC Bank'],SBIN:['State Bank of India','SBI'],ITC:[],WIPRO:[],ICICIBANK:['ICICI Bank'],TMPV:['Tata Motors Passenger Vehicles'],BHARTIARTL:['Bharti Airtel'],SENSEX:['Sensex']}
  };
  const aliases=new Map(),symbols=new Set();
  for(const [exchange,items] of Object.entries(groups))for(const [ticker,names] of Object.entries(items)){
    const symbol=exchange+':'+ticker;symbols.add(symbol);
    for(const alias of [ticker,...names])aliases.set(alias.toUpperCase(),symbol);
  }
  const resolve=value=>{
    const key=String(value||'').trim().toUpperCase();
    return symbols.has(key)?key:aliases.get(key)||'';
  };
  function render(host,symbol,permitted){
    // Only predefined public symbols, never a user string or remote-provided URL.
    if(!symbols.has(symbol)||!host)return;
    const card=document.createElement('section');card.className='core-stock-card';
    const label=document.createElement('strong');label.textContent=symbol+' · TradingView';
    const note=document.createElement('div');note.className='core-stock-note';
    note.textContent=(symbol.startsWith('BSE:')?'BSE end-of-day data (last close). ':'US delayed stock data. ')+'Display only; CORE AI cannot read or verify the numeric price.';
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
  function unload(root=document){for(const card of root.querySelectorAll('.core-stock-card'))card.dispatchEvent(new Event('stock-unload'));}
  window.addEventListener('offline',()=>unload());
  window.CoreStockCards=Object.freeze({resolve,render,unload});
})();
