(() => {
  'use strict';
  const P=window.CoreProfile,A=window.CoreAccounts,d=document.querySelector('#accountDialog');
  if(!d?.showModal||!P||!A)return;
  const $=sel=>d.querySelector(sel);
  let step=0,choice='email',active=null,timer,previous=null,closing=false;
  const heading=(title,copy)=>'<div class="account-brand"><img src="./assets/core-ai-mark.svg" alt="" width="33" height="33">CORE <span>AI</span></div>'+
    '<h2 id="accountTitle">'+title+'</h2><p>'+copy+'</p>';
  const button=(id,title,style='quiet')=>'<button type="button" class="acc-'+style+'" data-account="'+id+'">'+title+'</button>';
  const submit=text=>'<button type="submit" class="acc-primary">'+text+'</button>';
  const foot='<p class="acc-status" role="alert" aria-live="polite"></p>';
  const note=message=>{if($('.acc-status'))$('.acc-status').textContent=message;};
  function discard(){
    step++;clearTimeout(timer);previous=null;active=null;
    if(d.open)d.close();
    d.replaceChildren();
  }
  function guest(){
    discard();document.querySelector('#promptInput')?.focus();
  }
  function render(content,actions={},run){
    const id=++step;
    clearTimeout(timer);
    d.innerHTML='<form autocomplete="off">'+content+foot+'</form>';
    if(!d.open)d.showModal();
    const valid=()=>id===step&&d.open;
    const act=async handler=>{
      note('');
      const nodes=Array.from(d.querySelectorAll('button'));
      for(const b of nodes)b.disabled=true;
      try{await handler(valid);}
      catch(e){if(valid())note(e.message||'Could not continue. Please try again.');}
      finally{if(valid())for(const b of nodes)b.disabled=false;}
    };
    for(const b of d.querySelectorAll('[data-account]')){
      b.onclick=()=>act(actions[b.dataset.account]);
    }
    $('form').onsubmit=e=>{e.preventDefault();if(run&&!$('button[type=submit]').disabled)act(run);};
    $('input:not([type=file])')?.focus({preventScroll:true});
    // Never keep an unfinished sign-in, identifier or passphrase alive indefinitely.
    timer=setTimeout(()=>{if(valid()){discard();welcome();}},10*60*1000);
  }
  function hasGuest(){
    const s=P.view();
    return s.turns.length||s.facts.length||s.lessons.length||s.workspace||document.querySelector('#promptInput')?.value||
      document.querySelector('#followupInput')?.value||document.querySelector('#codeEditor')?.value;
  }
  function legacy(){
    discard();window.CoreMemoryUI.profile('unlock');
  }
  const idField=()=>choice==='phone'?
    '<label>Phone number<input required id="accountKey" inputmode="tel" type="tel" maxlength="30" placeholder="+91 98765 43210" autocomplete="off"></label>':
    '<label>Email address<input required id="accountKey" type="email" maxlength="254" placeholder="you@example.com" autocomplete="off" autocapitalize="none" spellcheck="false"></label>';
  const select=(cb)=>({email:()=>{choice='email';cb();},phone:()=>{choice='phone';cb();}});
  const toggle=()=>'<div class="acc-tabs" aria-label="Account identifier">'+['email','phone'].map(x=>
    '<button type="button" data-account="'+x+'" aria-pressed="'+(choice===x)+'">'+(x==='email'?'Email':'Phone')+'</button>').join('')+'</div>';
  const passField=confirm=>'<label>Local passphrase<input id="accountPass" type="password" required maxlength="512" autocomplete="off" placeholder="At least 12 characters" minlength="12"></label>'+
    (confirm?'<label>Confirm passphrase<input id="accountRepeat" type="password" required maxlength="512" autocomplete="new-password" minlength="12"></label>':'');
  const providers=()=>A.firebaseEnabled?'':A.enabled?'<div class="acc-divider">Verified sign-in</div><div class="acc-social">'+button('google','Google')+button('github','GitHub')+'</div>'+
    button('otp','Send a code by email or SMS','link')+'<small>The provider handles sign-in. Chats stay on this device.</small>':
    '<details><summary>Google, GitHub and verification codes</summary><p>This site has no identity provider yet. Google, GitHub, email codes and SMS are unavailable. Use a local account or continue as a guest.</p></details>';
  function welcome(action='unlock'){
    // The public Firebase deployment has a single online entry point.
    if(A.firebaseEnabled)return online(action==='create'?'create':'login');
    active=null;previous=null;
    const create=action==='create',restore=action==='restore';
    const title=create?'Create a local account':restore?'Restore your chats':'Sign in to CORE AI';
    const caption=restore?'Use the same login method and passphrase you used for the encrypted backup.':
      'Device-only sign-in uses your '+(choice==='email'?'email':'phone number')+' as a local username. It cannot find accounts on other devices.';
    const secret=create?'Choose a unique passphrase. There’s no reset if you lose it.':'Use your CORE AI passphrase for this browser.';
    render(heading(title,caption)+toggle()+idField()+passField(create)+
      (restore?'<label>Encrypted backup<input type="file" id="accountFile" accept=".json" required></label>':'')+
      '<small>'+secret+'</small>'+submit(restore?'Continue with backup':create?'Continue':'Sign in')+
      button(create||restore?'login':'new',create||restore?'Back to sign in':'Create a local account','link')+
      (create||restore?'':providers())+
      '<div class="acc-guest">'+button('guest','Use as guest')+'<small>Guest chats disappear when you close or reload this tab, end the session or reach the idle limit.</small></div>'+
      (create||restore?'':'<div class="acc-links">'+button('restore','Restore backup','link')+button('legacy','Use profile name','link')+'</div>'),
      {...select(()=>welcome(action)),new:()=>welcome('create'),login:()=>welcome(),restore:()=>welcome('restore'),guest,legacy,
       google:v=>social('google',v),github:v=>social('github',v),otp:()=>otp()},
      async valid=>{
        const ref=A.local(choice,$('#accountKey').value);
        await prepare(ref,action,valid,()=>welcome(action));
      });
  }
  function online(action='login'){
    active=null;previous=null;
    const create=action==='create';
    render(heading(create?'Register CORE AI account':'Sign in to CORE AI',
      'Use your email or Google account on any device. Your chats and encrypted storage stay private on this device.')+
      '<label>Email address<input required id="onlineEmail" type="email" maxlength="254" autocomplete="email" autocapitalize="none" spellcheck="false"></label>'+
      '<label>Account password<input required id="onlinePass" type="password" maxlength="128" minlength="12" autocomplete="'+(create?'new-password':'current-password')+'" placeholder="At least 12 characters"></label>'+
      submit(create?'Create online account':'Sign in')+
      button(create?'login':'register',create?'Already registered? Sign in':'Register a new account','link')+
      (!create?button('reset','Forgot account password?','link'):'')+
      '<div class="acc-divider">Or</div>'+button('googleOnline','Continue with Google')+
      '<small>On a new device, create a private local vault or restore an encrypted backup. Chats are not automatically synced.</small>'+
      button('guest','Use as guest'),
      {login:()=>online(),register:()=>online('create'),guest,
       googleOnline:valid=>performOnline('google','','',valid),
       reset:valid=>performOnline('reset',$('#onlineEmail').value,'',valid)},
      async valid=>{
        let pass=$('#onlinePass').value,email=$('#onlineEmail').value;
        $('#onlinePass').value='';
        await performOnline(action,email,pass,valid);
      });
    // Load Firebase only when the user selects an online authentication action.
  }
  async function performOnline(action,email,pass,valid){
    const result=await A.online(action,email,pass,valid);
    if(!valid())return;
    if(result.ref)await chooseVerified(result.ref,valid);
    else if(result.message)note(result.message);
  }
  async function chooseVerified(ref,valid=()=>true){
    const exists=await A.hasStorage(ref);
    const legacy=!exists&&await A.hasLegacyStorage(ref);
    if(valid())verified(ref,exists?'unlock':'create',legacy);
  }
  async function social(provider,valid){
    if(hasGuest()&&!confirm('Leaving for sign-in will clear this guest workspace. Save any edits first. Continue?'))return;
    await A.oauth(provider,valid);
  }
  function otp(){
    render(heading('Verify your identity','A code will be sent through the configured sign-in service. A new identity may be created. Your carrier may charge for SMS.')+
      toggle()+idField()+submit('Send code')+button('back','Back to local sign-in','link'),
      {...select(otp),back:()=>welcome()},async valid=>{
        const value=await A.sendCode(choice,$('#accountKey').value);
        if(!valid())return;
        render(heading('Enter your code','Enter the one-time code sent to your '+(choice==='phone'?'phone.':'email.'))+
          '<label>Verification code<input required id="accountCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="10"></label>'+
          submit('Verify')+button('back','Back','link'),{back:()=>welcome()},async ok=>{
            const ref=await A.verify(choice,value,$('#accountCode').value.trim());
            if(ok())await chooseVerified(ref,ok);
          });
      });
  }
  function verified(ref,action='unlock',legacy=false){
    const create=action==='create',restore=action==='restore',migrate=action==='migrate';
    render(heading('Identity verified',create?'This is a new device vault. Choose a local passphrase, or restore your encrypted backup below. Your account password and local vault passphrase are separate.':migrate?'Enter the passphrase from your older local account to copy its encrypted records into this verified account. The original vault stays intact.':'Unlock your encrypted records in this browser. Your local passphrase stays on this device.')+
      '<strong id="maskedId"></strong>'+passField(create)+(restore?'<label>Backup<input type="file" id="accountFile" accept=".json" required></label>':'')+
      submit(create?'Create private storage':restore?'Restore':migrate?'Recover existing data':'Unlock')+button('new',create||restore||migrate?'Unlock existing storage':'Create storage on this device','link')+
      (legacy&&!migrate?button('migrate','Recover older local data','link'):'')+
      (!restore?button('backup','Restore encrypted backup','link'):'')+button('cancel','Cancel','link'),
      {new:()=>verified(ref,create||restore||migrate?'unlock':'create',legacy),backup:()=>verified(ref,'restore',legacy),migrate:()=>verified(ref,'migrate',legacy),cancel:()=>welcome()},
      valid=>prepare(ref,action,valid,()=>verified(ref,action,legacy)));
    $('#maskedId').textContent=ref.label;
  }
  async function prepare(ref,action,valid,back){
    const pass=$('#accountPass').value;
    if(action==='create'&&pass!==$('#accountRepeat').value)throw Error('The passphrases differ.');
    let backup;
    if(action==='restore'){
      const file=$('#accountFile').files[0];
      if(!file||file.size>64*1024*1024)throw Error('Choose an encrypted backup up to 64 MB.');
      try{backup=JSON.parse(await file.text());}catch{throw Error('Choose a valid CORE AI backup.');}
    }
    if(!valid())return;
    active={ref,pass,action,backup};previous=back;
    render(heading('Use storage on this device?','CORE AI needs your permission to open or create encrypted storage for this account in this browser.')+
      '<strong id="maskedId"></strong><div class="acc-storage"><p>Chats, saved sites, memory and workspace settings stay here. This does not grant access to other files.</p>'+
      '<p>Use the same browser and device to return. Clearing site data removes local copies. Export an encrypted backup before changing devices.</p>'+
      '<label class="acc-remember"><input id="accountRemember" type="checkbox" checked><span>Keep me signed in on this device until I log out</span></label><small>Only select this on a trusted device. Anyone using this browser profile could open your chats until you log out. On shared devices, uncheck to require your passphrase again.</small>'+
      '<p>Private tools, attachments and detected secrets are excluded. Online features may send requests to their service.</p></div>'+
      (hasGuest()?'<p class="acc-warning">Continuing clears this guest workspace and closes project files. Save any unsaved edits first.</p>':'')+
      submit('Allow device storage')+button('back','Go back','link')+button('guest','Decline and use guest mode'),
      {back:()=>{const cb=previous;active=null;previous=null;cb();},guest},async ok=>{
        const {ref,pass,action,backup}=active;
        const remember=$('#accountRemember').checked;
        const kept=await A.saveHere(ref,pass,action,backup,true,ok,remember);
        if(!P.view().profile)return;
        discard();
        window.CoreMemoryUI.note(P.view().persistent?'Signed in on this trusted device until you log out. Keep an encrypted backup.':remember?'Signed in, but this browser could not safely remember the session. You may need to unlock again.':kept?'Signed in for this tab. Encrypted storage remains on this device.':'Signed in for this tab. Keep an encrypted backup.');
      });
    $('#maskedId').textContent=ref.label;
  }
  d.addEventListener('cancel',e=>{e.preventDefault();if(d.querySelector('button')&&!d.querySelector('button:disabled'))guest();});
  window.addEventListener('pagehide',()=>{closing=true;discard();},{capture:true});
  function checkRemembered(previous=false){
    render(heading('Checking local sign-in','Restoring a remembered session on this trusted device, if available.'));
    const id=step;
    (previous?P.resumePrevious():P.resume()).then(ok=>{
      if(!ok&&step===id&&d.open)welcome();
    });
  }
  window.addEventListener('pageshow',e=>{closing=false;if(e.persisted&&!P.view().profile)checkRemembered(true);});
  window.addEventListener('coreprofile',e=>{
    if(!e.detail.reset)return;
    discard();
    if(!closing&&!P.view().profile){
      if(e.detail.restoring)render(heading('Refreshing local account','Your encrypted chats changed in another tab. Refreshing this same account.'));
      else welcome();
    }
  });
  window.CoreAccountUI=Object.freeze({open:welcome});
  const pending=A.finish();
  if(pending){
    render(heading('Checking sign-in','Confirming your identity with the provider.')+button('back','Cancel'),{back:()=>welcome()});
    const id=step;
    pending.then(ref=>{if(step===id)return chooseVerified(ref,()=>step===id);}).catch(()=>{if(id===step){welcome();note('Sign-in could not be verified. Please try again.');}});
  }else if(!P.view().profile)checkRemembered();
})();
