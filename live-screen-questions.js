// Read-only reasoning over masked local OCR. No DOM, speech, model, navigation
// or persistence. The caller supplies only the current authorized view.
(() => {
  'use strict';
  const key=s=>String(s).normalize('NFKC').replace(/’/g,"'").toLowerCase().replace(/\s+/g,' ').trim();
  const sensitive=/\b(?:password|passcode|token|otp|pin|cvv|verification code|card number|private key|secret|credential|account number|recovery phrase|api[ _-]?key|authorization|one[ -]?time (?:password|code)|bank account|credit card)\b|\[(?:hidden|private|email|number)\]|@|https?:\/\/|(?:\d[ -]?){9}/i;
  const refuse='I need one clear row per label with its value on the same line.';
  const parse=(input,context=false)=>{
    const raw=key(input).replace(/[.!?।]+$/,'');
    const q=raw.replace(/^(?:on (?:my |the )?screen|in (?:this |the )?screenshot)[, ]+/,'')
               .replace(/ (?:on (?:my |the )?screen|in (?:this |the )?screenshot)$/,'');
    if(!context&&q===raw)return null;
    let m=q.match(/^(?:what(?:'s| is)|which (?:label|text) is) (?:immediately |directly |just )?(above|below|(?:to (?:the )?)?(?:left|right) of) (?:the )?(.{1,60})$/);
    if(m)return {op:'neighbor',direction:m[1].match(/above|below|left|right/)[0],a:m[2]};
    m=q.match(/^(?:what(?:'s| is) (?:the )?)?(sum of|total of|average of|mean of|difference between|compare|which is (?:higher|lower|larger|smaller)[,]?|add) (.{1,50}?) (?:and|with|to|or) (.{1,50})$/);
    if(m){
      const op=/^(sum|total|add)/.test(m[1])?'sum':/^(average|mean)/.test(m[1])?'average':
        m[1].startsWith('difference')?'difference':/lower|smaller/.test(m[1])?'lower':'compare';
      return {op,a:m[2],b:m[3]};
    }
    m=q.match(/^(?:show (?:me )?(?:the )?trend (?:of|for)|what(?:'s| is) (?:the )?trend (?:of|for)|track the trend (?:of|for)) (.{1,50})$/);
    if(m)return {op:'trend',a:m[1]};
    const follow=q==='and now'?q:q.replace(/^(?:and |now |actually,? |instead,? )/,'');
    for(const [next,re] of continuations)if(re.test(follow))return {op:'follow',next};
    m=q.match(/^(?:how (?:much )?(?:has |did )?(.{1,50}?) change|what changed (?:in|for) (.{1,50}))$/);
    if(m)return {op:'change',a:m[1]||m[2]};
    m=q.match(/^(?:what(?:'s| is) (?:the )?value (?:for|of)|read (?:the )?value (?:for|of)) (.{1,50})$/);
    if(m)return {op:'value',a:m[1]};
    return null;
  };
  const continuations=[
    ['lower',/^(?:which (?:one )?is (?:lower|smaller|less)(?: now)?|which is the smaller one|kaunsa kam hai|कौन सा कम है|ఏది తక్కువ)$/],
    ['compare',/^(?:which (?:one )?is (?:higher|bigger|larger|greater)(?: now)?|kaunsa zyada hai|कौन सा ज्यादा है|ఏది ఎక్కువ|compare them(?: again)?|what about now|and now)$/],
    ['sum',/^(?:add (?:them|those|both)(?: up| together)?|(?:what(?:'s| is) )?(?:their|the) (?:total|sum)|dono ka total|दोनों का कुल|రెండింటి మొత్తం)$/],
    ['average',/^(?:average (?:them|both)|(?:what(?:'s| is) )?(?:their|the) (?:mean|average))$/],
    ['difference',/^(?:by how much|what(?:'s| is) (?:their|the) (?:difference|gap)(?: now)?|how far apart are they)$/],
    ['movement',/^(?:which (?:one )?(?:changed|moved) (?:the )?(?:most|more)|which (?:one )?has changed more)$/]
  ];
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
  const zoom='I can’t confirm the small digits. Enlarge the numbers or crop closer, then ask again.';
  const uncertain=lines=>lines.some(l=>l.uncertainNumber);
  function answer(intent,lines,previous=[]){
    if(uncertain(lines)||(['change','movement'].includes(intent.op)&&uncertain(previous)))return zoom;
    if(!lines.length)return refuse;
    if(intent.op==='follow')return clarify;
    if(intent.op==='trend')return needHistory;
    if([intent.a,intent.b,...lines.map(l=>l.text),...(['change','movement'].includes(intent.op)?previous.map(l=>l.text):[])].some(t=>t&&sensitive.test(t)))
      return 'I won’t read potentially private values. Choose a closer, non-sensitive crop.';
    if(intent.op==='neighbor')return neighbor(lines,intent);
    const a=quantities(lines,intent.a);
    if(!a)return refuse;
    if(intent.op==='value')return show(a)+'.';
    if(intent.op==='change'&&!previous.length)return 'I need two stable readings of the same label.';
    const b=intent.op==='change'?quantities(previous,intent.a):quantities(lines,intent.b);
    if(!b||intent.a===intent.b)return refuse;
    if(a.unit!==b.unit)return 'These values use different units. I can’t compare them directly.';
    if(intent.op==='movement'){
      const oldA=quantities(previous,intent.a),oldB=quantities(previous,intent.b);
      if(!oldA||!oldB||a.unit!==oldA.unit||b.unit!==oldB.unit)return 'I need two clear readings of both labels in the same units.';
      const da=Math.abs(a.n-oldA.n),db=Math.abs(b.n-oldB.n);
      const amount=n=>a.unit==='%'?n/100+' percentage points':format(a,n);
      if(da===db)return a.name+' and '+b.name+' changed by the same amount ('+amount(da)+').';
      return (da>db?a:b).name+' changed more. '+a.name+' moved by '+amount(da)+' and '+b.name+' by '+amount(db)+'.';
    }
    if(intent.op==='average'){
      if(a.unit==='%')return 'I need the underlying amounts to combine percentages.';
      return 'The average of '+show(a)+' and '+show(b)+' is '+format(a,(a.n+b.n)/2)+'.';
    }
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
    if(intent.op==='lower')return show(a.n<b.n?a:b)+' is lower than '+show(a.n<b.n?b:a)+' by '+delta+'.';
    return show(a.n>b.n?a:b)+' is higher than '+show(a.n>b.n?b:a)+' by '+delta+'.';
  }
  const clarify='Name the two visible labels to compare first.';
  const needHistory='I need at least three stable readings of the same label. Keep Follow screen on.';
  // One instance per Live view. Keep at most six numeric snapshots without
  // retaining screenshots or arbitrary OCR text. No action consumes this data.
  function conversation(clock=()=>performance.now()){
    let pair=null, history=[];
    const forget=()=>{pair=null;};
    const reset=()=>{forget();history=[];};
    const privateView=lines=>lines.some(l=>sensitive.test(l.text));
    function validPair({a,b},lines){
      if(!a||!b||a===b||privateView(lines))return false;
      const left=quantities(lines,a),right=quantities(lines,b);
      return !!left&&!!right&&left.unit===right.unit;
    }
    function observe(lines){
      if(!lines.length||privateView(lines)||uncertain(lines)){reset();return;}
      if(pair&&(!validPair(pair,lines)||clock()>pair.until||quantities(lines,pair.a).unit!==pair.unit))forget();
      // Consider only small, complete tables and discard duplicate/uncertain labels.
      if(lines.length>80){history=[];return;}
      const values=new Map();
      for(const row of lines){
        const matched=key(row.text).match(/^([\p{L}][\p{L} .'-]{0,48}?)\s*(?::|=|\s)\s*[$€£₹]?\s*-?\d/u);
        if(!matched)continue;
        const name=key(matched[1]),item=quantities(lines,name);
        if(item)values.set(name,{n:item.n,unit:item.unit});
      }
      if(!values.size){history=[];return;}
      const last=history.at(-1);
      if(last?.size===values.size&&[...values].every(([k,v])=>v.n===last.get(k)?.n&&v.unit===last.get(k)?.unit))return;
      history=[...history,values].slice(-6);
    }
    function trend(label,lines){
      if(sensitive.test(label)||privateView(lines))return 'I won’t read potentially private values.';
      const item=quantities(lines,label);
      if(!item)return refuse;
      const series=[];
      for(let i=history.length-1;i>=0;i--){
        const amount=history[i].get(label);
        if(!amount||amount.unit!==item.unit)break;
        series.unshift(amount.n);
      }
      if(series.length<3||series.at(-1)!==item.n)return needHistory;
      const up=series.some((n,i)=>i&&n>series[i-1]),down=series.some((n,i)=>i&&n<series[i-1]);
      const direction=up&&down?'fluctuated':up?'rose':down?'fell':'was unchanged';
      const net=item.n-series[0],gap=item.unit==='%'?Math.abs(net)/100+' percentage points':format(item,Math.abs(net));
      return item.name+' '+direction+' over '+series.length+' readings ('+series.map(n=>format(item,n)).join(' → ')+'). '+
        (net?'Overall '+(net>0?'up ':'down ')+gap+'.':'No net change.');
    }
    function respond(request,lines,previous=[]){
      if(uncertain(lines)){reset();return zoom;}
      const prior=pair;forget();
      if(request.op==='trend')return trend(request.a,lines);
      if(request.op==='follow'){
        if(!prior||clock()>prior.until||!validPair(prior,lines)||quantities(lines,prior.a).unit!==prior.unit)return clarify;
        request={op:request.next,a:prior.a,b:prior.b};
      }
      if(validPair(request,lines))pair={a:request.a,b:request.b,unit:quantities(lines,request.a).unit,until:clock()+45000};
      return answer(request,lines,previous);
    }
    return Object.freeze({observe,respond,forget,reset});
  }
  window.CoreScreenQuestions=Object.freeze({parse,answer,conversation});
})();
