(() => {
  'use strict';
  const by = id => document.getElementById(id);
  const dialog = by('coreLiveDialog'), open = by('startLiveNow');
  by('coreLiveApp')?.remove(); // A previous installed shell may still include this launcher.
  if (!dialog || !open) return;
  const desk=window.CoreLiveDesk,guide=window.CoreLiveGuide,sight=window.CoreLiveSight;
  const view=window.CoreLiveSession,liveStart=by('liveStart'),follow=by('liveFollow'),float=by('liveFloat');
  const readerButton=by('liveEnableReader'),confirmStep=by('liveConfirm'),rejectStep=by('liveReject');
  const answerCard=by('liveAnswer'),more=by('liveMore');
  function expandAnswer(expanded){
    more.setAttribute('aria-expanded',String(expanded));
    more.textContent=expanded?'Show less':'Show more';
    answerCard.classList.toggle('expanded',expanded);
    answerCard.scrollTop=0;
  }
  more.onclick=()=>expandAnswer(!answerCard.classList.contains('expanded'));
  let handsFree=false,playbackLimit=0,screenPick=false;
  const talk=by('liveTalk'),interim=by('liveInterim');
  const listenPlans=by('liveListenPlan'),usage=by('liveUsage');
  let talkUntil=0,talkTimer=null,talkLimit=null,monitoring=false,shareLimit=0,usageTick=0,shareUntil=0,micUntil=0;
  const stopWords=/^(?:stop|stop live|cancel|रुको|रुक जाओ|बस|ruko|bas karo|ఆపు|ఆపండి|para|arrête|stopp)$/u;
  const pauseWords=/^(?:pause|wait|hold on|रुको ज़रा|ruko zara|ఆగు|ఆగండి|pausa)$/u;
  function showUsage(){
    const now=performance.now();
    const remain=(end,label)=>label+' '+Math.max(0,Math.ceil((end-now)/1000))+'s';
    const parts=[shareUntil&&remain(shareUntil,'Screen'),micUntil&&remain(micUntil,'Mic')].filter(Boolean);
    const warn=[shareUntil,micUntil].some(v=>v&&v-now<30000);
    usage.textContent=parts.length?(warn?'Ending soon · ':'')+parts.join(' · '):'Screen and microphone off';
    if(warn)by('coreLiveSessionHint').textContent='Ending soon';
    if(!parts.length){clearInterval(usageTick);usageTick=0;}
    else if(!usageTick)usageTick=setInterval(showUsage,1000);
  }
  let displayHint=null;
  function disarm(){
    displayHint=null;
    cancelClick();
    clearTimeout(talkTimer);clearTimeout(talkLimit);talkUntil=0;handsFree=false;
    interim.hidden=true;interim.textContent='';
  }
  function arm(){
    if(!talk.checked||talkUntil)return;
    talkUntil=performance.now()+300000;
    talkLimit=setTimeout(()=>{
      disarm();stopVoice();talk.checked=false;showNotice('Hands-free time ended. Speak again to start a new session.');
    },300000);
  }
  function nextQuestion(){
    clearTimeout(talkTimer);
    if(!talk.checked||!talkUntil||!view.visible())return;
    talkTimer=setTimeout(()=>{
      if(!talk.checked||!talkUntil||performance.now()>=talkUntil||!view.visible()||recognition||listening||offlineSession||working||speaking||guide.active()&&dialog.dataset.planning!=='done')return;
      void startVoice();
    },550);
  }
  function partial(text){
    if(!view.visible())return;
    const words=text.normalize('NFKC').trim().toLowerCase().replace(/[.!?।]+$/,'');
    // An exact Stop command can only cancel, never start an action. Do not
    // wait for final recognition: queued work/permission is retired now.
    if(stopWords.test(words)){
      stop();showNotice('Stopped. Screen and microphone off.');return true;
    }
    if(monitoring&&(stopWords.test(words)||pauseWords.test(words)||/^(?:wait|instead|actually|change|correction|stop|cancel|no[, ]+i meant|nahi|नहीं|కాదు)(?:[, ]|$)/.test(words))){
      if(monitoring==='answer'){
        // A partial correction retires only the old work. Never dispatch the partial.
        if(working)clearReply();
      }else if(pendingClick?.steps){
        if(!pendingClick.interrupted)window.postMessage({kind:'core-live-cancel'},location.origin);
        // Retain the turn ID only until a final correction or the original timeout.
        pendingClick.interrupted=true;
      }else guide.pause();
    }
    // A partial screen question can only refresh a reader the user
    // already started. Answering, navigation and highlighting await a final.
    if(!monitoring&&words&&sight.watching()&&view.screenIntent(words.slice(0,400),true)){
      sight.prepareQuestion();
    }
    let hint='';
    try{if(text)hint=window.CoreLiveWorkflows.preview(text.slice(0,800));}catch{ /* wait for the final transcript */ }
    interim.textContent=text?'Hearing · '+text.slice(0,150)+(hint?' · '+hint:''):'';interim.hidden=!text;
    if(text&&details.hidden)showNotice('Hearing · '+text.slice(0,96));
  }
  const windowsLaunch = by('coreLiveWindowsLaunch');
  // Only surface the local shortcut setup help on Windows. Never navigate automatically.
  if (windowsLaunch) windowsLaunch.hidden = !(navigator.userAgentData?.platform === 'Windows' || /^Win/.test(navigator.platform || '') || /Windows NT/.test(navigator.userAgent || ''));
  const video = by('coreLiveVideo'), image = by('coreLiveImage'), frame = by('coreLiveFrame'), file = by('coreLiveFile'), freeze = by('coreLiveFreeze'), share = by('coreLiveShare'), task = by('coreLiveTask'), voice = by('coreLiveVoice'), lang = by('coreLiveVoiceLang'), empty = by('coreLiveEmpty'), status = by('coreLiveStatus');
  let stream = null, imageUrl = null, recognition = null, generation = 0, voiceGeneration = 0, taskGeneration = 0, replyText = '', speaking = null;
  let offlineSession=null,offlineSetup=null,offlineReady=false,recognitionTimer=null;
  let listening=false, working=false, choosingScreen=false, checkingVoice=false, pickingFile=false, pickGeneration=0, deferredFile=null;
  const mobileExperience=()=>/Android|iPhone|iPad|iPod/i.test(navigator.userAgent||'') || (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1) || matchMedia('(max-width:760px) and (pointer:coarse)').matches;
  const localSpeechCapable=()=>{const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;return !!(Speech&&typeof Speech.available==='function'&&Speech.prototype&&('processLocally' in Speech.prototype));};
  const notice=by('coreLiveActionNotice'), noticeMessage=by('coreLiveActionMessage'), fallback=by('coreLiveOpenFallback'), retryScreen=by('coreLiveRetryScreen'), quickPack=by('coreLiveQuickPack'), quickSetup=by('coreLiveVoiceSetup');
  let fallbackArmed=false,actionStatus='';
  function showNotice(message='', options={}){
    actionStatus=options.keep?message:'';
    fallbackArmed=!!options.popup;
    readerButton.hidden=!options.reader;
    confirmStep.hidden=rejectStep.hidden=!options.review;
    confirmStep.textContent=options.action||'Approve';
    if(options.nav)notice.querySelector('.core-live-action-buttons').append(navigateButton);
    else if(navigateButton.parentNode!==navigationHome)navigationHome.append(navigateButton);
    notice.scrollTop=0;
    if(options.popup){fallback.href=options.popup;fallback.textContent='Open '+new URL(options.popup).hostname;}else fallback.removeAttribute('href');
    noticeMessage.textContent=message;notice.hidden=!message;fallback.hidden=!options.popup;retryScreen.hidden=!options.retry;quickPack.hidden=!options.pack;quickSetup.hidden=!options.setup;
  }
  const details=by('coreLiveDetails'), advanced=by('coreLiveAdvanced'), taskToggle=by('coreLiveTaskToggle'), quickVoice=by('coreLiveQuickVoice'), screenOptions=by('coreLiveScreenOptions'), setupOptions=by('coreLiveSetupOptions'), sessionStatus=by('coreLiveSessionStatus'), sessionHint=by('coreLiveSessionHint');
  function sessionState(){
    window.CoreBuddy?.signal('livevoice',!!listening,'voice');
    const sharing=!!stream?.getVideoTracks().some(track=>track.readyState==='live');
    liveStart.setAttribute('aria-pressed',String(!!(handsFree||listening||talkUntil||checkingVoice)));
    by('liveStartText').textContent=handsFree||listening||talkUntil||checkingVoice?'Mute':'Start Live';
    follow.disabled=choosingScreen;
    liveStart.title=by('liveStartText').textContent+' · drag to move · Home to reset';
    liveStart.setAttribute('aria-label',by('liveStartText').textContent+' · drag or use arrow keys to move');
    follow.title=sharing?'End screen':supported()?'Follow screen':'Screenshot';
    follow.setAttribute('aria-label',follow.title);
    follow.setAttribute('aria-pressed',String(sharing));
    float.hidden=mobileExperience()||!view.available();
    const state=listening?'Listening':working?'Working':dialog.dataset.planning==='running'?'In progress':dialog.dataset.planning==='paused'?'Paused':sight.watching()?'Watching':sharing?'Sharing':choosingScreen?'Choose screen':checkingVoice?'Checking voice':'Ready';
    quickVoice.classList.toggle('is-live-mic',listening);
    if(listening){quickVoice.disabled=false;quickVoice.title='Pause microphone';quickVoice.setAttribute('aria-label','Pause microphone');}
    if(sessionStatus.textContent!==state)sessionStatus.textContent=state;
    dialog.dataset.sessionState=state.toLowerCase().replace(/ /g,'-');
    sessionHint.textContent=sight.watching()?'Local text scan':talkUntil?'Hands-free on':sharing?'Screen sharing on':!image.hidden||!frame.hidden?'Local still held':mobileExperience()?'Phone preview':'Local preview';
  }
  dialog.addEventListener('livewatch',sessionState);
  dialog.addEventListener('liveplan',sessionState);
  by('liveSketch').addEventListener('click',()=>{
    disarm();stopVoice();stopSpeaking();guide.pause();setDetails(false);window.CoreLiveInk.start();
  });
  function setDetails(expanded,focus=false){
    details.hidden=!expanded;if(!expanded)advanced.open=false;dialog.dataset.expanded=String(expanded);dialog.dataset.advanced=String(advanced.open);taskToggle.setAttribute('aria-expanded',String(expanded));taskToggle.title=expanded?'Collapse task prompt':'Type a task';taskToggle.setAttribute('aria-label',taskToggle.title);
    if(focus){if(expanded)task.focus();else taskToggle.focus();}
  }
  advanced.addEventListener('toggle',()=>{dialog.dataset.advanced=String(advanced.open);});
  taskToggle.addEventListener('click',()=>setDetails(details.hidden,true));
  by('coreLiveCollapse').addEventListener('click',()=>setDetails(false,true));
  function voiceDisabled(value){
    const fallback=mobileExperience()&&!localSpeechCapable();
    const offlineCapable=!!window.CoreOfflineVoice?.capable();
    const typeFallback=fallback&&!offlineCapable;
    voice.disabled=value||typeFallback;quickVoice.disabled=value;
    quickVoice.dataset.voiceMode=typeFallback?'type':'local';
    quickVoice.querySelector('span').textContent=typeFallback?'Type':'Speak';
    quickVoice.setAttribute('aria-label',typeFallback?'Type task or use device keyboard microphone':'Speak task locally');
    quickVoice.title=typeFallback?'Type task or use device keyboard microphone':'Speak task locally';
  }
  const ask = by('coreLiveAsk'), reply = by('coreLiveReply'), speak = by('coreLiveSpeak'), autoSpeak = by('coreLiveAutoSpeak'), voiceStatus = by('coreLiveVoiceStatus'), pack = by('coreLiveVoicePack');
  const voiceNotice = text => { voiceStatus.textContent = text; };
  const stopSpeaking = () => { clearTimeout(playbackLimit);if(speaking){ speaking=null; window.speechSynthesis?.cancel(); } };
  const livePicture=by('livePicture');
  const clearPicture=()=>{window.CoreImages?.closeLive?.();if(livePicture){livePicture.hidden=true;livePicture.replaceChildren();delete livePicture.dataset.spoken;}};
  const clearReply = () => { window.CoreBuddy?.cancel('live');clearPicture();desk.interrupt();taskGeneration++;more.hidden=true;answerCard.hidden=true;answerCard.textContent=''; working=false; ask.disabled=false; replyText=''; reply.textContent='';reply.hidden=true; by('liveFollowups').hidden=true; speak.disabled=true; stopSpeaking(); sessionState(); };
  const announce = text => { status.textContent = text; };
  // Smartphone/PWA capture cannot operate other apps; avoid a nonfunctional screen permission prompt.
  const supported = () => !mobileExperience()&&typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  function refreshCapabilities(){
    const mobile=mobileExperience();
    dialog.dataset.mobile=String(mobile);
    by('coreLiveMobileHelp').hidden=!mobile;by('coreLiveQuickScreenshot').hidden=!mobile;
    by('coreLivePhoneSetup').hidden=!mobile;by('coreLiveSetupHeading').textContent=mobile?'Phone preview & privacy':'Windows companion & privacy';
    share.disabled=!supported();share.title=mobile?'Phone preview: choose a screenshot instead':'Share screen where browser supported';
    voiceDisabled(false);refreshOffline();
    if(mobile&&!localSpeechCapable())voiceNotice(window.CoreOfflineVoice?.capable()?'Enable offline English voice once (47 MB). No microphone or cloud audio during download.':'Local voice unavailable. Type here or use your device keyboard microphone (your keyboard provider may process speech online).');
    updateTaskActions();
  }
  const hideStage = () => {
    desk.clearImage();
    video.hidden = image.hidden = frame.hidden = true; empty.hidden = false;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null; image.removeAttribute('src');
    frame.width = frame.height = 0; file.value = ''; sessionState();
  };
  const stopStream = () => {
    clearTimeout(shareLimit);shareUntil=0;showUsage();
    generation++; choosingScreen=false;void sight.share(false);
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null; video.srcObject = null; video.hidden = true;
    freeze.disabled = true; share.disabled = !supported(); sessionState();
  };
  const stopVoice = () => {
    monitoring=false;micUntil=0;showUsage();partial('');voiceGeneration++; listening=false; checkingVoice=false;
    if(recognitionTimer!==null){clearTimeout(recognitionTimer);recognitionTimer=null;}
    const offline=offlineSession;offlineSession=null;offline?.stop();
    const setup=offlineSetup;offlineSetup=null;setup?.abort();
    const old = recognition; recognition = null;
    if (old) try { old.abort(); } catch (_) {}
    voiceDisabled(false);updateOfflineControls();sessionState();
  };
  const reset = ({clearTask = true} = {}) => {
    window.CoreImages?.closeLive?.(true);
    screenPick=false;view.detach();disarm();talk.checked=false;listenPlans.checked=false;guide.reset();stopStream(); stopVoice(); hideStage(); clearReply(); pack.hidden=true; voiceNotice('Voice requires browser on-device recognition and an installed language pack. Text always works.');
    pickingFile=false;deferredFile=null;pickGeneration++;desk.clear();
    if (clearTask) { task.value = ''; autoSpeak.checked = false; } showNotice();refreshCapabilities();sessionState();
  };
  const stop = () => { reset();if(dialog.open){guide.load();desk.loadPreferences();} announce('Stopped. Screen, screenshot and task draft cleared.'); };

  function closeSession(restore=false){
    stop();setDetails(false);screenOptions.open=false;setupOptions.open=false;
    if(dialog.open)dialog.close();open.setAttribute('aria-expanded','false');
    if(restore)open.focus({preventScroll:true});
  }
  function openSession(){
    if (dialog.open) { liveStart.focus(); return; }
    window.CoreVoice?.stop();
    reset();setDetails(false);screenOptions.open=false;setupOptions.open=false;dialog.show();open.setAttribute('aria-expanded','true');
    if(matchMedia('(max-width:760px)').matches&&by('navOpen')?.getAttribute('aria-expanded')==='true')by('navClose')?.click();
    liveStart.focus({preventScroll:true});sessionState();
    desk.loadPreferences();guide.load();
    announce(supported()?'Nothing shared. Choose a screen or screenshot when ready.':'Choose a screenshot from your device. Live screen sharing is unavailable here.');
  }
  by('coreLiveScreenMode').addEventListener('click',()=>{
    setDetails(true);advanced.open=true;screenOptions.open=true;dialog.dataset.advanced='true';
    requestAnimationFrame(()=>{if(dialog.open){screenOptions.querySelector('summary').focus({preventScroll:true});screenOptions.scrollIntoView({block:'start'});}});
  });
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.isComposing)return;
    if(e.key==='Escape'&&dialog.open&&!dialog.contains(e.target)){e.preventDefault();closeSession(true);return;}
    if(!e.ctrlKey||!e.shiftKey||e.altKey||e.metaKey||!['Space','KeyL'].includes(e.code))return;
    const key=dialog.open?by('liveKey').value:window.CoreProfile?.liveOptions?.()?.key||'Space';
    if(key!==e.code||document.querySelector('dialog[open]:not(#coreLiveDialog)'))return;
    e.preventDefault();
    if(!dialog.open)openSession();
    else if(dialog.dataset.planning==='running'){guide.pause();setDetails(true);}
    else if(listening||checkingVoice||talkUntil||working||speaking){disarm();stopVoice();stopSpeaking();if(working)clearReply();showNotice('Interrupted. Tap Speak or type to continue.');}
    else setDetails(true,true);
  });
  by('liveForget').onclick=async()=>{
    const p=window.CoreProfile,profile=p?.view?.().profile;
    stop();guide.reset();desk.forget();
    by('liveRememberLanguage').checked=false;lang.value='en-IN';
    if(profile){
      try{await Promise.all([p.liveOptions(null),p.liveLanguage('')]);}
      catch{if(dialog.open)showNotice('Could not clear saved preferences. Check your account.');return;}
    }
    if(dialog.open){guide.load();desk.loadPreferences();showNotice('Live history, screen, voice and preferences cleared.');}
  };
  talk.onchange=()=>{disarm();stopVoice();stopSpeaking();showNotice(talk.checked?'Tap Speak to begin hands-free questions.':'Hands-free voice stopped.');};
  by('coreLiveClose').addEventListener('click',()=>closeSession(true));
  by('coreLiveStop').addEventListener('click',stop);
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeSession(true);});
  dialog.addEventListener('close',()=>{if(!dialog.open){stop();setDetails(false);open.setAttribute('aria-expanded','false');}});
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeSession(true);}});
  window.addEventListener('pagehide',()=>closeSession(false));
  document.addEventListener('visibilitychange',()=>{
    if(!dialog.open)return;
    if(!document.hidden){if(deferredFile&&pickingFile){const picked=deferredFile;deferredFile=null;void importPicked(picked);}return;}
    if(view.floating()){guide.pause();return;}
    // Android's explicit system file picker may hide this PWA. No stream,
    // microphone, speaking or prior pixels are retained while picking.
    if(pickingFile){stopStream();stopVoice();stopSpeaking();return;}
    closeSession(false);
  });
  window.addEventListener('coreprofile',e=>{if(e.detail?.reset&&dialog.open)closeSession(false);});
  const account = by('accountDialog');
  if (account) new MutationObserver(()=>{if(account.open&&dialog.open)closeSession(false);}).observe(account,{attributes:true,attributeFilter:['open']});
  async function requestShare(followNow=false){
    if (!dialog.open || !supported() || choosingScreen)return;
    guide.pause();if(!followNow){disarm();stopVoice();}clearReply();stopStream(); hideStage();showNotice('Choose what to share in your browser.'); const token = generation;
    share.disabled = true; choosingScreen=true; sessionState(); announce('Choose a screen or window in your browser permission prompt.');
    try {
      const chosen = await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
      if (token !== generation || !view.visible()) { chosen.getTracks().forEach(t => t.stop()); return; }
      stream = chosen; choosingScreen=false; sessionState(); video.srcObject = stream; video.hidden = false; empty.hidden = true;
      shareUntil=performance.now()+300000;showUsage();
      shareLimit=setTimeout(()=>{if(stream===chosen){stop();showNotice('Screen session ended after five minutes.');}},300000);
      freeze.disabled = false;
      for (const track of chosen.getTracks()) track.addEventListener('ended', () => {
        if (stream !== chosen) return;
        guide.pause();disarm();stopVoice();stopStream(); hideStage();clearReply(); announce('Screen share ended. No frame or video is retained.');showNotice('Screen sharing ended.',{retry:true});
      }, {once:true});
      await video.play().catch(() => {});
      if(stream!==chosen)return;
      const result=await sight.share(true,followNow);
      if(stream!==chosen)return;
      announce('Screen shared locally. Audio off. Watch locally to read text as it changes.');
      if(followNow)reportScreen(result);else showNotice('Screen shared locally.');
    } catch (_) { if(token === generation){ hideStage(); announce('Screen sharing was cancelled or not permitted. Choose a screenshot instead.');showNotice('Screen not shared. Retry or tap the mic to speak.',{retry:true}); } }
    finally { if(token === generation){ choosingScreen=false;share.disabled = !supported();sessionState();} }
  }
  function reportScreen(result){
    sessionState();
    if(result==='watching')showNotice('Reading locally. Ask “What do you see?”');
    else if(result==='unsupported')showNotice('This browser can preview a screen but cannot read it locally.');
    else showNotice(result==='setup'?'Enable local English text reading once.':'Reader unavailable. Retry the download.',{reader:true});
  }
  readerButton.onclick=async()=>{
    if(!view.visible()||readerButton.disabled)return;
    const n=generation;
    readerButton.disabled=true;showNotice('Checking English reader files…');
    try{
      if(stream){
        const result=await sight.install(true);
        if(n===generation&&view.visible())reportScreen(result);
      }else if(sight.hasStill()){
        await desk.setupStill();
        if(n===generation&&view.visible())void respondTo('Read my screen',true);
      }
    }finally{readerButton.disabled=false;}
  };
  function endScreen(){
    guide.pause();stopStream();hideStage();clearReply();showNotice('Screen off.');
  }
  follow.onclick=()=>{
    if(stream){endScreen();return;}
    if(supported()){void requestShare(true);return;}
    screenPick=true;setDetails(false);beginFilePick();file.click();
  };
  function floatBar(automatic=false){
    if(!mobileExperience()&&view.available()&&!view.floating())void view.pop({automatic,stop:()=>closeSession(true),notice:showNotice});
  }
  float.onclick=()=>floatBar();
  share.addEventListener('click',()=>void requestShare(false));retryScreen.addEventListener('click',()=>void requestShare(false));
  freeze.addEventListener('click', () => {
    if (!stream || !video.videoWidth || !video.videoHeight) { announce('Wait for the screen preview to be ready.'); return; }
    const scale = Math.min(1,2048 / Math.max(video.videoWidth,video.videoHeight));
    frame.width = Math.max(1,Math.round(video.videoWidth*scale));
    frame.height = Math.max(1,Math.round(video.videoHeight*scale));
    frame.getContext('2d').drawImage(video,0,0,frame.width,frame.height);
    stopStream(); frame.hidden = false; empty.hidden = true; sessionState();
    desk.showImage(frame);announce('One still is held locally. Screen sharing stopped.');
  });
  function beginFilePick(){
    if(!dialog.open)return;
    disarm();guide.pause();stopStream();stopVoice();stopSpeaking();hideStage();clearReply();deferredFile=null;
    screenOptions.open=true;pickingFile=true;const pick=++pickGeneration;
    announce('Choose a screenshot from your device. No live screen or microphone is active.');
    setTimeout(()=>{
      if(!pickingFile||pick!==pickGeneration)return;
      pickingFile=false;deferredFile=null;pickGeneration++;
      if(document.hidden)closeSession(false);
      else announce('Screenshot selection expired. Choose again when ready.');
    },60000);
  }
  by('coreLiveQuickScreenshot').addEventListener('click',()=>{
    if(!dialog.open)return;
    screenPick=false;setDetails(true);advanced.open=true;beginFilePick();file.click();
  });
  file.addEventListener('click',()=>{if(!pickingFile)beginFilePick();});
  file.addEventListener('cancel',()=>{
    screenPick=false;
    pickingFile=false;deferredFile=null;pickGeneration++;
    if(dialog.open)announce('No screenshot chosen. Type your task or choose again.');
  });
  function imageMime(header){
    const b=new Uint8Array(header),same=(i,...values)=>values.every((v,j)=>b[i+j]===v);
    if(same(0,137,80,78,71,13,10,26,10))return 'image/png';
    if(same(0,255,216,255))return 'image/jpeg';
    if(same(0,82,73,70,70)&&same(8,87,69,66,80))return 'image/webp';
    return '';
  }
  file.addEventListener('change',()=>{
    const picked=file.files?.[0];
    if(!picked||!dialog.open||!pickingFile)return;
    if(document.hidden){deferredFile=picked;return;}
    void importPicked(picked);
  });
  async function importPicked(picked){
    pickingFile=false;deferredFile=null;pickGeneration++;
    if(!picked||!dialog.open||document.hidden)return;
    if(!picked.size||picked.size>10*1024*1024){file.value='';announce('Choose a PNG, JPEG or WebP image under 10 MB.');return;}
    stopStream();stopVoice();hideStage();const token=generation;
    try{
      const mime=imageMime(await picked.slice(0,16).arrayBuffer());
      if(token!==generation||!dialog.open)return;
      // Android file providers can omit MIME; validate the actual supported image header.
      if(!mime||(picked.type&&!['application/octet-stream',mime].includes(picked.type))){announce('Choose a valid PNG, JPEG or WebP screenshot under 10 MB.');return;}
      const compact=screenPick;screenPick=false;
      if(!compact){setDetails(true);advanced.open=true;screenOptions.open=true;}imageUrl=URL.createObjectURL(picked);
      image.onload=()=>{if(token===generation&&dialog.open){image.hidden=false;empty.hidden=true;sessionState();desk.showImage(image);announce('Screenshot displayed locally. No upload.');if(compact)void respondTo('What do you see?',true);}};
      image.onerror=()=>{if(token===generation){hideStage();announce('This image could not be opened. Try another screenshot.');}};
      image.src=imageUrl;
    }catch(_){if(token===generation&&dialog.open){hideStage();announce('This screenshot could not be read. Choose again.');}}
  }
  // Deterministic explicit destination only; no model-generated URLs or search fallback.
  const sites=new Map([['google','https://www.google.com/'],['youtube','https://www.youtube.com/'],['github','https://github.com/'],['wikipedia','https://www.wikipedia.org/']]);
  const normalizeUtterance=text=>String(text||'').normalize('NFKC').toLowerCase().trim().replace(/[.!?]+$/,'').trim().replace(/\s+/g,' ');
  function destination(text){
    const command=normalizeUtterance(text).replace(/[।]+$/,'').match(/^(google|youtube|github|wikipedia|गूगल|यूट्यूब|गिटहब|विकिपीडिया|గూగుల్|యూట్యూబ్|గిట్‌హబ్|వికీపీడియా) (?:kholo|खोलो|खोलें|తెరువు|ఓపెన్ చేయి)$/u);
    if(command){
      const aliases=new Map([['गूगल','google'],['यूट्यूब','youtube'],['गिटहब','github'],['विकिपीडिया','wikipedia'],['గూగుల్','google'],['యూట్యూబ్','youtube'],['గిట్‌హబ్','github'],['వికీపీడియా','wikipedia']]);
      return sites.get(aliases.get(command[1])||command[1]);
    }
    const match=String(text||'').trim().match(/^open\s+(.+)$/i);
    if(!match)return null;
    const raw=match[1].trim();
    const known=sites.get(normalizeUtterance(raw));if(known)return known;
    if(raw.length>300||/[^\x21-\x7e]/.test(raw)||/[\\<>\"'\x60]/.test(raw))return null;
    // Require a DNS hostname (not IPs, single-label/local names, encoded hosts,
    // userinfo, or nonstandard ports); URL path/query case is preserved.
    const explicit=/^https?:\/\//i.test(raw);
    const parsed=raw.match(/^(?:https?:\/\/)?([a-z0-9.-]+)(?::(80|443))?(?:[/?#].*)?$/i);
    if(!parsed||(!explicit&&/[/?#:]/.test(raw)))return null;
    const host=parsed[1].toLowerCase();
    if(host.length>253||!host.includes('.')||!host.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x)))return null;
    const suffix=host.split('.').pop();
    if(!/^[a-z]{2,63}$/.test(suffix)||/^(local|localhost|internal|lan|home|test|invalid|onion|arpa|example|corp|intranet)$/.test(suffix)||/(^|\.)(localhost|localdomain)(\.|$)/.test(host))return null;
    try{
      const u=new URL(explicit?raw:'https://'+raw);
      if(!['https:','http:'].includes(u.protocol)||u.hostname!==host||u.username||u.password||u.port)return null;
      return u.href;
    }catch(_){return null;}
  }
  // Local recognizers can spell numbers out even when the calculator expects digits.
  // Normalize only a complete arithmetic question, never a URL, app label or draft.
  function spokenCommand(phrase){
    const text=phrase.replace(/^open (?:you tube|git hub)([.!?]?)$/i,matched=>matched.replace(/(you|git) /i,'$1'));
    const parts=normalizeUtterance(text).match(/^(?:(?:calculate|what is|what's) )?([a-z0-9 -]+?) (plus|minus|times|multiplied by|divided by) ([a-z0-9 -]+)$/);
    if(!parts)return text;
    const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
    const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
    const number=words=>{
      if(/^\d{1,9}$/.test(words))return words;
      if(small.includes(words))return small.indexOf(words);
      const [first,last,extra]=words.split(/[- ]/);
      const units=last?small.indexOf(last):0;
      if(extra!==undefined||!tens.includes(first)||units<0||units>9)return null;
      return (tens.indexOf(first)+2)*10+units;
    };
    const left=number(parts[1]),right=number(parts[3]);
    if(left==null||right==null||/^\d+$/.test(parts[1])&&/^\d+$/.test(parts[3]))return text;
    return 'Calculate '+left+' '+parts[2]+' '+right;
  }
  const navigateButton=by('coreLiveNavigate'), navigationHint=by('coreLiveNavigationHint');
  const navigationHome=navigateButton.parentNode;
  function updateTaskActions(){
    const url=destination(task.value);
    navigateButton.disabled=!url;navigationHint.hidden=!url;
    navigationHint.textContent=url?'Ready to open '+new URL(url).hostname+' in a new tab. Tap Open website.':/^(?:open|launch|start|click|type|write|control|run|close)\b/i.test(task.value.trim())?'This web preview can open public websites, not installed apps or control their screens.':'To open a public website, type Open YouTube or Open example.com.';
  }
  function openDestination(url){
    if(!dialog.open||document.hidden||!url)return;
    if(guide.blocked(new URL(url).hostname)){showNotice('Your Live rules block this destination.');return;}
    if(!view.floating())disarm();stopVoice();stopSpeaking();guide.resetPlan();
    setDetails(false);
    let child=null;
    try{
      child=window.open('about:blank','_blank');
      if(!child||child.closed)throw Error('Popup blocked');
      child.opener=null;
      child.location.replace(url);
      if(child.closed)throw Error('Tab closed');
      navigateButton.disabled=true;navigationHint.textContent='Tab requested. Check the destination in your browser.';
      if(dialog.open)showNotice('Opening '+new URL(url).hostname+'.');
      if(view.floating())nextQuestion();
    }catch(_){
      try{child?.close();}catch(__){}
      if(dialog.open)showNotice('Browser blocked the new tab. Open explicitly.',{popup:url});
    }
  }
  task.addEventListener('input',()=>{disarm();stopVoice();clearReply();showNotice();updateTaskActions();});
  navigateButton.addEventListener('click',()=>openDestination(destination(task.value)));
  let pendingClick=null;
  function cancelClick(){
    if(!pendingClick)return;
    clearTimeout(pendingClick.timer);pendingClick=null;
    window.postMessage({kind:'core-live-cancel'},location.origin);
  }
  function actionNotice(message){
    showNotice(message,{keep:true});
  }
  function clickByVoice(label,op='click',steps=null,replaces=null){
    const blocked=guide.rules();
    if(blocked.review||blocked.unknown.length||blocked.blocked.size){
      actionNotice('Your Live rules require manual website clicks.');nextQuestion();return;
    }
    if(!view.floating()||dialog.dataset.pageControl!=='armed'){
      actionNotice(mobileExperience()?'I can tap CORE controls such as Projects and Settings here. For other Android apps, use Voice Access.':
        !view.floating()?'Tap Float across apps and keep the bar open.':
        !dialog.dataset.pageControl?'Screen sharing only lets me see. Enable CORE Live Browser Control in Chrome or Edge, then press Alt+Shift+L on the site.':
        'On the website, press Alt+Shift+L or select CORE Live Browser Control, then repeat your command.');
      nextQuestion();return;
    }
    if(steps?.some(step=>step.action==='selectInside')&&dialog.dataset.pageNested!=='1'){
      actionNotice('Update CORE Live Browser Control to version 0.5 and refresh CORE AI.');nextQuestion();return;
    }
    if(op!=='click'&&dialog.dataset.pageActions!=='4'&&(steps||dialog.dataset.pageActions!=='3')){
      actionNotice('Update CORE Live Browser Control to version 0.4 and refresh CORE AI.');nextQuestion();return;
    }
    const id=crypto.randomUUID();
    cancelClick();
    pendingClick={id,steps,op,label,timer:setTimeout(()=>{
      if(pendingClick?.id!==id)return;
      cancelClick();if(monitoring)stopVoice();
      actionNotice('No click confirmation. Check the page before trying again.');nextQuestion();
    },steps?15000:4500)};
    showNotice('Checking “'+(steps?steps[0].label:label)+'”…');
    window.postMessage({kind:op==='click'?'core-live-click':'core-live-action',label,id,op,steps,replaces},location.origin);
    if(steps?.length>1&&handsFree&&listenPlans.checked&&localSpeechCapable())void startVoice(true);
  }
  window.addEventListener('message',e=>{
    if(!pendingClick||e.origin!==location.origin||e.source!==window||e.data?.kind!=='core-live-click-result'||pendingClick.id!==e.data.id)return;
    if(pendingClick.interrupted)return;
    const {steps:plan,op,label,id}=pendingClick;
    clearTimeout(pendingClick.timer);pendingClick=null;
    if(plan&&monitoring)stopVoice();
    if(!view.visible())return;
    if(op==='findDisplay'&&['foundOn','foundOff'].includes(e.data.code)){
      const enabled=e.data.code==='foundOn';
      displayHint={id,label,until:performance.now()+15000};
      actionNotice('Highlighted “'+label+'”. It’s '+(enabled?'on':'off')+'. Say “Turn it '+(enabled?'off':'on')+'” within 15 seconds.');
      nextQuestion();return;
    }
    const count=plan&&Number.isInteger(e.data.completed)?Math.max(0,Math.min(plan.length,e.data.completed)):0;
    const prefix=plan?.length>1&&e.data.code!=='verified'?count+' of '+plan.length+' verified. ':'';
    const messages=new Map([
      ['verified',count===1?'Verified the requested state.':'Verified all '+count+' steps.'],
      ['confirmed','Clicked. Verified the panel state.'],
      ['verifiedOn','The switch now reports on.'],['verifiedOff','The switch now reports off.'],
      ['alreadyOn','Already on. No click needed.'],['alreadyOff','Already off. No click needed.'],
      ['missingDisplay','I need one visible display switch with that exact label.'],
      ['staleDisplay','I lost that switch. Ask me to find it again.'],
      ['unverified','Click sent. I couldn’t verify the result. No further steps taken.'],
      ['unsupported','That control does not support the requested state.'],
      ['uncertain','The control and its panel disagree. Check the page.'],
      ['mismatch','That state is not visible. No further steps taken.'],
      ['expanded','It’s expanded.'],['collapsed','It’s collapsed.'],
      ['selected','That tab is selected.'],['inactive','That tab is not selected.'],
      ['changed','Clicked. The page changed.'],['clicked','Clicked. I couldn’t verify a visible change.'],
      ['missing','I need a single visible navigation control. Say “Show numbers” for available targets.'],
      ['numbered','Say “Click number 2” using a visible number within 15 seconds.'],
      ['pointed','Highlighted. Say “Click that” within 15 seconds.'],
      ['cleared','Highlights cleared.'],['scrolled','Page moved.'],['edge','No movement. The page may be at the edge.'],
      ['busy','One click at a time.'],['unsafe','This action needs your review on the website.']
    ]);
    actionNotice(prefix+(messages.get(e.data.code)||'Interrupted. Check the selected page before trying again.'));
    nextQuestion();
  });

  function tabCommand(text,label){
    const q=text.normalize('NFKC').trim().toLowerCase().replace(/[.!?।]+$/,'').replace(/\s+/g,' ');
    if(/^(?:show|display) (?:the )?(?:numbers|clickable controls)$/.test(q))return ['numbers','numbers'];
    if(/^(?:clear|remove|hide) (?:the )?(?:numbers|highlights)$/.test(q))return ['clear','clear'];
    const point=q.match(/^(?:point (?:at|to)|highlight) (?:the )?(.{1,72}?)(?: (?:button|tab|link|icon))?$/);
    if(point)return ['point',point[1]];
    const scroll=q.match(/^(?:scroll (?:the page )?(?:to (?:the )?)?|go to (?:the )?)(up|down|top|bottom)$/);
    if(scroll)return ['scroll',scroll[1]];
    if(/^(that|it|that one|highlighted one)$/.test(label))return ['repeatTarget','highlighted'];
    const token=label.match(/^(?:number )?([1-9]|1\d|20|[a-z]+)$/)?.[1];
    const words='one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
    const number=Number(token)||words.indexOf(token)+1;
    if(number)return ['number',String(number)];
    return label?['click',label]:null;
  }
  // Outcomes are explicit. A check never changes a page. Repeating an
  // expand/select command cannot toggle a previously successful step off.
  function stateSteps(text){
    const q=normalizeUtterance(text).replace(/[।]+$/,'').replace(/,? please$/,'');
    // A named parent is a boundary for the whole task, even if the tab
    // is already visible elsewhere. Never turn this into a global selection.
    const goal=q.replace(/^please /,'');
    const forward=goal.match(/^(?:show(?: me)?|take me to|switch to|select) (?:the )?(.{1,72}?) tab (?:inside|in|under) (?:the )?(.{1,72}?) (?:panel|section)$/);
    const reverse=goal.match(/^(?:in|inside|under) (?:the )?(.{1,72}?) (?:panel|section),? (?:show(?: me)?|switch to|select) (?:the )?(.{1,72}?) tab$/);
    const local=goal.match(/^(.{1,72}?) (?:panel|section|पैनल|ప్యానెల్) (?:mein|me|में|లో) (.{1,72}?) (?:tab|टैब|ట్యాబ్) (?:kholo|dikhao|खोलो|दिखाओ|తెరువు|చూపించు)$/);
    if(forward||reverse||local){
      const panel=forward?forward[2]:(reverse||local)[1],tab=forward?forward[1]:(reverse||local)[2];
      if([panel,tab].some(name=>/^(?:it|that|this|that one|this one|there|उस|यह|అది)$/.test(name)||
        /(?:^| )(?:and|then|instead|actually|except|unless|after|before|without|not|stop|cancel|phir|फिर|తర్వాత)(?: |$)|[;,→]/.test(name)))return [];
      return [{action:'expand',label:panel},{action:'selectInside',label:tab}];
    }
    if(/ tab (?:inside|in|under) .+ (?:panel|section)\b/.test(goal)&&/^(?:show|select|switch to|take me to) /.test(goal))return [];
    const parts=q.split(/,? (?:and )?(?:then|phir|फिर|తర్వాత) /);
    if(!/^(?:expand|collapse|switch to|select|verify|check) |^is .+ (?:expanded|collapsed|selected)$/.test(q))return null;
    if(parts.length>4)return [];
    const steps=[];
    for(const part of parts){
      let action,label;
      const panel=part.match(/^(expand|collapse) (?:the )?(.+?)(?: (?:panel|section))?$/);
      const tab=part.match(/^(?:switch to|select) (?:the )?(.+?) tab$/);
      const check=part.match(/^(?:verify|check) (?:that )?(?:the )?(.+?) is (expanded|collapsed|selected)$/);
      const inspect=part.match(/^is (?:the )?(.+?) (expanded|collapsed|selected)$/);
      if(panel){action=panel[1];label=panel[2];}
      else if(tab){action='select';label=tab[1];}
      else if(check){
        action={expanded:'checkOpen',collapsed:'checkClosed',selected:'checkSelected'}[check[2]];
        label=check[1].replace(/ (?:panel|section|tab)$/,'');
      }else if(inspect&&parts.length===1){action='inspect';label=inspect[1].replace(/ (?:panel|section|tab)$/,'');}
      else return parts.length===1&&!/^(expand|collapse) /.test(q)?null:[];
      if(!label||label.length>72||/\b(?:and|then|instead|actually|except|unless|after|before|without)\b|[;,→]/.test(label))return [];
      steps.push({action,label});
    }
    return steps;
  }
  function displayCommand(text){
    const q=normalizeUtterance(text).replace(/[।]+$/,'').replace(/^(?:please |(?:can|could|would) you (?:please )?)/,'').replace(/(?: for me|,? please)$/,'');
    const locate=q.match(/^(?:where (?:do i|can i) (?:turn (?:on|off)|enable|disable|find)|where is|show me|highlight|point to) (?:the )?(.{1,32}?)(?: (?:switch|toggle))?$/)||
      q.match(/^(.{1,32}?) (?:kahan hai|कहाँ है|कहां है|ఎక్కడ ఉంది)$/);
    if(locate&&/^(dark mode|night mode|high contrast|large text|reduce motion|compact view|line numbers|word wrap|gridlines)$/.test(locate[1]))
      return ['findDisplay',locate[1]];
    if(/^(?:(?:turn|switch) (?:it|that) on|enable (?:it|that)|ise on karo|इसे ऑन करो|దాన్ని ఆన్ చేయి)$/.test(q))return ['displayOn'];
    if(/^(?:(?:turn|switch) (?:it|that) off|disable (?:it|that)|ise off karo|इसे ऑफ करो|దాన్ని ఆఫ్ చేయి)$/.test(q))return ['displayOff'];
    return null;
  }
  function routeClick(text,spoken,hint=null){
    const label=guide.clickLabel(text);
    if(label)sight.forgetQuestion();
    if(dialog.dataset.pageControl==='armed'){
      const display=displayCommand(text);
      if(display){
        sight.forgetQuestion();guide.resetPlan();clearReply();stopVoice();
        if(dialog.dataset.pageDisplay!=='1'){
          actionNotice('Update CORE Live Browser Control to version 0.6 and refresh CORE AI.');nextQuestion();
        }else if(display[0]==='findDisplay')clickByVoice(display[1],display[0]);
        else if(hint&&performance.now()<hint.until)clickByVoice(hint.label,display[0],null,hint.id);
        else{actionNotice('First ask where the switch is. Try “Where is dark mode?”');nextQuestion();}
        return true;
      }
      const steps=stateSteps(text);
      if(steps){
        sight.forgetQuestion();guide.resetPlan();clearReply();stopVoice();
        if(steps.length)clickByVoice('steps','steps',steps);
        else{actionNotice('Use up to four steps. Try “Expand Details then select the Guide tab”.');nextQuestion();}
        return true;
      }
      const command=tabCommand(text,label);
      if(!command)return false;
      sight.forgetQuestion();guide.resetPlan();clearReply();stopVoice();clickByVoice(command[1],command[0]);return true;
    }
    if(!label)return false;
    guide.resetPlan();clearReply();stopVoice();
    if(!document.hidden&&guide.localClick(label)){
      const command='Click '+label;
      if(spoken)void runDirect(command);
      else guide.review(command);
    }else clickByVoice(label);
    return true;
  }

  function finishUtterance(transcript,token){
    if(token!==voiceGeneration||!view.visible())return;
    // An offer belongs to just the next final voice turn, including interruptions.
    const hint=displayHint;displayHint=null;
    partial('');
    const phrase=transcript.trim().replace(/^(?:hey )?core(?: ai)?[, ]+(?!code\b)/i,'').replace(/^(?:please|(?:can|could|would) you(?: please)?)\s+/i,'');
    const word=normalizeUtterance(phrase).replace(/[।]+$/,'');
    if(monitoring==='answer'){
      stopVoice();clearReply();
      const replacement=phrase.match(/^(?:wait|instead|actually|correction|no[, ]+i meant|nahi|नहीं|కాదు)[, ]+(.+)$/i);
      const revised=(replacement?.[1]||phrase).replace(/^please /i,'').trim();
      const directive=normalizeUtterance(revised).replace(/[।]+$/,'');
      if(stopWords.test(directive)){stop();showNotice('Stopped. Screen and microphone off.');return;}
      if(/^(?:stop sharing|end screen|stop watching)$/.test(directive)){endScreen();nextQuestion();return;}
      if(pauseWords.test(directive)){disarm();sessionState();showNotice('Paused. Answer cancelled.');return;}
      // This is a narrower channel than a new command. It never goes through
      // routeClick, site navigation, the action planner, or online search.
      const localQuestion=/^(?:what|why|how|which|who|where|when|is|are|does|did|explain|calculate|compare|describe|read|summari[sz]e)\b/i;
      const intent=view.screenIntent(revised,true);
      if((intent||localQuestion.test(revised))&&!/\b(?:then|click|tap|type|open|download|send|delete|submit|pay|navigate|press|launch|run|upload|install)\b/i.test(revised)){
        void respondTo(spokenCommand(revised),true,false,true);
      }else{
        showNotice('Cancelled the old answer. Give a fresh command to start an action.');nextQuestion();
      }
      return;
    }
    if(!more.hidden&&/^(?:show more|expand answer|show less|collapse answer)$/.test(word)){
      expandAnswer(/^(show more|expand answer)$/.test(word));showNotice();nextQuestion();return;
    }
    // No second action can ride on the original voice turn. A correction
    // cancels outstanding website work even if recognition skipped interims.
    const revising=monitoring&&pendingClick?.steps?pendingClick.id:null;
    if(revising)cancelClick();
    const correcting=monitoring||dialog.dataset.planning==='paused';
    monitoring=false;micUntil=0;showUsage();
    if(stopWords.test(word)){stop();showNotice('Stopped. Screen and microphone off.');return;}
    if(pauseWords.test(word)){
      const active=guide.active()&&dialog.dataset.planning!=='done';
      guide.pause();disarm();sessionState();
      showNotice(active?'Paused. Completed steps are saved.':'Microphone paused.',{review:active&&details.hidden,action:'Resume'});
      return;
    }
    if(revising){
      const replacement=phrase.match(/^(?:wait|instead|actually|correction)[, ]+(.+)$/i);
      const steps=replacement&&stateSteps(replacement[1].replace(/ instead[.!?]?$/i,''));
      if(steps?.length)clickByVoice('steps','steps',steps,revising);
      else{actionNotice('Stopped the sequence. Check the page and give a fresh instruction.');nextQuestion();}
      return;
    }
    if(!correcting&&(!guide.active()||dialog.dataset.planning==='done')&&routeClick(phrase,true,hint))return;
    const command=spokenCommand(phrase.replace(/^(?:wait|instead|actually|correction)[, ]+/i,'').slice(0,800));
    if(correcting&&guide.active()){
      guide.pause();
      if(!guide.inspect(command)){
        showNotice('Paused. Say a new command or resume.',{review:details.hidden,action:'Resume'});return;
      }
      if(!handsFree&&!details.hidden){
        disarm();task.value=command;clearReply();updateTaskActions();guide.review(command,true);
        showNotice('Review your revised steps. Completed work stays in place.');return;
      }
    }
    if(!correcting)guide.resetPlan();
    task.value=command;clearReply();updateTaskActions();
    const url=destination(command);
    if(url){
      sight.forgetQuestion();
      if(document.hidden){showNotice('Return to CORE AI to open a website.');nextQuestion();return;}
      if(handsFree&&!guide.rules().review&&[...sites.values()].includes(url)){openDestination(url);return;}
      disarm();sessionState();showNotice('Open '+new URL(url).hostname+'?',{nav:true});return;
    }
    if(/^(?:follow (?:my |the )?screen|share (?:my |the )?screen)$/.test(word)&&!stream){
      showNotice(supported()?'Tap Follow screen and choose the window to share.':'Tap Screenshot and choose an image.');nextQuestion();return;
    }
    if(/^(?:stop sharing|end screen|stop watching)$/.test(word)){endScreen();nextQuestion();return;}
    if(!guide.inspect(command)&&/^(?:open|launch|start|click|type|control|run|close)\b/i.test(command)){
      showNotice(/^(open|launch|start)\b/i.test(command)
        ?'I couldn’t open that here. For a public website address, try “Open example.com”.'
        :'I can’t do that here. Try “Click Details” on a selected Chrome tab.');
      nextQuestion();return;
    }
    void respondTo(command,true,correcting);
  }
  async function runDirect(text,correct=false,approvalEvent=null){
    clearReply();stopVoice();
    const token=taskGeneration;
    const action=guide.direct(text,correct,approvalEvent);
    const longTask=dialog.dataset.planning==='running'&&by('liveSteps').children.length>1;
    if(longTask&&handsFree&&listenPlans.checked&&localSpeechCapable())void startVoice(true);
    showNotice('Working locally…');
    let result;
    try{result=await action;}catch{result={text:'Could not finish. Check the active workspace.'};}
    if(token!==taskGeneration||!view.visible())return;
    if(monitoring)stopVoice();
    if(!result)return;
    if(result.review){showNotice(result.text,result);return;}
    showNotice();displayAnswer(result.text||'Finished.',true);
    if(!speaking)nextQuestion();
  }
  confirmStep.onclick=e=>{if(e.isTrusted&&!confirmStep.hidden&&!confirmStep.disabled&&dialog.open&&!document.hidden)void runDirect(null,false,e);};
  rejectStep.onclick=()=>{guide.resetPlan();showNotice('Cancelled.');nextQuestion();};
  fallback.addEventListener('click',e=>{
    if(!e.isTrusted||!view.visible()||!fallbackArmed||guide.blocked(new URL(fallback.href).hostname)){e.preventDefault();return;}
    fallbackArmed=false;noticeMessage.textContent='Opening the requested website in a new tab.';
    setTimeout(()=>{fallback.hidden=true;fallback.removeAttribute('href');},0);
  });
  const offlinePanel=by('coreLiveOfflineVoicePanel'),offlineInstall=by('coreLiveOfflineInstall'),offlineStart=by('coreLiveOfflineStart'),offlineStop=by('coreLiveOfflineStop'),offlineRemove=by('coreLiveOfflineRemove'),offlineStatus=by('coreLiveOfflineStatus');
  function updateOfflineControls(){
    const capable=!!window.CoreOfflineVoice?.capable();
    offlinePanel.hidden=!capable;
    const active=!!offlineSession||!!offlineSetup;
    offlineInstall.hidden=offlineReady||active;offlineStart.hidden=!offlineReady||active;
    offlineRemove.hidden=!offlineReady||active;offlineStop.hidden=!active;
  }
  async function refreshOffline(){
    updateOfflineControls();
    if(offlinePanel.hidden)return;
    const token=voiceGeneration;
    const present=await window.CoreOfflineVoice.present();
    if(token!==voiceGeneration)return;
    offlineReady=present;updateOfflineControls();
    if(!offlineSession&&!offlineSetup)offlineStatus.textContent=present?'Voice ready. Tap the mic to speak.':'Optional English speech pack: 47 MB initial download, runs on this device. No audio uploads.';
  }
  function revealOffline(){
    if(!lang.value.startsWith('en-')||!window.CoreOfflineVoice?.capable())return false;
    setDetails(true);advanced.open=true;updateOfflineControls();void refreshOffline();
    offlinePanel.scrollIntoView({block:'nearest'});
    showNotice(offlineReady?'Voice ready. Tap the mic.':'Optional voice setup: choose Enable to download the English pack.');
    return true;
  }
  quickSetup.addEventListener('click',()=>{
    if(details.hidden){offlineInstall.click();return;}
    revealOffline();
  });
  function voiceUnavailable(message,allowSetup=false){
    disarm();sessionState();showNotice(message,{setup:allowSetup});
  }
  async function cachedVoiceOrPrompt(token){
    if(!lang.value.startsWith('en-')||!window.CoreOfflineVoice?.capable())return false;
    const present=await window.CoreOfflineVoice.present().catch(()=>false);
    if(token!==voiceGeneration||!view.visible())return true;
    offlineReady=present;updateOfflineControls();
    if(present){startOfflineVoice();return true;}
    voiceUnavailable('Voice needs optional setup. Download the English pack once, then tap Start Live.',true);return true;
  }
  offlineInstall.addEventListener('click',async()=>{
    if(!dialog.open||document.hidden||offlineSetup||offlineSession)return;
    stopVoice();stopSpeaking();
    const token=voiceGeneration,controller=new AbortController();offlineSetup=controller;const timer=setTimeout(()=>controller.abort(),300000);
    showNotice('Downloading the English voice pack… Mic off. Stop cancels.');updateOfflineControls();offlineStatus.textContent='Preparing offline voice pack. Microphone is off.';
    try{
      await window.CoreOfflineVoice.install(controller.signal,message=>{if(token===voiceGeneration){offlineStatus.textContent=message;if(details.hidden)showNotice(message);}});
      if(token!==voiceGeneration||!dialog.open)return;
      offlineReady=true;offlineStatus.textContent='Voice ready. Tap the microphone to speak.';showNotice('Voice ready. Tap the mic.');
    }catch(e){
      if(token===voiceGeneration&&dialog.open){offlineReady=false;offlineStatus.textContent=e?.message==='Offline app not ready. Refresh online and retry.'?e.message:'Could not download or verify the offline pack. Retry with internet/storage available.';showNotice('Offline pack not installed.');}
    }finally{clearTimeout(timer);if(token===voiceGeneration){offlineSetup=null;updateOfflineControls();}}
  });
  function startOfflineVoice(){
    if(!view.visible()||offlineSession||offlineSetup)return;
    if(!offlineReady){voiceUnavailable('Voice needs optional setup. You can type instead.',true);return;}
    stopVoice();stopSpeaking();const token=voiceGeneration;checkingVoice=true;voiceDisabled(true);sessionState();
    arm();offlineSession=window.CoreOfflineVoice.start({
      onPartial(transcript){if(token===voiceGeneration)partial(transcript);},
      onState(message){if(token!==voiceGeneration||!dialog.open)return;offlineStatus.textContent=message;voiceNotice(message);listening=message.startsWith('Listening');if(listening&&!micUntil){micUntil=performance.now()+300000;showUsage();}checkingVoice=!listening;sessionState();if(!actionStatus)showNotice(listening?'':message);},
      onFinal(transcript){if(token!==voiceGeneration||!view.visible())return;offlineSession=null;listening=checkingVoice=false;voiceDisabled(false);updateOfflineControls();sessionState();offlineStatus.textContent='Final English speech transcribed locally. Microphone stopped.';voiceNotice('Final spoken task received locally.');finishUtterance(transcript,token);},
      onError(message){if(token!==voiceGeneration||!dialog.open)return;disarm();offlineSession=null;listening=checkingVoice=false;voiceDisabled(false);updateOfflineControls();sessionState();offlineStatus.textContent=message;voiceNotice(message);showNotice(message);}
    });
    updateOfflineControls();
  }
  offlineStart.addEventListener('click',startOfflineVoice);
  offlineStop.addEventListener('click',()=>{disarm();stopVoice();offlineStatus.textContent='Stopped. No microphone or speech processor is active.';showNotice('Offline voice stopped.');void refreshOffline();});
  offlineRemove.addEventListener('click',async()=>{stopVoice();const removed=await window.CoreOfflineVoice.remove();offlineReady=false;updateOfflineControls();offlineStatus.textContent=removed?'Offline voice pack removed.':'Downloaded archive removed. Another browser tab may still hold extracted model files; close other CORE AI tabs to release those files.';showNotice('Offline voice pack removed.');});
  async function startVoice(planMic=false){
    if(!view.visible() || recognition || offlineSession || offlineSetup || checkingVoice||choosingScreen && !stream)return;
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    stopVoice(); stopSpeaking(); monitoring=planMic;pack.hidden=true; const token = voiceGeneration; checkingVoice=true;voiceDisabled(true);sessionState();
    if(!actionStatus)showNotice('Checking voice…');
    try {
      if(planMic&&!localSpeechCapable()){
        showNotice('Plan voice needs on-device speech. Use Pause or Stop here.');return;
      }
      if (!Speech || typeof Speech.available !== 'function' || !('processLocally' in Speech.prototype)) {
        if(await cachedVoiceOrPrompt(token))return;
        if(token!==voiceGeneration||!dialog.open)return;
        voiceNotice('On-device voice unavailable. Type or use your keyboard microphone (the keyboard provider may process speech online).');
        voiceUnavailable('Voice unavailable here. Type your task.');return;
      }
      const language = lang.value;
      const available = await Speech.available({langs:[language],processLocally:true});
      if (token !== voiceGeneration || !view.visible()) return;
      if (available !== 'available') {
        if(planMic){showNotice('Plan microphone unavailable for this language. Use Pause or Stop.');return;}
        const downloadable=available==='downloadable'&&typeof Speech.install==='function';
        if(!downloadable&&await cachedVoiceOrPrompt(token))return;
        pack.hidden=!downloadable;
        voiceNotice(downloadable?'A local language pack is available. Download it explicitly or type.':'On-device language pack unavailable. Type instead; no online speech starts.');
        disarm();showNotice(downloadable?'Enable your browser’s local voice pack.':'Local voice unavailable for this language.',{pack:downloadable});return;
      }
      const session = new Speech(); recognition = session; checkingVoice=false;sessionState();
      session.processLocally=true;if(session.processLocally!==true)throw Error('Local recognition unavailable');
      session.lang=language;session.continuous=!!planMic;session.interimResults=true;
      const finals=new Map();let failed=false,finished=false;
      session.onstart=()=>{
        if(recognition===session&&token===voiceGeneration){if(!planMic)arm();micUntil=talkUntil||performance.now()+300000;showUsage();listening=true;checkingVoice=false;sessionState();voiceNotice('Listening locally. Stop cancels voice.');if(!actionStatus||planMic)showNotice(planMic==='answer'?'Thinking. Say “Actually…” or “Stop”.':planMic?'Listening for corrections. Say pause or stop.':talkUntil?'':'Say “Open YouTube” or an exact website address.');}
      };
      session.onresult=e=>{
        if(recognition!==session||token!==voiceGeneration||!view.visible()||failed||finished)return;
        // Results are cumulative. Only unseen FINAL indexes are accepted;
        // never append interim/replayed result[0] to the previous task.
        const results=e.results;const first=Math.max(0,Number.isInteger(e.resultIndex)?e.resultIndex:0);
        for(let i=first;i<results.length&&i<64;i++){
          const result=results[i];
          if(result?.isFinal!==true){if(partial(String(result?.[0]?.transcript||'')))return;continue;}
          if(finals.has(i))continue;
          const text=String(result[0]?.transcript||'').trim().slice(0,800);
          if(text)finals.set(i,text);
          if(planMic&&text){
            finished=true;recognition=null;listening=false;
            clearTimeout(recognitionTimer);recognitionTimer=null;
            try{session.abort();}catch{}
            voiceDisabled(false);sessionState();finishUtterance(text,token);return;
          }
        }
      };
      session.onerror=event=>{
        if(recognition!==session||token!==voiceGeneration)return;
        failed=finished=true;finals.clear();
        const quiet=handsFree&&(!planMic||planMic==='answer')&&event?.error==='no-speech';
        stopVoice();
        if(quiet){nextQuestion();return;}
        if(!planMic&&event?.error==='language-not-supported'){
          const retry=voiceGeneration;
          void cachedVoiceOrPrompt(retry).then(handled=>{
            if(!handled&&retry===voiceGeneration)voiceUnavailable('No on-device speech pack for this language.');
          });
          return;
        }
        if(!planMic)disarm();sessionState();
        const msg=event?.error==='not-allowed'?'Allow microphone access in your site settings, then tap Start Live.':'Local speech stopped. Tap Start Live to retry.';
        voiceNotice(msg);showNotice(msg);
      };
      session.onend=()=>{
        if(recognition!==session||token!==voiceGeneration||finished)return;
        finished=true;recognition=null;listening=false;checkingVoice=false;micUntil=0;showUsage();if(recognitionTimer!==null){clearTimeout(recognitionTimer);recognitionTimer=null;}voiceDisabled(false);sessionState();
        if(failed||!view.visible())return;
        const unique=[];
        for(const [,text] of [...finals.entries()].sort((a,b)=>a[0]-b[0])){
          if(!unique.some(previous=>normalizeUtterance(previous)===normalizeUtterance(text)))unique.push(text);
        }
        const transcript=unique.join(' ').trim().slice(0,800);
        if(transcript){voiceNotice('Final spoken task received locally.');finishUtterance(transcript,token);}
        else if(handsFree&&(!planMic||planMic==='answer')){
          monitoring=false;nextQuestion();
        }
        else {monitoring=false;disarm();sessionState();showNotice('No final speech received. Tap the mic to retry.');}
      };
      session.start();if(recognition===session){recognitionTimer=setTimeout(()=>{if(recognition===session&&token===voiceGeneration){disarm();stopVoice();showNotice('Microphone stopped after five minutes.');}},300000);}
      if(recognition===session&&!listening){checkingVoice=true;sessionState();voiceNotice('Waiting for local microphone permission.');showNotice('Waiting for microphone permission.');}
    }catch(_){
      if(token!==voiceGeneration)return;
      const failed=recognition;recognition=null;listening=false;checkingVoice=false;
      try{failed?.abort();}catch{}
      if(!planMic&&!failed&&await cachedVoiceOrPrompt(token))return;
      if(!planMic&&token===voiceGeneration)voiceUnavailable('Local microphone unavailable. Check site permissions and retry.');
    }
    finally{if(token===voiceGeneration&&!recognition){if(planMic)monitoring=false;checkingVoice=false;listening=false;voiceDisabled(false);sessionState();}}
  }
  dialog.addEventListener('liveplan',()=>{
    if(monitoring===true&&!pendingClick?.steps&&(!dialog.dataset.planning||['done','failed','confirm'].includes(dialog.dataset.planning)))stopVoice();
  });
  listenPlans.onchange=()=>{if(!listenPlans.checked&&monitoring)stopVoice();};
  by('liveProceed').addEventListener('click',()=>{
    if(listenPlans.checked&&dialog.dataset.planning==='running'&&!monitoring&&!listening)void startVoice(true);
  });
  function toggleLive(){
    if(handsFree||talkUntil||listening||checkingVoice||pendingClick){
      disarm();talk.checked=false;stopVoice();stopSpeaking();showNotice('Microphone muted.');return;
    }
    if(offlineSetup||!view.visible())return;
    if(working)clearReply();
    window.CoreLiveInk.close();guide.pause();setDetails(false);
    talk.checked=autoSpeak.checked=listenPlans.checked=handsFree=true;
    void startVoice();
  }
  function startFloating(){
    if(!handsFree&&!talkUntil&&!listening&&!checkingVoice)floatBar(true);
    toggleLive();
  }
  liveStart.onclick=startFloating;
  open.onclick=()=>{
    if(dialog.open||document.hidden||document.querySelector('dialog[open]'))return;
    openSession();
    if(dialog.open)startFloating();
  };
  // Keep chat dictation and local Live recognition mutually exclusive.
  document.addEventListener('click',e=>{
    if(dialog.open&&e.target.closest?.('[data-voice]'))closeSession(false);
  },true);
  function micButton(){
    if(pendingClick){disarm();stopVoice();showNotice("Interrupted. Check the page.");return;}
    if(listening||checkingVoice){if(monitoring)guide.pause();disarm();stopVoice();showNotice('Microphone paused.');return;}
    if(working)clearReply();
    window.CoreLiveInk.close();guide.pause();disarm();void startVoice();
  }
  voice.addEventListener('click',micButton);quickVoice.addEventListener('click',micButton);
  function speakReply() {
    if(!replyText || !dialog.open) return;
    stopVoice(); stopSpeaking();
    const synth = window.speechSynthesis, Utterance = window.SpeechSynthesisUtterance;
    if(!synth || !Utterance) { voiceNotice('Local voice output unavailable. Read the answer in the panel.'); return; }
    const locale = lang.value.toLowerCase();
    const voices = synth.getVoices().filter(v => v.localService === true);
    const selected = voices.find(v => v.lang.toLowerCase() === locale) || voices.find(v => v.lang.toLowerCase().split('-')[0] === locale.split('-')[0]);
    if(!selected) { voiceNotice('No installed local voice for this language. Read the answer or choose an installed language.'); return; }
    const utterance = new Utterance(replyText.slice(0,950)); utterance.voice = selected; utterance.lang = selected.lang;
    speaking = utterance;
    playbackLimit=setTimeout(()=>{if(speaking===utterance){stopSpeaking();nextQuestion();}},45000);
    utterance.onend = () => { if(speaking === utterance){ speaking=null; voiceNotice('Local voice playback finished.');nextQuestion(); } };
    utterance.onerror = () => { if(speaking === utterance){ speaking=null; nextQuestion();voiceNotice('Local playback was unavailable. The answer is still visible.'); } };
    try { voiceNotice('Speaking through your installed local device voice…'); synth.speak(utterance); } catch (_) { speaking=null; voiceNotice('Local voice output failed. Read the answer.'); }
  }
  speak.addEventListener('click', speakReply);
  by('liveAutoLookup').addEventListener('change',()=>{if(!by('liveAutoLookup').checked)window.CoreStockCards?.unload(dialog);});
  by('coreLiveExample').addEventListener('click', () => { if(!task.value.trim()){task.value='Calculate 25 plus 37';task.dispatchEvent(new Event('input'));} task.focus(); });
  task.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask.click();}
  });
  function addReferences(output,sources){
    for(const source of (sources||[]).slice(0,4)){
      const href=window.CoreLookup.safeLink(source.url);
      if(!href)continue;
      const link=document.createElement('a');
      link.href=href;link.target='_blank';link.rel='noopener noreferrer';
      link.textContent=source.title?.slice(0,62)||new URL(href).hostname;
      output.append('\n',link);
    }
  }
  function displayAnswer(text,spoken,sources,stockSymbol,stockResearch){

    replyText=text;reply.hidden=false;reply.textContent=text;speak.disabled=false;
    if(spoken&&details.hidden){answerCard.textContent=text;answerCard.hidden=false;answerCard.scrollTop=0;}
    addReferences(reply,sources);
    const stockAllowed=()=>view.visible()&&by('webToggleSettings')?.getAttribute('aria-pressed')==='true'&&by('liveAutoLookup')?.checked;
    if(stockSymbol){
      const permitted=stockAllowed;
      window.CoreStockCards?.render(reply,stockSymbol,permitted);
      if(spoken&&details.hidden)window.CoreStockCards?.render(answerCard,stockSymbol,permitted);
    }
    if(stockResearch)window.CoreStockCards?.renderPicker(reply,stockAllowed);
    if(stockResearch||stockSymbol)window.CoreStockResearch?.render(reply);
    if(spoken&&details.hidden){
      addReferences(answerCard,sources);
      expandAnswer(false);
      more.hidden=answerCard.scrollHeight<=answerCard.clientHeight+2;
    }
    if(autoSpeak.checked)speakReply();
  }
  async function respondTo(question,spoken=false,correct=false,answerOnly=false){
    if(!view.visible())return;
    if(!question){if(!spoken){reply.hidden=false;reply.textContent='Write a task first.';task.focus();}return;}
    const intent=view.screenIntent(question,spoken);
    if(!intent?.metric)sight.forgetQuestion();
    const isolatedArt=answerOnly||!!intent||!!stream||sight.hasStill()||desk.hasAttachment()||sight.watching()||desk.mask(question)!==question;
    if(isolatedArt)window.CoreImages?.closeLive?.(true);
    const picture=!isolatedArt&&livePicture&&window.CoreImages?.parseLive?.(question);
    if(!picture&&!answerOnly&&!intent&&guide.inspect(question)){
      if(spoken)return runDirect(question,correct);
      disarm();stopVoice();clearReply();guide.review(question);return;
    }
    guide.resetPlan();stopVoice();clearReply();
    const token=taskGeneration,active=()=>token===taskGeneration&&view.visible();
    working=true;sessionState();reply.hidden=false;ask.disabled=speak.disabled=true;
    const buddy=window.CoreBuddy?.begin('live',picture?'image':intent?'screen':window.CoreBuddy.workKind(question));let buddyOutcome='done';
    reply.textContent=intent?'Checking the screen locally…':'CORE-LM is thinking locally…';
    if(spoken)showNotice(reply.textContent);
    // Keep normal, fast replies on one recognition turn. Only hands-free local
    // speech can monitor a slow request, within the original five-minute limit.
    const monitor=setTimeout(()=>{
      if(active()&&working&&spoken&&handsFree&&talk.checked&&listenPlans.checked&&
          talkUntil>performance.now()&&localSpeechCapable()&&!speaking&&!monitoring)
        void startVoice('answer');
    },450);
    try{
      let text,sources,stockSymbol,stockResearch;
      if(picture){
        // An explicit image request never supplies a screen, file, transcript or action plan.
        reply.hidden=true;livePicture.hidden=false;showNotice();
        await window.CoreImages.open(livePicture,picture,active,true,false,true);
        if(!active())return;
        replyText=livePicture.querySelector('img[src]')?'Your image is ready.':livePicture.dataset.spoken||'I could not create that image.';
        if(!livePicture.querySelector('img[src]'))buddyOutcome='error';
        speak.disabled=false;
        if(autoSpeak.checked)speakReply();
        return;
      }
      if(intent){
        if(!stream&&!sight.hasStill()){
          text=supported()?'Tap Follow screen and choose a window first.':'Tap Screenshot and select an image to read.';
        }else if(!await window.CoreReader.ready()){
          if(!active())return;
          reply.hidden=true;
          showNotice('Enable English text reading on this device.',{reader:window.CoreReader.supported()});return;
        }else{
          if(!active())return;
          if(sight.hasStill())await desk.readStill();
          else if(!sight.watching())await sight.begin();
          if(!active())return;
          text=await sight.steady(active)?view.respond(intent):'The screen is changing. Ask again when the text settles.';
        }
      }else{
        let painted=0;
        const streamText=partial=>{
          if(!active()||!working)return;
          const now=performance.now();if(painted&&now-painted<70)return;painted=now;
          const visible=guide.rules().brief&&partial.length>240?partial.slice(0,237)+'…':partial;
          // Partial text is display-only. Never store it, turn it into an action,
          // or speak it while the model is still producing tokens.
          reply.hidden=false;reply.textContent=visible;
          if(spoken&&details.hidden){answerCard.textContent=visible;answerCard.hidden=false;showNotice();}
        };
        const answer=await desk.answer(question,answerOnly,streamText);
        if(!active())return;
        text=answer?.text?.trim()||'CORE-LM did not return a usable answer.';
        sources=answer?.sources;stockSymbol=answer?.stockSymbol;stockResearch=answer?.stockResearch;
        if(answer?.text)desk.record(question,answer);
      }
      if(!active())return;
      if(guide.rules().brief&&text.length>240&&!text.includes('```')){
        const first=text.split(/(?<=[.!?])\s+/)[0];text=first.length<=240?first:text.slice(0,237)+'…';
      }
      if(spoken)showNotice();
      displayAnswer(text,spoken,sources,stockSymbol,stockResearch);
    }catch{
      buddyOutcome='error';
      if(active()){showNotice();displayAnswer('I couldn’t finish that request. Please retry.',spoken);}
    }finally{
      window.CoreBuddy?.end(buddy,active()?buddyOutcome:'cancelled');
      clearTimeout(monitor);
      if(active()){
        if(monitoring==='answer')stopVoice();
        ask.disabled=false;working=false;sessionState();if(!speaking&&replyText)nextQuestion();
      }
    }
  }
  ask.addEventListener('click',()=>{
    const command=task.value.trim();
    if(!view.visible())return;
    if(stopWords.test(normalizeUtterance(command).replace(/[।]+$/,''))){stop();showNotice('Stopped. Screen and microphone off.');return;}
    if(!routeClick(command,false))void respondTo(command);
  });
  lang.addEventListener('change', () => { disarm();stopVoice(); stopSpeaking(); pack.hidden=true; voiceNotice('Choose Speak task locally to check the selected language.'); });
  async function installVoicePack(){
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!Speech || typeof Speech.install !== 'function' || typeof Speech.available !== 'function') return;
    stopVoice(); const token=voiceGeneration; pack.disabled=true;quickPack.disabled=true;
    try{
      const language=lang.value;
      const available=await Speech.available({langs:[language],processLocally:true});
      if(token!==voiceGeneration || !dialog.open)return;
      if(available!=='downloadable'){
        showNotice(available==='available'?'Voice pack ready. Tap Start Live.':'Voice pack unavailable. Check your selected language.');return;
      }
      voiceNotice('Downloading browser language pack. No microphone is active.');showNotice('Downloading local voice pack.');
      const done=await Speech.install({langs:[language],processLocally:true});
      if(token===voiceGeneration && dialog.open){voiceNotice(done?'Language pack ready. Press Speak task locally.':'Language pack unavailable. Type instead.');showNotice(done?'Voice pack ready. Tap the mic.':'Voice pack unavailable. Try the offline English pack.',{setup:!done&&lang.value.startsWith('en-')&&window.CoreOfflineVoice?.capable()});}
    } catch (_) { if(token===voiceGeneration && dialog.open){voiceNotice('Language pack download failed. Type instead.');showNotice('Voice pack failed. Check your connection.',{setup:lang.value.startsWith('en-')&&window.CoreOfflineVoice?.capable()});} }
    finally{pack.disabled=false;pack.hidden=true;quickPack.disabled=false;}
  }
  pack.addEventListener('click',installVoicePack);quickPack.addEventListener('click',installVoicePack);
  by('coreLiveDraft').addEventListener('click', () => {
    const text = task.value.trim();
    if (!text) { announce('Enter a task first.'); return; }
    const target = ['promptInput','followupInput'].map(by).find(el => el && el.getClientRects().length && !el.disabled);
    if (!target) { announce('Open the assistant first, or copy the task text.'); return; }
    if (target.value.trim()) { announce('Your assistant already has a draft. Copy this text instead to avoid replacing it.'); return; }
    closeSession(false); if (by('navOpen')?.getAttribute('aria-expanded') === 'true') by('navClose')?.click(); target.value = text; target.dispatchEvent(new Event('input',{bubbles:true})); target.focus();
  });
  by('coreLiveCopy').addEventListener('click', async () => {
    if (!task.value.trim()) { announce('Enter a task first.'); return; }
    try { await navigator.clipboard.writeText(task.value.trim()); if(dialog.open) announce('Task text copied. No pixels included.'); }
    catch (_) { task.focus(); task.select(); announce('Copy the selected task text manually.'); }
  });
})();
