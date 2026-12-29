// The CORE-LM browser decoder. Models contain only arrays, scalars and vocabulary.
// Each request has its own attention cache. Prompt text is never fetched or logged.
'use strict';
const CoreDecoder=(()=>{
  const D=64, LIMIT=64, H=16;
  const vector=n=>new Float32Array(n);
  const words=q=>q.normalize('NFKC').replace(/’/g,"'").toLowerCase().match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?(?:\+\+|#)?/gu)||[];
  function norm(x){
    let s=0;
    for(let j=0;j<x.length;j++)s+=x[j]*x[j];
    const r=1/Math.sqrt(s/x.length+1e-5);
    for(let j=0;j<x.length;j++)x[j]*=r;
    return x;
  }
  function project(x,w,y){
    y.fill(0);
    let k=0;
    for(let i=0;i<x.length;i++){
      const f=x[i];
      for(let j=0;j<y.length;j++)y[j]+=f*w[k++];
    }
    return y;
  }
  function unpack(p,n){
    const [factor,bytes]=p;
    const raw=atob(bytes);
    if(raw.length!==n||!Number.isFinite(factor)||factor<=0)throw Error('Invalid CORE-LM matrix.');
    const w=vector(n);
    for(let i=0;i<n;i++){
      const q=raw.charCodeAt(i);
      w[i]=(q>127?q-256:q)*factor;
    }
    return w;
  }
  class Model {
    constructor(pack,fill){
      if(pack.format!=='core-unified/1'||pack.meta.task!=='unified')throw Error('Unrecognized browser model.');
      this.tokens=pack.tokens;
      this.features=new Map(pack.features.map(([f,w],i)=>[f,[i,w]]));
      this.ignore=new Set(fill);
      this.meta=pack.meta;
      this.ref=pack.ops;
      this.p={};
      const v=this.tokens.length;
      const dims={prompt:this.features.size*D,tok:v*D,pos:LIMIT*D,qkv:D*3*D,att:D*D,up:D*2*D,down:2*D*D,out:v*D};
      this.course=pack.course;
      if(this.course){
        if(![8192,16384].includes(this.course.features)||!Array.isArray(this.course.topics))throw Error('Bad course shape');
        const width=this.course.width??D;
        if(![64,128].includes(width))throw Error('Bad study width');
        dims.subword=width*this.course.features;
        dims.study=width*this.course.topics.length;
      }
      this.intents=pack.intents?.labels;
      if(this.intents)dims.intent=D*this.intents.length;
      if(pack.dialogue){
        const {labels,buckets,schema}=pack.dialogue;
        if(schema!=='core-dialogue/1'||buckets!==8192||!Array.isArray(labels)||labels.length!==26||
           new Set(labels).size!==labels.length||!labels.includes('other'))throw Error('Bad conversation objective');
        this.dialogueLabels=labels;
        dims.dialogue=(buckets+D+1)*labels.length;
      }
      this.actions=pack.actions;
      if(this.actions){
        const a=this.actions;
        const labels=['answer','clarify','calculation','clock','web_search','code','website','document','image','desktop','schedule','memory','restricted','desktop_observe'];
        if(a.schema!=='core-action/1'||!Array.isArray(a.labels)||a.labels.join('|')!==labels.join('|')||
           !Number.isFinite(a.minConfidence)||a.minConfidence<.7||a.minConfidence>1||
           !Number.isFinite(a.minCoverage)||a.minCoverage<.45||a.minCoverage>1)throw Error('Bad action objective');
        dims.action=D*a.labels.length;
      }
      let total=0;
      for(const [k,n] of Object.entries(dims)){
        total+=n;this.p[k]=unpack(pack.weights[k],n);
      }
      if(total!==this.meta.parameters)throw Error('Parameter count mismatch.');
      for(const key of ['topics','technical']){
        this[key]=Object.entries(pack[key]).map(([tag,[target,examples]])=>{
          const inputs=examples.map(ids=>new Set(ids.map(i=>pack.features[i][0].replace(/^%/,''))));
          return {tag,target,inputs,all:new Set(inputs.flatMap(x=>Array.from(x)))};
        });
      }
    }
    // Keep this feature layout aligned with dialogue/train.py. No prior turn
    // is cached in the model. Each caller supplies its own eligible history.
    dialogue(text,previous=''){
      if(!this.dialogueLabels||typeof text!=='string'||text.length>360)return;
      const split=s=>s.normalize('NFKC').toLowerCase().replace(/[’']/g,'').match(/[a-z0-9]+/g)||[];
      const a=split(text).slice(0,48),b=split(previous.slice(-300)).slice(-12);
      if(!a.length)return;
      const f=new Map(),n=this.dialogueLabels.length,v=vector(n),h=vector(D);
      function add(key,value){
        let k=2166136261;
        for(const ch of key)k=Math.imul(k^ch.charCodeAt(0),16777619);
        f.set(k&8191,value);
      }
      for(const [i,w] of a.entries()){
        add('='+w,2);
        if(i)add(':'+a[i-1]+' '+w,1.25);
        const s='^'+w+'$';
        for(let j=0;j<s.length-2;j++)add('~'+s.slice(j,j+3),.7);
      }
      const line=a.join(' ');
      add('first:'+a[0],.7);add('last:'+a.at(-1),.7);add('n:'+Math.min(a.length,9),.65);
      if(a.length<8)add('line:'+line,.65);
      if(b.length&&a.length<=8){
        const ack=a.length<=5&&'yes yeah ok okay sure yep yup please definitely absolutely bet sounds go do'.split(' ').includes(a[0]);
        for(const w of new Set(b)){
          add('p:'+w,.27);
          if(ack)add('ack:'+w,2.5);
          if(a.length<4)add('with:'+line+'/'+w,.91);
        }
      }
      let mass=0,count=0;
      for(const x of f.values())mass+=x*x;
      for(const w of new Set(a)){
        const k=this.features.get(w)?.[0];if(k===undefined)continue;
        for(let i=0;i<D;i++)h[i]+=this.p.prompt[k*D+i];count++;
      }
      const accumulate=(k,x)=>{for(let j=0;j<n;j++)v[j]+=this.p.dialogue[k*n+j]*x;};
      for(const [k,x] of f)accumulate(k,x/Math.max(1,Math.sqrt(mass)));
      if(count)for(let j=0;j<D;j++)accumulate(8192+j,.14*Math.tanh(h[j]/Math.sqrt(count)));
      accumulate(8192+D,.32);
      const maximum=Math.max(...v),id=v.indexOf(maximum);
      return {id,kind:this.dialogueLabels[id],confidence:1/v.reduce((s,t)=>s+Math.exp(t-maximum),0)};
    }
    // Intent is a second objective on this model's prompt embedding table.
    intent(q){
      if(!this.intents)return null;
      const ws=q.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu)||[];
      const weights=new Map();
      for(const [i,w] of ws.entries()){
        weights.set(w,1);weights.set('@'+w,2);
        if(i)weights.set('@'+ws[i-1]+' '+w,1.25);
        const chars=Array.from('^'+w+'$');
        if(chars.length>=5)for(let j=0;j<chars.length-2;j++)weights.set('@~'+chars.slice(j,j+3).join(''),.65);
      }
      const h=vector(D);
      let sum=0,hits=0;
      for(const [key,w] of weights){
        const f=this.features.get(key);
        if(!f)continue;
        sum+=w*w;
        if(key.startsWith('@')&&!key.startsWith('@~')&&!key.includes(' '))hits++;
        for(let i=0;i<D;i++)h[i]+=w*this.p.prompt[f[0]*D+i];
      }
      if(!sum||!hits)return null;
      for(let i=0;i<D;i++)h[i]=Math.tanh(h[i]/Math.sqrt(sum));
      const scores=project(h,this.p.intent,vector(this.intents.length));
      const best=Math.max(...scores);
      const raw=this.intents[scores.indexOf(best)];
      const scene=raw.startsWith('image.')?raw.slice(6):undefined;
      return {kind:scene?'picture':raw,scene,confidence:1/scores.reduce((a,x)=>a+Math.exp(x-best),0),coverage:hits/Math.max(1,new Set(ws).size)};
    }
    // The action objective uses the same prompt table as the other CORE-LM
    // objectives; its projection is loaded from the one integrity-pinned pack.
    action(q){
      if(!this.actions||typeof q!=='string'||q.length>1000)return null;
      const ws=q.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu)||[];
      const feats=new Map();
      for(const [i,w] of ws.entries()){
        feats.set(w,1);feats.set('@'+w,1);feats.set('&'+w,2);
        if(i)feats.set('&'+ws[i-1]+' '+w,1.25);
        const chars=Array.from('^'+w+'$');
        if(chars.length>=5)for(let j=0;j<chars.length-2;j++)feats.set('&~'+chars.slice(j,j+3).join(''),.65);
      }
      const h=vector(D);let sum=0,hits=0;
      for(const [key,w] of feats){
        const row=this.features.get(key);
        if(!row)continue;
        sum+=w*w;
        if(key.startsWith('&')&&!key.startsWith('&~')&&!key.includes(' '))hits++;
        for(let i=0;i<D;i++)h[i]+=w*this.p.prompt[row[0]*D+i];
      }
      if(!sum||!hits)return null;
      for(let i=0;i<D;i++)h[i]=Math.tanh(h[i]/Math.sqrt(sum));
      const scores=project(h,this.p.action,vector(this.actions.labels.length));
      const best=Math.max(...scores),index=scores.indexOf(best);
      return {kind:this.actions.labels[index],confidence:1/scores.reduce((a,x)=>a+Math.exp(x-best),0),
        coverage:hits/Math.max(1,new Set(ws).size)};
    }
    condition(ws){
      const counts=new Map();
      const add=s=>counts.set(s,(counts.get(s)||0)+1);
      for(let i=0;i<ws.length;i++){
        const w=ws[i];
        add(w);
        if(w.length>=4&&!this.ignore.has(w)){
          const text='^'+w+'$';
          for(let j=0;j+2<text.length;j++)add('~'+text.slice(j,j+3));
        }
        if(i&&(!this.ignore.has(ws[i-1])||!this.ignore.has(w)))add(ws[i-1]+' '+w);
      }
      const ctx=vector(D);
      let sum=0;
      const mark=this.features.has('!pyfunc')?(ws[0]==='techbrief'?'%':['pyfunc','jsfunc'].includes(ws[0])?'!':''):'';
      for(const [f,n] of counts)for(const tag of mark?[mark,'']:['']){
        const entry=this.features.get(tag+f);
        if(!entry)continue;
        const [i,k]=entry, weight=(mark&&!tag ? .12:1)*k*Math.min(Math.sqrt(n),1.5);
        sum+=weight*weight;
        for(let j=0;j<D;j++)ctx[j]+=weight*this.p.prompt[i*D+j];
      }
      if(!sum)return null;
      const scale=1/Math.sqrt(sum);
      for(let j=0;j<D;j++)ctx[j]*=scale;
      return norm(ctx);
    }
    text(ids){return ids.map(i=>this.tokens[i]).join('');}
    decode(q){
      const ctx=this.condition(words(q)),p=this.p;
      if(!ctx)return [];
      const x=vector(D),temp=vector(D),qkv=vector(3*D),a=vector(D),scores=vector(LIMIT);
      const keys=vector(LIMIT*D),values=vector(LIMIT*D),up=vector(2*D),out=vector(this.tokens.length);
      let prev=1;
      const ids=[];
      for(let t=0;t<LIMIT;t++){
        for(let j=0;j<D;j++)x[j]=p.tok[prev*D+j]+p.pos[t*D+j]+ctx[j];
        temp.set(x);
        project(norm(temp),p.qkv,qkv);
        keys.set(qkv.subarray(D,2*D),t*D);
        values.set(qkv.subarray(2*D),t*D);
        a.fill(0);
        for(let h=0;h<D;h+=H){
          let max=-Infinity;
          for(let s=0;s<=t;s++){
            let dot=0;
            for(let j=h;j<h+H;j++)dot+=qkv[j]*keys[s*D+j];
            scores[s]=dot*.25;
            max=Math.max(scores[s],max);
          }
          let sum=0;
          for(let s=0;s<=t;s++){scores[s]=Math.exp(scores[s]-max);sum+=scores[s];}
          for(let s=0;s<=t;s++){
            const w=scores[s]/sum;
            for(let j=h;j<h+H;j++)a[j]+=values[s*D+j]*w;
          }
        }
        project(a,p.att,temp);
        for(let j=0;j<D;j++)x[j]+=temp[j];
        temp.set(x);
        project(norm(temp),p.up,up);
        for(let j=0;j<up.length;j++)up[j]=Math.tanh(up[j]);
        project(up,p.down,temp);
        for(let j=0;j<D;j++)x[j]+=temp[j];
        project(norm(x),p.out,out);
        prev=0;
        for(let j=1;j<out.length;j++)if(out[j]>out[prev])prev=j;
        ids.push(prev);
        if(prev===0||prev===1)break;
      }
      return ids;
    }
  }
  return {Model,words,match:(ids,target)=>ids.length===target.length&&ids.every((n,i)=>n===target[i])};
})();
