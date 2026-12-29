// Read-only reasoning over masked local OCR. No DOM, speech, model, navigation
// or persistence. The caller supplies only the current authorized view.
(() => {
  'use strict';
  const key=s=>String(s).normalize('NFKC').replace(/’/g,"'").toLowerCase().replace(/\s+/g,' ').trim();
  const sensitive=/\b(?:password|passcode|token|otp|pin|cvv|verification code|card number|private key|secret|credential|account number|recovery phrase)\b|\[(?:hidden|private|email|number)\]|@|https?:\/\/|(?:\d[ -]?){9}/i;
  const refuse='I need one clear row per label with its value on the same line.';
  const parse=(input,context=false)=>{
    const raw=key(input).replace(/[.!?।]+$/,'');
    const q=raw.replace(/^(?:on (?:my |the )?screen|in (?:this |the )?screenshot)[, ]+/,'')
               .replace(/ (?:on (?:my |the )?screen|in (?:this |the )?screenshot)$/,'');
    if(!context&&q===raw)return null;
    let m=q.match(/^(?:what(?:'s| is)|which (?:label|text) is) (?:immediately |directly |just )?(above|below|(?:to (?:the )?)?(?:left|right) of) (?:the )?(.{1,60})$/);
    if(m)return {op:'neighbor',direction:m[1].match(/above|below|left|right/)[0],a:m[2]};
    m=q.match(/^(?:what(?:'s| is) (?:the )?)?(sum of|total of|difference between|compare|which is (?:higher|lower|larger|smaller)[,]?|add) (.{1,50}?) (?:and|with|to|or) (.{1,50})$/);
    if(m)return {op:/^(sum|total|add)/.test(m[1])?'sum':m[1].startsWith('difference')?'difference':'compare',a:m[2],b:m[3]};
    m=q.match(/^(?:how (?:much )?(?:has |did )?(.{1,50}?) change|what changed (?:in|for) (.{1,50}))$/);
    if(m)return {op:'change',a:m[1]||m[2]};
    m=q.match(/^(?:what(?:'s| is) (?:the )?value (?:for|of)|read (?:the )?value (?:for|of)) (.{1,50})$/);
    if(m)return {op:'value',a:m[1]};
    return null;
  };
  function quantities(lines,label){
    // Fixed hundredths keep decimal arithmetic exact throughout the accepted range.
    const rows=[];
    for(const {text,confidence} of lines){
      const m=String(text).normalize('NFKC').trim().match(/^([\p{L}][\p{L} .'-]{0,48}?)\s*(?::|=|\s)\s*([$€£₹]?)\s*(-?\d{1,8})(?:\.(\d{1,2}))?\s*(%|kg|km|cm|ms|gb|mb|g|m|s|hours?|minutes?|points?|units?)?$/iu);
      if(!m||key(m[1])!==label||m[2]&&m[5])continue;
      const cents=Number(m[3])*100+(m[3].startsWith('-')?-1:1)*Number((m[4]||'').padEnd(2,'0'));
      rows.push({name:m[1].trim(),n:cents,unit:key(m[2]||m[5]||''),prefix:!!m[2],confidence});
    }
    return rows.length===1&&rows[0].confidence>=70?rows[0]:null;
  }
  const format=(v,n=v.n)=>v.prefix?v.unit+(n/100):String(n/100)+(v.unit==='%'?'%':v.unit?' '+v.unit:'');
  const show=v=>v.name+' '+format(v);
  function neighbor(lines,{direction,a}){
    const unclear='I can’t identify one clear neighboring label. Try a closer crop.';
    const anchors=lines.filter(l=>key(l.text)===a);
    if(anchors.length!==1||!(anchors[0].confidence>=70)||!anchors[0].box)return unclear;
    const source=anchors[0].box,vertical=['above','below'].includes(direction);
    const axis=vertical?'y':'x',cross=vertical?'x':'y',reverse=['above','left'].includes(direction);
    const candidates=[];
    for(const row of lines){
      const r=row.box;
      if(!r||row===anchors[0]||!key(row.text))continue;
      const overlap=Math.min(r[cross+1],source[cross+1])-Math.max(r[cross+0],source[cross+0]);
      const distance=reverse?source[axis+0]-r[axis+1]:r[axis+0]-source[axis+1];
      if(overlap>0&&distance>=0)candidates.push({distance,row});
    }
    candidates.sort((a,b)=>a.distance-b.distance);
    const first=candidates[0],second=candidates[1];
    if(!first||!(first.row.confidence>=70)||second&&second.distance-first.distance<5)return unclear;
    return 'The closest aligned text '+direction+(['left','right'].includes(direction)?' of':'')+
      ' “'+anchors[0].text+'” is “'+first.row.text.slice(0,120)+'”.';
  }
  function answer(intent,lines,previous=[]){
    if(!lines.length)return refuse;
    if([intent.a,intent.b,...lines.map(l=>l.text),...(intent.op==='change'?previous.map(l=>l.text):[])].some(t=>t&&sensitive.test(t)))
      return 'I won’t read potentially private values. Choose a closer, non-sensitive crop.';
    if(intent.op==='neighbor')return neighbor(lines,intent);
    const a=quantities(lines,intent.a);
    if(!a)return refuse;
    if(intent.op==='value')return show(a)+'.';
    if(intent.op==='change'&&!previous.length)return 'I need two stable readings of the same label.';
    const b=intent.op==='change'?quantities(previous,intent.a):quantities(lines,intent.b);
    if(!b||intent.a===intent.b)return refuse;
    if(a.unit!==b.unit)return 'These values use different units. I can’t compare them directly.';
    const gap=Math.abs(a.n-b.n);
    const delta=a.unit==='%'?gap/100+' percentage points':format(a,gap);
    if(intent.op==='change')return a.name+' went from '+format(b)+' to '+format(a)+
      (gap?', '+(a.n>b.n?'up ':'down ')+delta+'.':'. No change.');
    if(intent.op==='sum'){
      if(a.unit==='%')return 'Percentages can have different bases. Use two amounts for a total.';
      return show(a)+' + '+show(b)+' = '+format(a,a.n+b.n)+'.';
    }
    if(intent.op==='difference')return 'The difference is '+delta+' ('+show(a)+' and '+show(b)+').';
    if(!gap)return show(a)+' and '+show(b)+' are equal.';
    return show(a.n>b.n?a:b)+' is higher than '+show(a.n>b.n?b:a)+' by '+delta+'.';
  }
  window.CoreScreenQuestions=Object.freeze({parse,answer});
})();
