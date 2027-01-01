// Voice sessions are opt-in. Recognition and speech synthesis never run together.
(() => {
  'use strict';
  const $=id=>document.querySelector('#'+id);
  const lang=window.CoreLanguages;
  const recognition=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
  let active=null,turn=0,sending=false,speaking=false,mode='',source='',dispatch;
  const dialog=$('voiceDialog'),chooser=$('voiceLang');
  function status(text){
    $('voiceNotice').textContent=text;
    $('voiceState').textContent=text;
  }
  function controls(){
    window.CoreBuddy?.signal('voice',!!mode,'voice');
    $('voiceBar').hidden=!mode;
    $('voiceStop').textContent=mode==='dictate'?'Cancel':'End voice';
  }
  function stop(){
    turn++;mode='';sending=false;
    if(active){const prior=active;active=null;prior.abort();}
    if(speaking)window.speechSynthesis?.cancel();
    speaking=false;controls();
  }
  function error(text){
    stop();status(text);
    if(!dialog.open)dialog.showModal();
  }
  function listen(){
    const Speech=recognition();
    if(!Speech){error('Speech recognition is unavailable in this browser. Try your keyboard microphone or type a message.');return;}
    if(active||!mode)return;
    const el=$(source),prior=el.value.trim();
    const id=++turn;
    const r=active=new Speech();
    let transcript='';
    r.lang=lang.selected||navigator.language||'en-IN';
    r.continuous=false;r.interimResults=true;r.maxAlternatives=1;
    status('Listening · '+r.lang);
    r.onresult=e=>{
      if(id!==turn)return;
      transcript=Array.from(e.results,x=>x[0].transcript).join(' ').trim();
      status(transcript||'Listening…');
    };
    r.onerror=e=>{
      if(id!==turn)return;
      const denial=['not-allowed','service-not-allowed'].includes(e.error);
      error(denial?'Microphone access was denied. Check your site permissions.':'Voice stopped ('+e.error+'). Try again or choose another language.');
    };
    r.onend=async()=>{
      if(id!==turn)return;
      active=null;
      if(!transcript){error('I didn’t hear a request. Press Start to try again.');return;}
      if(/^(?:end voice|stop listening|stop voice chat|voice off)[.!?]*$/i.test(transcript)){stop();return;}
      el.value=[prior,transcript].filter(Boolean).join(' ');
      el.dispatchEvent(new Event('input',{bubbles:true}));
      if(mode==='dictate'){stop();el.focus();return;}
      status('Working…');sending=true;
      try{await dispatch(source);}
      catch{if(id===turn)error('Could not submit this request. Your transcript is in the editor.');}
      if(id===turn&&sending)stop();
    };
    try{r.start();}catch{error('Could not open the microphone. Try again from a secure page.');}
  }
  function finish(el,privateView=false){
    if(!sending||mode!=='chat')return;
    sending=false;
    if(privateView){stop();return;}
    source='followupInput';
    const spoken=el.dataset?.spoken||(el.classList.contains('site-reply')?el.firstChild.textContent:el.querySelector?.('pre')?'The code is ready to review.':el.classList.contains('media-reply')?
      'Open the preview and review the export settings.':el.firstChild?.textContent?.trim()||'Your result is ready.');
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){stop();return;}
    const id=turn;
    const line=new SpeechSynthesisUtterance(spoken.replace(/https?:\/\/\S+/g,'').slice(0,950));
    const spokenLang=lang.detect(spoken);
    line.lang=spokenLang?(lang.selected.startsWith(spokenLang)?lang.selected:spokenLang):(lang.selected.startsWith('en')?lang.selected:'en-IN');
    speaking=true;status('Speaking…');
    line.onend=()=>{if(id!==turn)return;speaking=false;setTimeout(()=>{if(id===turn&&mode)listen();},350);};
    line.onerror=()=>{if(id===turn)error('Speech playback is unavailable. The answer is in chat.');};
    window.speechSynthesis.speak(line);
  }
  function open(id){
    stop();source=id;chooser.value=lang.selected;
    $('voiceChat').hidden=!['promptInput','followupInput'].includes(id);
    $('voiceChat').disabled=$('voiceDictate').disabled=!recognition();
    status(recognition()?'Select a language or use your browser default.':'No speech recognizer here. You can still select a language for typed requests.');
    dialog.showModal();
  }
  function init(send){
    dispatch=send;
    if(!dialog?.showModal)return;
    const names=new Intl.DisplayNames(['en'],{type:'language'});
    for(const tag of lang.locales)chooser.add(new Option(names.of(tag),tag));
    chooser.value=lang.selected;
    chooser.onchange=()=>lang.select(chooser.value);
    $('voicePack').onclick=async()=>{status('Checking language support…');status(await lang.install());};
    for(const btn of document.querySelectorAll('[data-voice]'))btn.onclick=()=>open(btn.dataset.voice);
    $('voiceClose').onclick=()=>dialog.close();
    $('voiceStop').onclick=stop;
    function begin(which){
      dialog.close();mode=which;controls();listen();
    }
    $('voiceDictate').onclick=()=>begin('dictate');
    $('voiceChat').onclick=()=>begin('chat');
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
    window.addEventListener('pagehide',stop);
  }
  window.CoreVoice=Object.freeze({init,stop,finish,open});
})();
