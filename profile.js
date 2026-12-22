// Profile names and passphrases stay in memory. IndexedDB holds authenticated ciphertext,
// salt, nonce, revision and a lookup hash of the profile name. No host connection.
(() => {
  'use strict';
  const E=window.LessonEngine;
  const utf=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
  const FORMAT='core-ai-vault/1', IDLE=15*60*1000;
  const uid=()=>crypto.randomUUID();
  const now=()=>Date.now();
  const fresh=()=>({format:1,settings:{recall:true,auto:false,history:false},facts:[],lessons:[],turns:[]});
  const b64=buf=>{
    const u=new Uint8Array(buf);let s='';
    for(let start=0;start<u.length;start+=8192)s+=String.fromCharCode(...u.subarray(start,start+8192));
    return btoa(s);
  };
  function un64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
  function shape(v){
    if(!v||v.format!==1||!v.settings||!['auto','recall','history'].every(k=>typeof v.settings[k]==='boolean')||
       !['facts','lessons','turns'].every(k=>Array.isArray(v[k])))throw Error('Invalid memory data.');
    const seen=new Set();
    for(const row of [...v.facts,...v.lessons,...v.turns]){
      if(!row || typeof row.id!=='string'||seen.has(row.id)) throw Error('Invalid or duplicate entry.');
      seen.add(row.id);
    }
    for(const f of v.facts){E.valid(f.label,48);E.valid(f.value,240);}
    for(const l of v.lessons)E.lesson(l.question,l.answer,l.aliases);
    for(const t of v.turns) if(typeof t.user!=='string'||typeof t.assistant!=='string'||typeof t.threadId!=='string')throw Error('Invalid history.');
    if(v.workspace){
      for(const [group,rows] of Object.entries(v.workspace)){
        if(!['agents','plugins','servers'].includes(group)||!Array.isArray(rows)||
           rows.some(x=>!x||typeof x.id!=='string'||typeof x.name!=='string'))throw Error('Invalid workspace.');
      }
    }
    return v;
  }
  let dbPromise;
  function db() {
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open('core-ai-profiles-v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('profiles',{keyPath:'id'});
      req.onerror=()=>reject(Error('Browser storage is unavailable.'));
      req.onsuccess=()=>resolve(req.result);
    });
    return dbPromise;
  }
  async function get(id){
    const store=await db();
    return new Promise((ok,fail)=>{
      const r=store.transaction('profiles').objectStore('profiles').get(id);
      r.onsuccess=()=>ok(r.result);
      r.onerror=()=>fail(Error('Could not read this profile.'));
    });
  }
  async function replace(id,prior,entry){
    const conn=await db();
    return new Promise((ok,fail)=>{
      const tx=conn.transaction('profiles','readwrite'), store=tx.objectStore('profiles');
      let conflict=false;
      const r=store.get(id);
      r.onsuccess=()=>{
        if((r.result?.revision??null)!==prior){conflict=true;tx.abort();return;}
        if(entry)store.put(entry);else store.delete(id);
      };
      tx.oncomplete=()=>ok();
      tx.onabort=()=>fail(Error(conflict?'Profile changed in another tab. Lock, then unlock to refresh.':'Cannot save. Check browser storage space.'));
    });
  }
  async function ident(name,scope) {
    if(!crypto.subtle)throw Error('Open via HTTPS or the local CORE AI launcher for private profiles.');
    return b64(await crypto.subtle.digest('SHA-256',utf.encode(scope?'CORE AI account 1 '+scope:'CORE AI profile 1 '+E.clean(name).toLowerCase())));
  }
  async function derive(pass,salt) {
    const base=await crypto.subtle.importKey('raw',utf.encode(pass),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt:un64(salt),hash:'SHA-256',iterations:600000},base,
      {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  const params=r=>({name:'AES-GCM',iv:un64(r.iv),additionalData:utf.encode(JSON.stringify([FORMAT,r.id,r.salt,r.revision]))});
  async function seal(profile,state) {
    const r={schema:FORMAT,id:profile.id,salt:profile.salt,revision:uid(),iv:b64(crypto.getRandomValues(new Uint8Array(12)))};
    r.cipher=b64(await crypto.subtle.encrypt(params(r),profile.key,utf.encode(JSON.stringify(state))));
    return r;
  }
  async function decode(r,id,pass){
    if(!r||r.schema!==FORMAT||r.id!==id||typeof r.cipher!=='string'||typeof r.salt!=='string'||r.salt.length!==24||
      typeof r.iv!=='string'||r.iv.length!==16||typeof r.revision!=='string'||r.revision.length!==36||
      Object.keys(r).sort().join(',')!=='cipher,id,iv,revision,salt,schema')
      throw Error('Check the profile name or encrypted backup.');
    try{
      const key=await derive(pass,r.salt);
      const bytes=await crypto.subtle.decrypt(params(r),key,un64(r.cipher));
      const data=shape(JSON.parse(decoder.decode(bytes)));
      return {key,data};
    }catch{throw Error('Cannot unlock. Check your passphrase and the integrity of the backup.');}
  }

  let data=fresh(), account=null, generation=0, timer, timerEnd=0, queue=Promise.resolve();
  const live=x=>!x.expires||x.expires>now();
  function prune(d){
    d.facts=d.facts.filter(live);d.lessons=d.lessons.filter(live);
    return d;
  }
  const bus=typeof BroadcastChannel==='function'?new BroadcastChannel('core-ai-learning-v1'):null;
  const emit=reset=>window.dispatchEvent(new CustomEvent('coreprofile',{detail:{reset}}));
  function touch(){
    if(!account&&!data.turns.length&&!data.facts.length&&!data.lessons.length&&!data.workspace)return;
    if(timerEnd && now()>=timerEnd){lock();return;}
    clearTimeout(timer);timerEnd=now()+IDLE;timer=setTimeout(lock,IDLE);
  }
  function lock(){
    generation++; clearTimeout(timer); timerEnd=0;
    data=fresh(); account=null; emit(true);
  }
  function checkTime(){if(timerEnd&&now()>=timerEnd)lock();}
  if(bus)bus.onmessage=e=>{
    if(!account)return;
    if(e.data?.opened&&e.data.id!==account.id){lock();return;}
    if(e.data?.id===account.id && e.data.revision!==account.revision)lock();
  };
  for(const ev of ['keydown','pointerdown','input'])window.addEventListener(ev,touch,{passive:true});
  window.addEventListener('pagehide',lock);
  document.addEventListener('visibilitychange',checkTime);
  const publish=(id,revision)=>bus?.postMessage({id,revision});
  function ensure(g){if(g!==generation) throw Error('The profile changed. Please try again.');}
  function serialize(fn){
    const g=generation;
    const task=queue.then(()=>{checkTime();ensure(g);return fn(g);});
    queue=task.catch(()=>{});
    return task;
  }
  function open(name,pass,action,backup=null){
    return unlock(name,pass,action,backup,null);
  }
  async function openAccount({scope,label},pass,action,backup,allowed){
    if(allowed!==true)throw Error('Allow local storage to open an account.');
    if(!/^(?:email|phone|verified):[^\s]{5,320}$/u.test(scope)||!label)throw Error('Check the sign-in details.');
    return unlock(label,pass,action,backup,scope);
  }
  async function unlock(name,pass,action,backup,scope) {
    if(!['create','unlock','restore'].includes(action))throw Error('Choose an account action.');
    name=E.clean(name);
    if(!name||name.length>50||!pass||pass.length>512)throw Error('Enter a profile name and passphrase.');
    if(action==='create'&&pass.length<12)throw Error('Use at least 12 characters for the passphrase.');
    return serialize(async g=>{
      if(account)throw Error('Lock this profile before switching.');
      const id=await ident(name,scope),existing=await get(id);
      let next,state;
      if(action==='create'){
        if(existing)throw Error('This profile name is taken. Unlock it or pick another name.');
        const salt=b64(crypto.getRandomValues(new Uint8Array(16)));
        next={name,id,salt,key:await derive(pass,salt)};
        state=fresh();state.settings.history=true;
        const r=await seal(next,state);
        ensure(g); await replace(id,null,r);next.revision=r.revision;
      }else{
        const restore=action==='restore';
        if(scope&&!restore&&!existing)throw Error('No matching account in this browser. Check the sign-in method, create an account or restore a backup.');
        if(restore&&existing)throw Error('This profile already exists. Restore in a fresh browser profile to avoid overwriting it.');
        const r=restore?backup:existing;
        const result=await decode(r,id,pass);
        next={id,name,salt:r.salt,key:result.key,revision:r.revision};
        state=result.data;
        if(restore){ensure(g);await replace(id,null,r);}
      }
      ensure(g);data=prune(state);account=next;generation++;touch();emit(true);
      bus?.postMessage({opened:true,id:next.id,revision:next.revision});
    });
  }
  function change(fn){
    return serialize(async g=>{
      const next=prune(structuredClone(data));
      const out=fn(next);
      if(account){
        const prior=account.revision,record=await seal(account,next);
        ensure(g);await replace(record.id,prior,record);ensure(g);
        account.revision=record.revision;publish(record.id,record.revision);
      }
      ensure(g);data=next;touch();emit(false);
      return out;
    });
  }
  function current(){checkTime();return generation;}
  function view(){
    checkTime();
    const copy=prune(structuredClone(data));
    return {...copy,profile:account?.name||'',generation};
  }
  async function backup(){
    if(!account)throw Error('Unlock a private profile first.');
    return serialize(async g=>{
      if(!account)throw Error('Unlock a profile first.');
      const item=await get(account.id);ensure(g);
      if(item?.revision!==account.revision)throw Error('Profile changed. Unlock it again.');
      await crypto.subtle.decrypt(params(item),account.key,un64(item.cipher));
      ensure(g);return item;
    });
  }
  function erase(){
    return serialize(async g=>{
      if(account){
        const {id,revision}=account;
        await replace(id,revision,null);publish(id,null);
      }
      ensure(g);lock();
    });
  }
  function configure(name,value){
    if(!['auto','recall','history'].includes(name)) throw Error('Unknown setting.');
    return change(d=>{d.settings[name]=Boolean(value);});
  }
  function fact(label,value,expires=0){
    label=E.valid(E.factKey(label),48);value=E.valid(value,240);
    if(!/^[\p{L}\p{N} _-]+$/u.test(label))throw Error('Use a short label such as project or editor.');
    return change(d=>{
      if(!d.settings.recall)throw Error('Memory is paused.');
      const found=d.facts.find(f=>f.label===label);
      const row={id:found?.id||uid(),label,value,updated:now(),expires,category:E.category(label)};
      if(found)Object.assign(found,row);else d.facts.unshift(row);
      return {...row};
    });
  }
  function teach(fields,id='',source='Reviewed here',expires=0){
    const row=E.lesson(fields.question,fields.answer,fields.aliases);
    if([row.question,...row.aliases].some(t=>E.intent(t)))throw Error('Personal memory phrases are reserved. Use a different question.');
    return change(d=>{
      if(!d.settings.recall)throw Error('Memory is paused.');
      const found=d.lessons.find(l=>l.id===id);
      if(id&&!found)throw Error('This lesson no longer exists.');
      const saved={...row,id:id||uid(),source:found?.source||source,updated:now(),expires};
      if(found)Object.assign(found,saved);else d.lessons.unshift(saved);
      new E.Classifier(d.lessons);
      return saved.id;
    });
  }
  function remove(group,id){
    if(!['facts','lessons','turns'].includes(group))throw Error('Invalid group.');
    return change(d=>{d[group]=d[group].filter(x=>id&&x.id!==id);});
  }
  // The generation is a session boundary, even when the same profile unlocks again.
  // Guests use only this document's RAM. A profile must never inherit a guest session.
  function begin(threadId,user){
    checkTime();
    if((account&&!data.settings.history)||E.secret.test(user)||E.intent(user))return;
    const ticket={generation,id:uid()};
    const when=new Date().toISOString();
    return change(d=>{
      if(account&&!d.settings.history)return;
      d.turns.push({id:ticket.id,threadId,user,assistant:'Reply interrupted.',time:when,starred:false});
      return ticket;
    }).then(id=>{if(id&&id.generation===generation)touch();return id;});
  }
  function finish(ticket,answer,local=false,drawing=null,site=null){
    if(!ticket||ticket.generation!==current())return;
    return change(d=>{
      const i=d.turns.findIndex(t=>t.id===ticket.id);
      if(i<0)return;
      if(!answer||E.secret.test(answer)||(account&&!d.settings.history)){d.turns.splice(i,1);return;}
      d.turns[i].assistant=String(answer);
      // Only ordinary local questions may re-enter on-device follow-up context.
      d.turns[i].local=!!local;
      if(drawing)d.turns[i].drawing=drawing;
      if(site)d.turns[i].site=structuredClone(site);
    });
  }
  function updateSite(ticket,plan){
    if(!ticket||ticket.generation!==current())return Promise.resolve(false);
    return change(d=>{
      if(account&&!d.settings.history)return false;
      const t=d.turns.find(x=>x.id===ticket.id);
      if(!t)return false;
      t.site=structuredClone(plan);
      return true;
    });
  }
  function rate(ticket,value){
    if(!ticket||ticket.generation!==current()||!['helpful','poor'].includes(value))return Promise.resolve(false);
    return change(d=>{
      const t=d.turns.find(x=>x.id===ticket.id);
      if(!t)return false;
      t.feedback=value;return true;
    });
  }
  // Only a bounded set of preferences can influence output. Never splice past text into an API request.
  function preferences(){
    checkTime();
    if(!data.settings.recall||!data.settings.auto)return {};
    const prefs={};
    const facts=data.facts.filter(x=>live(x)&&['preference','programming language','language','website theme','theme','tools'].includes(x.label))
      .sort((a,b)=>b.updated-a.updated);
    for(const fact of facts){
      const value=fact.value.toLowerCase();
      if(/\b(?:not|avoid|except|never|don't|no)\b/.test(value))continue;
      const lang=value.match(/\b(python|javascript|js)\b/)?.[1];
      if(lang&&!prefs.code)prefs.code=lang==='js'?'javascript':lang;
      const theme=value.match(/\b(light|dark)(?: mode| theme| websites?| background)\b/)?.[1];
      if(theme&&!prefs.theme)prefs.theme=theme;
    }
    if(!data.settings.history||!account)return prefs;
    const recent=data.turns.filter(x=>x.feedback!=='poor'&&x.assistant!=='Reply interrupted.').slice(-20).reverse();
    for(const key of ['code','theme']){
      if(prefs[key])continue;
      const seen=new Set();
      let guessed;
      for(const t of recent){
        if(seen.has(t.threadId)||/\b(?:no|without|except|not|don't)\b/i.test(t.user))continue;
        const lang=t.local&&/\b(?:def |function\s+\w+\()/i.test(t.assistant)?t.user.match(/\b(python|javascript|js)\b/i)?.[1].toLowerCase():null;
        const value=key==='theme'&&t.site?t.user.match(/\b(dark|light)\b/i)?.[1].toLowerCase():key==='code'?(lang==='js'?'javascript':lang):null;
        if(!value)continue;
        if(guessed&&guessed!==value)break;
        guessed=value;seen.add(t.threadId);
        if(t.feedback==='helpful'||seen.size>=2){prefs[key]=guessed;break;}
      }
    }
    return prefs;
  }
  function log(x){
    checkTime();
    if(!data.settings.history||!account||E.secret.test(x.user+' '+x.assistant))return Promise.resolve();
    return change(d=>{
      if(d.settings.history)d.turns.push({id:uid(),threadId:x.threadId,user:x.user,assistant:x.assistant,time:new Date().toISOString(),starred:false});
    });
  }
  function star(threadId){
    return change(d=>{
      const turns=d.turns.filter(x=>x.threadId===threadId);
      const value=!turns.some(t=>t.starred);
      turns.forEach(t=>{t.starred=value;});
    });
  }
  async function answer(question){
    checkTime();
    const s=data,intent=E.intent(question),scope=account?'in your private profile':'for this tab only';
    const local=(text,source='Local memory',extra={})=>({text,source,...extra});
    if(E.secret.test(E.clean(question)))return local('This looks sensitive. Leave credentials and private identifiers out of chat.','Privacy check');
    if(!s.settings.recall)return intent?local('Memory is paused. Turn it on in Knowledge & Memory to use saved facts.'):null;
    if(intent){
      const {kind,label,value}=intent;
      if(kind==='history'){
        if(!account||!s.settings.history)return local('To search saved chats, unlock your profile and turn on Save chats in Knowledge & Memory.','Saved chats');
        const hits=s.turns.filter(t=>!intent.term||E.key(t.user+' '+t.assistant).includes(intent.term)).slice(intent.term?-3:-1).reverse();
        return local(hits.length?hits.map(t=>'You asked “'+t.user.slice(0,300)+'”\nEarlier reply — '+t.assistant.slice(0,600)).join('\n\n'):'No matching saved chat.','Saved chats · earlier replies may be wrong');
      }
      const found=s.facts.find(f=>live(f)&&f.label===label);
      if(kind==='help')return local('Try “Remember that my project is CORE AI” or “Remember editor = VS Code”.');
      if(kind==='save'||kind==='offered'){
        if(kind==='offered'&&!s.settings.auto)
          return local('I can remember your '+label+' '+scope+'. Save it below if you want me to keep it.','Memory suggestion',{suggest:{label,value}});
        await fact(label,value);
        return local('I saved your '+label+' '+scope+'. You can change or forget it in Knowledge & Memory.');
      }
      if(kind==='forget'){
        if(found)await remove('facts',found.id);
        return local(found?'I removed your '+label+' from saved facts. Earlier chat messages and backups are separate.':'I have no saved fact for '+label+'.');
      }
      if(kind==='list')return local(s.facts.some(live)?s.facts.filter(live).map(f=>f.label+' — '+f.value).join('\n'):'There are no saved facts in this profile.');
      if(kind==='ask')return local(found?'Your '+label+' is '+found.value+'.':'I don’t have your '+label+' saved. You can tell me to remember it.');
    }
    const hit=new E.Classifier(s.lessons.filter(live)).match(question);
    if(!hit && /^(?:hi+|hey|hello|hlo)(?: core(?: ai)?)?$/.test(E.key(question))){
      const name=s.facts.find(f=>live(f)&&f.label==='name');
      if(name)return local('Hi, '+name.value+'! What would you like to work on?');
    }
    return hit?local(hit.row.answer,hit.route,{lesson:hit.row}):null;
  }
  // Keep per-user agent instructions and tool definitions inside the same vault.
  // Never assign old unowned workspace rows to the next person to log in.
  function workspace(group,defaults=[]){
    checkTime();
    if(!['agents','plugins','servers'].includes(group))throw Error('Unknown workspace list.');
    return structuredClone(data.workspace?.[group]||defaults);
  }
  function updateWorkspace(group,defaults,value,remove=false){
    const current=workspace(group,defaults);
    return change(d=>{
      d.workspace??={};
      const rows=d.workspace[group]??current;
      if(!value?.id)throw Error('A workspace ID is required.');
      const copy=rows.filter(x=>x.id!==value.id);
      if(!remove)copy.push(structuredClone(value));
      d.workspace[group]=copy;
    }).then(touch);
  }
  window.CoreProfile=Object.freeze({current,view,open,openAccount,workspace,updateWorkspace,lock,backup,erase,configure,fact,teach,remove,answer,begin,finish,updateSite,rate,preferences,log,star});
})();
