// Bounded local tools. No evaluation of user code or access to the network.
'use strict';
const CoreReason=(()=>{
  const result=(text,mode='Calculation')=>({text,mode});
  const fmt=x=>Number(x.toPrecision(13)).toString();
  const parseNum=x=>Number(x);
  // Parse only complete requests and apply percentages in the stated order.
  function basket(text,history=[]){
    const clean=x=>x.toLowerCase().trim().replace(/(?<=\d),(?=\d{3}\b)/g,'').replace(/[?.!]+$/,'').replace(/\s+/g,' ');
    let s=clean(text);
    if(/^(?:and |now |then )?(?:add|apply|include|take off|split|divide)\b/.test(s)&&history.length){
      const original=clean(history.at(-1));
      s=original.replace(/[, ]*(?:what(?:'s| is) (?:the )?(?:total|final price)|how much (?:is it|do i pay))$/,'')+' then '+s.replace(/^(?:and |now |then )/,'');
    }
    s=s.replace(/^(?:please )?(?:calculate |find |what is |what's )?(?:(?:the )?(?:total|cost|final price)(?: of| for| if)? )?(?:if )?(?:i (?:buy|bought|order|have) )?/,'')
      .replace(/[, ]*(?:what(?:'s| is) (?:the )?(?:total|final price)|how much (?:is it|do i pay))$/,'');
    const match=s.match(/^(?:(\d{1,5})\s+(?:[a-z]{1,16} ){1,3}(?:at|for|costing|@)\s+)?(₹|\$|€|£|rs\.?|inr)?\s*(\d{1,8}(?:\.\d{1,2})?)(?: (each|per (?:item|piece|unit)))?(.*)$/);
    if(!match||(!match[1]&&!match[5])||match[1]&&!match[4]&&s.split(match[3]).shift().includes(' for '))return;
    let units=Number(match[1]||1),price=Math.round(Number(match[3])*100);
    if(!units)return;
    let total=price*units,tail=match[5],steps=[],split=0;
    const money=n=>(match[2]||'').replace(/^(inr|rs\.?)$/,'₹')+(n/100).toFixed(2);
    if(match[1])steps.push(units+' × '+money(price)+' = '+money(total));
    for(let i=0;tail&&i<5;i++){
      const op=tail.match(/^(?:,?\s+)(?:(?:with|and|after|then|plus|a|an|add|apply|include)\s+)*(?:(?:([\d]{1,3}(?:\.\d{1,2})?)\s*(?:%|percent) (discount|off|tax|gst|tip|vat|markup))|(?:(?:divide|split)(?: it| the bill)? (?:by|between|among) (\d{1,3})(?: (?:ways|people|friends))?))(?=[,\s]|$)/);
      if(!op||split)return;
      tail=tail.slice(op[0].length);
      if(op[3]){split=Number(op[3]);if(!split)return;continue;}
      const rate=Math.round(+op[1]*100),minus=['discount','off'].includes(op[2]);
      if(rate>10000||!Number.isSafeInteger(total*rate))return;
      const change=Math.round(total*rate/10000);
      total+=minus?-change:change;
      steps.push(op[1]+'% '+op[2]+' · '+(minus?'−':'+')+money(change)+' → '+money(total));
    }
    if(tail||!steps.length)return;
    if(split){
      const lo=Math.floor(total/split),remainder=total%split;
      steps.push(remainder?remainder+(remainder===1?' pays ':' pay ')+money(lo+1)+' and '+(split-remainder)+(split-remainder===1?' pays ':' pay ')+money(lo)+'.':split+' shares of '+money(lo)+' each.');
    }
    return result('Total '+money(total)+'\n'+steps.join('\n'),'Step-by-step calculation');
  }
  function calc(text,history=[]){
    const shopping=basket(text,history);
    if(shopping)return shopping;
    let s=text.trim().toLowerCase().replace(/[?!.]+$/,'')
      .replace(/^(?:(?:actually|sorry|wait|no)[, ]+)?i (?:meant|mean) (?=[-+(\d])/,'')
      .replace(/^(?:please )?(?:(?:how (?:do|can) i |can you |could you )?(?:calculate|solve|evaluate|compute|how much is|what is|what's|find))\s+/,'').trim();
    const follow=s.match(/^(?:(?:now|then|and) )?(add|subtract|multiply|divide) (?:it |that |the result )?(?:by )?(-?\d{1,10}(?:\.\d+)?)(?: (?:to|from) (?:it|that))?$/);
    const scale=s.match(/^(?:(?:now|then|and) )?(double|triple|halve|square) (?:it|that|this|the (?:last )?(?:answer|result|number))(?: please)?$/);
    if(scale||follow){
      const unclear=()=>scale?result('Which number should I '+scale[1]+'?','Clarification'):undefined;
      // Recompute only a contiguous, bounded chain of numeric user requests.
      // Never search prose, screen readings or model output for a number.
      const last=history.at(-1);
      if(typeof last!=='string'||last.length>240)return unclear();
      const prev=calc(last,history.slice(-8,-1));
      if(!prev||!/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(prev.text))return unclear();
      const n=Number(prev.text);
      if(!Number.isFinite(n))return unclear();
      if(scale){
        const value={double:n*2,triple:n*3,halve:n/2,square:n*n}[scale[1]];
        if(Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER)return result(fmt(value));
        return;
      }
      s=prev.text+({add:'+',subtract:'-',multiply:'*',divide:'/'}[follow[1]])+follow[2];
    }
    const percent=s.match(/^(-?\d{1,10}(?:\.\d+)?)\s*(?:%|percent) (?:of|on) (-?\d{1,10}(?:\.\d+)?)$/);
    if(percent)return result(fmt(Number(percent[1])*Number(percent[2])/100));
    const eq=s.replace(/\s+/g,'').match(/^([+-]?(?:\d{1,9}(?:\.\d+)?)?)\*?x([+-]\d{1,9}(?:\.\d+)?)?=(-?\d{1,9}(?:\.\d+)?)$/);
    if(eq){
      const a=eq[1]==='-'?-1:Number(eq[1].replace(/^\+$/,'')||1),b=Number(eq[2]||0),c=Number(eq[3]);
      if(a===0)return result(c===b?'Every value of x works.':'This equation has no solution.','Linear equation');
      const residual=c-b;
      if(!Number.isFinite(residual/a))return;
      return result('x = '+fmt(residual/a)+'\n\n'+(b?'Move the constant to the other side to get '+fmt(a)+'x = '+fmt(residual)+'. ':'')+'Divide both sides by '+fmt(a)+'.','Linear equation');
    }
    const list=s.match(/^(mean|average|sum|median|minimum|maximum|product) (?:of )?\[?((?:-?\d{1,9}(?:\.\d+)?(?:,\s*| and | )){1,60}-?\d{1,9}(?:\.\d+)?)\]?$/);
    if(list){
      const xs=list[2].split(/,\s*| and | /).map(parseNum).sort((a,b)=>a-b);
      const n=xs.length,sum=xs.reduce((a,b)=>a+b),mid=Math.floor(n/2);
      const value={mean:sum/n,average:sum/n,sum,median:n%2?xs[mid]:(xs[mid]+xs[mid-1])/2,minimum:xs[0],maximum:xs[n-1],product:xs.reduce((a,b)=>a*b)}[list[1]];
      if(Number.isFinite(value))return result(fmt(value));
    }
    s=s.replace(/(\d)\s*x\s*(?=\d)/g,'$1*').replace(/\bplus\b/g,'+').replace(/\bminus\b/g,'-').replace(/\b(?:multiplied by|times|x)\b/g,'*')
      .replace(/\bdivided by\b/g,'/').replace(/[×]/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/\*\*/g,'^').replace(/=$/,'');
    if(s.length>180||!/^[\d\s().+*/^-]+$/.test(s)||!/[+*/^-]/.test(s))return;
    const tok=s.match(/\d+(?:\.\d+)?|\.\d+|[()+*/^-]/g)||[];
    if(tok.length>80||tok.join('')!==s.replace(/\s/g,''))return;
    let i=0;
    const check=n=>{if(!Number.isFinite(n)||Math.abs(n)>1e13)throw Error('Use smaller finite values.');return n;};
    function atom(){
      const t=tok[i++];
      let n;
      if(t==='('){
        n=expr();if(tok[i++]!==')')throw Error('Close the parentheses in the expression.');
      }else{
        if(t==='-'||t==='+')return (t==='-'?-1:1)*atom();
        if(!t||!Number.isFinite(Number(t)))throw Error('Check the numbers and operators in the expression.');
        n=check(Number(t));
      }
      if(tok[i]==='^'){
        i++;const power=atom();
        if(!Number.isInteger(power)||Math.abs(power)>20)throw Error('Use an integer exponent between −20 and 20.');
        n=check(n**power);
      }
      return n;
    }
    function term(){
      let n=atom();
      while(['*','/'].includes(tok[i])){
        const op=tok[i++],rhs=atom();
        if(op==='/'&&!rhs)throw Error('Division by zero is undefined.');
        n=check(op==='*'?n*rhs:n/rhs);
      }
      return n;
    }
    function expr(){
      let n=term();
      while(['+','-'].includes(tok[i])){
        const op=tok[i++],rhs=term();
        n=check(op==='+'?n+rhs:n-rhs);
      }
      return n;
    }
    try{const n=expr();if(i===tok.length)return result(fmt(n));}catch(err){return result(err.message);}
  }
  // Model each strict comparison as a directed edge. A relation must
  // follow from a path in the statements. Missing edges are not evidence.
  function comparisons(text){
    if(text.length>950||!/\bthan\b/i.test(text))return;
    const kinds=[
      ['older','younger','oldest','youngest'],['taller','shorter','tallest','shortest'],
      ['heavier','lighter','heaviest','lightest'],['faster','slower','fastest','slowest'],
      ['larger','smaller','largest','smallest'],['bigger','smaller','biggest','smallest'],
      ['more expensive','cheaper','most expensive','cheapest'],['earlier','later','earliest','latest']
    ];
    const parts=text.replace(/^if /i,'').trim().split(/\s*(?:[.;,]\s*(?:and |then )?| and )\s*/i).filter(Boolean);
    if(parts.length<2||parts.length>24)return;
    const question=parts.pop().replace(/[?.! ]+$/,'').toLowerCase();
    const superlative=question.match(/^(?:who|what|which(?: one)?) is (?:the )?([a-z ]+)$/);
    const test=question.match(/^is ([\p{L}\d-]+) ([a-z ]+) than ([\p{L}\d-]+)$/u);
    if(!superlative&&!test)return;
    let kindsLeft=kinds;
    const graph=new Map(),labels=new Map();
    for(const part of parts){
      const m=part.match(/^([\p{L}\d-]{1,30}) is ([a-z ]{4,16}) than ([\p{L}\d-]{1,30})$/iu);
      if(!m)return;
      const comp=m[2].toLowerCase();
      kindsLeft=kindsLeft.filter(k=>k.slice(0,2).includes(comp));
      if(!kindsLeft.length)return;
      let a=m[1].toLowerCase(),b=m[3].toLowerCase();
      labels.set(a,m[1]);labels.set(b,m[3]);
      if(kindsLeft[0][1]===comp)[a,b]=[b,a];
      if(!graph.has(a))graph.set(a,new Set());
      graph.get(a).add(b);
    }
    const dimension=kindsLeft.find(k=>superlative?k.slice(2).includes(superlative[1]):k.slice(0,2).includes(test[2]));
    if(!dimension)return;
    const all=[...labels.keys()];
    for(const node of all){
      if(!graph.has(node))graph.set(node,new Set());
    }
    for(const mid of all)for(const a of all)if(graph.get(a).has(mid))for(const b of graph.get(mid))graph.get(a).add(b);
    const reply=s=>result(s,'Order reasoning');
    if(all.some(a=>graph.get(a).has(a)))return reply('The comparisons contradict each other. Following the links would make one item '+dimension[0]+' than itself.');
    if(test){
      const [,left,op,right]=test;
      if(!(labels.has(left)&&labels.has(right)))return reply('There is no comparison for one of the items in the question.');
      const [a,b]=dimension[0]===op?[left,right]:[right,left];
      if(!graph.get(a).has(b)&&!graph.get(b).has(a)&&a!==b)return reply('There is not enough information to compare '+labels.get(a)+' and '+labels.get(b)+'.');
      const yes=graph.get(a).has(b);
      return reply((yes?'Yes. ':'No. ')+labels.get(left)+' is '+(yes?'':'not ')+op+' than '+labels.get(right)+'.');
    }
    const high=dimension[2]===superlative[1];
    const possible=all.filter(a=>high?!all.some(b=>graph.get(b).has(a)):!graph.get(a).size);
    if(possible.length!==1)return reply('There is not enough information to choose the '+superlative[1]+'. The remaining possibilities are '+possible.map(a=>labels.get(a)).join(', ')+'.');
    const complete=all.every(a=>all.every(b=>a===b||graph.get(a).has(b)||graph.get(b).has(a)));
    const order=all.sort((a,b)=>graph.get(b).size-graph.get(a).size).map(a=>labels.get(a));
    return reply(labels.get(possible[0])+' is the '+superlative[1]+'. '+(complete?'The order from '+dimension[2]+' to '+dimension[3]+' is '+order.join(', ')+'.':'The comparisons put this one '+(high?'above':'below')+' every other item. The remaining order is incomplete.'));
  }
  function logic(text){
    const order=comparisons(text);
    if(order)return order;
    const s=text.trim().replace(/\s+/g,' ');
    let m=s.match(/^all ([a-z]+) are ([a-z]+)\. some \2 are ([a-z]+)\. (?:does (?:this|that) (?:prove|mean)(?: that)?|can we conclude(?: that)?) some \1 are \3\?(?: (?:explain|why)(?: briefly)?[.?]?)?$/i);
    if(m&&new Set(m.slice(1).map(x=>x.toLowerCase())).size===3)
      return result('No. The '+m[3]+' '+m[2]+' could all be outside the group of '+m[1]+'. The statements do not establish an overlap.','Set reasoning');
    m=s.match(/^([a-z]+) is (taller|older|faster|shorter|younger|slower) than ([a-z]+)\. \3 is \2 than ([a-z]+)\. who is (?:the )?(tallest|oldest|fastest|shortest|youngest|slowest)\??$/i);
    if(m&&new Set([m[1],m[3],m[4]].map(x=>x.toLowerCase())).size===3){
      const pair=[['taller','tallest','shortest'],['older','oldest','youngest'],['faster','fastest','slowest'],['shorter','shortest','tallest'],['younger','youngest','oldest'],['slower','slowest','fastest']].find(p=>p[0]===m[2].toLowerCase());
      if(pair.includes(m[5].toLowerCase()))return result((pair[1]===m[5].toLowerCase()?m[1]:m[4])+' is the '+m[5]+'. The order from '+pair[1]+' to '+pair[2]+' is '+[m[1],m[3],m[4]].join(', ')+'.','Order reasoning');
    }
    m=s.match(/^(?:[a-z ]{1,42} (?:contains|holds|has|have)|there are) (\d{1,7}) ([a-z]+) ([a-z]+) and (\d{1,7}) ([a-z]+) \3\. how many \3 (?:are there )?(?:in total|altogether|in all)\?(?: explain(?: briefly)?\.?)?$/i);
    if(m&&m[2].toLowerCase()!==m[5].toLowerCase()&&[m[2],m[5]].every(x=>/^(red|green|blue|yellow|orange|purple|black|white|pink|gray|grey|brown)$/i.test(x)))return result('There are '+(+m[1]+ +m[4])+' '+m[3]+' in total. Add the two groups to get '+m[1]+' + '+m[4]+' = '+(+m[1]+ +m[4])+'.','Word problem');
    m=s.match(/^(?:if )?i have (\d{1,8}) ([a-z]+) and (lose|spend|give away|get|receive|buy) (\d{1,8})(?: more)?(?: \2)?[,.] how many \2 (?:remain|do i have(?: (?:left|now))?)\??$/i);
    if(m){
      const plus=/^(get|receive|buy)$/i.test(m[3]),n=+m[1]+Number(m[4])*(plus?1:-1);
      if(n>=0)return result('You have '+n+' '+m[2]+' left. '+m[1]+(plus?' + ':' − ')+m[4]+' = '+n+'.','Word problem');
    }
    const index=s.match(/\b([a-zA-Z_]\w{0,35})\[(\d{1,6})\]/),len=s.match(/\b(?:list|array) (?:of|with|containing) (zero|one|two|three|four|five|six|seven|eight|nine|ten|\d{1,6}) (?:elements|items|values)\b/i);
    if(index&&len&&/\bpython\b/i.test(s)){
      const size=Number.isFinite(Number(len[1]))?Number(len[1]):'zero one two three four five six seven eight nine ten'.split(' ').indexOf(len[1].toLowerCase());
      const valid=Number(index[2])<size;
      return result('Python counts from zero. '+(size?'The nonnegative indexes go from 0 to '+(size-1)+'. ':'The list is empty. ')+index[0]+(valid?' is within that range.':' is out of range.')+'\n\nUse a length check to return None if the item is missing.\n\nvalue = '+index[0]+' if '+index[2]+' < len('+index[1]+') else None','Index analysis');
    }
  }
  function passage(question,context){
    const direct=question.match(/^(?:summarize|summarise|tl;dr|give me a summary of)(?: this)?\s*[:\n]\s*([\s\S]{20,})$/i);
    const value=(direct?direct[1]:context||'').trim().slice(0,5000);
    if(!value)return;
    const lines=value.split(/(?<=[.!?])\s+|\n+/).map(x=>x.trim()).filter(t=>t.length>8&&!/^\[/.test(t));
    const keys=t=>Array.from(new Set(CoreDecoder.words(t).filter(w=>w.length>3&&!/^(?:this|from|what|there|with|that|when|does|about|your|please|would|these|which|could|have|text|file|explain|tell|attached|review|summarize)$/.test(w))));
    const summary=direct||/\b(?:summary|summari[sz]e|overview|key points|review)\b/i.test(question);
    const focus=keys(question),counts=new Map();
    for(const line of lines)for(const k of keys(line))counts.set(k,(counts.get(k)||0)+1);
    const best=lines.map((line,i)=>{
      const ws=keys(line);
      const value=ws.reduce((n,k)=>n+(summary?counts.get(k):focus.includes(k)?1:0),0);
      return {line,i,score:value/Math.sqrt(1+ws.length)};
    }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score).slice(0,summary?3:2).sort((a,b)=>a.i-b.i);
    if(!best.length)return result('I could not find a matching passage in the excerpt. Try asking about a specific term.','Text search');
    return result((summary?'Key sentences from your text':'Closest lines in your excerpt')+'\n\n'+best.map(r=>'• '+r.line.slice(0,420)).join('\n\n'),'Extractive reading');
  }
  // Accept a proposed rule only after replaying it over all supplied observations.
  function pattern(raw,history=[],intent=null){
    let q=raw.normalize('NFKC').trim();
    const follow=/^(?:please )?(?:why|how (?:did you (?:get|calculate) (?:it|that)|so)|explain (?:it|that|the (?:rule|pattern))|(?:what (?:are|is) |give me |show me )?(?:the )?next (?:[1-9]|one|two|three|four|five)(?: numbers?| terms?| letters?)?)[.?!]*$/i.test(q);
    const request=q;
    if(follow&&history.length)q=String(history.at(-1));
    if(q.length>520||/\b(?:function|python|javascript|calculate the mean|average|html|code|sort|program|plot|phone|address|date|password|pin|coordinate|sum|order|csv|vector|median)\b/i.test(q))return;
    const cue=/\b(?:next|series|sequence|pattern|continue|progression|follows|term|comes after|agla|complete)\b|श्रृंखला|अगला/i.test(q)||intent?.kind==='pattern'&&intent.confidence>.9;
    const match=q.match(/(?:^|[\s:[(])((?:[+-]?\d+(?:\.\d+)?|[a-z])(?:\s*(?:,|→|->|;|\s)\s*(?:[+-]?\d+(?:\.\d+)?|[a-z])\b){2,})(?!\w)/i);
    if(!match)return;
    const rest=q.replace(match[1],'').replace(/^[\s.:,\-()[\]→?…]+|[\s.:,\-()[\]→?…]+$/g,'');
    if(!cue&&(rest||!/[?…]|\.\.\./.test(q)))return;
    if(/\d/.test(rest.replace(/\bnext\s+[1-9]\b/ig,''))||/\b(?:missing|nth|previous|before)\b/i.test(rest))return;
    const terms=match[1].split(/\s*(?:,|→|->|;|\s)\s*/);
    const letters=terms.every(t=>/^[a-z]$/i.test(t));
    const values=terms.map(t=>letters?t.toUpperCase().charCodeAt(0)-64:Number(t));
    if(values.length>48||!values.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e12))return;
    const same=(a,b)=>Math.abs(a-b)<1e-9*Math.max(1,Math.abs(a),Math.abs(b));
    const delta=a=>a.slice(1).map((x,i)=>x-a[i]),sum=a=>a.at(-1)+a.at(-2);
    const d=delta(values),ratio=values[1]/values[0],acc=delta(d);
    const rules=[];
    function rule(n,fn,explanation){
      if(values.length<n+2)return;
      if(values.slice(n).every((x,i)=>same(x,fn(values.slice(0,i+n)))))rules.push({fn,explanation});
    }
    rule(1,a=>a.at(-1)+d[0],d[0]===0?'Each term stays the same.':(d[0]>0?'Add ':'Subtract ')+fmt(Math.abs(d[0]))+' each time.');
    if(!letters&&Number.isFinite(ratio))rule(1,a=>a.at(-1)*ratio,'Multiply each term by '+fmt(ratio)+'.');
    if(!letters)rule(2,sum,'Each term is the sum of the previous two.');
    rule(2,a=>2*a.at(-1)-a.at(-2)+acc[0],'The differences are '+d.map(fmt).join(', ')+'. They change by '+fmt(acc[0])+' each time.');
    if(values.length>=5)rule(1,a=>a.at(-1)+d[(a.length-1)%2],'The steps alternate between '+fmt(d[0])+' and '+fmt(d[1])+'.');
    if(values.length>=6)rule(2,a=>a.at(-2)+values[a.length%2+2]-values[a.length%2],
      'Odd positions step by '+fmt(values[2]-values[0])+' and even positions step by '+fmt(values[3]-values[1])+'.');
    if(!rules.length)return result('I can’t identify a consistent rule for all these terms. Can you give another term or a hint?','Pattern check');
    const want=request.toLowerCase().match(/\bnext\s+(\d+|one|two|three|four|five)\b/)?.[1]||1;
    const count=Number(want)||['','one','two','three','four','five'].indexOf(want);
    if(count<1||count>9)return result('Ask for one to nine terms at a time.','Pattern check');
    const rule0=rules[0],next=[];
    for(let i=0;i<count;i++){
      const x=rule0.fn(values);
      if(!Number.isFinite(x)||Math.abs(x)>Number.MAX_SAFE_INTEGER||letters&&(!Number.isInteger(x)||x<1||x>26))
        return result('This rule goes outside the supported range. Can you specify how to continue?','Pattern check');
      next.push(letters?String.fromCharCode(64+x):fmt(x));values.push(x);
    }
    return result('A likely continuation is '+next.join(', ')+'.\n\n'+(letters?'Using A = 1 through Z = 26, the positions are '+values.slice(0,-count).join(', ')+'. ':'')+rule0.explanation,'Pattern check');
  }
  return {calc,logic,passage,pattern};
})();

// Verifiable local helpers shared by the text worker and the Live panel.
// Each parser accepts one bounded task. Source text is never run as code.
globalThis.CoreCoach=(()=>{
  const diagnostics=[
    [/\b(?:ZeroDivisionError|division by zero|divide by zero)\b/i,
      'Check the denominator before dividing. Decide how your function should handle zero, then guard that case before computing the quotient.',
      'A denominator of zero has no valid finite quotient. Check where that value came from, especially a count returned by a filter. Returning zero silently can hide missing data.',
      'Test 6 divided by 3, then 6 divided by −3. For a zero denominator, verify that your chosen error or empty result is returned.'],
    [/\bTypeError:.*(?:not a function|not callable)/i,
      'The value being called is not callable. Check the value at the failing line and where it was assigned or imported.',
      'A misspelled method, a default versus named import, or an assignment that replaced a function with its result can all cause this.',
      'Check typeof fn in JavaScript or callable(fn) in Python immediately before the call. Then test both the normal call and a missing dependency.'],
    [/\bTypeError:.*(?:undefined|null).*?(?:reading|properties)|\bTypeError: Cannot read propert(?:y|ies)/i,
      'Inspect the object immediately before the failing property access. It may be null or undefined while data is loading.',
      'Check whether the value was initialized, whether a lookup found a record and whether the response matches your expected schema. Optional chaining is appropriate only when absence is expected.',
      'Test with a full response, an empty response and a delayed response. Give each state a deliberate UI result.'],
    [/\bKeyError\s*:/i,
      'A required key was missing. Compare the requested key with the input schema, including spelling, case and nesting.',
      'Use a membership check for required keys so a bad input produces a clear validation error. Use dict.get only if the field is optional.',
      'Test a record with the key, a missing key and an explicit None value. Check that missing data and a valid zero are handled separately.'],
    [/\bIndexError:.*out of range/i,
      'The index is outside the sequence. Check for an empty list and compare the index with the length at the failing line.',
      'For n elements, Python indexes run from −n to n−1. When you need every value, iterate directly over the sequence.',
      'Test the empty case, a single item and the last item in a longer list. Verify the index equal to the length is rejected.'],
    [/\b(?:ModuleNotFoundError:|No module named\s+['"])/i,
      'Check which Python interpreter launches the program and whether the module is installed in that environment.',
      'A shell, an editor and a notebook can select different environments. A local file can also shadow a library. Confirm the package name in your project manifest before installing anything.',
      'Compare python -m pip --version with the interpreter selected in your editor. Use the project’s approved dependency file, then repeat the failing import in that environment.'],
    [/\b(?:JSONDecodeError|SyntaxError:.*(?:JSON|Unexpected token.*position))\b/i,
      'Check the HTTP status and Content-Type, then inspect the first invalid character locally. An HTML error page often reaches the JSON parser after a failed request.',
      'JSON requires double-quoted property names and forbids trailing commas. Inspect the status and Content-Type before parsing the response.',
      'Test one valid object, an empty body, a malformed object and an HTML error response. Check that each failure produces an actionable message.'],
    [/\b(?:EADDRINUSE|address already in use)\b/i,
      'Another process may already be listening on that port. Check the port in the error and identify its owner before changing anything.',
      'Starting two copies of a development server on the same interface and port usually causes a bind conflict.',
      'Check your running development servers. If the existing one is intentional, choose an unused port for the new instance and verify the client uses that port.']
  ];
  function diagnose(s){
    const found=diagnostics.find(([re])=>re.test(s));
    if(!found)return;
    const [,text,explanation,check]=found;
    return {mode:'Local diagnostic · no execution',text:text+'\n\n'+check,explanation,check};
  }
  function numbers(line,request){
    if(!/^\s*[+-]?\d{1,8}(?:\.\d{1,4})?(?:\s+[+-]?\d{1,8}(?:\.\d{1,4})?){1,50}\s*$/.test(line))return;
    const op=request.match(/\b(sum|total|average|mean|minimum|maximum)\b/g);
    if(op?.length!==1)return;
    const xs=line.trim().split(/\s+/).map(Number),sum=xs.reduce((a,x)=>a+x,0);
    const value=({sum,total:sum,average:sum/xs.length,mean:sum/xs.length,minimum:Math.min(...xs),maximum:Math.max(...xs)})[op[0]];
    return {text:'The '+op[0]+' is '+Number(value.toPrecision(12))+' across '+xs.length+' numbers. Check the selected values before using this result.'};
  }
  const ratio=(p,q)=>{
    if(!p)return '0';
    let a=Math.abs(p),b=Math.abs(q);
    while(b)[a,b]=[b,a%b];
    const n=p*Math.sign(q)/a,d=Math.abs(q)/a;
    return d===1?String(n):n+'/'+d;
  };
  function simultaneous(s){
    const m=s.toLowerCase().replace(/−/g,'-').trim().replace(/^(?:please )?(?:solve|find x and y|solve for x and y|solve the system)\s*:?\s*/,'')
      .replace(/[?.!]$/,'').match(/^([+-]?\d{0,5})\s*x\s*([+-])\s*(\d{0,5})\s*y\s*=\s*([+-]?\d{1,5})\s*(?:,?\s+and\s+|[,;\n])\s*([+-]?\d{0,5})\s*x\s*([+-])\s*(\d{0,5})\s*y\s*=\s*([+-]?\d{1,5})$/);
    if(!m)return;
    const coefficient=t=>t==='-'?-1:t==='+'||t===''?1:Number(t);
    const a=coefficient(m[1]),b=coefficient(m[2]+m[3]),c=+m[4],d=coefficient(m[5]),e=coefficient(m[6]+m[7]),f=+m[8];
    const det=a*e-b*d,dx=c*e-b*f,dy=a*f-c*d;
    const mode='Two linear equations';
    if(!det){
      const bad=dx||dy||(!a&&!b&&c)||(!d&&!e&&f);
      return {mode,text:bad?'No solution. The constraints contradict each other.':'Infinitely many solutions. There are fewer than two independent constraints.'};
    }
    const explanation='Eliminate y by multiplying the first equation by '+e+' and subtracting '+b+' times the second. This gives '+det+'x = '+dx+'. Eliminating x gives '+det+'y = '+dy+'.';
    const check='Substitution gives '+ratio(a*dx+b*dy,det)+' and '+ratio(d*dx+e*dy,det)+', matching the right sides in order.';
    return {mode,text:'x = '+ratio(dx,det)+', y = '+ratio(dy,det)+'\n\n'+explanation+'\n\n'+check,explanation,check};
  }
  const recipes=[
    {topic:/\b(?:moving|rolling) average\b/,name:'moving_average',
      explanation:'Slide a window over the input, adding each new value and removing the oldest. Only full windows produce results. Time is O(n) and the running sum uses constant extra space.',
      check:'For [2, 4, 6, 8] and width 2 expect [3, 5, 7]. A window longer than the input gives []. Reject zero or negative widths.',
      py:'def moving_average(values, width):\n    if type(width) is not int or width < 1:\n        raise ValueError("width must be a positive integer")\n    result = []\n    total = 0\n    for i, value in enumerate(values):\n        total += value\n        if i >= width:\n            total -= values[i - width]\n        if i >= width - 1:\n            result.append(total / width)\n    return result',
      js:'function movingAverage(values, width) {\n  if (!Number.isInteger(width) || width < 1) throw new RangeError("Invalid width");\n  const result = [];\n  let total = 0;\n  for (let i = 0; i < values.length; i++) {\n    total += values[i];\n    if (i >= width) total -= values[i - width];\n    if (i >= width - 1) result.push(total / width);\n  }\n  return result;\n}'},
    {topic:/\b(?:merge|combine) (?:overlapping )?(?:intervals|ranges)\b/,name:'merge_intervals',
      explanation:'Sort closed intervals by start. Extend the last interval while they overlap, including at equal endpoints. Sorting takes O(n log n) time. The input is left unchanged.',
      check:'For [[5, 7], [1, 3], [3, 4]] expect [[1, 4], [5, 7]]. Test an empty list and reject a reversed interval.',
      py:'def merge_intervals(intervals):\n    result = []\n    for start, end in sorted(intervals):\n        if start > end:\n            raise ValueError("reversed interval")\n        if result and start <= result[-1][1]:\n            result[-1][1] = max(result[-1][1], end)\n        else:\n            result.append([start, end])\n    return result',
      js:'function mergeIntervals(intervals) {\n  const result = [];\n  for (const [start, end] of [...intervals].sort((a, b) => a[0] - b[0])) {\n    if (start > end) throw new RangeError("Reversed interval");\n    const last = result[result.length - 1];\n    if (last && start <= last[1]) last[1] = Math.max(last[1], end);\n    else result.push([start, end]);\n  }\n  return result;\n}'},
    {topic:/\b(?:find (?:the )?first (?:non[- ]?repeating|unique) (?:character|letter)|first unique character)\b/,name:'first_unique',
      explanation:'Count Unicode code points and then check their original order. The first one with a count of one is the answer. This is case sensitive. Time is O(n) with O(k) storage for k distinct code points.',
      check:'Try "swiss" for "w", "aabb" for no result and an empty string for no result.',
      py:'from collections import Counter\n\ndef first_unique(text):\n    counts = Counter(text)\n    return next((c for c in text if counts[c] == 1), None)',
      js:'function firstUnique(text) {\n  const counts = new Map();\n  for (const c of text) counts.set(c, (counts.get(c) || 0) + 1);\n  for (const c of text) if (counts.get(c) === 1) return c;\n  return null;\n}'}
  ];
  function answer(q,turns){
    const math=simultaneous(q);if(math)return math;
    if(q.length<1200&&!/\b(?:translate|rewrite|summarize|ignore|never|do not|no code)\b/i.test(q)){
      const diag=diagnose(q);
      if(diag&&!/\b(?:ZeroDivisionError|IndexError)\b/i.test(q))return diag;
    }
    let prompt=q.toLowerCase(),lang=prompt.match(/\b(?:javascript|js|py|python)\b/g);
    if(lang?.length===1&&/^(?:(?:now |and |what about |do it |show it |the same )?(?:in )?)(?:javascript|js|py|python)(?: instead)?[.!?]*$/.test(prompt)&&turns.length){
      prompt=turns.at(-1).toLowerCase();
    }
    if(lang?.length!==1||!/\b(?:write|make|create|implement|function|program|code|generate)\b/.test(prompt)||
       /\b(?:without|don't|do not|never|instead of|except|only|streaming|weighted|exponential|pandas|numpy|case insensitive|exclusive|open intervals|in place|in-place|async|generator|recursive|named|called|typescript|regex)\b/.test(prompt))return;
    const matches=recipes.filter(r=>r.topic.test(prompt));
    if(matches.length!==1)return;
    const r=matches[0],python=lang[0].startsWith('py'),code=python?r.py:r.js;
    return {mode:'Code example · local template',snippet:code,language:python?'python':'javascript',text:r.explanation+'\n\n```'+(python?'python':'javascript')+'\n'+code+'\n```\n\nChecks to run\n'+r.check,explanation:r.explanation,check:r.check};
  }
  return Object.freeze({diagnose,numbers,answer});
})();
