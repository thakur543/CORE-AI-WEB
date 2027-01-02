// Vaults remain authenticated ciphertext. Explicit remembered-device sign-in stores a
// NONEXTRACTABLE CryptoKey structured-cloned in IndexedDB, plus encrypted label and
// session metadata. No passphrase, raw key, identity token or host connection.
(() => {
  'use strict';
  const E=window.LessonEngine;
  const utf=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
  const FORMAT='core-ai-vault/1', SESSION='core-ai-device-session/1', IDLE=15*60*1000;
  const SLOT='active', SIGNAL='core-ai.device-session.changed/1', REVOKED='core-ai.device-session.revoked/1';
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
    if(v.trainedAdapter){
      const a=v.trainedAdapter;
      if(a.base!=='15852e8c16360a2fea060d615a32b45270f8a8fc'||!(/^[a-f0-9]{64}$/.test(a.sha||''))||
        !Number.isInteger(a.bytes)||a.bytes<1000||a.bytes>200000||typeof a.data!=='string'||a.data.length>270000||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(a.data)||un64(a.data).length!==a.bytes||!Number.isFinite(a.time))
        throw Error('Invalid private trained adapter.');
    }
    if(v.datasetLearning){
      const d=v.datasetLearning;
      if(typeof d.source!=='string'||d.source.length>100||!d.source.trim()||!Number.isFinite(d.time)||d.time<0||!(/^[a-f0-9]{64}$/.test(d.digest||'')))throw Error('Invalid dataset learning state.');
      window.CoreDatasetLearning.verify(d);
    }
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
      const req=indexedDB.open('core-ai-profiles-v1',2);
      let blocked=false;
      req.onupgradeneeded=()=>{
        if(!req.result.objectStoreNames.contains('profiles'))req.result.createObjectStore('profiles',{keyPath:'id'});
        if(!req.result.objectStoreNames.contains('sessions'))req.result.createObjectStore('sessions',{keyPath:'slot'});
      };
      req.onblocked=()=>{blocked=true;dbPromise=null;reject(Error('Close older CORE AI tabs, then reopen to update local encrypted storage.'));};
      req.onerror=()=>{dbPromise=null;reject(Error('Browser storage is unavailable.'));};
      req.onsuccess=()=>{
        if(blocked){req.result.close();return;}
        const conn=req.result;
        conn.onversionchange=()=>{conn.close();dbPromise=null;memoryLock();};
        resolve(conn);
      };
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
  async function readSession(){
    const conn=await db();
    return new Promise((ok,fail)=>{
      const req=conn.transaction('sessions').objectStore('sessions').get(SLOT);
      req.onsuccess=()=>ok(req.result);
      req.onerror=()=>fail(Error('Cannot check remembered sign-in.'));
    });
  }
  const sameSession=(a,b)=>!!a&&!!b&&a.id===b.id&&a.sid===b.sid;
  const revoked=sid=>{try{return !!sid&&localStorage.getItem(REVOKED)===sid;}catch{return !!sid;}};
  const canRemember=()=>{try{localStorage.setItem(SIGNAL,uid());return true;}catch{return false;}};
  const tombstone=sid=>{try{if(sid)localStorage.setItem(REVOKED,sid);return true;}catch{return false;}};
  const signal=()=>{try{localStorage.setItem(SIGNAL,uid());}catch{}};
  async function claimSession(record){
    const conn=await db();
    return new Promise((ok,fail)=>{
      const tx=conn.transaction('sessions','readwrite'),store=tx.objectStore('sessions');
      let conflict=false;
      const r=store.get(SLOT);
      r.onsuccess=()=>{
        if(r.result){conflict=true;tx.abort();return;}
        try{store.add(record);}catch{tx.abort();}
      };
      tx.oncomplete=()=>ok();
      tx.onabort=()=>fail(Object.assign(Error(conflict?'An account is already signed in on this device. Reopen CORE AI and log out first.':'This browser could not safely remember the sign-in.'),{conflict}));
    });
  }
  async function revokeSession(expected){
    const conn=await db();
    return new Promise((ok,fail)=>{
      const tx=conn.transaction('sessions','readwrite'),store=tx.objectStore('sessions');
      const r=store.get(SLOT);
      r.onsuccess=()=>{if(sameSession(r.result,expected))store.delete(SLOT);};
      tx.oncomplete=()=>ok();
      tx.onabort=()=>fail(Error('Could not remove the remembered session. Clear this site’s browser data if you need to remove access.'));
    });
  }
  // The active device session check and encrypted profile revision update share a
  // transaction, preventing delayed work from writing after logout or a switch.
  async function replace(id,prior,entry,sid=null){
    const conn=await db();
    return new Promise((ok,fail)=>{
      const tx=conn.transaction(['profiles','sessions'],'readwrite'), store=tx.objectStore('profiles'),sessions=tx.objectStore('sessions');
      let conflict=false,sessionConflict=false;
      const session=sessions.get(SLOT);
      session.onsuccess=()=>{
        const active=session.result;
        if(sid?(!active||active.sid!==sid||active.id!==id||revoked(sid)):!!active){sessionConflict=true;tx.abort();return;}
        const r=store.get(id);
        r.onsuccess=()=>{
          if((r.result?.revision??null)!==prior){conflict=true;tx.abort();return;}
          if(entry)store.put(entry);
          else{store.delete(id);if(sid)sessions.delete(SLOT);}
        };
      };
      tx.oncomplete=()=>ok();
      tx.onabort=()=>fail(Error(sessionConflict?'The device sign-in changed. Log in again.':conflict?'Profile changed in another tab. Log out, then sign in to refresh.':'Cannot save. Check browser storage space.'));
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
  function validateRecord(r,id){
    if(!r||r.schema!==FORMAT||r.id!==id||typeof r.cipher!=='string'||typeof r.salt!=='string'||r.salt.length!==24||
      typeof r.iv!=='string'||r.iv.length!==16||typeof r.revision!=='string'||r.revision.length!==36||
      Object.keys(r).sort().join(',')!=='cipher,id,iv,revision,salt,schema')
      throw Error('Check the profile name or encrypted backup.');
  }
  async function decodeKey(r,id,key){
    validateRecord(r,id);
    return shape(JSON.parse(decoder.decode(await crypto.subtle.decrypt(params(r),key,un64(r.cipher)))));
  }
  async function decode(r,id,pass){
    validateRecord(r,id);
    try{
      const key=await derive(pass,r.salt);
      return {key,data:await decodeKey(r,id,key)};
    }catch{throw Error('Cannot unlock. Check your passphrase and the integrity of the backup.');}
  }
  const sessionParams=r=>({name:'AES-GCM',iv:un64(r.iv),additionalData:utf.encode(JSON.stringify([SESSION,r.slot,r.id,r.salt,r.sid]))});
  const nonextractable=k=>!!k&&k.type==='secret'&&k.extractable===false&&k.algorithm?.name==='AES-GCM'&&k.algorithm.length===256&&
    Array.from(k.usages||[]).sort().join(',')==='decrypt,encrypt';
  async function sealSession(profile){
    if(!nonextractable(profile.key))throw Error('Cannot safely remember this key.');
    const r={schema:SESSION,slot:SLOT,id:profile.id,salt:profile.salt,sid:uid(),key:profile.key,iv:b64(crypto.getRandomValues(new Uint8Array(12)))};
    const meta={name:profile.name,id:r.id,salt:r.salt,sid:r.sid};
    r.cipher=b64(await crypto.subtle.encrypt(sessionParams(r),r.key,utf.encode(JSON.stringify(meta))));
    return r;
  }
  async function openSession(r){
    if(!r||r.schema!==SESSION||r.slot!==SLOT||typeof r.id!=='string'||r.id.length!==44||
       typeof r.salt!=='string'||r.salt.length!==24||typeof r.sid!=='string'||r.sid.length!==36||
       typeof r.iv!=='string'||r.iv.length!==16||typeof r.cipher!=='string'||r.cipher.length>4096||!nonextractable(r.key)||
       Object.keys(r).sort().join(',')!=='cipher,id,iv,key,salt,schema,sid,slot')throw Error('Invalid remembered sign-in.');
    const meta=JSON.parse(decoder.decode(await crypto.subtle.decrypt(sessionParams(r),r.key,un64(r.cipher))));
    if(!meta||Object.keys(meta).sort().join(',')!=='id,name,salt,sid'||meta.id!==r.id||meta.salt!==r.salt||meta.sid!==r.sid||
       typeof meta.name!=='string'||!meta.name||meta.name.length>50||E.clean(meta.name)!==meta.name)throw Error('Remembered sign-in integrity check failed.');
    const vault=await get(r.id);
    if(!vault||vault.salt!==r.salt)throw Error('Remembered account not found.');
    const state=await decodeKey(vault,r.id,r.key);
    return {state,next:{id:r.id,salt:r.salt,key:r.key,sid:r.sid,name:meta.name,revision:vault.revision}};
  }

  let data=fresh(), account=null, generation=0, timer, timerEnd=0, queue=Promise.resolve(), previousSid=null, checking=false;
  const live=x=>!x.expires||x.expires>now();
  function prune(d){
    d.facts=d.facts.filter(live);d.lessons=d.lessons.filter(live);
    return d;
  }
  const bus=typeof BroadcastChannel==='function'?new BroadcastChannel('core-ai-learning-v1'):null;
  const emit=(reset,restoring=false)=>window.dispatchEvent(new CustomEvent('coreprofile',{detail:{reset,restoring}}));
  function touch(){
    if(account?.sid){clearTimeout(timer);timerEnd=0;return;}
    if(!account&&!data.turns.length&&!data.facts.length&&!data.lessons.length&&!data.workspace&&!data.settings.adaptation&&!data.settings.personal&&!data.settings.appearance)return;
    if(timerEnd&&now()>=timerEnd){memoryLock();return;}
    clearTimeout(timer);timerEnd=now()+IDLE;timer=setTimeout(memoryLock,IDLE);
  }
  function memoryLock(restoring=false){
    generation++;clearTimeout(timer);timerEnd=0;
    data=fresh();account=null;window.CoreDatasetLearning?.clear();emit(true,restoring);
  }
  function checkTime(){if(timerEnd&&now()>=timerEnd)memoryLock();}
  function publish(id,revision){bus?.postMessage({id,revision});if(account?.sid)signal();}
  function invalidate(sid,id){
    bus?.postMessage({revoked:true,sid,id});signal();
  }
  function logout(){
    const prior=account;
    if(!prior?.sid){memoryLock();return Promise.resolve();}
    // Immediately invalidate this document and other tabs, even if a storage
    // transaction later fails. The tombstone is a random session ID, not a key.
    tombstone(prior.sid);
    const removal=revokeSession(prior).then(()=>{invalidate(prior.sid,prior.id);}).catch(err=>{invalidate(prior.sid,prior.id);throw err;});
    queue=Promise.allSettled([queue,removal]).then(()=>{});
    memoryLock();invalidate(prior.sid,prior.id);
    return removal;
  }
  async function syncSession(){
    const prior=account;
    if(!prior?.sid||checking)return;
    checking=true;
    try{
      const active=await readSession();
      if(account!==prior)return;
      if(!sameSession(active,prior)||revoked(prior.sid)){memoryLock();return;}
      const vault=await get(prior.id);
      if(account!==prior)return;
      if(!vault){memoryLock();return;}
      if(vault.revision!==prior.revision){
        memoryLock(true);
        if(!await resume(prior.sid))emit(true);
      }
    }catch{if(account===prior)memoryLock();}
    finally{checking=false;}
  }
  if(bus)bus.onmessage=e=>{
    if(!account)return;
    if(e.data?.revoked&&e.data.sid===account.sid){memoryLock();return;}
    if(e.data?.opened&&e.data.id!==account.id){memoryLock();return;}
    if(e.data?.id===account.id&&e.data.revision!==account.revision){
      if(account.sid)void syncSession();else memoryLock();
    }
  };
  window.addEventListener('storage',e=>{
    if(e.key===REVOKED&&e.newValue&&e.newValue===account?.sid){memoryLock();return;}
    if(e.key===SIGNAL||e.key===REVOKED||e.key===null)void syncSession();
  });
  for(const ev of ['keydown','pointerdown','input'])window.addEventListener(ev,touch,{passive:true});
  window.addEventListener('pagehide',()=>{previousSid=account?.sid||null;memoryLock(true);});
  document.addEventListener('visibilitychange',()=>{checkTime();if(!document.hidden)void syncSession();});
  window.addEventListener('focus',()=>{void syncSession();});
  // Fallback for a suspended tab or browsers without a working cross-tab channel.
  setInterval(()=>{if(account?.sid&&!document.hidden)void syncSession();},2500);
  function ensure(g){if(g!==generation) throw Error('The profile changed. Please try again.');}
  function serialize(fn){
    const g=generation;
    const task=queue.then(()=>{checkTime();ensure(g);return fn(g);});
    queue=task.catch(()=>{});
    return task;
  }
  function open(name,pass,action,backup=null){
    return unlock(name,pass,action,backup,null,false);
  }
  async function hasAccount(scope){return !!(await get(await ident("",scope)));}
  async function openAccount({scope,label,legacyScope},pass,action,backup,allowed,remember=false){
    if(allowed!==true)throw Error('Allow local storage to open an account.');
    if(!/^(?:email|phone|verified):[^\s]{5,320}$/u.test(scope)||!label)throw Error('Check the sign-in details.');
    return unlock(label,pass,action,backup,scope,remember===true,legacyScope);
  }
  async function unlock(name,pass,action,backup,scope,remember,legacyScope=null) {
    if(!['create','unlock','restore','migrate'].includes(action))throw Error('Choose an account action.');
    name=E.clean(name);
    if(!name||name.length>50||!pass||pass.length>512)throw Error('Enter a profile name and passphrase.');
    if(action==='create'&&pass.length<12)throw Error('Use at least 12 characters for the passphrase.');
    return serialize(async g=>{
      if(account)throw Error('Log out before switching accounts.');
      if(await readSession())throw Error('An account is already signed in on this device. Reopen CORE AI and log out first.');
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
        const migrate=action==='migrate',restore=action==='restore'||migrate;
        if(migrate&&(!scope?.startsWith('verified:firebase:')||!legacyScope||existing))throw Error('Recover only into a new verified vault.');
        if(scope&&!restore&&!existing)throw Error('No matching account in this browser. Check the sign-in method, create an account or restore a backup.');
        if(restore&&existing)throw Error('This profile already exists. Restore in a fresh browser profile to avoid overwriting it.');
        const r=migrate?await get(await ident('',legacyScope)):restore?backup:existing;
        if(migrate&&!r)throw Error('No older matching local data found.');
        // Migrate only an explicitly selected legacy vault or backup matching
        // the verified email, with the original passphrase. Never overwrite either vault.
        if(restore&&legacyScope&&r?.id!==id&&r?.id===await ident("",legacyScope)){
          const result=await decode(r,r.id,pass);
          const salt=b64(crypto.getRandomValues(new Uint8Array(16)));
          next={id,name,salt,key:await derive(pass,salt)};
          state=result.data;
          const migrated=await seal(next,state);
          ensure(g);await replace(id,null,migrated);next.revision=migrated.revision;
        }else{
          const result=await decode(r,id,pass);
          next={id,name,salt:r.salt,key:result.key,revision:r.revision};
          state=result.data;
          if(restore){ensure(g);await replace(id,null,r);}
        }
      }
      const authEmail=scope?.startsWith('email:')?scope.slice(6):scope?.startsWith('verified:firebase:')&&legacyScope?.startsWith('email:')?legacyScope.slice(6):'';
      if(authEmail){
        const identity={kind:scope.startsWith('verified:')?'verified':'local',email:authEmail};
        if(state.settings.identity?.email!==identity.email||state.settings.identity?.kind!==identity.kind){
          state.settings.identity=identity;
          const updated=await seal(next,state);ensure(g);
          await replace(id,next.revision,updated);next.revision=updated.revision;
        }
      }
      if(remember&&canRemember()){
        const record=await sealSession(next);ensure(g);
        try{
          await claimSession(record);ensure(g);
          const saved=await readSession();
          if(!sameSession(saved,record)||revoked(record.sid))throw Error('Remembered sign-in changed.');
          const restored=await openSession(saved);ensure(g);
          if(revoked(record.sid)||!sameSession(await readSession(),record))throw Error('Remembered sign-in changed.');
          ensure(g);next=restored.next;state=restored.state;
        }catch(err){
          // If persistence was unavailable, keep memory-only sign-in only when
          // no competing session exists. Never leave a stale durable key behind.
          await revokeSession(record).catch(()=>{tombstone(record.sid);});
          ensure(g);if(err.conflict||await readSession())throw err;
        }
      }
      ensure(g);data=prune(state);account=next;generation++;touch();emit(true);
      bus?.postMessage({opened:true,id:next.id,revision:next.revision});if(next.sid)signal();
    });
  }
  // Only a fresh document may restore whichever remembered account is active.
  // BFCache and same-account refresh pass their prior SID to forbid silent switching.
  function resume(expectedSid=null){
    return serialize(async g=>{
      if(account)return true;
      const row=await readSession();ensure(g);
      if(!row||expectedSid&&row.sid!==expectedSid)return false;
      try{
        if(revoked(row.sid))throw Error('Remembered sign-in revoked.');
        const {state,next}=await openSession(row);ensure(g);
        const current=await readSession();ensure(g);
        if(!sameSession(current,row)||revoked(row.sid))return false;
        data=prune(state);account=next;generation++;touch();emit(true);return true;
      }catch(err){
        ensure(g);await revokeSession(row).catch(()=>{tombstone(row.sid);});invalidate(row.sid,row.id);return false;
      }
    }).catch(()=>false);
  }
  function resumePrevious(){const sid=previousSid;previousSid=null;return sid?resume(sid):Promise.resolve(false);}
  function change(fn){
    return serialize(async g=>{
      const next=prune(structuredClone(data));
      const out=fn(next);
      if(account){
        const prior=account.revision,record=await seal(account,next);
        ensure(g);await replace(record.id,prior,record,account.sid||null);ensure(g);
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
    return {...copy,profile:account?.name||'',persistent:!!account?.sid,generation};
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
        const {id,revision,sid}=account;
        await replace(id,revision,null,sid||null);if(sid){tombstone(sid);invalidate(sid,id);}else publish(id,null);
      }
      ensure(g);memoryLock();
    });
  }
  function liveLanguage(value){
    checkTime();
    if(value===undefined)return account?data.settings.liveLanguage||'':'';
    if(!account||!['','en-IN','en-US','hi-IN','te-IN','ta-IN','bn-IN','mr-IN','gu-IN','kn-IN','ml-IN','es-ES','fr-FR','de-DE','pt-BR','it-IT','ja-JP','zh-CN','ko-KR','ar-SA'].includes(value))return Promise.reject(Error('Unlock a local account first.'));
    return change(d=>{if(value)d.settings.liveLanguage=value;else delete d.settings.liveLanguage;});
  }
  function liveOptions(value){
    checkTime();
    const sanitize=o=>({
      pace:['slow','normal','fast'].includes(o.pace)?o.pace:'normal',
      scan:['slow','normal','fast'].includes(o.scan)?o.scan:'normal',
      preferred:['command','projects','code','settings','memory'].includes(o.preferred)?o.preferred:'code',
      noteText:/^#[a-f0-9]{6}$/i.test(o.noteText)?o.noteText:'#eaffff',
      noteBg:/^#[a-f0-9]{6}$/i.test(o.noteBg)?o.noteBg:'#101c30',
      review:o.review===true,brief:o.brief===true,focus:o.focus===true,
      key:['Space','KeyL','off'].includes(o.key)?o.key:'Space',
      rules:typeof o.rules==='string'?o.rules.trim().slice(0,260):''
    });
    if(value===undefined)return account&&data.settings.liveOptions?sanitize(data.settings.liveOptions):null;
    if(!account)return Promise.reject(Error('Unlock a local account first.'));
    return change(d=>{if(value)d.settings.liveOptions=sanitize(value);else delete d.settings.liveOptions;});
  }
  // Display details are encrypted independently of the stable vault identifier.
  const cleanProfileEmail=value=>{
    const email=String(value||'').trim().toLowerCase();
    if(email&&(email.length>254||!/^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/u.test(email)))throw Error('Enter a complete email address.');
    return email;
  };
  const cleanPhoto=value=>{
    if(!value)return '';
    if(typeof value!=='string'||value.length>370000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Choose a supported profile photo.');
    return value;
  };
  function personal(value){
    checkTime();
    const old=data.settings.personal||{}, identity=data.settings.identity||{};
    if(value===undefined){
      let email='',photo='';
      try{email=cleanProfileEmail(old.email??identity.email);photo=cleanPhoto(old.photo);}catch{}
      return {name:typeof old.name==='string'?old.name.slice(0,50):account?.name||'Guest',email,photo,signInEmail:typeof identity.email==='string'?identity.email:'',online:identity.kind==='verified',saved:!!account};
    }
    const name=String(value.name||'').trim();
    if(!name||name.length>50||/[\x00-\x1f\x7f]/.test(name))return Promise.reject(Error('Enter a profile name of 1–50 characters.'));
    const email=cleanProfileEmail(value.email),photo=cleanPhoto(value.photo);
    return change(d=>{d.settings.personal={name,email,photo};});
  }
  async function matchesAccount(scope){
    const g=current(),id=account?.id;
    if(!id)return false;
    return await ident('',scope)===id&&g===current()&&account?.id===id;
  }
  // Appearance belongs to the same encrypted local account. Guest choices are
  // temporary and never assigned to the next person who signs in.
  const appearanceModes=['dark','light','dim','lights-out','system'], appearanceAccents=['violet','blue','emerald','rose','amber','graphite'];
  const validGlass=value=>Number.isInteger(value)&&value>=0&&value<=100;
  // The old 35% default was saved even when a user only changed the theme.
  // Move that legacy default to clear; keep explicitly different choices.
  const savedGlass=old=>validGlass(old.glass)&&(old.glassVersion===2||old.glass!==35)?old.glass:0;
  function appearance(value){
    checkTime();
    const old=data.settings.appearance||{};
    if(value===undefined)return {
      mode:appearanceModes.includes(old.mode)?old.mode:'dark',
      accent:appearanceAccents.includes(old.accent)?old.accent:'violet',
      glass:savedGlass(old),
      saved:!!account
    };
    if(!value||!appearanceModes.includes(value.mode)||!appearanceAccents.includes(value.accent))
      return Promise.reject(Error('Choose a supported theme and accent colour.'));
    if(value.glass!==undefined&&!validGlass(value.glass))return Promise.reject(Error('Glass tint must be between 0 and 100.'));
    return change(d=>{const prior=d.settings.appearance||{};d.settings.appearance={mode:value.mode,accent:value.accent,glass:value.glass??savedGlass(prior),glassVersion:2};});
  }
  // Optional buddy appearance is profile data, never a model prompt or lesson.
  const buddyKinds=['ghost','rage','grump','joy','melancholy','sleepy','playful','girl-spark','girl-bold','boy-chill','boy-hype','sentinel','doom','thor','spiderman','ironman'];
  const legacyBuddyKinds=Object.freeze({fox:'joy',cat:'playful',panda:'sleepy',rabbit:'joy',penguin:'melancholy',robot:'sentinel',koala:'sleepy',bear:'grump',dragon:'rage'});
  const validBuddyName=n=>typeof n==='string'&&n.trim()===n&&n.length>0&&Array.from(n).length<=24&&!/[\p{C}<>]/u.test(n);
  const validBuddyPosition=p=>p===null||(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);
  const buddyPos=p=>validBuddyPosition(p)&&p?{x:p.x,y:p.y}:null;
  function buddy(value){
    checkTime();const old=data.settings.buddy||{};
    if(value===undefined)return {enabled:old.enabled===true,kind:buddyKinds.includes(old.kind)?old.kind:(Object.hasOwn(legacyBuddyKinds,old.kind)?legacyBuddyKinds[old.kind]:'ghost'),name:validBuddyName(old.name)?old.name:'Buddy',position:buddyPos(old.position),saved:!!account};
    if(!value||typeof value.enabled!=='boolean'||!buddyKinds.includes(value.kind)||!validBuddyName(value.name))
      return Promise.reject(Error('Choose a buddy and enter a name of 1–24 characters.'));
    const next={enabled:value.enabled,kind:value.kind,name:value.name};
    return change(d=>{d.settings.buddy={...next,position:buddyPos(d.settings.buddy?.position)};});
  }
  function buddyPosition(value){
    if(!validBuddyPosition(value))return Promise.reject(Error('Invalid Buddy position.'));
    const position=buddyPos(value);
    return change(d=>{d.settings.buddy={...(d.settings.buddy||{}),position};});
  }
  function canRestoreThread(id){
    checkTime();return !!account&&data.settings.history&&typeof id==='string'&&data.turns.some(t=>t.threadId===id);
  }
  // Dataset knowledge has its own bounded compartment in the encrypted vault.
  // It can never overwrite explicit user corrections or the base model.
  function trainedAdapter(){checkTime();return data.trainedAdapter?structuredClone(data.trainedAdapter):null;}
  async function saveTrainedAdapter(bytes,sha,owner){
    if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<1000||bytes.byteLength>200000||!(/^[a-f0-9]{64}$/.test(sha||'')))throw Error('Invalid candidate adapter.');
    const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    if(actual!==sha||new TextDecoder().decode(bytes.slice(0,4))!=='GGUF')throw Error('Candidate integrity check failed.');
    return change(d=>{
      if(owner!==generation||!d.settings.recall)throw Error('Profile changed; candidate not saved.');
      d.trainedAdapter={base:'15852e8c16360a2fea060d615a32b45270f8a8fc',sha,bytes:bytes.byteLength,data:b64(bytes),time:now()};
    });
  }
  function clearTrainedAdapter(){return change(d=>{delete d.trainedAdapter;});}
  function datasetState(){
    checkTime();
    const d=data.datasetLearning;
    return d?{source:d.source,time:d.time,digest:d.digest,rows:d.rows.length,metrics:structuredClone(d.metrics),paused:!data.settings.recall}:null;
  }
  function datasetInstall(result,source,owner,digest){
    const checked=window.CoreDatasetLearning.verify(result);
    if(typeof source!=='string'||!source.trim()||source.length>100||!/^[a-zA-Z0-9 ._-]+$/.test(source))throw Error('Invalid dataset source label.');
    if(!/^[a-f0-9]{64}$/.test(digest||''))throw Error('Invalid dataset checksum.');
    return change(d=>{
      if(owner!==generation||!d.settings.recall)throw Error('The profile changed or memory was paused; dataset was not installed.');
      d.datasetLearning={...checked,source,time:now(),digest};
      window.CoreDatasetLearning.clear();
      return true;
    });
  }
  function datasetReset(){
    return change(d=>{delete d.datasetLearning;window.CoreDatasetLearning.clear();});
  }
  function datasetAnswer(q){
    checkTime();
    if(!data.settings.recall||window.CoreFoundation?.textVariant()==='trained'&&window.BrowserLM?.selected()==='foundation')return null;
    // Manual reviewed answers always win; only independently invoked simple
    // questions can use the dataset reference, not a prompt received by a tool.
    if(data.lessons.filter(live).length&&new E.Classifier(data.lessons.filter(live)).match(q))return null;
    return window.CoreDatasetLearning.match(data.datasetLearning,q);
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
  function finish(ticket,answer,local=false,drawing=null,site=null,lookup=null){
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
      if(lookup)d.turns[i].lookup=structuredClone(lookup);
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
  async function answer(question,allowDataset=true){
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
    return hit?local(hit.row.answer,hit.route,{lesson:hit.row}):(allowDataset?datasetAnswer(question):null);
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
  function adaptation(action,sample,token){
    checkTime();
    const module=window.CoreAdapt;
    if(!module)throw Error('Preference learning is unavailable.');
    if(action===undefined){
      const model=module.read(data.settings.adaptation);
      return {...model,enabled:model.enabled&&data.settings.recall,paused:!data.settings.recall,saved:!!account};
    }
    if(token!==undefined&&token!==generation)return Promise.resolve(false);
    return change(d=>{
      if(action==='clear')delete d.settings.adaptation;
      else d.settings.adaptation=module.update(d.settings.adaptation,action,sample,d.settings.recall);
      return true;
    });
  }
  window.CoreProfile=Object.freeze({adaptation,current,view,open,openAccount,hasAccount,workspace,updateWorkspace,lock:logout,logout,resume,resumePrevious,backup,erase,configure,appearance,personal,matchesAccount,buddy,buddyPosition,canRestoreThread,liveLanguage,liveOptions,fact,teach,remove,answer,begin,finish,updateSite,rate,preferences,log,star,datasetState,datasetInstall,datasetReset,datasetAnswer,trainedAdapter,saveTrainedAdapter,clearTrainedAdapter});
})();
