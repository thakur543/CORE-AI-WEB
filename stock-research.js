// Statistical research worksheet: input from sources the viewer is permitted to use.
// No provider widget extraction, investment decisions, account access or network requests.
(() => {
  'use strict';
  function request(raw){
    const q=String(raw||'').trim().replace(/[?!.]+$/,'');
    if(/^(?:stock research|stock market analysis|(?:world|global) stock(?: market)?(?: prices| data)?|show (?:world|global) stock(?: market)?(?: prices| data)?|analy[sz]e (?:the )?(?:world |global )?stock market|(?:which|what) stocks should i buy|best stocks (?:to buy|today|to buy today|to buy now)|stock recommendations|stock tips|suggest (?:some )?stocks(?: to buy)?)$/i.test(q))return {kind:'research',subject:''};
    const m=q.match(/^(?:analy[sz]e|research|evaluate|should i buy|should i sell|should i invest in)\s+([A-Za-z0-9][A-Za-z0-9 :.&-]{0,47}?)(?:\s+(?:stock|shares?))?$/i);
    if(!m)return null;
    const rawSubject=m[1].replace(/\s+(?:stock|shares?)$/i,'');
    if(!window.CoreStockCards?.resolve(rawSubject)&&! /\b(?:stock|shares?)$/i.test(q))return null;
    return {kind:'research',subject:rawSubject};
  }
  function analyze(input,now=new Date()){
    const number=(key,positive=false)=>{
      const raw=String(input[key]??'').trim();if(!raw)return null;
      if(!/^-?\d{1,15}(?:\.\d{1,8})?$/.test(raw))throw Error('Enter ordinary numeric values, without commas or symbols.');
      const n=Number(raw);if(!Number.isFinite(n)||positive&&n<=0)throw Error('Prices and prior revenue must be positive.');
      return n;
    };
    const iso=(s)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t:NaN;};
    const date=String(input.date||''),source=String(input.source||'').trim(),currency=String(input.currency||'').trim().toUpperCase();
    const t=iso(date);if(!Number.isFinite(t)||t>now.getTime())throw Error('Enter a valid observation date, not in the future.');
    if(!source||source.length>120||!/^.{1,120}$/u.test(source))throw Error('Identify your authorized data source.');
    if(!/^[A-Z]{3}$/.test(currency))throw Error('Enter one three-letter currency code for all values.');
    const price=number('price',true),prior=number('prior',true),eps=number('eps'),revenue=number('revenue',true),oldRevenue=number('oldRevenue',true);
    if(price===null||prior===null)throw Error('Enter both latest and earlier comparable prices.');
    const before=iso(String(input.priorDate||''));if(!Number.isFinite(before)||before>=t)throw Error('Earlier price needs its own date before the latest price date.');
    if((revenue===null)!==(oldRevenue===null))throw Error('Enter both comparable annual revenue figures or neither.');
    const change=(price/prior-1)*100,growth=revenue===null?null:(revenue/oldRevenue-1)*100,pe=eps!==null&&eps>0?price/eps:null;
    const metrics=[{label:'Historical price change',value:change.toFixed(2)+'%'},{label:'Latest input price',value:price+' '+currency}];
    if(growth!==null)metrics.push({label:'Annual revenue change',value:growth.toFixed(2)+'%'});
    if(eps!==null)metrics.push({label:'Price / annual earnings',value:pe===null?'Not meaningful with nonpositive earnings':pe.toFixed(2)+'×'});
    const checks=[change>0?'Price rose over the supplied interval. Compare with a relevant index and check volume and corporate actions.':change<0?'Price fell over the supplied interval. Check company announcements, market conditions and corporate actions.':'Price was unchanged over the supplied interval. Check liquidity and quote timing.'];
    if(growth!==null)checks.push(growth<0?'Revenue declined; check margins, cash flow and reasons in the filings.':'Compare reported revenue growth with margins and cash flow; growth alone does not establish value.');
    if(eps!==null)checks.push(pe===null?'Earnings are nonpositive; review cash runway and debt instead of relying on P/E.':'Compare P/E to similar businesses and their earnings quality; there is no universal fair multiple.');
    if(now.getTime()-t>7*86400000)checks.unshift('Latest supplied price is more than seven days old; obtain a newer authorized quote before relying on it.');
    return {date,source,currency,metrics,checks};
  }
  function render(host){
    const d=document.createElement('details');d.className='core-stock-research';
    const title=document.createElement('summary');title.textContent='Research calculator (local)';d.append(title);
    const info=document.createElement('p');info.textContent='Enter comparable, split-adjusted prices and optional financial figures from your own authorized source. All values must use the same currency. No TradingView data is read or extracted.';d.append(info);
    const form=document.createElement('form');form.className='stock-research-form';form.autocomplete='off';
    const fields={source:['Source name','text'],currency:['Currency code','text'],date:['Latest price date','date'],price:['Latest price','number'],priorDate:['Earlier price date','date'],prior:['Earlier price','number'],eps:['Annual EPS (optional)','number'],revenue:['Latest annual revenue (optional)','number'],oldRevenue:['Prior annual revenue (optional)','number']};
    const controls={};
    for(const [key,[caption,type]] of Object.entries(fields)){const label=document.createElement('label');label.textContent=caption;const input=document.createElement('input');input.type=type;input.name=key;if(type==='number')input.step='any';if(type==='text')input.maxLength=key==='currency'?3:120;controls[key]=input;label.append(input);form.append(label);}
    const button=document.createElement('button');button.type='submit';button.className='quiet-button';button.textContent='Analyze supplied figures';form.append(button);
    const result=document.createElement('div');result.className='stock-research-result';result.setAttribute('role','status');
    form.onsubmit=e=>{e.preventDefault();result.replaceChildren();try{const data=analyze(Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value])));const note=document.createElement('p');note.textContent='User-supplied source: '+data.source+' · '+data.date+' · Not independently verified';result.append(note);for(const m of data.metrics){const row=document.createElement('p');row.textContent=m.label+': '+m.value;result.append(row);}const ul=document.createElement('ul');for(const check of data.checks){const li=document.createElement('li');li.textContent=check;ul.append(li);}result.append(ul);const footer=document.createElement('p');footer.textContent='Research observations, not a prediction or buy/hold/sell recommendation.';result.append(footer);}catch(err){result.textContent=err.message;}};
    d.append(form,result);host.append(d);
  }
  window.CoreStockResearch=Object.freeze({request,analyze,render});
})();
