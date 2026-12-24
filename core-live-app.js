(() => {
  'use strict';
  const by = id => document.getElementById(id);
  const dialog = by('coreLiveDialog'), open = by('coreLiveApp');
  if (!dialog || !open) return;
  const video = by('coreLiveVideo'), image = by('coreLiveImage'), frame = by('coreLiveFrame'), file = by('coreLiveFile'), freeze = by('coreLiveFreeze'), share = by('coreLiveShare'), task = by('coreLiveTask'), voice = by('coreLiveVoice'), lang = by('coreLiveVoiceLang'), empty = by('coreLiveEmpty'), status = by('coreLiveStatus');
  let stream = null, imageUrl = null, recognition = null, generation = 0, voiceGeneration = 0;
  const announce = text => { status.textContent = text; };
  const supported = () => typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  const hideStage = () => {
    video.hidden = image.hidden = frame.hidden = true; empty.hidden = false;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null; image.removeAttribute('src');
    frame.width = frame.height = 0; file.value = '';
  };
  const stopStream = () => {
    generation++;
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null; video.srcObject = null; video.hidden = true;
    freeze.disabled = true; share.disabled = !supported();
  };
  const stopVoice = () => {
    voiceGeneration++;
    const old = recognition; recognition = null;
    if (old) try { old.abort(); } catch (_) {}
    voice.disabled = false;
  };
  const reset = ({clearTask = true} = {}) => {
    stopStream(); stopVoice(); hideStage();
    if (clearTask) task.value = '';
  };
  const stop = () => { reset(); announce('Stopped. Screen, screenshot and task draft cleared.'); };
  open.addEventListener('click', () => {
    if (dialog.open) return;
    reset(); dialog.showModal();
    announce(supported() ? 'Nothing shared. Choose a screen or screenshot.' : 'Screen sharing is unavailable in this browser. Choose a local screenshot instead.');
  });
  by('coreLiveClose').addEventListener('click', () => { stop(); dialog.close(); });
  by('coreLiveStop').addEventListener('click', stop);
  dialog.addEventListener('cancel', stop);
  dialog.addEventListener('close', stop);
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (dialog.open && document.hidden) stop(); });
  const account = by('accountDialog');
  if (account) new MutationObserver(() => { if (account.open && dialog.open) { stop(); dialog.close(); } }).observe(account,{attributes:true,attributeFilter:['open']});
  share.addEventListener('click', async () => {
    if (!dialog.open || !supported()) return;
    stopStream(); hideStage(); const token = generation;
    share.disabled = true; announce('Choose a screen or window in your browser permission prompt.');
    try {
      const chosen = await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
      if (token !== generation || !dialog.open || document.hidden) { chosen.getTracks().forEach(t => t.stop()); return; }
      stream = chosen; video.srcObject = stream; video.hidden = false; empty.hidden = true;
      freeze.disabled = false;
      for (const track of chosen.getTracks()) track.addEventListener('ended', () => {
        if (stream !== chosen) return;
        stopStream(); hideStage(); announce('Screen share ended. No frame or video is retained.');
      }, {once:true});
      announce('Screen shared locally. No audio captured, no upload, no AI analysis.');
      await video.play().catch(() => {});
    } catch (_) { if(token === generation){ hideStage(); announce('Screen sharing was cancelled or not permitted. Choose a screenshot instead.'); } }
    finally { if(token === generation) share.disabled = !supported(); }
  });
  freeze.addEventListener('click', () => {
    if (!stream || !video.videoWidth || !video.videoHeight) { announce('Wait for the screen preview to be ready.'); return; }
    const scale = Math.min(1,960 / Math.max(video.videoWidth,video.videoHeight));
    frame.width = Math.max(1,Math.round(video.videoWidth*scale));
    frame.height = Math.max(1,Math.round(video.videoHeight*scale));
    frame.getContext('2d').drawImage(video,0,0,frame.width,frame.height);
    stopStream(); frame.hidden = false; empty.hidden = true;
    announce('One still is held locally. Screen sharing stopped. This is not AI analysis.');
  });
  file.addEventListener('change', () => {
    const picked = file.files?.[0];
    if (!picked) return;
    if (!['image/png','image/jpeg','image/webp'].includes(picked.type) || picked.size > 10 * 1024 * 1024) { file.value=''; announce('Choose a PNG, JPEG or WebP image under 10 MB.'); return; }
    stopStream(); hideStage();
    imageUrl = URL.createObjectURL(picked); const token = generation;
    image.onload = () => { if(token === generation && dialog.open) { image.hidden=false; empty.hidden=true; announce('Screenshot displayed locally. It is not uploaded or analyzed.'); } };
    image.onerror = () => { if(token === generation){ hideStage(); announce('This image could not be opened. Try another screenshot.'); } };
    image.src = imageUrl;
  });
  voice.addEventListener('click', async () => {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech || typeof Speech.available !== 'function' || !('processLocally' in Speech.prototype)) { announce('On-device voice is unavailable in this browser. Type the task or use your keyboard dictation.'); return; }
    stopVoice(); const token = voiceGeneration; voice.disabled = true;
    try {
      const language = lang.value;
      const available = await Speech.available({langs:[language],processLocally:true});
      if (token !== voiceGeneration || !dialog.open || document.hidden) return;
      if (available !== 'available') { announce('On-device language pack unavailable. Use text; no remote speech or download starts.'); return; }
      const session = new Speech(); recognition = session;
      session.processLocally = true; session.lang = language; session.continuous = false; session.interimResults = false;
      session.onresult = e => { if(recognition !== session || token !== voiceGeneration || !dialog.open) return; const spoken = e.results?.[0]?.[0]?.transcript || ''; task.value = (task.value + ' ' + spoken).trim().slice(0,800); announce('Dictation added to the task. Review the text.'); };
      session.onerror = () => { if(recognition === session) announce('Local voice recognition ended or was not permitted. Type the task.'); };
      session.onend = () => { if(recognition === session){ recognition=null; voice.disabled=false; } };
      session.start(); announce('Listening locally. Stop & clear cancels voice.');
    } catch (_) { if(token === voiceGeneration){ recognition=null; announce('Local voice is unavailable. Type the task; no online speech is used.'); } }
    finally { if(token === voiceGeneration && !recognition) voice.disabled=false; }
  });
  by('coreLiveDraft').addEventListener('click', () => {
    const text = task.value.trim();
    if (!text) { announce('Enter a task first.'); return; }
    const target = ['promptInput','followupInput'].map(by).find(el => el && el.getClientRects().length && !el.disabled);
    if (!target) { announce('Open the assistant first, or copy the task text.'); return; }
    if (target.value.trim()) { announce('Your assistant already has a draft. Copy this text instead to avoid replacing it.'); return; }
    reset(); dialog.close(); if (by('navOpen')?.getAttribute('aria-expanded') === 'true') by('navClose')?.click(); target.value = text; target.dispatchEvent(new Event('input',{bubbles:true})); target.focus();
  });
  by('coreLiveCopy').addEventListener('click', async () => {
    if (!task.value.trim()) { announce('Enter a task first.'); return; }
    try { await navigator.clipboard.writeText(task.value.trim()); if(dialog.open) announce('Task text copied. No pixels included.'); }
    catch (_) { task.focus(); task.select(); announce('Copy the selected task text manually.'); }
  });
})();
