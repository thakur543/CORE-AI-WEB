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
  const designs={
    fox:{label:'Sunshine fox',color:'#f6a453',behind:S('M45 49 Q60 31 60 44 Q63 59 48 60Z','#ee873d')+S('M56 38 Q63 38 61 48 L56 49Z','#fff4df','none'),
      head:S('M16 26 L11 6 L27 15 Q32 12 37 15 L53 6 L48 27Z','#f6a453')+S('M15 11 L24 18 L18 21Z','#f5c0a7','none')+S('M49 11 L40 18 L46 21Z','#f5c0a7','none')+head('#f6a453')+S('M16 34 Q21 30 32 39 Q43 30 48 34 Q46 45 32 45 Q18 45 16 34Z','#fff3dd','none'),belly:'#fff3dd',mouth:C(32,36,2,'#372d3f')+smile},
    cat:{label:'Moon kitten',color:'#ad92e9',behind:S('M45 52 Q57 57 59 44 Q59 36 55 43 Q54 50 46 47Z','#ad92e9'),head:S('M15 27 L12 8 L27 16 L38 16 L52 8 L49 27Z','#ad92e9')+S('M16 12 L23 19 L17 21Z','#f6b4c2','none')+S('M48 12 L41 19 L47 21Z','#f6b4c2','none')+head('#cbb5fb')+S('M28 14 L30 21 M36 14 L34 21 M18 25 L22 25 M42 25 L46 25','none','#9a75d8'),belly:'#eee2ff',mouth:S('M28 35 L32 38 L36 35 M32 38 Q29 41 27 38 M32 38 Q35 41 37 38','none',face)},
    panda:{label:'Pocket panda',color:'#403849',behind:'',head:earsRound('#403849','#302936')+head('#fff8ef')+E(25,30,7.5,9,'#403849')+E(39,30,7.5,9,'#403849')+E(25,29,4.6,6.4,'#fff8ef')+E(39,29,4.6,6.4,'#fff8ef'),belly:'#fff8ef',mouth:C(32,37,2.3,face)+smile},
    rabbit:{label:'Mochi bunny',color:'#f1d9e8',behind:C(46,52,6,'#fff4f9',outline),head:R(18,2,10,24,5,'#f1d9e8',outline)+R(36,2,10,24,5,'#f1d9e8',outline)+R(21,6,4,15,2,'#eea1c3')+R(39,6,4,15,2,'#eea1c3')+head('#fff0f5'),belly:'#fff8fa',mouth:C(32,36,1.7,'#c47a9d')+S('M29 38 Q31 40 32 38 Q34 40 36 38','none',face)},
    penguin:{label:'Pebble penguin',color:'#557294',behind:S('M16 39 Q6 50 17 53 L20 43Z','#557294')+S('M48 39 Q58 50 47 53 L44 43Z','#557294'),head:head('#557294')+S('M17 30 Q17 18 25 20 Q32 20 32 26 Q32 20 39 20 Q47 18 47 30 Q48 45 32 45 Q16 45 17 30Z','#fff7e4','none'),belly:'#fff7e4',feet:'#f7b552',mouth:S('M28 35 L36 35 L32 40Z','#f7b552','#b87b39')},
    robot:{label:'Pixel robot',color:'#77d5da',behind:'',head:S('M32 11 L32 5','none',outline)+C(32,4.5,3,'#f5c46a',outline)+R(10,24,7,13,2,'#92a5b0',outline)+R(47,24,7,13,2,'#92a5b0',outline)+R(15,12,34,33,7,'#77d5da',outline)+R(19,19,26,20,5,'#e7fbff')+R(19,15,7,2,1,'#bff7f6')+C(44,15,1,'#f5c46a'),belly:'#e3f8ff',mouth:S('M28 37 L36 37','none',face)},
    koala:{label:'Cloud koala',color:'#b7becb',behind:'',head:earsRound('#9da5b4','#d6becb')+head('#cbd1dc')+E(32,34,5,7,'#65707e',outline),belly:'#f1eef2',mouth:S('M29 42 Q32 44 35 42','none',face)},
    bear:{label:'Honey bear',color:'#bd895e',behind:'',head:earsRound('#bd895e','#e6b69b')+head('#dba779')+E(32,37,9,6,'#ffe4bb'),belly:'#ffe4bb',mouth:C(32,35,2.4,face)+smile},
    ghost:{label:'Boo spirit',color:'#d8eaff',behind:'',head:S('M13 32 Q13 10 32 10 Q51 10 51 32 L51 51 L45 47 L39 52 L32 47 L25 52 L19 47 L13 51Z','#e4f2ff')+S('M20 17 Q25 13 31 14','none','#fff'),belly:'#eef8ff',mouth:smile},
    dragon:{label:'Sprout dragon',color:'#74cda2',behind:S('M45 48 Q58 46 53 34 L61 41 L56 52 L47 58Z','#74cda2')+S('M13 39 L6 28 L18 33Z','#a0e9c1')+S('M51 39 L58 28 L46 33Z','#a0e9c1'),head:S('M18 22 L13 9 L25 17 M46 22 L51 9 L39 17','#74cda2')+S('M25 14 L29 5 L32 14 L36 5 L39 15Z','#f6c66a')+head('#8be0b1')+S('M25 13 L32 17 L39 13','none','#54aa84'),belly:'#e5f5ae',mouth:S('M28 36 Q32 40 36 36','none',face)+C(29,35,1,'#4b906d')+C(35,35,1,'#4b906d')}
  };
  // Small original animated props. The same task silhouette reads clearly on
  // all ten mascots, while each species keeps its own ears, coat and expression.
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
    const d=designs[kind]||designs.fox;
    const torso=kind==='ghost'?'':body(d.color,d.belly)+paw(d.feet||d.color);
    return `<svg class="core-buddy-art" viewBox="0 0 64 66" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><ellipse cx="32" cy="63" rx="19" ry="2.2" fill="#000" opacity=".18"/><g class="buddy-character">${d.behind}${torso}${d.head}${eyes}${cheeks}${d.mouth}</g>${withProps?Object.values(prop).join(''):''}</svg>`;
  }
  window.CoreBuddyArt=Object.freeze({kinds:Object.freeze(Object.entries(designs).map(([id,d])=>Object.freeze({id,label:d.label}))),sprite});
})();
