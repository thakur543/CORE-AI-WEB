// Local interpretation, validation and incremental learning. This module never calls a network API.
(() => {
  'use strict';
  const clean = value => String(value).normalize('NFKC').replace(/[’]/g,"'").trim().replace(/\s+/g,' ');
  const key = text => clean(text).toLowerCase().replace(/[.?!]+$/u,'').trim();
  const secret = /(?:\b(?:pass(?:word|phrase)|private key|access token|bearer|otp|api[ _-]?key|recovery (?:code|seed)|auth(?:entication)? token|secret key|seed phrase|my pin)\b|-----BEGIN |(?:sk-|gh[pousr]_|github_pat_|AKIA)[A-Za-z0-9_-]{10,}|(?:\d[ -]?){12,})/i;
  const privateText = /(?:\b(?:my|mine|our|i am|i'm|email|address|phone|passport|account number|aadhaar|full name)\b|@|https?:\/\/|[a-z]:\\|\/(?:home|users)\/|(?:\d[ -]?){8,})/i;
  function valid(text,n) {
    if(typeof text!=='string' || !text.trim() || text.length>n || /[\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]|<\|(?:assistant|user|system|end)\|>/i.test(text))
      throw Error('Enter plain text up to '+n+' characters. Control markers are not accepted.');
    if(secret.test(clean(text))) throw Error('This looks like a credential or sensitive identifier. Leave it out of memory.');
    return text.trim();
  }
  function factKey(k) {
    const s=key(k).replace(/^(?:my|the) /,'').replace(/favourite/g,'favorite');
    const names=new Map([['project name','project'],['current project','project'],['favorite colour','favorite color'],
      ['preferred coding language','preferred programming language'],['preferred response style','reply style'],['preferred name','name']]);
    return names.get(s)||s;
  }
  function category(label) {
    if(/prefer|favorite|style|language|editor/.test(label)) return 'Preference';
    if(/project|app|repository|framework|stack/.test(label)) return 'Project';
    if(/goal|plan|target/.test(label)) return 'Goal';
    return 'Personal';
  }
  function statement(text) {
    const q=clean(text);
    if(q.endsWith('?') || q.length>300) return null;
    const body=q.replace(/^(?:actually,? |correction[: ,]+|please )/i,'').replace(/[.!]+$/,'');
    const candidates=[
      [/^my ([\p{L}\p{N} _-]{1,48}?) (?:is(?: now)?|=) (.+)$/iu, null],
      [/^(?:call me|i go by|my name's) (.+)$/i,'name'],
      [/^(?:i prefer|i like) (.+)$/i,'preference'],
      [/^(?:i'm|i am) (?:building|working on) (.+)$/i,'project'],
      [/^i (?:live in|am based in) (.+)$/i,'city'],
      [/^i (?:want|aim) to (.+)$/i,'goal'],
      [/^i (?:use|work with) (.+)$/i,'tools']
    ];
    for(const [pattern,slot] of candidates){
      const m=body.match(pattern);
      if(m){
        const label=factKey(slot||m[1]), value=slot?m[1]:m[2];
        if(label && value.length<=240 && !/^(?:not |no longer |unknown$)/i.test(value))
          return {label,value};
      }
    }
    return null;
  }
  function queryLabel(text) {
    const q=key(text);
    if(/^(?:who am i|what(?: is|'s) my name|what do you call me)$/.test(q)) return 'name';
    if(/^(?:what (?:am i|was i) (?:working on|building)|what project am i working on)$/.test(q)) return 'project';
    if(/^(?:what do i (?:prefer|like)|how do i like (?:my )?(?:answers|replies))$/.test(q)) return 'preference';
    if(q==='where do i live') return 'city';
    if(q==='what tools do i use') return 'tools';
    const m=q.match(/^(?:what(?: is|'s| was| are)|tell me|remind me (?:of|about)|do you (?:remember|know)) my (.{1,48})$/u);
    return m?factKey(m[1]):null;
  }
  function intent(text) {
    const q=clean(text);
    if(/^(?:what (?:do you (?:remember|know) about me|have you saved about me)|(?:show|list) my (?:memories|saved facts))[?!.]*$/i.test(q))
      return {kind:'list'};
    const past=key(q).match(/^(?:search (?:my |saved )?(?:chats|history) for|what did we (?:say|discuss|talk) about|what did i (?:say|ask) about) (.+)$/);
    if(past)return {kind:'history',term:past[1]};
    if(/^(?:what did we (?:discuss|talk about)(?: last time)?|what was my last question|show my last chat)$/.test(key(q)))
      return {kind:'history',term:''};
    const del=key(q).match(/^(?:please )?(?:forget (?:my )?|(?:remove|delete) my )(.{1,48})$/);
    if(del) return {kind:'forget',label:factKey(del[1])};
    const remember=q.match(/^(?:please )?(?:remember|memorize|save to memory)(?: that)?[\s,:]+(.+)$/i);
    if(remember){
      const body=remember[1], p=statement(body);
      if(p) return {kind:'save',...p};
      const m=body.match(/^([\p{L}\p{N} _-]{1,48}?)\s*(?:[:=]|\bis\b)\s*(.+)$/iu);
      if(m) return {kind:'save',label:factKey(m[1]),value:m[2].replace(/[.!]+$/,'')};
      return {kind:'help'};
    }
    const ask=queryLabel(q);
    if(ask) return {kind:'ask',label:ask};
    if(/^(?:i want to (?:know|ask|find out|understand|write|code|calculate|solve|implement|generate|create|build|develop)|i (?:use|like|prefer) .+[,;] (?:can|please|how))\b/i.test(q))return null;
    const p=statement(q);
    return p?{kind:'offered',...p}:null;
  }
  function lesson(q,a,variants=[]) {
    if(!Array.isArray(variants)||variants.length>6) throw Error('Use up to six other ways to ask.');
    const questions=[q,...variants].map(x=>valid(x,400));
    if(questions.some(v=>!key(v))) throw Error('Enter a question with words.');
    const seen=new Set();
    const unique=questions.filter(s=>!seen.has(key(s)) && seen.add(key(s)));
    return {question:unique[0],answer:valid(a,2400),aliases:unique.slice(1)};
  }
  function shareable(item){
    const row=lesson(item.question,item.answer,item.aliases);
    if([row.question,row.answer,...row.aliases].some(t=>privateText.test(clean(t))||intent(t)))
      throw Error('Export only general lessons. Remove personal references, contact details and private paths.');
    return row;
  }
  function exchange(item){
    return {schema:'core-ai-lesson/1',permission:'reuse-and-local-training',...shareable(item)};
  }
  function inspect(pack) {
    if(!pack||pack.schema!=='core-ai-lesson/1'||pack.permission!=='reuse-and-local-training'||
       Object.keys(pack).sort().join(',')!=='aliases,answer,permission,question,schema')
      throw Error('Choose one approved CORE AI lesson, not a conversation or backup.');
    return shareable(pack);
  }

  // Supervised nearest-centroid classifier. Add a class per accepted answer.
  // Each example contributes TF-IDF weighted word and adjacent-word features.
  const ignore=new Set('a an the is are was can could would you please explain tell me about briefly simply what whats how do does i of define describe give show meaning means mean'.split(' '));
  function terms(q) {
    return (key(q).replace(/\bwhat's\b/g,'what is').replace(/ (?:in simple (?:words|terms)|to me|please)$/,'').match(/[\p{L}\p{N}_]+(?:['-][\p{L}\p{N}_]+)*|[+#=<>*/%!-]+/gu)||[])
      .filter(t=>!ignore.has(t));
  }
  function features(ts) {
    const feat=new Map();
    for(let i=0;i<ts.length;i++){
      const w=ts[i]; feat.set(w,(feat.get(w)||0)+1);
      if(i) feat.set(ts[i-1]+' '+w,.65);
    }
    return feat;
  }
  function normalize(v) {
    let sq=0;
    for(const n of v.values()) sq+=n*n;
    if(sq) for(const [k,n] of v) v.set(k,n/Math.sqrt(sq));
    return v;
  }
  function dot(x,y){let score=0;for(const [k,n] of x)score+=n*(y.get(k)||0);return score;}
  const guard=ts=>ts.filter(t=>/\d|[+#=<>*/%!-]/.test(t)||/^(?:not|no|never|without|only|except|disable|enable|on|off|before|after|less|more|older|newer|instead|from|into|vs|versus|and|or)$/.test(t)).join(' ');
  class Classifier {
    constructor(rows){
      this.exact=new Map(); this.docs=[]; this.df=new Map(); this.classes=new Map(); this.weights=0;
      for(const row of rows){
        for(const q of [row.question,...row.aliases]){
          const k=key(q);
          if(this.exact.has(k)) throw Error('A question is already assigned. Edit its existing answer.');
          this.exact.set(k,row);
          const tokens=terms(q), f=features(tokens);
          for(const w of f.keys())this.df.set(w,(this.df.get(w)||0)+1);
          this.docs.push({row,tokens,f});
        }
      }
      for(const d of this.docs){
        const v=this.vector(d.f); d.v=v;
        const c=this.classes.get(d.row)||new Map();
        for(const [k,n] of v)c.set(k,(c.get(k)||0)+n);
        this.classes.set(d.row,c);
      }
      for(const v of this.classes.values()){normalize(v);this.weights+=v.size;}
    }
    vector(f){
      const v=new Map();
      for(const [k,n] of f)v.set(k,n*(1+Math.log((this.docs.length+1)/(1+(this.df.get(k)||0)))));
      return normalize(v);
    }
    match(q){
      const direct=this.exact.get(key(q));
      if(direct) return {row:direct,route:'Saved lesson'};
      const ts=terms(q);
      if(ts.length<2 || ts.length>48 || /[\n=<>\[\]{};:'`]/.test(q.replace(/what's/ig,'what is')))return null;
      const v=this.vector(features(ts)),scores=new Map();
      for(const d of this.docs){
        if(guard(ts)!==guard(d.tokens) || ts.length!==d.tokens.length || ts.some((t,i)=>d.tokens[i]!==t)) continue;
        const score=.78*dot(v,d.v)+.22*dot(v,this.classes.get(d.row));
        scores.set(d.row,Math.max(score,scores.get(d.row)||0));
      }
      const ranked=[...scores].sort((a,b)=>b[1]-a[1]);
      if(!ranked.length || ranked[0][1]<.84 || ranked[0][1]-(ranked[1]?.[1]||0)<.10)return null;
      return {row:ranked[0][0],route:'Learned wording'};
    }
  }
  window.LessonEngine=Object.freeze({clean,key,secret,valid,factKey,category,intent,lesson,shareable,exchange,inspect,Classifier});
})();
