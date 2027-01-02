// Original, self-contained vector mascots. All markup is fixed application art,
// never made from a nickname, prompt, response, file, URL, or external asset.
(() => {
  'use strict';
  const outline='#372d3f', face='#292537';
  const S=(d,fill,stroke=outline)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>`;
  const C=(x,y,r,fill,stroke='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
  const E=(x,y,rx,ry,fill,stroke='none')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
  const R=(x,y,w,h,r,fill,stroke='none')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
  const head=(fill)=>S('M15 24 Q14 12 32 11 Q50 12 49 24 L49 35 Q47 46 32 46 Q17 46 15 35Z',fill);
  const body=(fill,belly)=>E(32,47,15,15,fill,outline)+E(32,48,9,10,belly);
  const paw=(fill)=>E(21,56,5.5,5,fill,outline)+E(43,56,5.5,5,fill,outline);
  const earsRound=(fill,inside)=>C(16,16,9,fill,outline)+C(48,16,9,fill,outline)+C(16,16,4.6,inside)+C(48,16,4.6,inside);
  const cheeks=E(21,34,3,1.6,'#f4a8ab')+E(43,34,3,1.6,'#f4a8ab');
  const eyes=`<g class="buddy-eyes">${R(23,27,5,7,2.5,face)}${R(36,27,5,7,2.5,face)}${C(25,28.5,1,'#fff')}${C(38,28.5,1,'#fff')}</g>`;
  const smile=S('M29 37 Q32 40 35 37','none',face);
  // A colorful set of personalities rather than a collection of animals.
  // Eyes are always a separate group, so the blink survives task changes.
  const eyeGroup=content=>`<g class="buddy-eyes">${content}</g>`;
  const pupils=(a=face,b=a)=>eyeGroup(R(22,26,6,8,3,a)+R(36,26,6,8,3,b)+C(24,28,1.2,'#fff')+C(38,28,1.2,'#fff'));
  const fierce=(color=face)=>eyeGroup(S('M21 26 L30 29 L28 34 L23 33Z',color,'none')+S('M43 26 L34 29 L36 34 L41 33Z',color,'none')+C(25,29.5,1,'#fff')+C(39,29.5,1,'#fff'));
  const relaxed=eyeGroup(R(22,28,6,5,2.5,face)+R(36,28,6,5,2.5,face)+C(24,29.3,.8,'#fff')+C(38,29.3,.8,'#fff')+S('M21 27 L29 28 M35 28 L43 27','none',face));
  const sparkling=eyeGroup(E(25,29,4.5,5.5,face)+E(39,29,4.5,5.5,face)+C(24,27.4,1.6,'#fff')+C(38,27.4,1.6,'#fff')+C(27,31,1,'#f6d28e')+C(41,31,1,'#f6d28e'));
  const brows=(d,color=face)=>S(d,'none',color);
  const openSmile= S('M26 36 Q32 34 38 36 Q36 44 32 44 Q28 44 26 36Z',face,'none')+E(32,41,3.2,1.5,'#fa9ca4');
  const frown=S('M28 40 Q32 35 36 40','none',face);
  const human=(hair,skin,style)=>{
    const base=head(skin);
    if(style==='long')return S('M10 22 Q10 4 32 4 Q53 4 54 25 L56 48 Q48 54 43 43 L21 43 Q16 54 8 48Z',hair)+base+S('M14 25 Q12 8 30 8 Q47 5 51 25 Q42 24 34 14 Q29 25 14 25Z',hair)+S('M12 29 L15 43 M52 29 L49 43','none','#0003');
    if(style==='bun')return C(42,6,8,hair,outline)+base+S('M14 28 Q9 7 31 5 Q52 5 51 27 L43 21 L40 15 Q35 26 14 28Z',hair)+C(42,9,2,'#e9ba76');
    if(style==='sweep')return base+S('M13 28 L10 17 L16 10 L15 5 L28 10 L31 3 L39 10 L50 7 L53 20 L49 28 L43 20 Q32 23 29 15 Q22 23 13 28Z',hair);
    return base+S('M14 27 Q8 19 14 10 L23 12 L28 6 L37 11 L48 8 Q56 19 50 27 L45 18 Q29 26 19 18Z',hair);
  };
  const designs={
    ghost:{label:'Boo spirit',color:'#d8eaff',behind:'',head:S('M13 32 Q13 10 32 10 Q51 10 51 32 L51 51 L45 47 L39 52 L32 47 L25 52 L19 47 L13 51Z','#e4f2ff')+S('M20 17 Q25 13 31 14','none','#fff'),belly:'#eef8ff',mouth:smile},
    rage:{label:'Ember · Angry',color:'#ed684b',belly:'#ffdd84',
      behind:S('M46 50 Q61 47 57 38 L63 40 L59 47 L51 56Z','#ec6d49')+S('M12 20 Q7 10 17 3 Q16 11 24 6 Q22 15 26 20Z','#ffb84d')+S('M40 19 Q48 13 46 4 Q58 10 53 22Z','#ffb84d'),
      head:S('M12 25 Q8 14 19 12 L24 17 Q32 12 40 17 L45 12 Q56 14 52 25 L52 35 Q50 47 32 47 Q14 47 12 35Z','#f47e61')+S('M16 19 L21 9 L25 19 M39 19 L44 9 L48 19','#ffe3a6')+brows('M19 23 L28 26 M45 23 L36 26'),
      eyes:fierce(),mouth:S('M25 38 Q32 33 39 38 L38 41 L26 41Z','#342536')+R(28,37,8,2.8,.8,'#fff'),extra:S('M54 28 L59 25 M54 33 L61 34','none','#ffb24c')},
    grump:{label:'Storm · Grumpy',color:'#7884ae',belly:'#adb5d4',
      behind:'',head:S('M11 33 Q3 27 12 20 Q8 11 22 10 Q32 0 42 10 Q56 10 53 21 Q63 29 53 38 Q51 47 32 46 Q13 47 11 33Z','#9aa4c7')+S('M13 17 Q20 15 25 14','none','#d7def0')+brows('M20 24 L30 26 M34 26 L44 24'),eyes:fierce('#32364e'),mouth:S('M26 39 H38','none',face),extra:S('M53 13 L59 4 L56 13 L62 13 L52 24 L55 16Z','#f6d16a')},
    joy:{label:'Sunny · Happy',color:'#f8c64c',belly:'#fff0a8',
      behind:S('M32 0 L36 9 L41 3 L44 12 L52 8 L51 20 L61 20 L56 29 L63 35 L52 39 L55 48 L45 46 L42 57 L33 51 L25 59 L22 49 L11 51 L14 42 L3 37 L10 29 L3 23 L13 18 L11 7 L20 12 L24 3 L28 10Z','#ffc85e'),
      head:C(32,30,22,'#ffdd74',outline)+S('M17 19 Q22 12 31 12','none','#fff6bc'),eyes:sparkling,mouth:openSmile,extra:C(49,12,2.6,'#fff4b5')},
    melancholy:{label:'Rain · Sad',color:'#80b8f1',belly:'#d6edff',behind:'',
      head:S('M32 5 Q51 24 53 32 Q55 48 32 49 Q9 48 11 32 Q13 21 32 5Z','#a5d5ff')+S('M17 29 Q18 19 26 13','none','#f2faff')+brows('M21 24 L28 21 M36 21 L43 24'),
      eyes:pupils('#355575'),mouth:frown,extra:`<g class="buddy-emote">${S('M44 33 Q49 40 45 43 Q40 40 44 33Z','#eefaff','#6ab8e9')}${C(17,39,1.8,'#e6f8ff')}</g>`},
    sleepy:{label:'Luna · Sleepy',color:'#ac9ade',belly:'#e7dcff',behind:'',
      head:head('#d4c5f6')+S('M12 25 L15 15 Q32 5 48 16 L48 25 Q32 16 12 25Z','#9d89cd')+S('M40 14 Q49 1 55 9 Q54 17 60 19 L48 23Z','#9d89cd')+C(56,18,4,'#fff0bc',outline),
      eyes:relaxed,mouth:E(32,38,3.7,4.2,'#5b4b7d'),extra:`<g class="buddy-emote">${S('M49 4 H56 L49 10 H56 M57 0 H62 L57 5 H62','none','#cfbbff')}</g>`},
    playful:{label:'Jinx · Playful',color:'#a981e3',belly:'#efc9ff',
      behind:S('M45 49 Q60 49 55 39 L62 43 L57 48 Q56 59 46 58Z','#b98eea'),
      head:S('M15 24 L9 5 L24 14 Q32 10 40 14 L55 5 L49 24 L50 34 Q47 47 32 47 Q17 47 14 34Z','#c7a1f2')+S('M12 9 L20 17 L16 20Z','#f9bfd9','none')+S('M52 9 L44 17 L48 20Z','#f9bfd9','none'),
      eyes:eyeGroup(R(21,25,7,9,3,face)+C(23,27,1.3,'#fff')+S('M35 29 Q39 25 43 29','none',face)),mouth:S('M26 36 Q32 42 39 34 Q40 41 33 43 Q27 42 26 36Z','#4b305d','none')+E(35,41,3,1.5,'#ff9ab8')},
    'girl-spark':{label:'Mimi · Cheerful girl',color:'#e687a9',belly:'#ffd8e9',behind:'',
      head:human('#653c55','#ffe0c4','long')+S('M42 11 L50 5 L51 15 L60 16 L52 21 L47 17Z','#fbadce')+C(50,15,2,'#fff0bc'),
      eyes:sparkling,mouth:openSmile,extra:S('M7 30 Q3 23 8 24 Q11 22 14 26 Q16 30 9 34Z','#ff9ebe','none')},
    'girl-bold':{label:'Nova · Fierce girl',color:'#7e6ed9',belly:'#c6b9ff',behind:'',
      head:human('#34324c','#d89a76','bun')+S('M16 24 L20 21 M44 21 L48 24','none','#704656'),
      eyes:fierce('#432849'),mouth:S('M27 38 Q34 41 39 35','none','#643d43'),extra:S('M51 35 L55 28 L56 35 L62 31 L57 43Z','#efbb6d')},
    'boy-chill':{label:'Kai · Chill boy',color:'#66b5b2',belly:'#b9e9e4',behind:'',
      head:human('#3c3938','#e9b88c','crop')+S('M15 44 L23 40 L32 46 L41 40 L49 44','none','#d3f5ec'),
      eyes:relaxed,mouth:smile,extra:S('M8 25 Q3 28 7 32 M55 22 Q61 25 58 30','none','#a6eddf')},
    'boy-hype':{label:'Ace · Energetic boy',color:'#7295e6',belly:'#c3dcfb',behind:'',
      head:human('#a96436','#ffdab5','sweep')+S('M15 19 Q31 12 49 20 L48 25 Q32 19 15 25Z','#6484d9'),
      eyes:sparkling,mouth:openSmile,extra:S('M53 9 L55 3 L57 9 L63 11 L57 13 L55 19 L53 13 L47 11Z','#f9cb69')},
    sentinel:{label:'Sentinel · Ultron-inspired',color:'#596b80',belly:'#283341',behind:S('M8 42 L17 36 L23 49 L16 60 L7 55Z','#637488')+S('M56 42 L47 36 L41 49 L48 60 L57 55Z','#637488'),
      head:S('M13 24 L17 12 L24 6 L40 6 L47 12 L51 24 L49 37 L42 46 L32 49 L22 46 L15 37Z','#9caab8','#273546')+S('M24 6 L32 10 L40 6 L42 16 L32 22 L22 16Z','#cbd3dc','#516073')+S('M13 24 L22 20 L28 24 L32 22 L36 24 L42 20 L51 24 L49 34 L39 35 L32 32 L25 35 L15 34Z','#232c38','#526677')+S('M15 34 L25 35 L32 40 L39 35 L49 34 L42 46 L32 49 L22 46Z','#b8c3cf','#536477')+S('M19 18 L23 14 M45 18 L41 14 M24 44 L28 39 M40 44 L36 39','none','#ecf2f8'),
      eyes:eyeGroup(S('M19 26 L29 28 L27 32 L20 30Z','#ff344b','#ff8a8a')+S('M45 26 L35 28 L37 32 L44 30Z','#ff344b','#ff8a8a')),
      mouth:S('M27 41 L32 43 L37 41','none','#ff4055'),noCheeks:true,extra:`<g class="buddy-reactor">${S('M26 50 L32 47 L38 50 L36 57 L28 57Z','#2d3949','#b1bfce')}${C(32,52,2.7,'#ff4355')}${C(32,52,1.1,'#ffb8bc')}</g>`}
,
    doom:{label:'Doom · Doctor Doom-inspired',color:'#83958d',belly:'#32594a',
      behind:S('M13 35 Q6 43 4 58 L21 63 L32 58 L43 63 L60 58 Q58 43 51 35Z','#235d48','#14382f')+S('M13 44 L9 56 L18 58 M51 44 L55 56 L46 58','none','#4a9673'),
      head:S('M8 31 Q8 18 20 9 L32 2 L44 9 Q56 18 56 31 L49 47 L39 44 L32 48 L25 44 L15 47Z','#236448','#15392d')+S('M13 28 Q14 17 24 11 L32 6 L40 11 Q50 17 51 28 L46 42 L42 45 L22 45 L18 42Z','#16392f','#0d3026')+S('M15 22 L24 11 L32 7 L40 11 L49 22','none','#50a981')+S('M20 21 L26 15 L38 15 L44 21 L46 29 L43 39 L38 45 L26 45 L21 39 L18 29Z','#9fadae','#263d39')+S('M20 21 L26 15 L32 18 L38 15 L44 21 L41 23 L32 21 L23 23Z','#d4dedc','#61726c')+S('M19 26 L27 24 L30 27 L27 33 L20 31Z','#233733','#5f716b')+S('M45 26 L37 24 L34 27 L37 33 L44 31Z','#233733','#5f716b')+S('M32 24 L28 34 L32 36 L36 34Z','#bfcac9','#62746e')+S('M21 34 L26 37 L26 43 M43 34 L38 37 L38 43','none','#60756e')+C(21,23,1.3,'#e2e8e6','#52675f')+C(43,23,1.3,'#e2e8e6','#52675f')+C(22,36,1.1,'#d9e1dd')+C(42,36,1.1,'#d9e1dd'),
      eyes:eyeGroup(S('M22 27 L29 28 L27 31 L22 30Z','#dcffdc','#96d5a9')+S('M42 27 L35 28 L37 31 L42 30Z','#dcffdc','#96d5a9')),
      mouth:S('M27 38 H37 L36 42 H28Z','#263e39','#526761')+S('M30 38 V42 M33 38 V42 M35 38 V42','none','#b7c4bd'),noCheeks:true,
      extra:C(21,47,3.5,'#bf9555','#584b30')+C(43,47,3.5,'#bf9555','#584b30')+C(21,46.5,1.3,'#f9df9e')+C(43,46.5,1.3,'#f9df9e')+`<g class="buddy-doom-magic">${S('M8 24 L10 18 L12 24 L17 26 L12 28 L10 34 L8 28 L3 26Z','#8affb3','#287c57')}${S('M52 14 L54 9 L56 14 L61 16 L56 18 L54 23 L52 18 L47 16Z','#b7ffcf','#38835e')}${C(58,34,1.8,'#a1ffcc')}</g>`},
    thor:{label:'Thor · God of Thunder',color:'#3d455c',belly:'#202b3d',
      behind:`<g class="buddy-thor-cape">${S('M17 30 Q8 34 5 54 L3 61 L23 63 L32 58 L44 63 L61 59 Q57 38 47 30Z','#b83248','#642339')}${S('M14 39 Q12 51 8 58 M49 39 Q53 51 57 58','none','#ee6d72')}</g>`,
      head:S('M10 23 Q8 8 26 5 Q37 1 48 8 Q55 15 54 29 L53 48 L43 45 L40 37 L24 38 L20 48 L10 47Z','#ce8d38','#725039')+
        head('#ffdbb3')+S('M13 27 Q9 12 24 7 Q34 3 45 9 Q53 14 51 27 L44 24 Q35 22 29 14 Q23 22 13 27Z','#f4cb68','#916239')+
        S('M13 22 Q14 11 25 9 M29 10 Q38 10 44 18 M48 24 L50 41 M13 30 L12 42','none','#ffe89e')+
        S('M17 33 Q19 37 24 35 L29 37 L32 35 L35 37 L40 35 Q45 37 47 33 L45 39 Q40 46 32 47 Q24 46 19 39Z','#d79b4c','#956139')+
        S('M25 39 L32 43 L39 39','none','#b67d3b'),
      eyes:pupils('#305d8c'),mouth:S('M29 38 Q32 40 35 38','none','#583b3b'),noCheeks:true,
      extra:R(22,44,20,15,3,'#283144','#68778c')+C(25,47,2.9,'#d1dde9','#778498')+C(39,47,2.9,'#d1dde9','#778498')+C(25,54,2.7,'#aabfd6','#64788b')+C(39,54,2.7,'#aabfd6','#64788b')+
        S('M29 44 L32 47 L35 44 M31 51 L33 51','none','#7291aa')+
        `<g class="buddy-thor-hammer">${R(51,31,3.8,18,1.2,'#9a643f','#513c37')}${S('M51 36 L55 39 M51 41 L55 44','none','#ddae78')}${S('M48 22 L58 22 L63 25 V33 L59 36 H48 L45 32 V25Z','#8d9fb2','#35445b')}${S('M48 23 H58 L61 26 H47Z','#dce8f5','#6c7e93')}${S('M47 27 V32 L50 34 H58','none','#c6d6e8')}${C(52.8,49,1.7,'#d4a46a','#69452f')}</g>`+
        `<g class="buddy-thor-lightning">${S('M58 1 L53 12 L58 12 L53 20 L63 9 H58 L62 1Z','#b9f8ff','#439cf3')}${S('M5 13 L2 21 L7 21 L3 30 L12 19 H7 L11 13Z','#a7ecff','#4894e3')}${C(61,40,1.5,'#b8f5ff')}${C(7,35,1.3,'#efffff')}</g>` }
,
    spiderman:{label:'Spider-Man · Web Slinger',color:'#df4357',belly:'#2d69b4',noCheeks:true,
      behind:`<g class="buddy-spider-thread">${S('M47 1 Q56 5 57 12 L58 25 L50 42','none','#dbe9fb')}${S('M52 8 L60 10 M54 13 L61 16','none','#9cb9dc')}${C(47,1,1.4,'#e5f4ff')}</g>`+
        S('M14 39 L22 36 L25 55 L17 61 L10 53Z','#245da5','#28364e')+S('M50 39 L42 36 L39 55 L47 61 L54 53Z','#245da5','#28364e'),
      head:S('M13 24 Q13 8 32 7 Q51 8 51 24 L50 34 Q48 47 32 49 Q16 47 14 34Z','#e94355','#632c46')+
        `<path d="M32 8 V48 M23 10 Q29 22 32 33 Q35 22 41 10 M15 17 Q24 23 32 33 Q40 23 49 17 M14 31 Q25 29 32 33 Q39 29 50 31 M20 41 L32 33 L44 41 M19 12 Q32 19 45 12 M15 19 Q32 26 49 19 M14 28 Q32 36 50 28 M17 38 Q32 43 47 38 M24 45 Q32 47 40 45" fill="none" stroke="#713248" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round"/>`+
        S('M18 16 Q20 12 25 12','none','#ff9b97'),
      eyes:eyeGroup(S('M17 23 Q23 24 30 32 Q28 38 22 36 Q17 33 17 23Z','#f5fbff','#252e46')+S('M47 23 Q41 24 34 32 Q36 38 42 36 Q47 33 47 23Z','#f5fbff','#252e46')),
      mouth:'',extra:S('M22 46 L28 44 L32 47 L36 44 L42 46 L43 53 L39 60 H25 L21 53Z','#316ab5','#283752')+
        S('M29 48 L32 47 L35 48 L36 53 L32 56 L28 53Z','#ec4356','#4c3041')+S('M30 49 L26 47 M34 49 L38 47 M30 51 L25 51 M34 51 L39 51 M30 53 L26 56 M34 53 L38 56','none','#352e45')+
        `<g class="buddy-spider-web">${S('M11 45 L5 40 L7 34 L13 33 L18 38 L17 44Z','#c0e6ff','#7da8d1')}${S('M11 45 L10 32 M5 40 L18 38 M7 34 L17 44','none','#f3fbff')}${S('M10 38 L15 47','none','#ffffff')}</g>`},
    ironman:{label:'Iron Man · Armored Genius',color:'#b62e42',belly:'#792637',noCheeks:true,
      behind:`<g class="buddy-iron-thrusters">${S('M17 56 L22 64 L27 56Z','#a9faff','#4fa6e6')}${S('M37 56 L42 64 L47 56Z','#a9faff','#4fa6e6')}${S('M20 57 L22 61 L24 57 M40 57 L42 61 L44 57','none','#fff')}</g>`+
        S('M9 40 L18 35 L24 44 L18 58 L8 53Z','#bd3547','#642c3b')+S('M55 40 L46 35 L40 44 L46 58 L56 53Z','#bd3547','#642c3b'),
      head:S('M12 24 L16 12 L23 6 L41 6 L48 12 L52 24 L49 37 L42 47 L32 50 L22 47 L15 37Z','#b93445','#692f3d')+
        S('M20 12 L27 10 L32 14 L37 10 L44 12 L48 24 L45 34 L40 39 L39 44 L25 44 L24 39 L19 34 L16 24Z','#e4b45a','#896337')+
        S('M20 12 L27 10 L32 14 L37 10 L44 12 L43 18 L32 19 L21 18Z','#f5d88b','#b08847')+
        S('M16 24 L21 23 L27 24 L32 23 L37 24 L43 23 L48 24 L46 31 L36 33 L32 30 L28 33 L18 31Z','#36394a','#90673c')+
        S('M19 34 L24 39 L25 44 L32 47 L39 44 L40 39 L45 34 L41 37 L37 41 L27 41 L23 37Z','#c49348','#95713e')+
        S('M17 16 L20 13 M44 13 L47 16 M20 34 L24 36 M44 34 L40 36','none','#ffdc92'),
      eyes:eyeGroup(S('M19 26 L28 27 L27 30 L20 29Z','#d2faff','#67c7f5')+S('M45 26 L36 27 L37 30 L44 29Z','#d2faff','#67c7f5')),
      mouth:S('M27 42 L32 41 L37 42','none','#503d37'),
      extra:S('M21 46 L26 44 L32 47 L38 44 L43 46 L45 53 L39 59 H25 L19 53Z','#b52d41','#612638')+
        S('M21 46 L26 44 L29 48 L24 51Z','#e5ba66','#936438')+S('M43 46 L38 44 L35 48 L40 51Z','#e5ba66','#936438')+
        `<g class="buddy-iron-reactor">${C(32,52,5.4,'#405367','#b0d6f1')}${C(32,52,3.6,'#78dfff','#357da7')}${C(32,52,1.9,'#edffff')}</g>`+
        `<g class="buddy-iron-palm">${C(54,45,4.2,'#76d9ff','#35789e')}${C(54,45,2,'#edffff')}${S('M57 39 L60 36 M60 45 H63 M57 50 L60 53','none','#a8eeff')}</g>`}

  };
  // Small original animated props. The same task silhouette reads clearly on
  // all companions, while each retains its own silhouette and expression.
  const prop={
    thinking:`<g class="buddy-prop" data-prop="thinking">${C(49,16,2,'#c5b7ff')}${C(55,11,2.8,'#c5b7ff')}${R(52,1,10,6,3,'#e7dcff')}</g>`,
    answering:`<g class="buddy-prop" data-prop="answering">${S('M15 44 H49 V58 H36 L30 62 L30 58 H15Z','#edf0ff')}${R(20,48,20,2.2,1,'#8c76d9')}${R(20,53,14,2.2,1,'#b4a3ef')}${C(44,52,1.8,'#8c76d9')}</g>`,
    writing:`<g class="buddy-prop" data-prop="writing">${R(14,42,34,20,3,'#fff6dd',outline)}${R(19,47,20,2,1,'#c0a16e')}${R(19,52,16,2,1,'#c0a16e')}${S('M40 54 L54 40','none','#9a73c9')}${S('M40 54 L38 58 L43 56Z','#f5d085')}</g>`,
    math:`<g class="buddy-prop" data-prop="math">${R(20,38,24,25,4,'#9bcbe9',outline)}${R(24,42,16,6,1,'#e8faf7')}${R(24,51,5,4,1,'#667da5')}${R(33,51,5,4,1,'#667da5')}${R(24,57,5,3,1,'#667da5')}${R(33,57,5,3,1,'#f1bc76')}</g>`,
    planning:`<g class="buddy-prop" data-prop="planning">${R(16,41,32,22,3,'#d5c8ff',outline)}${S('M20 47 L23 50 L27 45 M20 56 L23 59 L27 54 M30 48 H42 M30 57 H42','none','#7458ae')}</g>`,
    code:`<g class="buddy-prop" data-prop="code">${R(11,40,42,18,3,'#344763',outline)}${R(15,43,34,12,1.5,'#172538')}${S('M25 45 L21 49 L25 53 M39 45 L43 49 L39 53 M34 45 L30 53','none','#8ce6b9')}${S('M8 59 H56 L52 62 H12Z','#98a9bf')}</g>`,
    image:`<g class="buddy-prop" data-prop="image">${R(13,41,32,20,3,'#fbf1e0',outline)}${S('M16 57 L25 47 L31 53 L38 46 L43 57Z','#79cba1','none')}${C(38,45,2,'#f6c56a')}${S('M45 54 L57 39','none','#a28565')}${S('M56 39 Q60 32 61 37 Q60 42 56 43Z','#eaa1ce')}</g>`,
    research:`<g class="buddy-prop" data-prop="research">${C(42,45,9,'#ccf1ff',outline)}${S('M48 52 L57 61','none','#7a688f')}${C(39,42,3,'#fff')}</g>`,
    files:`<g class="buddy-prop" data-prop="files">${S('M15 43 H43 L49 49 V61 H15Z','#f6d894')}${R(19,46,21,3,1,'#a27e49')}${R(19,52,24,2,1,'#c2a16a')}${R(19,56,15,2,1,'#c2a16a')}</g>`,
    training:`<g class="buddy-prop" data-prop="training">${S('M10 43 Q22 40 32 47 Q42 40 54 43 V59 Q43 56 32 62 Q21 56 10 59Z','#e4c1ff')}${S('M32 47 V61 M15 48 Q22 47 28 51 M36 51 Q42 47 49 48','none','#8867b2')}</g>`,
    voice:`<g class="buddy-prop" data-prop="voice">${R(26,41,12,15,6,'#9bb7ff',outline)}${S('M23 50 Q23 60 32 60 Q41 60 41 50 M32 60 V63','none',outline)}${S('M18 43 Q14 48 18 54 M46 43 Q50 48 46 54','none','#73d8d6')}</g>`,
    screen:`<g class="buddy-prop" data-prop="screen">${R(10,41,44,19,3,'#7a90b5',outline)}${R(14,44,36,13,1.5,'#283e56')}${S('M18 48 H34 M18 52 H27','none','#b4dffc')}${C(45,51,2,'#8bd9b2')}</g>`,
    done:`<g class="buddy-prop" data-prop="done">${S('M9 21 L12 14 L15 21 L22 24 L15 27 L12 34 L9 27 L2 24Z','#ffcf70')}${S('M54 16 L56 10 L58 16 L64 18 L58 20 L56 26 L54 20 L48 18Z','#a2ebba')}${C(50,55,3,'#f6a8bb')}</g>`,
    error:`<g class="buddy-prop" data-prop="error">${C(51,11,4,'#a8b1cd')}${C(56,14,4,'#a8b1cd')}${C(47,15,4,'#a8b1cd')}${R(44,14,17,4,2,'#a8b1cd')}${S('M49 20 L47 25 M56 21 L54 26','none','#a1d5f2')}</g>`
  };
  function sprite(kind,withProps=true){
    const d=designs[kind]||designs.ghost;
    const torso=kind==='ghost'?'':body(d.color,d.belly)+paw(d.color);
    const hands=kind==='ghost'?'':`<g class="buddy-hand buddy-hand-left">${E(16,47,4.5,5.5,d.color,outline)}</g><g class="buddy-hand buddy-hand-right">${E(48,47,4.5,5.5,d.color,outline)}</g>`;
    return `<svg class="core-buddy-art" viewBox="0 0 64 66" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><ellipse cx="32" cy="63" rx="19" ry="2.2" fill="#000" opacity=".18"/><g class="buddy-character">${d.behind}${torso}${d.head}${d.eyes||eyes}${d.noCheeks?'':cheeks}${d.mouth}${d.extra||''}${hands}</g>${withProps?Object.values(prop).join(''):''}</svg>`;
  }
  window.CoreBuddyArt=Object.freeze({kinds:Object.freeze(Object.entries(designs).map(([id,d])=>Object.freeze({id,label:d.label}))),sprite});
})();
