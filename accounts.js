// Local passphrases and messages never enter the verification requests.
(() => {
  'use strict';
  const cfg=window.CoreSignInConfig||{};
  const enabled=/^https:\/\/[a-z0-9]{12,32}\.supabase\.co$/.test(cfg.url)&&
    /^sb_publishable_[a-z0-9_-]{12,160}$/i.test(cfg.publishableKey);
  const base=cfg.url+'/auth/v1';
  const fields=new WeakMap();
  const validTime=10*60*1000;
  const stale=()=>Error('Sign-in expired. Start again.');
  const address=()=>{
    const u=new URL(location.href);
    if(u.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(u.hostname))throw Error('Use HTTPS for sign-in.');
    return u.origin+u.pathname;
  };
  const key=()=>'core-ai.pkce.'+location.pathname;
  function normalize(type,input){
    let value=String(input||'').trim();
    if(type==='email'){
      value=value.toLowerCase();
      if(value.length>254||!/^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/u.test(value))throw Error('Enter a complete email address.');
    }else if(type==='phone'){
      value=value.replace(/[\s().-]/g,'');
      if(!/^\+[1-9]\d{7,14}$/.test(value))throw Error('Enter the country code starting with + and your phone number.');
    }else throw Error('Choose email or phone.');
    return value;
  }
  const mask=(type,v)=>type==='email'?v[0].toUpperCase()+'•••@'+v.split('@')[1].slice(0,24):'Phone ••• '+v.slice(-3);
  function identify(scope,label){
    const ref=Object.freeze({label});
    fields.set(ref,{scope,label,time:Date.now(),generation:window.CoreProfile.current()});
    return ref;
  }
  function local(type,input){
    const v=normalize(type,input);
    return identify(type+':'+v,mask(type,v));
  }
  async function saveHere(ref,pass,action,backup,consent,valid=()=>true,remember=false){
    const id=fields.get(ref);
    if(!consent)throw Error('Choose whether to use encrypted storage on this device.');
    if(!id||Date.now()-id.time>validTime||window.CoreProfile.current()!==id.generation)throw stale();
    if(!window.isSecureContext||!crypto.subtle)throw Error('Open CORE AI over HTTPS or localhost to use an account.');
    if(action==='create'&&pass.length<12)throw Error('Use a passphrase of at least 12 characters.');
    if(!pass||pass.length>512)throw Error('Enter your local passphrase.');
    if(!valid())throw stale();
    // The browser may grant or decline persistent status silently. Best-effort storage
    // still works after the explicit in-app permission below.
    let retained=false;
    try{retained=!!(await navigator.storage?.persist?.());}catch{}
    if(!valid()||id.generation!==window.CoreProfile.current())throw stale();
    await window.CoreProfile.openAccount(id,pass,action,backup,true,remember===true);
    fields.delete(ref);
    return retained;
  }
  function requireProvider(){
    if(!enabled)throw Error('Verified sign-in needs a configured provider. Local accounts and guest mode work now.');
  }
  async function request(path,payload,token){
    requireProvider();
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    const headers={apikey:cfg.publishableKey,'Content-Type':'application/json'};
    if(token)headers.Authorization='Bearer '+token;
    try{
      const response=await fetch(base+path,{method:payload?'POST':'GET',headers,
        body:payload?JSON.stringify(payload):undefined,redirect:'error',credentials:'omit',
        cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
      if(response.status===429)throw Error('Too many attempts. Please wait before trying again.');
      if(!response.ok)throw Error('The provider could not verify this request. Check your details or request a new code.');
      return response.status===204?{}:await response.json();
    }catch(e){
      if(e instanceof TypeError||e.name==='AbortError')throw Error('Cannot reach the sign-in provider. Check your connection.');
      throw e;
    }finally{clearTimeout(timer);}
  }
  async function sendCode(type,input){
    const value=normalize(type,input);
    await request('/otp',{[type]:value,create_user:true,...(type==='phone'?{channel:'sms'}:{})});
    return value;
  }
  async function proof(session,method){
    if(!session?.access_token)throw stale();
    // Check the access token against the configured project. Ignore unverified
    // claims in the callback, email address, local form and browser storage.
    const u=await request('/user',null,session.access_token);
    if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(u?.id)||u.is_anonymous)throw stale();
    if(method==='email'&&!u.email_confirmed_at||method==='phone'&&!u.phone_confirmed_at)throw stale();
    if(['google','github'].includes(method)&&!u.identities?.some(i=>i.provider===method))throw stale();
    const label=u.email?mask('email',normalize('email',u.email)):u.phone?mask('phone',u.phone):'Verified account';
    return identify('verified:'+cfg.url+':'+u.id,label);
  }
  async function verify(type,input,code){
    const value=normalize(type,input);
    if(!/^\d{6,10}$/.test(code))throw Error('Enter the numeric code you received.');
    return proof(await request('/verify',{[type]:value,token:code,type:type==='phone'?'sms':'email'}),type);
  }
  const url64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  async function oauth(provider,valid=()=>true){
    requireProvider();
    if(!['google','github'].includes(provider))throw Error('Unsupported sign-in provider.');
    const redirect=address(),verifier=url64(crypto.getRandomValues(new Uint8Array(48)));
    const challenge=url64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    const u=new URL(base+'/authorize');
    u.searchParams.set('provider',provider);
    u.searchParams.set('redirect_to',redirect);
    u.searchParams.set('code_challenge',challenge);
    u.searchParams.set('code_challenge_method','s256');
    if(!valid())throw stale();
    sessionStorage.setItem(key(),JSON.stringify({verifier,provider,redirect,start:Date.now()}));
    location.assign(u.href);
  }
  // Consume only callbacks from a login started by this tab. The provider handles
  // OAuth state. A random, single-use PKCE verifier binds the code to this tab.
  function finish(){
    if(!enabled)return;
    const u=new URL(location.href),code=u.searchParams.get('code');
    let stored;
    try{stored=sessionStorage.getItem(key());}catch{return;}
    if(!stored)return;
    sessionStorage.removeItem(key());
    if(!code&&!u.searchParams.has('error')&&!u.hash.includes('error='))return;
    history.replaceState(null,'',address());
    return (async()=>{
      const {verifier,provider,redirect,start}=JSON.parse(stored);
      if(!['google','github'].includes(provider)||!code||redirect!==address()||
         !Number.isFinite(start)||start>Date.now()||Date.now()-start>validTime||
         !/^[a-zA-Z0-9_-]{64}$/.test(verifier))throw stale();
      return proof(await request('/token?grant_type=pkce',{auth_code:code,code_verifier:verifier}),provider);
    })();
  }
  window.CoreAccounts=Object.freeze({enabled,local,saveHere,sendCode,verify,oauth,finish});
})();
