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
  function identify(scope,label,legacyScope=null){
    const ref=Object.freeze({label});
    fields.set(ref,{scope,label,legacyScope,time:Date.now(),generation:window.CoreProfile.current()});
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
  // Firebase Auth is loaded only after explicit selection. No Firestore,
  // Storage, Analytics or admin credential is included in the web client.
  const firebaseCfg=window.CoreFirebaseConfig||{};
  const firebaseEnabled=!!(firebaseCfg.apiKey&&firebaseCfg.projectId&&firebaseCfg.authDomain&&firebaseCfg.appId);
  let firebasePromise;
  async function loadFirebase(){
    if(!firebaseEnabled)throw Error('Online account sign-in is not configured.');
    if(!window.isSecureContext)throw Error('Use a secure HTTPS browser for online sign-in.');
    if(!firebasePromise)firebasePromise=(async()=>{
      const [app,api]=await Promise.all([
        import('https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js')
      ]);
      const auth=api.getAuth(app.initializeApp(firebaseCfg,'core-ai-auth'));
      await api.setPersistence(auth,api.inMemoryPersistence);
      return {api,auth};
    })().catch(()=>{firebasePromise=null;throw Error('Could not load online sign-in. Check your internet connection and retry.');});
    return firebasePromise;
  }
  function authError(error){
    const code=error?.code||'';
    const messages={
      'auth/email-already-in-use':'An account already exists. Sign in or reset its password.',
      'auth/invalid-credential':'Incorrect email or password.',
      'auth/user-disabled':'This online account has been restricted. Contact CORE AI support.',
      'auth/too-many-requests':'Too many attempts. Please wait and try again.',
      'auth/network-request-failed':'Cannot reach online sign-in. Check your connection.',
      'auth/popup-closed-by-user':'Google sign-in was cancelled.',
      'auth/popup-blocked':'Allow the Google sign-in popup and try again.',
      'auth/account-exists-with-different-credential':'Use your original sign-in method for this email.',
      'auth/weak-password':'Choose a stronger account password.',
      'auth/invalid-email':'Enter a valid email address.'
    };
    return Error(messages[code]||'Online sign-in could not be completed. Try again.');
  }
  async function online(action,email,password,valid=()=>true){
    const {api,auth}=await loadFirebase();
    if(!valid())throw stale();
    let result;
    try{
      if(action==='reset'){
        await api.sendPasswordResetEmail(auth,normalize('email',email));
        return {message:'If that account exists, a password reset email has been requested.'};
      }
      if(action==='google')result=await api.signInWithPopup(auth,new api.GoogleAuthProvider());
      else if(action==='create')result=await api.createUserWithEmailAndPassword(auth,normalize('email',email),password);
      else if(action==='login')result=await api.signInWithEmailAndPassword(auth,normalize('email',email),password);
      else throw stale();
      if(!valid())throw stale();
      // Firebase returns an authenticated user from the configured project,
      // never trust an email typed into the form as an account identity.
      const user=result.user;
      if(!user?.emailVerified){
        try{await api.sendEmailVerification(user);}
        catch{return {message:'Email is not verified. Please check your inbox or try again later.'};}
        return {message:'Verification email sent. Open it, then sign in again.'};
      }
      if(!user.uid||user.uid.length>128||/\s/.test(user.uid)||!user.email)throw stale();
      const address=normalize('email',user.email);
      return {ref:identify('verified:firebase:'+firebaseCfg.projectId+':'+user.uid,mask('email',address),'email:'+address)};
    }catch(e){if(action==='reset'&&e?.code==='auth/user-not-found')return {message:'If that account exists, a password reset email has been requested.'};throw authError(e);}
    finally{await api.signOut(auth).catch(()=>{});}
  }
  // A fresh password sign-in must identify exactly the active local vault.
  // The new address is not trusted until Firebase verifies it and the user signs in again.
  async function changeOnlineEmail(currentEmail,password,newEmail,valid=()=>true){
    const g=window.CoreProfile.current(),newAddress=normalize('email',newEmail),oldAddress=normalize('email',currentEmail);
    if(newAddress===oldAddress)throw Error('Choose a different email address.');
    const {api,auth}=await loadFirebase();
    const active=()=>valid()&&g===window.CoreProfile.current();
    if(!active())throw stale();
    try{
      const {user}=await api.signInWithEmailAndPassword(auth,oldAddress,password);
      if(!active()||!user?.emailVerified||!user.uid||!await window.CoreProfile.matchesAccount('verified:firebase:'+firebaseCfg.projectId+':'+user.uid)||!active())
        throw Error('Sign in with the same verified account as this profile.');
      await api.verifyBeforeUpdateEmail(user,newAddress);
      if(!active())throw stale();
      return 'Verification email sent. Open it, then log out and sign in using the new email. Your existing vault and chats stay intact.';
    }catch(e){if(e?.code)throw authError(e);throw e;}
    finally{await api.signOut(auth).catch(()=>{});}
  }
  async function hasStorage(ref){
    const id=fields.get(ref);
    if(!id||Date.now()-id.time>validTime||window.CoreProfile.current()!==id.generation)throw stale();
    return window.CoreProfile.hasAccount(id.scope);
  }
  async function hasLegacyStorage(ref){
    const id=fields.get(ref);
    if(!id||Date.now()-id.time>validTime||window.CoreProfile.current()!==id.generation)throw stale();
    return !!id.legacyScope&&window.CoreProfile.hasAccount(id.legacyScope);
  }
  window.CoreAccounts=Object.freeze({enabled,local,saveHere,sendCode,verify,oauth,finish,firebaseEnabled,loadFirebase,online,changeOnlineEmail,hasStorage,hasLegacyStorage});
})();
