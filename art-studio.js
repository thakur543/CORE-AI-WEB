// Scene graphics are painted from geometric layers, without a remote image service.
(() => {
  'use strict';
  const scenes=['Street','City','Mountains','Ocean','Orbit','Gold','Forest','Desert','Abstract'];
  const subjects=[
    ['Phone',/\b(?:smart ?phones?|cell ?phones?|mobile phones?|handsets?|iphones?|android phones?|flip phones?|camera phones?|phone (?:mockup|render|with|on))\b(?! (?:wallpaper|case|cover|shop|repair|number))/i],
    ['Street',/\b(?:street(?:s|scape)?|road(?:s|side|way)?|alleys?|boulevard|avenue|junction|crosswalk|traffic|sidewalk|pedestrians?|taxi(?:s)?|market(?:place)?|bazaar|bazar|sadak|gali|bheed)\b|सड़क|सड़क|बाज़ार|बाजार|calle\b|rue animée|شارع|街道|通り|தெரு/i],
    ['Forest',/\b(?:forests?|woodlands?|pines?|woods|jungle|trees?)\b|जंगल|bosque|forêt|森林/i],
    ['Desert',/\b(?:desert|dunes?|sahara|sand dunes?|cactus)\b|रेगिस्तान|desierto|沙漠/i],
    ['City',/\b(?:cities|city|nightlife|skyline|skyscrapers?|buildings?|metropolis|cityscape)\b|शहर|ciudad|ville|مدينة|城市/i],
    ['Mountains',/\b(?:mountains?|hills?|alps|peaks?|valleys?|highlands?|himalayas?|lakes?)\b|पहाड़|montaña|montagne|جبال|山/i],
    ['Ocean',/\b(?:sea|water|beach|ocean|waves?|islands?|seaside|coast|seascape)\b|समुद्र|playa|mer\b|بحر|海/i],
    ['Orbit',/\b(?:stars?|space|galaxy|moon|nebula|cosmos|orbit|planets?|saturn)\b|अंतरिक्ष|太空/i],
    ['Gold',/\b(?:gold|rings?|jewel(?:lery|ry|ery)|bangles?)\b/i],
    ['Ocean',/\b(?:sunset|sunrise)\b|सूर्यास्त/i],
    ['Mountains',/\b(?:scenery|nature|landscape)\b/i],
    ['Abstract',/\b(?:abstract|geometric|geometry|patterns?)\b/i]
  ];
  let lastSurprise='';
  function surprise(){
    const choices=scenes.filter(x=>x!==lastSurprise&&x!=='Abstract');
    return lastSurprise=choices[Math.floor(Math.random()*choices.length)];
  }
  const newSeed=()=>Math.floor(Math.random()*4294967296);
  function parse(raw,intent,previous=null){
    const q=raw.normalize('NFKC').trim();
    const body=q.replace(/\b(?:do not|don['’]t) (?:include|show|add|use)\b/gi,'without').replace(/["“][^"”\n]+["”]/g,' ');
    if(/\b(?:website|web ?page|portfolio|html|code|script|python|javascript|photo gallery|teach|how|explain|what|why|do not|don['’]t|never|cannot|can['’]t|instead of|my (?:image|photo|video))\b/i.test(body)||/\b(?:not|without)\s+(?:making|drawing|creating|generating)\b/i.test(body))return;
    if(/^(?:please )?(?:tell me|give me|create|generate|write|show me) (?:an? )?(?:image |picture )?(?:prompt|description|instructions?|captions?|ideas?|explanation|tutorial|list|lyrics|song|story|poem|essay|tags?|alt text)\b/i.test(body))return;
    const media=/\b(?:images?|photos?|pictures?|pics?|photographs?|photography|portraits?|headshots?|product shots?|graphics?|illustrations?|posters?|wallpapers?|artwork|art|drawing|painting|sketch|videos?|clips?|animation|movie)\b/i.test(body);
    const creation=/\b(?:create|generate|make|animate|draw|illustrate|paint|design|render|produce|sketch|give me|show me|i want|i need|craft|imagine|visualize)\b/i.test(body);
    const composition=/\b(?:illustrate|generate|render|draw|paint|sketch)\b.{0,100}\b(?:streets?|scene|skyline|sunset|seascape|cityscape|landscape)\b/i.test(body)&&!/\b(?:function|map|itinerary|list|essay|story|poem|description|directions|prompt|route)\b/i.test(body);
    const direct=/\b(?:draw|animate|paint|illustrate|sketch|imagine|visualize)\b/i.test(body);
    const nonEnglish=/(?:तस्वीर|चित्र|फोटो|image|photo|tasveer|pic)\s*(?:को\s*)?(?:बना|bana)|(?:crea|genera) (?:una )?imagen|crée une image|ارسم|画一张|生成图片/i.test(body);
    const again=/^(?:please )?(?:try again|regenerate(?: it)?|another(?: one| version| image| variation)?|one more(?: like this)?|do it again)[.!?]*$/i.test(q);
    const follow=previous?.art&&!previous.video&&(again||(/^(?:(?:please|now|then|also|and)\s+)*(?:make (?:it|that|this|the (?:image|photo|street))|same (?:street|scene|picture|image)|change (?:it|that|this|the)|remove|add|turn it|more|less|fewer|no|without|at night|with|keep|switch to|set it)\b/i.test(body)&&
      /\b(?:cars?|traffic|vehicles?|people|crowds?|busy|busier|crowded|empty|deserted|quiet|quieter|pedestrians?|rain(?:y|ing)?|snow(?:fall|ing|y)?|winter|summer|spring|autumn|fog|clouds?|flowers?|rainbow|dry|night|midnight|day(?:time)?|sunset|dawn|sunrise|evening|sunny|dark|blue|neon|market|shops?|taxis?|lights?|morning|square|portrait|landscape|street|bus(?:es)?|photorealistic|realistic|lifelike|photo|studio|background|bokeh|lighting|natural light|lens|wide angle|sharper|macro|cinematic|warmer|cooler|front|back|cameras?|lenses|red|black|white|silver|pink|orange|green|yellow|purple|monochrome|black and white|caption|title|grayscale)\b|(?:9:16|16:9|1:1|4:5)/i.test(body)));
    const photoBrief=/^(?:please )?(?:(?:take|give me|make|generate|render|create|shoot) )?(?:(?:a|an|the|cinematic|natural|macro|studio|close-up|photorealistic|realistic|lifelike|wide|product|beautiful|4k|high-resolution)\s+)*(?:shot|photo|portrait|photograph|headshot|picture|closeup) (?:of|showing|depicting)\b/i.test(body);
    const learned=intent?.kind==='picture'&&intent.confidence>.87&&
      /^(?:please )?(?:render|imagine|illustrate|generate|create|paint|visualize|make)\b/i.test(body)&&
      /\b(?:photoreal(?:istic)?|cinematic|photographic|[0-9]+mm|bokeh|lifelike|macro|hyperrealistic|realistic)\b/i.test(body)&&
      !/\b(?:text|story|logo description|prompt|instructions|timetable|plan|budget|timeline|poem|example|advice|scenario|dialogue|recipe|character sheet|model|forecast|simulation)\b/i.test(body);
    const explicit=media&&/^(?:(?:a|an|random|another|beautiful|busy|realistic|detailed|hd|4k)\s+)*(?:photo|picture|image|poster|wallpaper|illustration|sketch) (?:of|showing|depicting)\b/i.test(body);
    const short=media&&body.length<100&&/\b(?:image|photo|wallpaper|poster|picture|illustration|drawing)(?: please)?[.?!]*$/i.test(body)&&subjects.some(([,re])=>re.test(body))&&!/\b(?:is|was|are|find|download|search|where|describe|meaning|see|view|use|save|upload|my|this|existing|attached|delete|put|identify|analyze|review)\b/i.test(body);
    if(!follow&&(/\b(?:crop|edit|resize|trim|rotate|this (?:image|photo|video)|my photo|attached|convert|flip|compress)\b/i.test(body)||
       !((creation&&(media||direct))||composition||explicit||short||nonEnglish||photoBrief||learned)))return;
    const video=!follow&&/\b(?:animation|animated|animate|clip|video|movie|motion poster)\b/i.test(body);
    const prior=follow?previous.art:null;
    const editor=window.CoreMedia.parse(q,video?'video':'image');
    const suggested=intent?.kind==='picture'&&intent.confidence>.80&&intent.coverage>.44&&
      /\b(?:ridge|summit|snowcaps?|foothills|conifers?|evergreens?|shoreline|tides?|junctions?|rickshaws?|cityscape|high rises?|rooftops?|handset|cellphone|touchscreen|mobile|sand hills|wedding bands?|gas giant)\b/i.test(body)?intent.scene:null;
    const explicitScene=subjects.find(([,re])=>re.test(body))?.[0]||suggested||
      (media&&/\b(?:crowded|rush hour|crowd of people|rush-hour)\b/i.test(body)?'Street':null);
    const any=/\b(?:random|surprise me|anything|something random)\b/i.test(body)||/^(?:please )?(?:generate|draw|make|create|show me|give me) (?:me )?(?:an? )?(?:nice |cool |beautiful )?(?:image|photo|picture|wallpaper|illustration|poster|video|clip)(?: please)?[.?!]*$/i.test(q);
    const random=prior?.random||(!explicitScene&&any);
    const scene=prior&&!(again&&random)?prior.scene:explicitScene||(random?surprise():'Custom');
    const theme=/\b(?:night|nighttime|moon|dark|midnight|stars|neon)\b|रात|raat\b|noche|nuit|夜/i.test(body)?'Night':
      /\b(?:dusk|sunset|sunrise|dawn|evening|golden hour)\b/i.test(body)?'Sunset':
      /\b(?:day|daylight|daytime|bright|sunny|morning|noon)\b/i.test(body)?'Day':
      /\b(?:blue|azure|cool|ice)\b/i.test(body)?'Blue':/\b(?:pink|purple|lavender|lilac|violet)\b/i.test(body)?'Violet':
      prior&&!again?prior.theme:random?['Sunset','Night','Blue','Violet','Day'][Math.floor(Math.random()*5)]:scene==='Orbit'?'Night':scene==='Street'?'Day':'Sunset';
    const duration=Number(q.match(/\b(\d{1,3})\s*(?:s|sec|seconds?)\b/i)?.[1]||4);
    const focus=body.toLowerCase();
    const flag=(terms,base)=>{
      if(new RegExp('\\b(?:no|without|remove|exclude|zero|free of|don.t include)\\s+(?:(?:any|all|the|visible)\\s+)*(?:'+terms+')\\b').test(focus))return false;
      if(new RegExp('\\b(?:'+terms+')\\b').test(focus))return true;
      return base;
    };
    const nobody=/\b(?:no|without|remove|exclude)(?: the| any| all)? (?:cars?|vehicles?|traffic|people|pedestrians?)\s+(?:and|or|nor)\s+(?:cars?|vehicles?|traffic|people|pedestrians?)\b/.test(focus);
    const empty=/\b(?:empty|deserted|abandoned|uninhabited)\b/.test(focus);
    const density=empty||/\b(?:quiet|quieter|peaceful|lonely|less busy|less crowded|sparse|fewer)\b/.test(focus)?'quiet':
      /\b(?:busy|busy-looking|bustling|busier|crowded|packed|rush hour|congested|heavy traffic|market|lively|more|bheed|bhari|vyast)\b|भीड़|भीड़|व्यस्त|concurrida|animée|繁忙/i.test(body)?'busy':prior?.density||'normal';
    const rain=/\b(?:dry|sunny|clear skies)\b/.test(focus)?false:flag('rain|rainy|raining|wet|monsoon|drizzle|stormy|baarish',prior?.rain||/बारिश|lluvia|pluie|雨/.test(body));
    const people=!nobody&&flag('people|pedestrians?|person|crowds?|humans?|walkers?',!empty&&(prior?.people??true))&&!/\b(?:empty|no cars or people|no one)\b/.test(focus);
    const traffic=!nobody&&flag('cars?|vehicles?|traffic|automobiles?',!empty&&(prior?.traffic??true))&&!/\b(?:car.free|pedestrian.only|no people or cars)\b/.test(focus);
    const taxi=flag('taxi|taxis|cabs?',prior?.taxi??true);
    const bus=flag('bus|buses',prior?.bus??density==='busy');
    const market=flag('market|bazaar|bazar|fruit|stalls',prior?.market??false);
    const title=editor.caption||(/\b(?:poster|caption|title|text|words|saying|label|write)\b/i.test(body)?q.match(/["“]([^"”\n]{1,72})["”]/)?.[1]:'');
    if(editor.ratio==='Original'){
      if(/\b(?:portrait|vertical|phone wallpaper)\b/i.test(q))editor.ratio='9:16';
      else if(/\b(?:landscape orientation|horizontal|wide)\b/i.test(q))editor.ratio='16:9';
      else if(prior&&!editor.width&&!editor.height){editor.width=previous.width;editor.height=previous.height;editor.ratio=previous.ratio;}
    }
    const prompt=prior?(again?prior.prompt:(prior.prompt.slice(0,2400)+'\nRevision: '+q.slice(0,1550))):q;
    const realistic=/\b(?:photoreal(?:istic)?|photo[- ]?realism|hyperrealistic|realistic|lifelike|photograph(?:y)?|photos?|headshots?|dslr|bokeh|\d{2,3}mm)\b/i.test(prompt)
      &&!/\b(?:not realistic|non[- ]realistic|watercolou?r|cartoon|illustration|anime|pencil sketch|painting|line art)\b/i.test(prompt);
    const background=focus.match(/\b(black|white|dark|light) (?:background|backdrop|surface)/)?.[1]||prior?.background||'';
    const finish=focus.replace(/\b\w+ (?:background|backdrop|surface)\b/g,'').match(/\b(black|white|silver|red|orange|green|purple|pink|gold|blue)\b/)?.[1]||prior?.finish||'blue';
    const views=/\b(?:front and back|both sides|two phones|pair of)\b/.test(focus)?'pair':/\b(?:front|screen|display)\b/.test(focus)?'front':/\b(?:back|rear|cameras?)\b/.test(focus)?'back':prior?.views||'back';
    const lenses=/\b(?:one|single|1) (?:camera|lens)/.test(focus)?1:/\b(?:dual|two|2) (?:camera|lens)/.test(focus)?2:/\b(?:triple|three|3) (?:camera|lens)/.test(focus)?3:prior?.lenses||3;
    return {...editor,art:{scene,theme,finish,background,views,lenses,seed:prior&&!again?prior.seed:newSeed(),duration:Math.max(1,Math.min(12,duration)),
      intent:intent?.kind,prompt,realistic,density,people,traffic,bus,taxi,rain,market,random},
      start:0,end:0,mute:true,unsupported:duration>12||/\b(?:snow(?:fall|ing|y)?|winter|summer|spring|autumn|fog|flowers?|rainbow|photorealistic|realistic|music|audio|4k|3d|speech)\b/i.test(q),
      gray:editor.gray||!!(prior&&previous.gray&&!/\bcolou?r\b/i.test(q)),
      caption:/\b(?:remove|without|no) (?:the )?(?:title|text|caption)\b/i.test(q)?'':title||(prior?previous.caption:'')};
  }
  // Product lighting, metallic rim, camera elements and screen artwork are drawn on device.
  function phoneArt(g,a,t){
    const shades={black:'#171b25',white:'#e8edf6',silver:'#aeb6be',red:'#a62339',orange:'#d3642d',green:'#236856',purple:'#725394',pink:'#c9719d',gold:'#be9155',blue:'#2559a7'};
    const c=shades[a.finish]||shades.blue,night=a.theme==='Night'||a.background==='black';
    function linear(x,y,w,h,colors){
      const grad=g.createLinearGradient(x,y,w,h);
      colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));
      return grad;
    }
    function rect(x,y,w,h,r,color,stroke){
      g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=color;g.fill();
      if(stroke){g.strokeStyle=stroke;g.lineWidth=1.2;g.stroke();}
    }
    function disc(x,y,r,fill,stroke){
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=fill;g.fill();
      if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke();}
    }
    const bg=a.background==='white'?['#fff','#fff','#e2e5eb']:night?['#050710','#202837','#090e17']:['#e4e7ec','#fafbfd','#c2ccda'];
    g.fillStyle=linear(0,0,190,540,bg);g.fillRect(0,0,960,540);
    function phone(x,y,theta,front){
      g.save();g.translate(x,y);g.rotate(theta);
      g.shadowColor='#0e122b66';g.shadowBlur=32;g.shadowOffsetY=22;
      const metal=linear(-110,-190,97,222,['#eef3ff','#505865','#11131e','#afb4c7','#171b23','#fff']);
      rect(-108,-213,216,426,36,metal);g.shadowColor='transparent';
      rect(-110,-136,3,34,1.5,metal);rect(-110,-86,3,55,1.5,metal);rect(107,-94,3,68,1.5,metal);
      rect(-105,-210,210,420,34,c,'#ffffff6e');
      if(front){
        rect(-104,-209,208,418,34,'#090a0f');
        rect(-99,-204,198,408,30,linear(70,-202,-32,191,['#0c1327',c,'#111530']));
        g.clip();
        for(let i=0;i<56;i++){
          g.beginPath();g.ellipse(10,10+i*2,195,66+i*.7,-.64,0,Math.PI*2);
          g.strokeStyle=i%3?'#ffffff68':'#ffffffa3';g.lineWidth=1.1;g.stroke();
        }
        rect(-34,-196,68,17,9,'#080910');disc(23,-188,4,'#202030');
        rect(-38,192,76,3,2,'#ffffffbf');
      }else{
        rect(-105,-210,210,420,34,linear(-105,-140,102,132,['#ffffff56','#fff1','#060b1410','#01051335','#fff1']));
        rect(-94,-199,110,119,26,c,'#ffffff6e');
        rect(-94,-199,110,119,26,linear(-94,-195,20,-85,['#ffffff4c','#0003']));
        const positions=a.lenses===1?[[-62,-163]]:a.lenses===2?[[-62,-168],[-62,-112]]:[[-63,-168],[-63,-112],[-15,-140]];
        for(const [lx,ly] of positions){
          disc(lx,ly,24.5,linear(lx-20,ly-16,lx+20,ly+20,['#fff','#343b53','#06060e','#d9dae8']));
          disc(lx,ly,22,'#090c17');disc(lx,ly,15,'#171c2b','#364364');disc(lx,ly,12,'#070917');
          disc(lx,ly,8,'#151936','#080c1a');disc(lx-2,ly-4,4,'#5d52a8aa');disc(lx-6,ly-8,2.4,'#dae8ffb3');disc(lx+4,ly+4,3,'#1e707c88');
        }
        disc(-14,-178,8,'#f6eac9','#b8a471');disc(-14,-102,7,'#1b1825');
      }
      g.restore();
    }
    const drift=Math.sin(t*.7)*.06,lean=((a.seed%13)-6)/100;
    if(a.views==='pair'){phone(384,284,-.15+drift,false);phone(579,254,.13+drift,true);}
    else phone(480,264,lean-.12+drift,a.views==='front');
  }
  function paint(g,art,t){
    const {scene,theme,seed,duration}=art;
    if(scene==='Phone')return phoneArt(g,art,t);
    if(scene==='Street')return window.CoreStreet.paint(g,art,t);
    if(scene==='Custom')throw Error('No matching local scene.');
    const palette={
      Day:['#84c6e8','#b7ece6','#ffe8ba','#fff4c9','#3a6a80','#1b3653'],
      Sunset:['#3b286a','#ee7167','#ffd094','#fff6bc','#331940','#151330'],
      Blue:['#172865','#1c8fbb','#9ff9e6','#e8ffef','#124062','#08223c'],
      Night:['#080d26','#283469','#814e86','#ffecbc','#25244c','#0d1126'],
      Violet:['#251445','#9662cb','#ffabe0','#fff2db','#351354','#1e1233']
    }[theme];
    const [sky,mid,edge,sun,far,ink]=palette;
    const phase=2*Math.PI*t/duration;
    const rand=i=>{const x=Math.sin(seed*.001+i*61.772)*5000;return x-Math.floor(x);};
    function box(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h);}
    function circle(c,x,y,r){
      g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
    const grad=g.createLinearGradient(0,0,0,405);
    grad.addColorStop(0,sky);grad.addColorStop(.6,mid);grad.addColorStop(1,edge);
    box(grad,0,0,960,540);
    if(theme!=='Day')for(let i=1;i<=95;i++){
      g.globalAlpha=.45+.37*Math.sin(i+phase);
      circle(sun,rand(i)*960,rand(i+183)*248,.5+rand(i+42)*1.5);
    }
    g.globalAlpha=1;
    if(scene==='Gold'||scene==='Orbit'||scene==='Abstract'){
      const gold=scene==='Gold';
      if(gold)box('#102b26',0,0,960,540);
      const shine=g.createLinearGradient(260,100,650,400);
      [gold?'#af6514':edge,sun,gold?'#bf7217':mid,sun].forEach((c,i)=>shine.addColorStop(i/3,c));
      g.save();g.translate(480,257);g.rotate((rand(61)-.5)*.68);
      if(scene==='Orbit')circle(shine,0,0,138);
      const n=gold?3:scene==='Orbit'?4:22;
      for(let i=0;i<n;i++){
        const tilt=gold?-.44+i*.41+.12*Math.sin(phase):scene==='Orbit'?-.38+i*.03:i*.14+phase*.5;
        const radius=gold?145+rand(62)*42:168+i*(scene==='Orbit'?35:6);
        g.strokeStyle=shine;g.lineWidth=gold?25:2.5;g.beginPath();
        g.ellipse(0,0,radius,75+27*Math.cos(phase+i*.17),tilt,0,2*Math.PI);g.stroke();
        if(!gold)circle(sun,radius*Math.cos(tilt),radius*Math.sin(tilt),scene==='Orbit'?6:2);
      }
      g.restore();return;
    }
    const sunX=352+rand(93)*260;
    circle(sun,sunX,226+24*Math.cos(phase),75);
    if(scene==='Forest'||scene==='Desert'){
      const forest=scene==='Forest';
      for(let layer=0;layer<5;layer++){
        const base=200+layer*62;
        const color=(theme==='Night'?['#675184','#4a477e','#34305c','#222641','#121731']:
          forest?['#8eab98','#5d918b','#377375','#1e505a','#0d303a']:['#ffc07c','#f9a15d','#cc6646','#923d44','#582947'])[layer];
        const offset=Math.sin(phase)*layer*5;
        const height=x=>base+43*Math.sin((x+offset)/160+layer*2+rand(22)*2)+17*Math.cos((x+offset)/79+layer);
        g.fillStyle=color;g.beginPath();g.moveTo(-40,560);
        for(let x=-40;x<=1010;x+=4)g.lineTo(x,height(x));
        g.lineTo(1010,560);g.fill();
        if(forest){
          for(let j=0;j<48;j++){
            const x=j*22+rand(j*4+layer)*25-45-offset,y=height(x)+4,h=(.32+.68*rand(j+31*layer))*(10+layer*layer*10);
            box(color,x-h*.02,y-h*.4,h*.04,h*.4);
            for(let k=0;k<3;k++){
              const w=h*(.105+.053*k);
              g.beginPath();g.moveTo(x,y-h+k*h*.2);g.lineTo(x+w,y-h*.6+k*h*.22);g.lineTo(x-w,y-h*.6+k*h*.22);g.fill();
            }
          }
        }else{
          g.strokeStyle='#ffcb9185';g.lineWidth=1.4;g.beginPath();
          for(let x=-10;x<=970;x+=3)g.lineTo(x,height(x)+4+Math.sin(x/107)*4);g.stroke();
        }
      }
      return;
    }
    for(let l=0;l<3;l++){
      const drift=(l+1)*13*Math.sin(phase);
      g.globalAlpha=.45+.27*l;
      if(scene==='City'){
        for(let i=-2;i<29;i++){
          const x=i*42+drift,y=115+70*l+rand(l*31+i)*144;
          box(l===2?ink:far,x,y,44,380);
          for(let k=0;k<6;k++)for(let a=0;a<3;a++)
            if(rand(21*i+7*k+a+l)>.66)box(sun,x+6+a*11,y+8+k*16,4,7);
        }
      }else{
        g.fillStyle=l===2?ink:far;g.beginPath();g.moveTo(-80,540);
        for(let j=-1;j<19;j++){
          const y=scene==='Mountains'?140+72*l+rand(j+17*l)*115:274+25*l+rand(j+17*l)*54;
          g.lineTo(j*72+drift,y);
        }
        g.lineTo(1040,540);g.closePath();g.fill();
      }
    }
    g.globalAlpha=1;
    const water=g.createLinearGradient(0,365,0,540);
    water.addColorStop(0,scene==='Ocean'?edge:mid);water.addColorStop(1,ink);box(water,0,365,960,175);
    for(let j=0;j<155;j++){
      const x=rand(j+19)*960,y=369+rand(j+689)*167;
      box(Math.abs(x-sunX)<95?sun:far,x+7*Math.sin(phase+j),y,8+rand(j)*54,1.3);
    }
  }
  function vary(plan){
    if(plan.art.scene==='Logo')return {...plan,art:{...plan.art,seed:(plan.art.seed||0)+1}};
    return {...plan,art:{...plan.art,seed:newSeed(),scene:plan.art.random?surprise():plan.art.scene}};
  }
  window.CoreArt=Object.freeze({parse,paint,vary,scenes:Object.freeze(scenes)});
})();
