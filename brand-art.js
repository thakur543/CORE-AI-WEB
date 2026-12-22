// Original geometric brand marks. All lettering is painted as text on a local canvas.
(() => {
  'use strict';
  const tones={red:'#de3836',orange:'#f47629',coral:'#ee624b',gold:'#c78c26',yellow:'#f5b91a',green:'#0d966e',teal:'#098484',blue:'#3563eb',navy:'#142956',indigo:'#5745ce',violet:'#7446e4',purple:'#8742d1',pink:'#e14684',black:'#101622',white:'#ffffff'};
  const capability=/^(?:hey[ ,]+)?(?:can (?:you|u)|could (?:you|u)|do (?:you|u)|are you able to)\s+(?:also )?(?:draw|generate|genrate|make|design|create|render|produce|support)(?: me)?(?: (?:a|an|some|any))?(?: (?:pictures?|images?|imgs?|imges?|photos?|illustrations?|pics?|logos?|art|graphics?|image generation))?(?: or (?:pictures?|images?|photos?|logos?))?(?: too| here| please)?[!?. ]*$/i;
  function plan(text,intent,context={},previous){
    const q=text.trim();
    if(q.length>600||/\b(?:don['’]t|do not|never|how do|why|explain|what is|meaning|instructions|tutorial|ideas?|prompts?|source code|function|html|python|svg code)\b/i.test(q))return;
    if(capability.test(q)&&/\b(?:draw|pictures?|images?|imges?|photos?|pics?|graphics?|logos?|illustrations?|art)\b/i.test(q)){
      return {...window.CoreArt.parse('generate a random image',null),demo:true};
    }
    const prior=context.last?.drawing?.art?.scene==='Logo'?context.last.drawing:previous?.art?.scene==='Logo'?previous:null;
    const follow=prior&&/^(?:(?:now|please) )?(?:(?:make|turn|change|switch|try|use|give|remove|add|resize|regenerate|redo|another|more|without|in)\b.{0,95}(?:colou?r|transparent|background|logo|mark|icon|text|name|style|version|smaller|bigger|black|white|teal|blue|purple|green|orange|red|yellow|pink|gold|navy|indigo|violet|\d+\s*px|#[\da-f]{6})|another one|regenerate|try again|redo it)[ .!?]*$/i.test(q);
    const noun=/\b(?:log[oa]s?|logoo|lgo|logotype|wordmark|emblem|monogram|brand (?:mark|icon)|favicon)\b|लोगो/i.test(q);
    if(!follow&&(!noun||/\b(?:add|place|insert|put|include|embed) (?:a |the |this |my )?(?:new )?(?:logo|favicon)\b.*\b(?:on|to|in)\b|\b(?:build|make|design|create|generate)\b.{0,20}\b(?:website|page|shop|store)\b.*\b(?:with|including|and|has)\b/i.test(q)))return;
    if(!follow&&!/^(?:a |an )?(?:logo|monogram|wordmark|emblem|favicon)|\b(?:create|generate|make|need|design|craft|give|draw|want|produce|prepare|sketch|render|build|bana|genrate|generate|show)\b|बनाओ/i.test(q)&&!(intent?.kind==='logo'&&intent.confidence>.8))return;
    const old=follow?prior.art:null;
    const site=context.subject||context.site;
    const quoted=q.match(/["“]([^”"]{1,52})["”]/)?.[1];
    let named=q.match(/\b(?:called|named|reading|named as|brand name(?: is)?|for (?:the |my |our )?(?:brand |company |store |shop )?|text[: ]+)\s*([\p{L}\p{N}][\p{L}\p{N} '&.-]{0,53})/iu)?.[1];
    named=named?.split(/\s+(?:with|called|in|using|as|for|on|to|make|but|and|transparent|a|png|logo|please|that|at|size|from|without)\b/i)[0].replace(/[. ]+$/g,'').trim();
    if(named&&named.toLowerCase().split(/\s+/).every(w=>/^(?:the|my|this|that|our|a|an|its|it|these|same|above|last|previous|earlier|old|one|brand|store|shop|new|page|project|logo|site|business|website|chat|app|company|please|png)$/.test(w)))named='';
    if(!quoted&&!named&&!site&&!old&&/\b(?:it|that|this|earlier|previous|the site|my store|my shop|my brand|my company|my website)\b/i.test(q))return {ask:'Which name should I put on the logo? Give me the brand name or open the chat with the website.'};
    const brand=(quoted||named||old?.brand||site?.name||'Studio').trim().slice(0,48);
    const fg=q.replace(/\b(?:black|white|dark|light|transparent|clear)\s+(?:backdrop|background)/ig,'');
    const color=fg.match(/\b(red|green|pink|orange|yellow|blue|gold|teal|navy|coral|violet|purple|white|black|indigo)\b/i)?.[1]?.toLowerCase();
    const hex=fg.match(/#[a-f\d]{6}\b/i)?.[0];
    const accent=hex||tones[color]||old?.accent||site?.accent||tones.indigo;
    const background=q.match(/\b(black|white|dark|light|transparent|clear) (?:backdrop|background)/i)?.[1]?.toLowerCase();
    const bg=/\b(?:transparent|no background|remove (?:the )?background|without (?:a )?background)\b/i.test(q)?'':background?({black:'#000000',dark:'#101725',white:'#ffffff',light:'#f7f7fc'}[background]||''):(old?.bg||'');
    const dim=q.match(/\b(\d{2,4})\s*(?:px\b|[x×]\s*(\d{2,4}))/i);
    const width=Math.max(64,Math.min(4096,Number(dim?.[1]||old?.size||1024)));
    const iconOnly=width<180||(/\b(?:no text|no name|icon only|symbol only|monogram only|without (?:a |the )?(?:name|text)|remove (?:the )?(?:name|text)|favicon)\b/i.test(q)||old?.iconOnly&&!/\b(?:add|include|with) (?:the )?(?:name|text)\b/i.test(q));
    const kind=/\bphone|mobile/i.test(q)?'phones':/\b(?:coffee|caf[eé])\b/i.test(q)?'cafe':/\b(?:diamond|jewell?ery)\b/i.test(q)?'gold':old?.kind||site?.kind||'initial';
    const seed=old&&!/another|again|version|redo|regenerate|style/i.test(q)?old.seed:Math.floor(Math.random()*1000000);
    return {...window.CoreMedia.parse('Edit image','image'),width,height:width,ratio:'1:1',caption:'',art:{scene:'Logo',brand,accent,bg,kind,iconOnly,seed,size:width}};
  }
  function paint(g,a){
    const text=String(a.brand||'Studio');
    const ink=/^#[a-f\d]{6}$/i.test(a.accent)?a.accent:tones.indigo;
    const accent=a.bg&&ink.toLowerCase()===a.bg.toLowerCase()?(ink==='#ffffff'?'#151521':'#ffffff'):ink;
    const variant=(a.seed||0)%3;
    const light=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16)).reduce((t,n,i)=>t+n*[.299,.587,.114][i],0)>158;
    const cut=light?'#101525':'#ffffff';
    function box(x,y,w,h,r){
      g.beginPath();
      if(g.roundRect)g.roundRect(x,y,w,h,r);
      else {g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
    }
    if(a.bg){g.fillStyle=a.bg;g.fillRect(0,0,1024,1024);}
    g.save();g.translate(512,a.iconOnly?512:397);
    if(a.iconOnly)g.scale(1.35,1.35);
    g.fillStyle=accent;
    if(variant===0){g.beginPath();g.arc(0,0,282,0,Math.PI*2);g.fill();}
    else if(variant===1){box(-267,-267,534,534,135);g.fill();}
    else {g.save();g.rotate(Math.PI/4);box(-224,-224,448,448,85);g.fill();g.restore();}
    g.fillStyle=g.strokeStyle=cut;g.lineWidth=21;g.lineCap=g.lineJoin='round';
    const letters=text.split(/\s+/).map(x=>Array.from(x)[0]).slice(0,2).join('').toUpperCase();
    function type(label,size,y,width){
      g.textAlign='center';g.textBaseline='middle';g.font='800 '+size+'px system-ui, sans-serif';
      g.fillText(label,0,y,width);
    }
    if(a.kind==='phones'){
      box(-105,-168,210,336,42);g.stroke();
      g.beginPath();g.moveTo(-28,-133);g.lineTo(28,-133);g.moveTo(-23,132);g.lineTo(23,132);g.stroke();
      type(letters,146,3,156);
    }else if(a.kind==='gold'){
      g.beginPath();g.moveTo(-170,-52);g.lineTo(-98,-132);g.lineTo(98,-132);g.lineTo(170,-52);g.lineTo(0,151);g.closePath();g.stroke();
      g.beginPath();g.moveTo(-162,-51);g.lineTo(162,-51);g.moveTo(0,144);g.lineTo(-62,-51);g.lineTo(0,-129);g.lineTo(62,-51);g.lineTo(0,144);g.stroke();
    }else if(/coffee|cafe/.test(a.kind)){
      g.beginPath();g.moveTo(-134,-39);g.lineTo(106,-39);g.bezierCurveTo(100,173,-123,173,-134,-39);g.stroke();
      g.beginPath();g.arc(116,10,49,-Math.PI/2,Math.PI/2);g.moveTo(-134,152);g.lineTo(134,152);g.stroke();
      for(const x of [-50,23]){g.beginPath();g.moveTo(x,-91);g.bezierCurveTo(x+48,-121,x-34,-136,x+10,-184);g.stroke();}
    }else type(letters,260,4,354);
    g.restore();
    if(!a.iconOnly){g.save();g.translate(512,0);g.fillStyle=accent;type(text,120,813,875);g.restore();}
  }
  window.CoreBrandArt=Object.freeze({plan,paint});
})();
