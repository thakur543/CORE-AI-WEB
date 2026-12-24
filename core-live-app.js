(() => {
  'use strict';
  const by = id => document.getElementById(id);
  const dialog = by('coreLiveDialog'), open = by('coreLiveApp');
  if (!dialog || !open) return;
  const windowsLaunch = by('coreLiveWindowsLaunch');
  // Only surface the local shortcut setup help on Windows. Never navigate automatically.
  if (windowsLaunch) windowsLaunch.hidden = !(navigator.userAgentData?.platform === 'Windows' || /^Win/.test(navigator.platform || '') || /Windows NT/.test(navigator.userAgent || ''));
  const video = by('coreLiveVideo'), image = by('coreLiveImage'), frame = by('coreLiveFrame'), file = by('coreLiveFile'), freeze = by('coreLiveFreeze'), share = by('coreLiveShare'), task = by('coreLiveTask'), voice = by('coreLiveVoice'), lang = by('coreLiveVoiceLang'), empty = by('coreLiveEmpty'), status = by('coreLiveStatus');
  let stream = null, imageUrl = null, recognition = null, generation = 0, voiceGeneration = 0, taskGeneration = 0, replyText = '', speaking = null;
  let listening=false, working=false, choosingScreen=false, checkingVoice=false;
  const details=by('coreLiveDetails'), taskToggle=by('coreLiveTaskToggle'), quickVoice=by('coreLiveQuickVoice'), screenOptions=by('coreLiveScreenOptions'), setupOptions=by('coreLiveSetupOptions'), sessionStatus=by('coreLiveSessionStatus'), sessionHint=by('coreLiveSessionHint');
  function sessionState(){
    const sharing=!!stream?.getVideoTracks().some(track=>track.readyState==='live');
    const state=listening?'Listening':working?'Working':sharing?'Sharing':choosingScreen?'Choose screen':checkingVoice?'Checking voice':'Ready';
    if(sessionStatus.textContent!==state)sessionStatus.textContent=state;
    dialog.dataset.sessionState=state.toLowerCase().replace(/ /g,'-');
    sessionHint.textContent=sharing?'Screen sharing on':!image.hidden||!frame.hidden?'Local still held':'Local preview';
  }
  function setDetails(expanded,focus=false){
    details.hidden=!expanded;dialog.dataset.expanded=String(expanded);taskToggle.setAttribute('aria-expanded',String(expanded));taskToggle.textContent=expanded?'Hide':'Task';taskToggle.title=expanded?'Collapse task panel':'Open task and settings';
    if(focus){if(expanded)task.focus();else taskToggle.focus();}
  }
  taskToggle.addEventListener('click',()=>setDetails(details.hidden,true));
  by('coreLiveCollapse').addEventListener('click',()=>setDetails(false,true));
  function voiceDisabled(value){voice.disabled=value;quickVoice.disabled=value;}
  const ask = by('coreLiveAsk'), reply = by('coreLiveReply'), speak = by('coreLiveSpeak'), autoSpeak = by('coreLiveAutoSpeak'), voiceStatus = by('coreLiveVoiceStatus'), pack = by('coreLiveVoicePack');
  const voiceNotice = text => { voiceStatus.textContent = text; };
  const stopSpeaking = () => { if(speaking){ speaking=null; window.speechSynthesis?.cancel(); } };
  const clearReply = () => { taskGeneration++; working=false; ask.disabled=false; replyText=''; reply.textContent='The local text answer will appear here.'; speak.disabled=true; stopSpeaking(); sessionState(); };
  const announce = text => { status.textContent = text; };
  const supported = () => typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  const hideStage = () => {
    video.hidden = image.hidden = frame.hidden = true; empty.hidden = false;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null; image.removeAttribute('src');
    frame.width = frame.height = 0; file.value = ''; sessionState();
  };
  const stopStream = () => {
    generation++; choosingScreen=false;
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null; video.srcObject = null; video.hidden = true;
    freeze.disabled = true; share.disabled = !supported(); sessionState();
  };
  const stopVoice = () => {
    voiceGeneration++; listening=false; checkingVoice=false;
    const old = recognition; recognition = null;
    if (old) try { old.abort(); } catch (_) {}
    voiceDisabled(false); sessionState();
  };
  const reset = ({clearTask = true} = {}) => {
    stopStream(); stopVoice(); hideStage(); clearReply(); pack.hidden=true; voiceNotice('Voice requires browser on-device recognition and an installed language pack. Text always works.');
    if (clearTask) { task.value = ''; autoSpeak.checked = false; } sessionState();
  };
  const stop = () => { reset(); announce('Stopped. Screen, screenshot and task draft cleared.'); };

  function closeSession(restore=false){
    stop();setDetails(false);screenOptions.open=false;setupOptions.open=false;
    if(dialog.open)dialog.close();open.setAttribute('aria-expanded','false');
    if(restore){
      if(matchMedia('(max-width:760px)').matches&&by('navOpen')?.getAttribute('aria-expanded')!=='true')by('navOpen')?.focus();
      else if(document.body.classList.contains('compact-nav'))by('navExpand')?.focus();
      else open.focus();
    }
  }
  open.addEventListener('click', () => {
    if (dialog.open) { taskToggle.focus(); return; }
    reset();setDetails(false);screenOptions.open=false;setupOptions.open=false;dialog.show();open.setAttribute('aria-expanded','true');
    if(matchMedia('(max-width:760px)').matches&&by('navOpen')?.getAttribute('aria-expanded')==='true')by('navClose')?.click();
    taskToggle.focus();sessionState();
    announce(supported() ? 'Nothing shared. Choose a screen or screenshot.' : 'Screen sharing is unavailable in this browser. Choose a local screenshot instead.');
  });
  by('coreLiveClose').addEventListener('click',()=>closeSession(true));
  by('coreLiveStop').addEventListener('click',stop);
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeSession(true);});
  dialog.addEventListener('close',()=>{if(!dialog.open){stop();setDetails(false);open.setAttribute('aria-expanded','false');}});
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeSession(true);}});
  window.addEventListener('pagehide',()=>closeSession(false));
  document.addEventListener('visibilitychange',()=>{if(dialog.open&&document.hidden)closeSession(false);});
  window.addEventListener('coreprofile',e=>{if(e.detail?.reset&&dialog.open)closeSession(false);});
  const account = by('accountDialog');
  if (account) new MutationObserver(()=>{if(account.open&&dialog.open)closeSession(false);}).observe(account,{attributes:true,attributeFilter:['open']});
  share.addEventListener('click', async () => {
    if (!dialog.open || !supported()) return;
    stopStream(); hideStage(); const token = generation;
    share.disabled = true; choosingScreen=true; sessionState(); announce('Choose a screen or window in your browser permission prompt.');
    try {
      const chosen = await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
      if (token !== generation || !dialog.open || document.hidden) { chosen.getTracks().forEach(t => t.stop()); return; }
      stream = chosen; choosingScreen=false; sessionState(); video.srcObject = stream; video.hidden = false; empty.hidden = true;
      freeze.disabled = false;
      for (const track of chosen.getTracks()) track.addEventListener('ended', () => {
        if (stream !== chosen) return;
        stopStream(); hideStage(); announce('Screen share ended. No frame or video is retained.');
      }, {once:true});
      announce('Screen shared locally. No audio captured, no upload, no AI analysis.');
      await video.play().catch(() => {});
    } catch (_) { if(token === generation){ hideStage(); announce('Screen sharing was cancelled or not permitted. Choose a screenshot instead.'); } }
    finally { if(token === generation){ choosingScreen=false;share.disabled = !supported();sessionState();} }
  });
  freeze.addEventListener('click', () => {
    if (!stream || !video.videoWidth || !video.videoHeight) { announce('Wait for the screen preview to be ready.'); return; }
    const scale = Math.min(1,960 / Math.max(video.videoWidth,video.videoHeight));
    frame.width = Math.max(1,Math.round(video.videoWidth*scale));
    frame.height = Math.max(1,Math.round(video.videoHeight*scale));
    frame.getContext('2d').drawImage(video,0,0,frame.width,frame.height);
    stopStream(); frame.hidden = false; empty.hidden = true; sessionState();
    announce('One still is held locally. Screen sharing stopped. This is not AI analysis.');
  });
  file.addEventListener('change', () => {
    const picked = file.files?.[0];
    if (!picked) return;
    if (!['image/png','image/jpeg','image/webp'].includes(picked.type) || picked.size > 10 * 1024 * 1024) { file.value=''; announce('Choose a PNG, JPEG or WebP image under 10 MB.'); return; }
    stopStream(); hideStage();
    imageUrl = URL.createObjectURL(picked); const token = generation;
    image.onload = () => { if(token === generation && dialog.open) { image.hidden=false; empty.hidden=true; sessionState(); announce('Screenshot displayed locally. It is not uploaded or analyzed.'); } };
    image.onerror = () => { if(token === generation){ hideStage(); announce('This image could not be opened. Try another screenshot.'); } };
    image.src = imageUrl;
  });
  async function startVoice(){
    if(!dialog.open || recognition || checkingVoice)return;
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech || typeof Speech.available !== 'function' || !('processLocally' in Speech.prototype)) { setDetails(true);voiceNotice('On-device voice is unavailable in this browser. Type the task. Keyboard dictation is controlled by your device and may use online services.'); return; }
    stopVoice(); stopSpeaking(); pack.hidden=true; const token = voiceGeneration; checkingVoice=true;voiceDisabled(true);sessionState();
    try {
      const language = lang.value;
      const available = await Speech.available({langs:[language],processLocally:true});
      if (token !== voiceGeneration || !dialog.open || document.hidden) return;
      if (available !== 'available') { setDetails(true);pack.hidden = !(available === 'downloadable' && typeof Speech.install === 'function'); voiceNotice(available === 'downloadable' ? 'A local language pack is available. You may explicitly download it, or type instead.' : 'On-device language pack unavailable or downloading. Type instead; no online speech starts.'); return; }
      const session = new Speech(); recognition = session; checkingVoice=false;sessionState();
      session.processLocally = true;if(session.processLocally!==true)throw Error('Local recognition unavailable'); session.lang = language; session.continuous = false; session.interimResults = false;
      session.onstart=()=>{if(recognition===session&&token===voiceGeneration){listening=true;checkingVoice=false;sessionState();voiceNotice('Listening locally. Stop cancels voice.');}};
      session.onresult = e => { if(recognition !== session || token !== voiceGeneration || !dialog.open) return; const spoken = e.results?.[0]?.[0]?.transcript || ''; task.value = (task.value + ' ' + spoken).trim().slice(0,800); setDetails(true);voiceNotice('Dictation added. Review the text and press Ask CORE-LM.'); };
      session.onerror = ()=>{if(recognition===session){listening=false;checkingVoice=false;sessionState();setDetails(true);voiceNotice('Local voice recognition ended or was not permitted. Type the task.');}};
      session.onend = ()=>{if(recognition===session){recognition=null;listening=false;checkingVoice=false;voiceDisabled(false);sessionState();}};
      session.start();if(recognition===session&&!listening){checkingVoice=true;sessionState();voiceNotice('Waiting for local microphone permission.');}
    } catch (_) { if(token === voiceGeneration){ recognition=null;listening=false;checkingVoice=false;setDetails(true);voiceNotice('Local voice is unavailable. Type the task; no online speech is used.'); } }
    finally { if(token===voiceGeneration&&!recognition){checkingVoice=false;listening=false;voiceDisabled(false);sessionState();} }
  }
  voice.addEventListener('click',startVoice);quickVoice.addEventListener('click',startVoice);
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
    utterance.onend = () => { if(speaking === utterance){ speaking=null; voiceNotice('Local voice playback finished.'); } };
    utterance.onerror = () => { if(speaking === utterance){ speaking=null; voiceNotice('Local playback was unavailable. The answer is still visible.'); } };
    try { voiceNotice('Speaking through your installed local device voice…'); synth.speak(utterance); } catch (_) { speaking=null; voiceNotice('Local voice output failed. Read the answer.'); }
  }
  speak.addEventListener('click', speakReply);
  by('coreLiveExample').addEventListener('click', () => { if(!task.value.trim()) task.value='Calculate 25 plus 37'; task.focus(); });
  ask.addEventListener('click', async () => {
    const question = task.value.trim();
    if(!question){ reply.textContent='Write your task above first.'; task.focus(); return; }
    if(!window.BrowserLM?.ask) { reply.textContent='The local model is unavailable. Refresh with internet to load it.'; return; }
    stopVoice(); stopSpeaking(); const token = ++taskGeneration; replyText=''; ask.disabled=true; speak.disabled=true;working=true;sessionState(); reply.textContent='CORE-LM is thinking locally…';
    try {
      const answer = await window.BrowserLM.ask({question,mode:'general'});
      if(token !== taskGeneration || !dialog.open) return;
      replyText = typeof answer?.text === 'string' && answer.text.trim() ? answer.text.trim() : 'CORE-LM did not return a usable text answer.';
      reply.textContent = replyText;
      speak.disabled=false;
      if(autoSpeak.checked) speakReply();
    } catch (_) { if(token === taskGeneration && dialog.open) reply.textContent='The local CORE-LM did not finish this task. Retry or use the main assistant.'; }
    finally { if(token===taskGeneration&&dialog.open){ask.disabled=false;working=false;sessionState();} }
  });
  lang.addEventListener('change', () => { stopVoice(); stopSpeaking(); pack.hidden=true; voiceNotice('Choose Speak task locally to check the selected language.'); });
  pack.addEventListener('click', async () => {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!Speech || typeof Speech.install !== 'function' || typeof Speech.available !== 'function') return;
    stopVoice(); const token=voiceGeneration; pack.disabled=true;
    try{
      const language=lang.value;
      const available=await Speech.available({langs:[language],processLocally:true});
      if(token!==voiceGeneration || !dialog.open || available!=='downloadable')return;
      voiceNotice('Downloading browser language pack. No microphone is active.');
      const done=await Speech.install({langs:[language],processLocally:true});
      if(token===voiceGeneration && dialog.open) voiceNotice(done?'Language pack ready. Press Speak task locally.':'Language pack unavailable. Type instead.');
    } catch (_) { if(token===voiceGeneration && dialog.open) voiceNotice('Language pack download failed. Type instead.'); }
    finally{pack.disabled=false;pack.hidden=true;}
  });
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
