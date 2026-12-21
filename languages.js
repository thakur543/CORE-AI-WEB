// Local intent handling plus the browser's optional, on-device language packs.
(() => {
  'use strict';
  const locales='en-IN en-US en-GB hi-IN bn-IN ta-IN te-IN mr-IN gu-IN kn-IN ml-IN pa-IN ur-PK es-ES fr-FR de-DE pt-BR ar-SA zh-CN zh-TW ja-JP ko-KR ru-RU it-IT id-ID tr-TR th-TH vi-VN nl-NL pl-PL sv-SE uk-UA he-IL fa-IR ne-NP or-IN as-IN si-LK fil-PH ms-MY sw-KE el-GR hu-HU cs-CZ ro-RO da-DK fi-FI nb-NO'.split(' ');
  const phrases={
    hi:['नमस्ते! मैं आपकी कैसे मदद कर सकता हूँ?','आपका स्वागत है!','मैं CORE AI हूँ।','कृत्रिम बुद्धिमत्ता में कंप्यूटर डेटा से पैटर्न सीखकर काम करते हैं। जैसे, कोई मॉडल ईमेल के शब्द देखकर स्पैम पहचान सकता है।'],
    es:['¡Hola! ¿En qué puedo ayudarte?','¡De nada!','Soy CORE AI.','La inteligencia artificial permite que una máquina aprenda patrones. Por ejemplo, un filtro aprende a reconocer mensajes no deseados a partir de correos ya clasificados.'],
    fr:['Bonjour ! Comment puis-je vous aider ?','Avec plaisir !','Je suis CORE AI.','L’intelligence artificielle permet à un système d’apprendre des régularités. Un filtre peut ainsi reconnaître les courriers indésirables à partir d’exemples.'],
    ar:['مرحبًا! كيف يمكنني مساعدتك؟','على الرحب والسعة!','أنا CORE AI.','يسمح الذكاء الاصطناعي للحاسوب بتعلّم الأنماط من الأمثلة، مثل تمييز الرسائل المزعجة.'],
    de:['Hallo! Wie kann ich helfen?','Gern geschehen!','Ich bin CORE AI.'],
    pt:['Olá! Como posso ajudar?','De nada!','Sou CORE AI.'],
    zh:['你好！我能帮你做什么？','不客气！','我是 CORE AI。','人工智能可以从数据中学习规律。例如，垃圾邮件过滤器能根据已分类的邮件识别新邮件。'],
    ja:['こんにちは！何をお手伝いしましょうか？','どういたしまして。','私は CORE AI です。'],
    ko:['안녕하세요! 무엇을 도와드릴까요?','천만에요!','저는 CORE AI입니다.'],
    bn:['নমস্কার! কীভাবে সাহায্য করতে পারি?','স্বাগতম!','আমি CORE AI।'],
    te:['నమస్కారం! నేను ఎలా సహాయపడగలను?','స్వాగతం!','నేను CORE AI.'],
    ta:['வணக்கம்! எப்படி உதவலாம்?','மகிழ்ச்சி!','நான் CORE AI.'],
    gu:['નમસ્તે! હું કઈ રીતે મદદ કરી શકું?','આભાર!','હું CORE AI છું.'],
    ur:['سلام! میں کیسے مدد کر سکتا ہوں؟','خوش آمدید!','میں CORE AI ہوں۔'],
    it:['Ciao! Come posso aiutarti?','Prego!','Sono CORE AI.'],
    ru:['Привет! Чем могу помочь?','Пожалуйста!','Я CORE AI.']
  };
  const patterns=[
    ['ja',/[\u3040-\u30ff]/],['zh',/\p{Script=Han}/u],['ko',/\p{Script=Hangul}/u],
    ['mr',/किती वाजले|तू कोण|बनवा/],['hi',/[\u0900-\u097f]|(?:^|\s)(?:aap|apka|banao|bana do|kitne|kaun|hai|dhanyavad|shukriya|namaste)(?:\s|$)/i],
    ['bn',/[\u0980-\u09ff]/],['ta',/[\u0b80-\u0bff]/],['te',/[\u0c00-\u0c7f]/],['gu',/[\u0a80-\u0aff]/],
    ['ur',/[ٹڈڑںھہے]|سلام/],['ar',/\p{Script=Arabic}/u],['ru',/\p{Script=Cyrillic}/u],
    ['es',/hola|gracias|qué hora|quién eres|vender|tienda|página web|sitio web|crea una|inteligencia artificial/i],
    ['fr',/bonjour|salut|merci|quelle heure|crée|vendre|boutique de|qui es.tu|intelligence artificielle/i],
    ['de',/hallo|guten tag|danke|wie spät|wer bist|erstelle|goldschmuck/i],
    ['pt',/olá|obrigad|loja|crie um|que horas|quem é/i],['it',/ciao|grazie|chi sei|che ore/i]
  ];
  const detect=q=>patterns.find(([,r])=>r.test(q))?.[0];
  let selected='';
  try{selected=localStorage.getItem('core.spokenLocale')||'';}catch{}
  if(!locales.includes(selected))selected='';
  const base=loc=>loc.split('-')[0];
  const cache=new Map();
  async function pair(from,to,download=false){
    if(!window.Translator||!from||!to||from===to)return;
    const key=from+'-'+to;
    if(cache.has(key))return cache.get(key);
    const options={sourceLanguage:from,targetLanguage:to};
    try{
      const state=await window.Translator.availability(options);
      if(state!=='available'&&!(download&&['downloadable','downloading'].includes(state)))return;
      const model=await window.Translator.create(options);
      cache.set(key,model);return model;
    }catch{return;}
  }
  function local(q,intent,lang){
    if(!lang||lang==='en'||!intent||intent.confidence<.84)return null;
    const tag=intent.kind;
    if(/\b(?:create|generate|make|build|develop|code)\b.+\b(?:website|web page|online store|site|portfolio)\b/i.test(q))return null;
    if(['phones','gold','retail','page'].includes(tag)&&/(?:site|sitio web|página|tienda|वेबसाइट|साइट|website|dukaan|dukan|दुकान|网页|网站|商店|サイト|متجر|موقع|வலைத்தளம்|ওয়েবসাইট|ویب سائٹ|loja|ショップ)/i.test(q)&&
      /(?:banao|bana do|बन|crea|crée|erstelle|crie|أنشئ|اعمل|创建|作って|உருவாக்கு|বানাও|بنائیں|build|generate|create|make)/i.test(q)&&
      !/(?:\bno\b|नहीं|मत |nahi|不要|لا )/i.test(q)){
      const detail=tag==='phones'?'selling smartphones':tag==='gold'?'selling gold':tag==='retail'?'an online store':'a portfolio';
      return {question:'Create a website for '+detail+(/(?:cart|carrito|कार्ट)/i.test(q)?' with cart':'')+(/(?:dark|negro|black|काला)/i.test(q)?' dark theme':'')};
    }
    if(['picture','motion'].includes(tag)&&/(?:banao|बना|crea |genera |crée |erstelle|crie|ارسم|أنشئ|画一|生成|作って|உருவாக்கு|বানাও)/i.test(q))
      return {question:(tag==='motion'?'Generate a video ':'Generate an image ')+q};
    if(intent.coverage<.74||q.length>62||/(?:\d|(?:\b(?:and|but|aur|not|no|nahi|in|from|at|of|de|en|para)\b)|नहीं| और | में |时间区)/i.test(q))return null;
    if(tag==='clock'&&intent.coverage===1)return {text:new Intl.DateTimeFormat(lang,{timeStyle:'medium'}).format(new Date())+' · '+Intl.DateTimeFormat().resolvedOptions().timeZone};
    const text=phrases[lang]?.[['hello','thanks','identity','ai'].indexOf(tag)];
    return text?{text}:null;
  }
  async function prepare(q,canTranslate=true){
    const lang=base(selected)||detect(q);
    const intent=await window.BrowserLM.intent(q).catch(()=>null);
    if(!canTranslate||!lang||lang==='en')return {question:q,intent};
    const model=await pair(lang,'en');
    if(model&&!/[`{}]|https?:\/\/|\b(?:pass(word)?|token|gmail|secret|apikey)\b/i.test(q)){
      try{
        const translated=(await model.translate(q)).trim();
        if(translated&&translated.length<=12000)return {question:translated,intent,lang,translated:true};
      }catch{}
    }
    const action=local(q,intent,lang);
    return {question:q,intent,lang,...action,localBrief:!!action?.question};
  }
  async function render(el,info,current){
    if(!current()||!info?.lang||info.text||el.classList.contains('error'))return;
    const first=el.firstChild;
    const node=first?.nodeType===3?first:first?.tagName==='P'?first.firstChild:null;
    if(node?.nodeType!==3||!node.textContent.trim()||node.textContent.length>5000)return;
    const back=await pair('en',info.lang);
    if(back)try{
      const value=await back.translate(node.textContent);
      if(current()&&value&&node.isConnected)node.textContent=value;
    }catch{}
  }
  function select(s){selected=locales.includes(s)?s:'';try{localStorage.setItem('core.spokenLocale',selected);}catch{}}
  async function install(){
    const l=base(selected);
    if(!l||l==='en')return 'Choose a non-English language first.';
    const [a,b]=await Promise.all([pair(l,'en',true),pair('en',l,true)]);
    return a&&b?'On-device language packs are ready.':a?'Input translation is ready. Replies may stay in English.':'This browser does not offer that language pair. Built-in short phrases still work.';
  }
  window.CoreLanguages=Object.freeze({prepare,local,detect,render,select,locales,install,get selected(){return selected;}});
})();
