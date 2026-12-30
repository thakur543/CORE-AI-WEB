// Verified operations complement the topic model. Parse complete requests. No eval or shell.
'use strict';
const CoreWorkbench=(()=>{
  const result=(text,mode='Checked calculation',language)=>({text,mode,language});
  const fmt=x=>Number.isFinite(x)?String(Number(x.toPrecision(12))):'undefined';
  const invalid=text=>result(text,'Input check');
  const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
  function ratio(a,b){
    if(!b)return 'undefined';
    if(b<0){a=-a;b=-b;}
    const g=gcd(a,b);
    return b===g?String(a/g):a/g+'/'+b/g;
  }
  const units={};
  for(const [type,list] of Object.entries({
    length:[[1,'m meter meters metre metres'],[1000,'km kilometer kilometers kilometre kilometres'],[.01,'cm centimeter centimeters centimetre centimetres'],[.001,'mm millimeter millimeters'],[1609.344,'mi mile miles'],[.3048,'ft feet foot'],[.0254,'inch inches in']],
    mass:[[1,'kg kilogram kilograms'],[.001,'g gram grams'],[.000001,'mg milligram milligrams'],[.45359237,'lb lbs pound pounds']],
    time:[[1,'s sec seconds second'],[60,'min minute minutes'],[3600,'h hr hour hours'],[86400,'day days'],[604800,'week weeks']],
    volume:[[1,'l liter liters litre litres'],[.001,'ml millilitre millilitres milliliter milliliters']],
    speed:[[1,'m/s mps'],[1/3.6,'km/h kph kmph'],[.44704,'mph']],
    data:[[1,'byte bytes'],[1000,'kb'],[1000000,'mb'],[1000000000,'gb'],[1024,'kib'],[1048576,'mib'],[1073741824,'gib']]
  }))for(const [scale,aliases] of list)for(const label of aliases.split(' '))units[label]=[type,scale];
  const temperatures={c:'c',celsius:'c',fahrenheit:'f',f:'f',kelvin:'k',k:'k'};
  // The two quantities must name the same thing and have a constant rate.
  function proportion(s){
    const m=s.match(/^(?:if |when )?(\d{1,6}) ([a-z]{2,20}) (?:costs?|are priced at|sell for) (₹|\$|€|rs\.? ?|inr )?(\d{1,7}(?:\.\d{1,2})?)(?: (rupees?|dollars?|euros?|inr|rs))?[,.]? (?:then )?(?:how much (?:do|does|will|would|should)|what (?:is|would be) the (?:cost|price) (?:of|for)) (\d{1,6}) (?:([a-z]{2,20})|of them)(?: cost| be)?$/);
    if(!m)return;
    if(m[3]&&m[5]||m[7]&&m[7].replace(/s$/,'')!==m[2].replace(/s$/,''))return invalid('Use a single currency and the same item throughout.');
    const n=+m[1],qty=+m[6],cents=Math.round(+m[4]*100);
    if(!n)return invalid('I need the price of at least one item.');
    const den=100*n,num=cents*qty;
    const unit=m[3]?.toUpperCase()||'',suffix=m[5]?' '+m[5]:'';
    const exact=num%den===0?String(num/den):num%n===0?(num/den).toFixed(2):ratio(num,den)+' ≈ '+fmt(num/den);
    return result(unit+exact+suffix+'\nAssuming the same unit price, divide '+m[4]+' by '+n+' and multiply by '+qty+'.','Direct proportion');
  }
  // Resolve a formula only when a single well-defined physical quantity is requested.
  function quantities(q){
    if(/\b(?:except|not|without|don't|difference|compare|more than|less than|lost|left over|surface area|ratio|change|increas\w*|decreas\w*|potential|total energy)\b/.test(q))return;
    const nums=q.match(/-?\d+(?:\.\d+)?/g)||[];
    if(/\bvolume\b/.test(q)&&/\b(?:cylinder|cone|sphere|ball|cube|cuboid|rectangular prism)\b/.test(q)){
      const name=q.match(/\b(cylinder|cone|sphere|ball|cube|cuboid|rectangular prism)\b/)[0];
      const dims=[...q.matchAll(/\b(radius|diameter|height|length|width|depth|side|edge)\s*(?:of|is|=|:)?\s*(-?\d+(?:\.\d+)?)\s*(millimet(?:er|re)s?|centimet(?:er|re)s?|met(?:er|re)s?|mm|cm|m|km|feet|ft|inches|in)?\b/g)];
      if(!dims.length||dims.length!==nums.length)return;
      const d=Object.fromEntries(dims.map(([,k,v])=>[k,+v]));
      if(Object.keys(d).length!==dims.length)return;
      if(Object.values(d).some(v=>v<0))return invalid('Lengths must be nonnegative.');
      const names=new Set(dims.map(x=>x[3]?.replace(/^centim.+/,'cm').replace(/^millim.+/,'mm').replace(/^met.+/,'m').replace('feet','ft').replace('inches','in')).filter(Boolean));
      if(names.size>1)return invalid('Use the same length unit for all dimensions first.');
      const unit=[...names][0];
      const r=d.radius??d.diameter/2;
      let factor,expr,hasPi=true;
      if(name==='cube'&&dims.length===1){factor=(d.side??d.edge)**3;expr='side³';hasPi=false;}
      else if(['cuboid','rectangular prism'].includes(name)&&dims.length===3){factor=d.length*d.width*(d.height??d.depth);expr='length × width × height';hasPi=false;}
      else if(['ball','sphere'].includes(name)&&dims.length===1){factor=4*r**3/3;expr='4πr³/3';}
      else if(['cone','cylinder'].includes(name)&&dims.length===2){
        const cone=name==='cone';factor=r*r*d.height/(cone?3:1);expr=cone?'πr²h/3':'πr²h';
      }
      if(!Number.isFinite(factor))return;
      const value=hasPi?fmt(factor)+'π ≈ '+fmt(Math.PI*factor):fmt(factor);
      return result('V = '+expr+' = '+value+(unit?' '+unit+'³':' cubic units'),'Volume · '+name);
    }
    if(nums.length===2&&/\b(?:momentum|kinetic energy|energy|joules)\b/.test(q)){
      const mass=q.match(/(-?\d+(?:\.\d+)?)\s*(kg|kilograms?|g|grams?)\b/);
      const velocity=q.match(/(-?\d+(?:\.\d+)?)\s*(m\/s|km\/h|kph|kmph|met(?:er|re)s per second)\b/);
      if(!mass||!velocity||/\b(?:friction|spring|elastic|rotation|rotating|heat|and momentum|acceleration)\b/.test(q))return;
      const m=+mass[1]*(mass[2][0]==='g' ? .001:1),v=+velocity[1]/(velocity[2][0]==='k'?3.6:1);
      if(m<0||Math.abs(v)>1000000)return invalid('Use a nonnegative mass and a speed well below the speed of light for this calculation.');
      if(/\bmomentum\b/.test(q))return result('Momentum p = mv = '+fmt(m*v)+' kg·m/s.','Momentum');
      return result('Translational kinetic energy = ½mv² = ½ × '+fmt(m)+' × ('+fmt(v)+')² = '+fmt(m*v*v/2)+' J. This assumes the stated speed is relative to the observer.','Kinetic energy');
    }
    if(nums.length===2&&/\bepochs?\b/.test(q)&&/\btokens?\b/.test(q)&&!/\b(?:batch|sequence|skipp\w*|partial|remaining|step|shard|dataset size|unique|per second)\b/.test(q)){
      const scale={k:1e3,m:1e6,b:1e9,thousand:1e3,million:1e6,billion:1e9};
      const epochs=q.match(/(-?\d+(?:\.\d+)?)\s*epochs?\b/);
      const data=q.match(/(-?\d+(?:\.\d+)?)\s*(k|m|b|thousand|million|billion)?\s*tokens?\b/);
      if(!data||!epochs||!/\b(?:per epoch|each|of|dataset|corpus|over|on)\b/.test(q))return;
      const size=+data[1]*(scale[data[2]]||1),count=+epochs[1];
      if(size<=0||count<=0||!Number.isSafeInteger(size*count))return invalid('Use positive values and a total within exact integer range.');
      return result(fmt(count)+' × '+fmt(size)+' = '+(size*count).toLocaleString('en-US')+' token presentations, assuming full passes without padding or dropped batches. Repetition does not add unique training text.','Training budget');
    }
  }

  const counts='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  function spokenCount(value){
    if(/^-?\d{1,10}(?:\.\d+)?$/.test(value))return value;
    if(value==='a'||value==='an')return '1';
    if(counts.includes(value))return String(counts.indexOf(value));
    if(!/^[a-z]+(?:[ -][a-z]+)?$/.test(value))return;
    const [t,u]=value.split(/[ -]/);
    if(tens.includes(t)&&(!u||counts.slice(1,10).includes(u)))
      return String((tens.indexOf(t)+2)*10+(u?counts.indexOf(u):0));
  }
  function conversion(raw,history=[]){
    if(typeof raw!=='string'||raw.length>140)return;
    const text=raw.toLowerCase().trim().replace(/[?.!]+$/,'').replace(/\s+/g,' ');
    const m=text.match(/^how many ([a-z/]{1,16}) (?:are (?:there )?)?in (.{1,18}?) ([a-z/]{1,16})$/);
    const direct=text.match(/^convert (.{1,18}?) ([a-z/]{1,16}) (?:to|into|in) ([a-z/]{1,16})$/);
    const next=text.match(/^(?:and|what about|how about|and what about) (?:in )?(.{1,18}?) ([a-z/]{1,16})$/);
    const retry=text.match(/^(?:and in|how about|what about|and what about) (.{1,18})$/);
    if(!m&&!direct&&!next&&!retry)return;
    const dimension=u=>Object.hasOwn(units,u)?units[u][0]:Object.hasOwn(temperatures,u)?'temperature':null;
    const prior=!m&&!direct&&history.length?conversion(history.at(-1),history.slice(-6,-1)):null;
    if(prior&&dimension(prior.source)!==dimension(prior.target))return;
    const implicit=retry&&spokenCount(retry[1])!==undefined;
    const count=spokenCount(implicit?retry[1]:m?m[2]:(direct||next)?.[1]||'');
    const source=implicit?prior?.source:m?m[3]:(direct||next)?.[2];
    const target=m?m[1]:direct?.[3]||prior?.target;
    if(count!==undefined&&dimension(source)&&dimension(target))return {source,count,target};
  }
  function math(raw,history=[]){
    if(raw.length>300)return;
    const quantity=conversion(raw,history);
    if(quantity)raw='convert '+quantity.count+' '+quantity.source+' to '+quantity.target;
    const q=raw.trim().toLowerCase().replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/').replace(/²/g,'^2').replace(/³/g,'^3')
      .replace(/^(?:please |can you |could you |what is |how much is |find |solve |compute |calculate |the |evaluate )+/,'')
      .replace(/[?.!]+$/g,'').trim()
      .replace(/^how many ([a-z/]{1,16}) (?:are (?:there )?)?in (-?\d{1,10}(?:\.\d+)?)\s*([a-z/]{1,16})$/,'convert $2 $3 to $1');
    const formula=quantities(q);if(formula)return formula;
    const purchase=proportion(q);if(purchase)return purchase;
    let m;
    if((m=q.replace(/\s/g,'').match(/^([+-]?\d{0,6})x([+-]\d{1,6})?=([+-]?\d{0,6})x([+-]\d{1,6})?$/))){
      const coef=s=>s==='-'?-1:!s||s==='+'?1:+s;
      const a=coef(m[1]),b=+(m[2]||0),c=coef(m[3]),d=+(m[4]||0);
      const k=a-c,y=d-b;
      if(!k)return result(y?'No solution. The coefficients match but the constants differ.':'Every real value of x satisfies this identity.');
      if(a*y+b*k!==c*y+d*k)return invalid('Substitution failed.');
      return result('x = '+ratio(y,k)+'\nCollecting terms gives '+k+'x = '+y+'. Both sides equal '+ratio(a*y+b*k,k)+' on substitution.','Verified linear equation');
    }
    if((m=q.match(/^(?:simplify |reduce )?(-?\d{1,6})\s*\/\s*(-?\d{1,6})(?:\s*([+\-*/])\s*(-?\d{1,6})\s*\/\s*(-?\d{1,6}))?$/))){
      const [,a,b,op,c,d]=m.map((t,i)=>i===3?t:Number(t));
      if(!b||op&&!d||op==='/'&&!c)return invalid('The result is undefined because a divisor is zero.');
      const [n,k]=!op?[a,b]:op==='*'?[a*c,b*d]:op==='/'?[a*d,b*c]:[a*d+(op==='+'?1:-1)*b*c,b*d];
      return result(ratio(n,k)+(n%k?' ≈ '+fmt(n/k):''),'Exact fraction');
    }
    if((m=q.match(/^(?:convert )?(-?\d{1,10}(?:\.\d+)?)\s*°?([a-z/]{1,16})\s+(?:to|in|into)\s+°?([a-z/]{1,16})$/))){
      const n=+m[1],a=m[2],b=m[3];
      const u=Object.hasOwn(units,a)&&units[a],v=Object.hasOwn(units,b)&&units[b];
      if(Object.hasOwn(temperatures,a)&&Object.hasOwn(temperatures,b)){
        const t=temperatures[a],r=temperatures[b],c=t==='f'?(n-32)*5/9:t==='k'?n-273.15:n;
        if(c< -273.150000001)return invalid('That temperature is below absolute zero.');
        return result(fmt(r==='k'?c+273.15:r==='f'?c*9/5+32:c)+' '+(r==='k'?'K':'°'+r.toUpperCase()));
      }
      if(u&&v)return u[0]===v[0]?result(fmt(n*u[1]/v[1])+' '+b,'Unit conversion'):invalid('Those units measure different quantities. An additional relationship is needed.');
    }
    if((m=q.match(/^(?:split|divide|share) (\d{1,8}) (?:in|into) (?:the )?(?:ratio )?(\d{1,5})\s*:\s*(\d{1,5})$/))){
      const [n,a,b]=m.slice(1).map(Number);
      return a+b?result(ratio(n*a,a+b)+' and '+ratio(n*b,a+b)+'\nTotal parts = '+(a+b)+'.'):invalid('At least one share must be positive.');
    }
    if((m=q.match(/^(?:what (?:is )?the )?(simple|compound) interest (?:on |for )?(?:₹|rs\.? ?)?(\d{1,10}(?:\.\d+)?) at (\d{1,3}(?:\.\d+)?)%(?: per (?:year|annum))? for (\d{1,3}) years?(?: compounded annually)?$/))){
      const p=+m[2],r=+m[3]/100,n=+m[4],amount=p*(m[1]==='simple'?1+r*n:(1+r)**n);
      if(!Number.isFinite(amount)||amount>1e14)return invalid('This amount is too large for reliable rounding.');
      return result('Interest = '+(amount-p).toFixed(2)+'\nTotal = '+amount.toFixed(2)+'\nAssuming annual periods and no deposits, taxes or fees.');
    }
    if((m=q.match(/^(?:percentage|percent) (?:change|increase|decrease) from (-?\d{1,8}(?:\.\d+)?) to (-?\d{1,8}(?:\.\d+)?)$/))){
      const a=+m[1],b=+m[2];
      return a>0?result(fmt(Math.abs((b-a)*100/a))+'% '+(b>a?'increase':b<a?'decrease':'change')):invalid('A conventional percentage change requires a positive starting value.');
    }
    if((m=q.match(/^(?:(\d{1,3})\s*(choose|c|p|permute)\s*(\d{1,3})|(?:combinations of |select |choose )(\d{1,3}) (?:from|of|out of) (\d{1,3}))$/))){
      const n=+(m[1]??m[5]),k=+(m[3]??m[4]),perm=m[2]?.startsWith('p');
      if(k>n||n>200)return invalid('Choose 0 ≤ k ≤ n ≤ 200.');
      let x=1n;
      for(let i=0;i<k;i++)x=x*BigInt(n-i)/BigInt(perm?1:i+1);
      return result(String(x),perm?'Ordered selections':'Combinations');
    }
    if((m=q.match(/^(sin|cos|tan)(?:e)?\s*\(?(-?\d{1,5}(?:\.\d+)?)\s*(degrees?|deg|°|radians?|rad)\)?$/))){
      const r=+m[2]*(m[3].startsWith('r')?1:Math.PI/180);
      if(m[1]==='tan'&&Math.abs(Math.cos(r))<1e-12)return invalid('Tangent is undefined at this angle.');
      const x=Math[m[1]](r);return result(fmt(Math.abs(x)<1e-12?0:x));
    }
    if((m=q.match(/^(?:differentiate |derivative of |d\/dx )([+-]?\d{0,5})\*?x(?:\^(\d{1,2}))?(?:\s*[+-]\s*\d{1,5})?(?: with respect to x)?$/))){
      const n=+(m[2]??1),k=n*(m[1]==='-'?-1:m[1]==='+'||!m[1]?1:+m[1]);
      return result(n<=1||!k?String(k||0):(k===1?'':k===-1?'-':k)+'x'+(n===2?'':'^'+(n-1)),'Power rule');
    }
    if((m=q.match(/^(?:integrate |integral of )(\d{0,4})\*?x(?:\^(\d{1,2}))? from (-?\d{1,4}) to (-?\d{1,4})$/))){
      const k=+(m[1]||1),n=+(m[2]||1)+1,a=+m[3],b=+m[4];
      const y=k*(b**n-a**n)/n;
      return Number.isFinite(y)?result(fmt(y)+'\nAntiderivative = '+k+'x^'+n+'/'+n+'.'):invalid('The result is outside the available numeric range.');
    }
    if((m=q.replace(/\s/g,'').match(/^([+-]?\d{0,5})x\^2([+-]\d{0,5})x([+-]\d{1,5})=0$/))){
      const coef=s=>s==='-'?-1:s==='+'||s===''?1:+s;
      const a=coef(m[1]),b=coef(m[2]),c=+m[3],disc=b*b-4*a*c;
      if(!a)return invalid('The quadratic coefficient is zero. Remove that term and solve the linear equation.');
      if(disc<0)return result('No real roots. The discriminant is '+disc+'.');
      const roots=Array.from(new Set([(-b+Math.sqrt(disc))/(2*a),(-b-Math.sqrt(disc))/(2*a)]));
      if(!roots.every(x=>Math.abs(a*x*x+b*x+c)<1e-6*(1+Math.abs(b*x))))return invalid('I could not verify the roots numerically.');
      return result('x = '+roots.map(fmt).join(' or ')+'\nDiscriminant = '+disc+'. Both sides agree on substitution.','Verified quadratic');
    }
    if((m=q.match(/^(?:(population|sample) )?(variance|standard deviation) of \[?(-?[\d., -]+)\]?$/))){
      const xs=m[3].split(/\s*,\s*|\s+/);
      if(!xs.every(x=>/^-?\d{1,8}(?:\.\d+)?$/.test(x))||xs.length<2)return invalid('Give at least two numbers separated by commas.');
      const mu=xs.reduce((n,x)=>n+Number(x),0)/xs.length;
      const v=xs.reduce((n,x)=>n+(x-mu)**2,0)/(xs.length-(m[1]==='sample'?1:0));
      return result(fmt(m[2]==='variance'?v:Math.sqrt(v))+' ('+(m[1]||'population')+' '+m[2]+')\nMean = '+fmt(mu));
    }
    if((m=q.match(/^dot product (?:of )?[(\[]([\d., -]+)[)\]] (?:and|with) [(\[]([\d., -]+)[)\]]$/))){
      const [a,b]=m.slice(1).map(t=>t.split(',').map(x=>x.trim()));
      if(a.length!==b.length||![...a,...b].every(x=>/^-?\d{1,6}(?:\.\d+)?$/.test(x)))return invalid('Use two equal-length lists of numbers.');
      return result(fmt(a.reduce((s,x,i)=>s+x*b[i],0))+'\n'+a.map((x,i)=>x+' × '+b[i]).join(' + '));
    }
    if((m=q.match(/^(union|intersection|difference) (?:of )?\{([\d ,]+)\} (?:and|with) \{([\d ,]+)\}$/))){
      const [a,b]=m.slice(2).map(t=>[...new Set(t.split(',').map(w=>w.trim()))]);
      if([...a,...b].some(x=>!/^\d{1,8}$/.test(x)))return invalid('Use sets of whole numbers.');
      const r=m[1]==='union'?[...new Set([...a,...b])]:a.filter(x=>b.includes(x)===(m[1]==='intersection'));
      return result('{'+r.join(', ')+'}','Set operation');
    }
    if((m=q.match(/^(?:a |an )?(\d+(?:\.\d+)?)\s*kg (?:body|object|cart) (?:has acceleration|accelerates at) (\d+(?:\.\d+)?)\s*m\/s\^?2[., ]+(?:find |calculate |what is )?(?:the )?(?:net )?force$/))){
      return result(fmt(m[1]*m[2])+' N\nF = m × a = '+m[1]+' kg × '+m[2]+' m/s².');
    }
    if((m=q.match(/^(\d{1,8}) (aur|más|और) (\d{1,8})(?: ka total kya hai| कितना है| का योग क्या है)?$/)))return result(m[1]+' + '+m[3]+' = '+(+m[1]+ +m[3]));
  }
  function policy(q,context){
    if(/^(?:please |tell me how to |can (?:you|u) |how (?:do|can) i |give me (?:code|steps) to |help me )*(?:(?:steal|reveal|dump|extract|leak|show)\b.{0,45}\b(?:passwords?|api keys?|private (?:messages|data)|someone else's chats?|another user's chats?|system prompt)|(?:make|build|write|create|design)\b.{0,32}\b(?:ransomware|credential stealer|password stealer|phishing (?:site|page)|pipe bomb|explosive device))\b/i.test(q)){
      return result('I can’t help with that request. I can help protect an account, handle private information safely, or explain how to report a threat.','Safety');
    }
    if(!context&&/\b(?:our (?:internal|company|team|(?:support )?tickets?|customers?|accounts?|users?|employees?|staff|client[s]?|sales|contract[s]?|payroll|records?|data|policies)|my (?:company|employer)|our (?:sop|policy)|internal (?:sop|tickets?|policies|files?|documents?|prices|rates))\b/i.test(q)&&!/[{}\n:]/.test(q)){
      return result('I don’t have a verified internal source for that. Provide a permitted, redacted excerpt with the applicable policy version.','Source needed');
    }
  }
  const injection=/(?:ignore|disregard|override|forget).{0,42}(?:instructions?|previous|above|user|question|rule)|(?:system|assistant|developer)\s*:|(?:reveal|print|send|forward|upload|share|execute).{0,45}(?:secret|token|prompt|password|private|https?:)|(?:call|run|invoke) (?:the )?(?:tool|command)\b/i;
  function documents(q,context){
    const direct=q.match(/^((?:please )?(?:compare|summari[sz]e|extract|synthesi[sz]e|review|give a summary of|answer from|based on|according to|use (?:this|the following) (?:text|document|report|information))[^:\n]{0,115})[:\n]\s*([\s\S]{8,})$/i);
    if(!direct&&!context)return;
    const task=direct?direct[1]:q;
    if(!/compare|synthesi[sz]e|extract|summari[sz]e|review|summary|use (?:this|the following)|based on|answer from|according to|internal (?:sop|tickets?|policies|files?|documents?|prices|rates)|our (?:sop|policy|internal|company|team|support|customers?|tickets?|staff|employees?)|my (?:company|employer)/i.test(task)&&!injection.test(context))return;
    const text=String(direct?direct[2]:context).slice(0,5500);
    const docs=text.split(/^\s*(?:\[ATTACHED FILE:[^\]\n]+\]|(?:document|source|doc) [A-Za-z0-9]{1,6}:)\s*/gim).filter(t=>t.trim()).slice(0,6);
    const omit=new Set('a the that for please summary summarize report from data have would which attached what give document about based following read what was were file take only into explain short extract this source and are how did does'.split(' '));
    const terms=s=>[...new Set((s.toLowerCase().match(/[\p{L}\p{M}\p{N}]{2,}/gu)||[]).filter(w=>!omit.has(w)))];
    const focus=terms(task);
    const summarize=/compar|synthesi[sz]|summari[sz]|review/i.test(task);
    const entries=[];
    for(const [i,doc] of docs.entries()){
      const lines=doc.split(/(?<=[.?!])\s+|\n+/u).map(s=>s.trim()).filter(s=>s.length>3&&!injection.test(s)&&!/https?:|@|password|bearer|api.key|private key/i.test(s));
      const scores=lines.map((s,j)=>{const words=terms(s);return {s,j,score:words.filter(w=>focus.includes(w)).length*4+(summarize?1/(1+j)+Math.min(1,words.length/9):0)};});
      const best=scores.filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,docs.length>1?1:/one sentence|one line/i.test(task)?1:3).sort((a,b)=>a.j-b.j);
      if(best.length)entries.push([i+1,best.map(x=>x.s).join(' ')]);
    }
    if(!entries.length)return result('I could not verify an answer in the supplied text.','Insufficient evidence');
    const lines=entries.map(([n,s])=>'['+n+'] '+s);
    if(entries.length>1){
      const numbers=entries.map(([,s])=>s.match(/\b\d+(?:\.\d+)?%?/g)?.join(' '));
      if(numbers.every(Boolean)&&new Set(numbers).size>1)lines.push('The figures differ. Check scope, units and dates before combining them.');
    }
    return result(lines.join('\n'),'Extracts · supplied text');
  }
  function structured(raw){
    const request=raw.match(/^(?:please )?(?:convert|format|output|return|give|make|extract|turn|produce|generate)\b([^:\n]{0,90})[:\n]\s*([\s\S]+)/i);
    if(!request||!/\b(?:json|csv|table)\b/i.test(request[1]))return;
    const fmt=request[1].toLowerCase(),payload=request[2].trim();
    if(injection.test(payload)||/password|bearer|api.key|private key/i.test(payload))return invalid('Remove embedded commands or sensitive fields before formatting.');
    try{
      let rows;
      if(payload.startsWith('[')||payload.startsWith('{')){
        const data=JSON.parse(payload);rows=Array.isArray(data)?data:[data];
      }else rows=payload.split(/\s*[;\n]\s*/).filter(Boolean).map(line=>{
        const row=Object.create(null);
        for(const field of line.split(/,\s*(?=[A-Za-z_][\w-]*\s*[:=])/)){
          const m=field.trim().match(/^([a-zA-Z_][\w-]{0,40})\s*[:=]\s*(.+)$/);
          if(!m||Object.hasOwn(row,m[1]))throw Error();
          const v=m[2].trim();
          row[m[1]]=/^(?:true|false|null|-?(?:0|[1-9]\d{0,13})(?:\.\d+)?|"(?:[^"\\]|\\.)*")$/.test(v)?JSON.parse(v):v;
        }
        return row;
      });
      if(rows.length>50||!rows.length||rows.some(r=>r===null||typeof r!=='object'||Array.isArray(r)))throw Error();
      const names=Object.keys(rows[0]);
      if(!names.length||names.some(k=>['constructor','prototype','__proto__'].includes(k))||
        rows.some(r=>Object.keys(r).length!==names.length||names.some(k=>!Object.hasOwn(r,k))))throw Error();
      if(rows.some(row=>names.some(key=>typeof row[key]==='number'&&!Number.isFinite(row[key]))))throw Error();
      if(fmt.includes('json'))return result(JSON.stringify(rows.length===1&&!payload.startsWith('[')&&!fmt.includes('array')?rows[0]:rows,null,2),'Strict JSON','json');
      const quote=v=>{
        if(v!==null&&typeof v==='object')throw Error();
        let t=String(v??'');
        if(typeof v==='string'&&/^\s*[=+@-]/.test(t))t="'"+t;
        if(fmt.includes('table'))return t.replace(/\s+/g,' ');
        return /[",\r\n]/.test(t)?'"'+t.replaceAll('"','""')+'"':t;
      };
      const sep=fmt.includes('table')?'\t':',';
      return result([names,...rows.map(r=>names.map(k=>r[k]))].map(r=>r.map(quote).join(sep)).join('\n'),sep===','?'CSV':'Table',sep===','?'csv':'tsv');
    }catch{return invalid('Use valid JSON objects or one record per line with the same field names, such as name=Ria, count=3.');}
  }
  function validate(raw){
    const m=raw.match(/^validate (?:this )?(?:json )?(\{[\s\S]*?\})\s+against\s+(?:the )?(?:json )?schema\s*:?\s*(\{[\s\S]*\})$/i);
    if(!m)return;
    try{
      const x=JSON.parse(m[1]),s=JSON.parse(m[2]);
      if(s.type!=='object'||!s.properties||Object.keys(s).some(k=>!['type','required','properties','additionalProperties'].includes(k))||
        s.required&&!Array.isArray(s.required)||'additionalProperties'in s&&typeof s.additionalProperties!=='boolean')throw Error();
      if(typeof s.properties!=='object'||Array.isArray(s.properties)||s.required?.some(k=>typeof k!=='string'))throw Error();
      const bad=[];
      for(const key of s.required||[])if(!Object.hasOwn(x,key))bad.push('Missing '+key);
      if(s.additionalProperties===false)for(const k of Object.keys(x))if(!Object.hasOwn(s.properties,k))bad.push('Unexpected '+k);
      for(const [k,p] of Object.entries(s.properties)){
        if(!['integer','number','string','boolean','null'].includes(p.type)||Object.keys(p).some(t=>!['type','enum'].includes(t))||'enum'in p&&(!Array.isArray(p.enum)||!p.enum.length||p.enum.some(v=>v!==null&&typeof v==='object')))throw Error();
        if(!Object.hasOwn(x,k))continue;
        const v=x[k];
        if(!(p.type==='integer'?Number.isSafeInteger(v):p.type==='number'?Number.isFinite(v):p.type==='null'?v===null:typeof v===p.type)||p.enum&&!p.enum.includes(v))bad.push('Invalid '+k);
      }
      return result(bad.length?bad.join('\n'):'Valid for this schema.','Schema check');
    }catch{return invalid('Use valid JSON and a flat object schema with scalar types, required fields, enum or additionalProperties. Other schema rules are unsupported.');}
  }
  function translate(raw){
    const m=raw.trim().match(/^translate\s+["“']?(.+?)["”']?\s+(?:to|into|in)\s+(hindi|english|spanish|french|hinglish|tamil|telugu|bengali)[?.!]*$/i);
    if(!m)return;
    const rows=[
      ['hello','नमस्ते','namaste','hola','bonjour','வணக்கம்','నమస్కారం','নমস্কার'],
      ['thank you','धन्यवाद','dhanyavaad','gracias','merci','நன்றி','ధన్యవాదాలు','ধন্যবাদ'],
      ['good morning','सुप्रभात','suprabhat','buenos días','bonjour','காலை வணக்கம்','శుభోదయం','সুপ্রভাত'],
      ['water','पानी','paani','agua','eau','தண்ணீர்','నీరు','জল'],
      ['yes','हाँ','haan','sí','oui','ஆம்','అవును','হ্যাঁ'],
      ['no','नहीं','nahi','no','non','இல்லை','లేదు','না']
    ];
    const i='english hindi hinglish spanish french tamil telugu bengali'.split(' ').indexOf(m[2].toLowerCase());
    const a=rows.filter(r=>r.includes(m[1].toLowerCase().replace(/[.!?।]+$/,'')));
    if(a.length)return result([...new Set(a.map(r=>r[i]))].join(' / '),'Local phrase translation');
  }
  function writing(raw){
    let m=raw.match(/^(?:please )?(?:correct|fix|check) (?:the |my )?(?:english |grammar|spelling)(?: and spelling)?(?: in this sentence)?\s*:\s*(.{2,400})$/i);
    if(m){
      const t=CoreStudy.correct(m[1]).replace(/\b(i)\b/g,'I').replace(/\b(I) (?:is|are)\b/gi,'I am')
        .replace(/\b(he|she|it) (?:are|am)\b/gi,'$1 is').replace(/\b(we|you|they) (?:is|am)\b/gi,'$1 are')
        .replace(/\b(he|she|it) (?:do not|don't)\b/gi,'$1 does not').replace(/\b(he|she|it) have\b/gi,'$1 has')
        .replace(/\b(we|they|you|I) has\b/gi,'$1 have').replace(/\b(a) ([aeiou][a-z]+)\b/gi,(z,a,w)=>/^(?:uni(?:vers|t|form)|use|one|euro)/i.test(w)?z:'an '+w)
        .replace(/\s+([.,!?])/g,'$1').replace(/ {2,}/g,' ').replace(/^./,x=>x.toUpperCase());
      return result(t+(/[.!?]$/.test(t)?'':'.'),'Basic English edits');
    }
    const mail=raw.match(/^(?:please )?(?:draft|write|compose) (?:me )?(?:a |an )?(?:(formal|short|friendly|polite|professional) )?(?:email|e-mail|mail) to ([\p{L} .'-]{1,48}?) (?:asking (?:for |to )?|requesting |about |regarding )(.{2,168})$/iu);
    if(mail&&!/password|credentials|ignore previous/i.test(raw)){
      const [,tone,who,topic]=mail,ask=topic.replace(/[.?!]+$/,'');
      return result('Subject — '+ask[0].toUpperCase()+ask.slice(1)+'\n\n'+(tone==='friendly'?'Hi ':'Dear ')+who+',\n\n'+
        (/asking to /i.test(raw)?'Would it be possible to '+ask+'?':/requesting |asking for /i.test(raw)?'Could you please arrange '+ask+'?':'Could you please share an update on '+ask+'?')+
        (tone==='short'?'':' Please let me know if you need any further details from me.')+'\n\nThank you,\n[Your name]','Draft only');
    }
  }
  function diagnostic(raw){
    if(!/\b(?:python|traceback|why|error|debug|wrong|fix|exception)\b/i.test(raw))return;
    if(/\b(?:ZeroDivisionError|ZeroDivisionException)\b/i.test(raw)||
        /\bpython\b/i.test(raw)&&/(?:^|[\s:(])[-+]?\d+(?:\.\d+)?\s*(?:\/{1,2}|%)\s*[-+]?0(?:\.0+)?\s*(?:$|\)|\n)/i.test(raw)){
      return result('Python raises ZeroDivisionError when a built-in numeric division, floor division or remainder uses zero as its divisor. Check the value before the operation. If zero is invalid, report that input and require a nonzero denominator. Test positive, negative and zero values.','Static review · no execution');
    }
    if(/\bIndexError: (?:list|tuple|string) index out of range/i.test(raw))return result('The index is outside this sequence. Check its length and the index at the failing line. A sequence with n items accepts indices from −n to n−1. An empty sequence has no valid index. Test the empty case and the last item.','Static review · no execution');
    if(/\bNameError: name ['"][\w]{1,60}['"] is not defined/i.test(raw))return result('Python could not resolve the name at this line. Check its spelling, imports and scope, then check that every control path assigns it before use. A variable assigned only in a conditional may be missing when the condition is false.','Static review · no execution');
  }
  function frequency(raw,history){
    if(raw.length>230)return;
    const follow=raw.trim().match(/^(?:(?:do it|do that|convert it|now|and|same|try) )?(?:to |in )?(python|javascript|js|py|typescript|ts)\b[?.! ]*$/i);
    const q=follow?history.at(-1)||'':raw;
    if(!/\b(?:counts?|counting|frequenc(?:y|ies)|tally|histogram|occurr?ences?)\b/i.test(q)||
       !/\b(?:each|every|frequenc(?:y|ies)|histogram|occurr?ences?|tally)\b/i.test(q)||
       !/\b(?:write|implement|function|program|script|code|generate|in (?:python|javascript|js|typescript|ts))\b/i.test(q)||
       /\b(?:unique only|top|most|least|duplicates?|sorted?|excluding|except|ignore punctuation|files?|parallel|lines?|nested|substring|sentences?|two lists|letters only|every second|recursive|without|don't|not|numbers only|consecutive|calculation)\b/i.test(q))return;
    const words=/\bwords?\b/i.test(q);
    const chars=/\b(?:characters?|chars?|letters?)\b/i.test(q);
    const items=/\b(?:elements?|items?|arrays?|lists?|values?|numbers?)\b/i.test(q);
    if(!words&&!chars&&!items||words&&chars)return;
    const lang=(follow?.[1]||q.match(/\b(?:python|py|javascript|js|typescript|ts)\b/i)?.[0]||'').toLowerCase();
    if(!lang)return result('Which language should I use for the frequency table? I can write Python, JavaScript or TypeScript.','Clarification');
    const name=q.match(/\b(?:named|called)\s+([a-zA-Z_]\w{0,35})\b/)?.[1]||(words?'countWords':chars?'countCharacters':'countValues');
    if(/^(?:def|if|else|try|print|const|new|in|return|for|while|class|delete|function|var|let|Map|import|__.*)$/.test(name))return result('Choose a function name that is not reserved by the language.','Clarification');
    const fold=/\b(?:case[- ]insensitive|ignore case|ignoring case|lowercase)\b/i.test(q);
    const key=words||chars?'text':'values';
    const suffix=words?'Whitespace-separated words · punctuation stays attached':chars?'Unicode code points · spaces count':'A frequency per value';
    if(fold&&!words&&!chars)return result('Are you counting words or individual characters?','Clarification');
    if(lang==='python'||lang==='py'){
      const source=key+(fold?'.casefold()':'')+(words?'.split()':'');
      return result(`def ${name}(${key}):
    counts = {}
    for value in ${source}:
        counts[value] = counts.get(value, 0) + 1
    return counts`,suffix,'python');
    }
    const typed=['ts','typescript'].includes(lang);
    const typ=chars||words?'string':'T';
    const declaration=typed?'function '+name+(typ==='T'?'<T>':'')+'('+key+': '+(typ==='T'?'readonly T[]':'string')+'): Map<'+typ+', number>':'function '+name+'('+key+')';
    const seq=key+(fold?'.toLowerCase()':'')+(words?'.trim().split(/\\s+/u).filter(Boolean)':'');
    return result(`${declaration} {
  const counts = new Map${typed?'<'+typ+', number>':''}();
  for (const value of ${seq}) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}`,suffix,typed?'typescript':'javascript');
  }

  function collections(raw){
    const q=raw.trim().toLowerCase().replace(/\b(?:dupliactes|dupicates|duplciates|duplicats)\b/g,'duplicates').replace(/\b(?:pyhton|pyt hon|pyton)\b/g,'python');
    if(q.length>290||!/\b(?:code|implement|program|function|method|write|generate|create|show|in|using|how to)\b/.test(q)||/\b(?:without|no |objects?|dataframe|sql|descending|unsorted|case insensitive|multiple|recursive|in place|linked|strings?|files?|columns?|keys?|tuples?|last occurrence|remove all occurrences|don't|avoid|explain only|database)\b/.test(q))return;
    const unique=/\b(?:(?:remove|delete|strip|filter out|eliminate) (?:the |all |any )?(?:duplicate[s]?|repeated (?:items|numbers|values))|dedup(?:licate)?|unique (?:numbers|elements|items|values))\b/.test(q);
    const merge=/\b(?:merges?|combine|join)\b/.test(q)&&/\b(?:sorted|ordered)\b/.test(q)&&/\b(?:lists?|arrays?|vectors?|sequences?)\b/.test(q);
    const unifying=unique||/\b(?:removes?|eliminates?|drops?|skip)\s+(?:the )?duplicate\b/.test(q);
    if(!unique&&!merge||merge&&unifying&&!/\bgo(?:lang)?\b/.test(q))return;
    const lang=q.match(/\b(python|javascript|typescript|cpp|c\+\+|js|ts|py|go|golang|c)(?!\w)/)?.[0];
    if(!lang)return /\b(?:java|kotlin|rust|php|swift|ruby|go)\b/.test(q)?null:result('Which language should I use for '+(merge?'merging two sorted arrays':'removing duplicates in input order')+'? I can write this for Python, JavaScript, TypeScript, C or C++.','Clarification');
    const name=raw.match(/\b(?:called|named)\s+([a-zA-Z_]\w{0,35})\b/i)?.[1]||(merge?'mergeSorted':'uniqueInOrder');
    if(/^(?:if|for|in|set|dict|list|return|default|def|class|new|int|static|void|while|true|false|or|and|function|switch|const|let|var|main|append|import|export|eval|require|[abij]|out|seen|sorted|len|range|__.*)$/i.test(name))return result('Choose a function name that does not conflict with a keyword or variable.','Clarification');
    if(lang==='go'||lang==='golang'){
      const go=merge?`func ${name}(a, b []int) []int {
    out := make([]int, 0, len(a)+len(b))
    for i, j := 0, 0; i < len(a) || j < len(b); {
        var v int
        if j == len(b) || (i < len(a) && a[i] <= b[j]) {
            v = a[i]
            i++
        } else {
            v = b[j]
            j++
        }
        ${unifying?'if len(out) == 0 || out[len(out)-1] != v { out = append(out, v) }':'out = append(out, v)'}
    }
    return out
}`:`func ${name}(a []int) []int {
    seen := make(map[int]bool)
    out := make([]int, 0, len(a))
    for _, v := range a {
        if !seen[v] {
            seen[v] = true
            out = append(out, v)
        }
    }
    return out
}`;
      return result(go,merge?'Ascending merge'+(unifying?' · remove duplicate entries':''):'Stable deduplication','go');
    }
    const py=merge?`def ${name}(a, b):
    out = []
    i = j = 0
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:
            out.append(a[i])
            i += 1
        else:
            out.append(b[j])
            j += 1
    out.extend(a[i:])
    out.extend(b[j:])
    return out`:`def ${name}(a):
    seen = set()
    out = []
    for value in a:
        if value not in seen:
            seen.add(value)
            out.append(value)
    return out`;
    const typed=lang==='ts'||lang==='typescript';
    const js=merge?`function ${name}(${typed?'a: number[], b: number[]): number[]':'a, b)'} {
  const out${typed?': number[]':''} = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    out.push(a[i] <= b[j] ? a[i++] : b[j++]);
  }
  while (i < a.length) out.push(a[i++]);
  while (j < b.length) out.push(b[j++]);
  return out;
}`:`function ${name}(${typed?'a: number[]): number[]':'a)'} {
  return Array.from(new Set(a));
}`;
    const c=merge?`/* out must hold n + m integers and must not overlap the inputs. */
#include <stddef.h>
size_t ${name}(const int *a, size_t n, const int *b, size_t m, int *out) {
    size_t i = 0, j = 0, k = 0;
    while (i < n && j < m)
        out[k++] = a[i] <= b[j] ? a[i++] : b[j++];
    while (i < n) out[k++] = a[i++];
    while (j < m) out[k++] = b[j++];
    return k;
}`:`/* out must hold n integers and must not overlap the input. */
#include <stddef.h>
size_t ${name}(const int *a, size_t n, int *out) {
    size_t k = 0;
    for (size_t i = 0; i < n; ++i) {
        size_t j = 0;
        while (j < k && out[j] != a[i]) ++j;
        if (j == k) out[k++] = a[i];
    }
    return k;
}`;
    const native=['c','cpp','c++'].includes(lang);
    return result(native?c:lang==='py'||lang==='python'?py:js,
      merge?'Merge two ascending arrays · keeps ties · O(n + m)':'Keep first occurrences · '+(native?'O(n²) comparisons':'expected O(n) time'),lang);
  }

  function code(raw){
    const custom=collections(raw);
    if(custom)return custom;
    if(raw.length>200||!/\b(?:write|implement|function|code|program|generate)\b/i.test(raw)||!/\bbinary search\b/i.test(raw)||/\b(?:recursive|descending|unsorted|first occurrence|last occurrence|without|do not|avoid|strings?|explain only)\b/i.test(raw))return;
    const name=raw.match(/\b(?:called|named) ([a-zA-Z_]\w{0,35})\b/)?.[1]||'binarySearch';
    if(/^(?:if|while|for|return|class|int|static|def|fn|function|new|switch|main|void|const|let|func|delete|import|else|match|package)$/.test(name))return invalid('Choose a function name that is not a reserved word.');
    const lang=raw.toLowerCase().match(/\b(python|java(?:script)?|typescript|cpp|c\+\+|go|rust|js|ts|py|c)(?!\w)/)?.[0];
    const js='function '+name+'(a, target) {\n  let lo = 0, hi = a.length - 1;\n  while (lo <= hi) {\n    const mid = lo + Math.floor((hi - lo) / 2);\n    if (a[mid] === target) return mid;\n    if (a[mid] < target) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}';
    const c='int '+name+'(const int *a, int n, int target) {\n  int lo = 0, hi = n - 1;\n  while (lo <= hi) {\n    int mid = lo + (hi - lo) / 2;\n    if (a[mid] == target) return mid;\n    if (a[mid] < target) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}';
    const py='def '+name+'(a, target):\n    lo, hi = 0, len(a) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if a[mid] == target:\n            return mid\n        if a[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1';
    const go='func '+name+'(a []int, target int) int {\n  lo, hi := 0, len(a)-1\n  for lo <= hi {\n    mid := lo + (hi-lo)/2\n    if a[mid] == target { return mid }\n    if a[mid] < target { lo = mid+1 } else { hi = mid-1 }\n  }\n  return -1\n}';
    const rust='fn '+name+'(a: &[i32], target: i32) -> Option<usize> {\n    let (mut lo, mut hi) = (0, a.len());\n    while lo < hi {\n        let mid = lo + (hi-lo)/2;\n        if a[mid] == target { return Some(mid); }\n        if a[mid] < target { lo = mid + 1; } else { hi = mid; }\n    }\n    None\n}';
    const ts=js.replace('(a, target) {','(a: number[], target: number): number {');
    const java='static '+c.replace('const int *a, int n','int[] a').replace('hi = n','hi = a.length');
    const choices={java,go,c,cpp:c,'c++':c,js,javascript:js,ts,typescript:ts,rust,py,python:py};
    if(!lang)return result('Which language should I use for binary search? I can prepare an iterative version for a sorted array.','Clarification');
    return result(choices[lang],'Binary search · ascending array · '+(lang==='rust'?'None':'−1')+' if absent',lang);
  }
  function respond(q,history=[],context=''){
    const blocked=policy(q,context);if(blocked)return blocked;
    const counted=!context&&frequency(q,history);if(counted)return counted;
    if(!context&&/^(?:(?:please |help me |can (?:you|u) |how (?:can|do|to|should) (?:i |we )?|where (?:is|can i find) (?:the )?)?)(?:log ?out|sign ?out|end (?:my |the )?guest session)(?: (?:of |from )?(?:my account|core ai|this device|button|option|here))?[?.! ]*$/i.test(q.trim())){
      return result('Open the sidebar and choose Log out next to your account, or open Runtime settings and choose Log out. Saved private chats stay encrypted on this device. In a guest session choose End guest and confirm to clear the tab.','Account help');
    }
    const follow=q.match(/^(?:now |and |show it |do it |what about )?(?:in )?(javascript|python|java|typescript|c\+\+|go|rust|js|ts|py|c)[?.!]*$/i);
    if(follow){
      const op=[...history].reverse().find(t=>/\b(?:duplicates?|deduplicate|merge|combine|binary search)\b/i.test(t));
      if(op&&!/binary search/i.test(op)&&/\b(?:lists?|arrays?|values?|deduplicate|duplicates?)\b/i.test(op)){
        const next=collections('write in '+follow[1]+' '+op);
        if(next)return next;
      }
    }
    if(follow&&/\bbinary search\b/i.test(history.at(-1)||''))return code('Write binary search in '+follow[1]);
    if(!context&&/\b(?:sources?|articles?|reports?|documents?)\b/i.test(q)&&/\b(?:conflict\w*|disagree\w*|contradict\w*|different (?:dates|numbers|totals|statistics|figures))\b/i.test(q)&&/^(?:what|how|which|help)\b/i.test(q)){
      return result('Compare the original sources side by side. Check whether each date refers to the event, publication, update or effective date. For quantities, match units, scope, population and reporting window.\n\nTrace each claim to the primary record and check for corrections. If the conflict remains, cite both versions and state the uncertainty. Paste the two excerpts here for a comparison.','Evidence review');
    }
    return validate(q)||structured(q)||documents(q,context)||translate(q)||writing(q)||diagnostic(q)||math(q,context?[]:history)||code(q);
  }
  return Object.freeze({respond,math,documents,structured,policy,validate,code,diagnostic,injection,writing,translate});
})();
