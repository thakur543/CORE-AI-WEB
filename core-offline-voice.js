/* CORE Live optional offline English speech-to-text.
 * Vosk Browser 0.0.8 and immutable upstream compact model, Apache-2.0.
 * Only verified static weights/runtime are cached. No audio ever leaves this module. */
(() => {
  'use strict';
  const scope=new URL('./',location.href).href;
  const cacheName='core-ai-offline-voice:'+scope+':v1';
  const specs=[
    {path:'core-offline-voice-runtime.v1.js',url:'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js',bytes:5804767,sha:'29504515526e974f4cb053cf08811c4de5fb2a74007c0a5a957db50eaa8d5d0c',mime:'application/javascript'},
    {path:'core-offline-voice-model.v1.tar.gz',url:'https://raw.githubusercontent.com/ccoreilly/vosk-browser/49772cd2fb0da14645cb73cea431a2ce6c6e90d0/models/vosk-model-small-en-us-0.15.tar.gz',bytes:41184862,sha:'f0b24bb92a48ca575b6a96500d6b543f0f079c573dfe85bbe16001fc0404e1d8',mime:'application/gzip'}
  ];
  const url=s=>new URL(s.path,scope).href;
  const capable=()=>!!(isSecureContext&&navigator.mediaDevices?.getUserMedia&&window.AudioContext&&window.WebAssembly&&window.Worker&&window.caches&&navigator.serviceWorker&&crypto.subtle);
  const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  async function bytesVerified(r,s){
    if(!r?.ok)throw Error('Voice pack unavailable');
    const bytes=new Uint8Array(s.bytes),reader=r.body?.getReader();let offset=0;
    if(!reader)throw Error('Voice pack unavailable');
    try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.byteLength>s.bytes){await reader.cancel();throw Error('Voice pack exceeds expected size');}bytes.set(value,offset);offset+=value.byteLength;}}finally{reader.releaseLock();}
    if(offset!==s.bytes||await hash(bytes.buffer)!==s.sha)throw Error('Voice pack failed integrity check');
    return bytes.buffer;
  }
  async function present(){
    if(!capable())return false;
    try{const cache=await caches.open(cacheName);return (await Promise.all(specs.map(s=>cache.match(url(s))))).every(Boolean);}catch(_){return false;}
  }
  async function install(signal,notice){
    if(!capable()||!navigator.serviceWorker.controller)throw Error('Offline app not ready. Refresh online and retry.');
    const cache=await caches.open(cacheName);
    try{
      for(const s of specs){
        if(signal.aborted)throw Error('Cancelled');
        let bytes;
        try{bytes=await bytesVerified(await cache.match(url(s)),s);}catch(_){
          notice(s===specs[0]?'Downloading verified offline runtime (6 MB)…':'Downloading verified English voice model (41 MB)…');
          const options={credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal};
          let r;
          try{r=await fetch(s.url,options);}catch(error){if(signal.aborted)throw error;}
          if(!r?.ok&&s===specs[0]&&!signal.aborted)
            r=await fetch('https://unpkg.com/vosk-browser@0.0.8/dist/vosk.js',options);
          if(!r?.ok&&s===specs[1]&&!signal.aborted)
            r=await fetch('https://api.github.com/repos/ccoreilly/vosk-browser/git/blobs/e3d1cd066774967367b0a0f313cbb6379587d353',
              {...options,headers:{Accept:'application/vnd.github.raw+json'}});
          bytes=await bytesVerified(r,s);
        }
        if(signal.aborted)throw Error('Cancelled');
        await cache.put(url(s),new Response(bytes,{headers:{'Content-Type':s.mime,'X-Core-Offline-Voice':'v1'}}));
      }
    }catch(e){if(!signal.aborted)await caches.delete(cacheName);throw e;}
  }
  async function trustedRuntime(signal){
    const cache=await caches.open(cacheName);
    const b=await bytesVerified(await cache.match(url(specs[0])),specs[0]);
    await bytesVerified(await cache.match(url(specs[1])),specs[1]);
    if(signal.aborted)throw Error('Cancelled');
    // The service worker provides the exact verified model from local storage only.
    const probe=await fetch(url(specs[1]),{method:'GET',cache:'no-store',credentials:'omit',signal});
    if(!probe.ok||probe.headers.get('X-Core-Offline-Voice')!=='v1'){await probe.body?.cancel();throw Error('Refresh online to activate the offline voice cache.');}
    await probe.body?.cancel();
    if(window.Vosk?.Model&&window.__coreVoiceRuntimeV1===true)return window.Vosk;
    const object=URL.createObjectURL(new Blob([b],{type:'application/javascript'}));
    try{
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=object;script.onload=()=>{script.remove();resolve();};script.onerror=()=>{script.remove();reject(Error('Offline runtime failed to load'));};
        document.head.appendChild(script);
      });
      if(!window.Vosk?.Model)throw Error('Offline runtime unavailable');
      window.__coreVoiceRuntimeV1=true;
      return window.Vosk;
    }finally{URL.revokeObjectURL(object);}
  }
  // Session object created only from an explicit start gesture. One final utterance, no partial action.
  function start({onState,onPartial,onFinal,onError}){
    const controller=new AbortController(),signal=controller.signal;
    let model=null,recognizer=null,context=null,mic=null,source=null,node=null,silent=null,closed=false,timer=null;
    const finish=()=>{
      if(closed)return;closed=true;controller.abort();clearTimeout(timer);
      if(node){node.onaudioprocess=null;try{node.disconnect();}catch(_){}}
      try{source?.disconnect();silent?.disconnect();}catch(_){}
      mic?.getTracks().forEach(t=>t.stop());
      // Pinned Vosk implementation exposes its underlying Worker; terminate synchronously
      // even when model initialization/permission is still pending.
      try{model?.worker?.terminate();}catch(_){}
      try{model?.terminate();}catch(_){}
      if(context&&context.state!=='closed')void context.close().catch(()=>{});
      model=recognizer=context=mic=source=node=silent=null;
    };
    const fail=message=>{if(!closed){finish();queueMicrotask(()=>onError(message));}};
    timer=setTimeout(()=>fail('Offline voice session ended after five minutes. Tap mic to start again.'),300000);
    try{context=new AudioContext({sampleRate:16000});}catch(_){try{context=new AudioContext();}catch(__){fail('Local audio is not supported on this device.');return {stop:finish};}}
    const resume=context.resume();resume.catch(()=>{});
    void (async()=>{
      try{
        onState('Loading offline English voice model locally. Microphone is off.');
        const Vosk=await trustedRuntime(signal);if(closed)return;
        // Construct directly so every pending worker can be terminated immediately.
        model=new Vosk.Model(url(specs[1]),-2);
        await new Promise((resolve,reject)=>{
          model.on('load',m=>m.result?resolve():reject(Error('Model load failed')));
          model.on('error',()=>reject(Error('Model load failed')));
          if(signal.aborted)reject(Error('Cancelled'));
          signal.addEventListener('abort',()=>reject(Error('Cancelled')),{once:true});
        });
        if(closed)return;
        await resume;if(closed)return;
        onState('Allow microphone access to speak one English task.');
        const permitted=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1},video:false});
        if(closed){permitted.getTracks().forEach(t=>t.stop());return;}
        mic=permitted;recognizer=new model.KaldiRecognizer(context.sampleRate);
        recognizer.on('partialresult',m=>{
          if(!closed&&onPartial)onPartial(String(m?.result?.partial||'').trim().slice(0,800));
        });
        recognizer.on('result',m=>{
          if(closed)return;
          const transcript=String(m?.result?.text||'').trim().slice(0,800);
          if(!transcript)return;
          finish();onFinal(transcript);
        });
        recognizer.on('error',()=>fail('Local speech recognition stopped. Tap mic to retry.'));
        mic.getAudioTracks().forEach(t=>t.addEventListener('ended',()=>fail('Microphone permission ended.'),{once:true}));
        source=context.createMediaStreamSource(mic);
        node=context.createScriptProcessor(4096,1,1);
        silent=context.createGain();silent.gain.value=0;
        node.onaudioprocess=e=>{if(!closed){try{recognizer.acceptWaveform(e.inputBuffer);}catch(_){fail('Local speech processing failed.');}}};
        source.connect(node);node.connect(silent);silent.connect(context.destination);
        onState('Listening offline in English. Speak, then pause. Stop cancels.');
      }catch(e){if(!closed)fail(e?.name==='NotAllowedError'?'Microphone permission denied. Allow it in browser settings and tap mic again.':'Offline voice could not start. Retry when the pack is downloaded and enough memory is available.');}
    })();
    return {stop:finish};
  }
  async function remove(){
    await caches.delete(cacheName);
    // Vosk stores extracted model files (not audio) in its own IDBFS database.
    if(!window.indexedDB)return true;
    return await new Promise(resolve=>{try{const request=indexedDB.deleteDatabase('/vosk'),timer=setTimeout(()=>resolve(false),3000);request.onsuccess=()=>{clearTimeout(timer);resolve(true);};request.onerror=request.onblocked=()=>{clearTimeout(timer);resolve(false);};}catch(_){resolve(false);}});
  }
  window.CoreOfflineVoice=Object.freeze({capable,present,install,start,remove});
})();
