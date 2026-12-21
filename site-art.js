// Original inline illustrations. Every colour and path is generated from fixed shapes.
(() => {
  'use strict';
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const star=(x,y,k=1)=>`<path transform="translate(${x} ${y}) scale(${k})" d="M-33 0Q0 0 0-33Q0 0 33 0Q0 0 0 33Q0 0-33 0Z" fill="#fffbe9"/>`;
  const hill=(v)=>`<circle cx="${v===1?188:435}" cy="193" r="105" fill="#ffedbb"/>
    <path d="M0 297 142 153 256 280 338 229 378 261 468 182 640 334V540H0" fill="#fff" opacity=".36"/>
    <path d="M0 350 102 292 150 225 173 234 252 129 386 306 509 234 640 330V540H0" fill="#2b465b"/>
    <path d="m204 193 48-64 79 104-56-41-12 28-26-40Z" fill="#f4f2e9"/>
    <path d="M0 240 187 330 303 357 454 321 640 206V540H0Z" fill="#0e2f38"/>
    <path d="M0 363H640V540H0Z" fill="#fff" opacity=".68"/><path d="M0 363H640V540H0Z" fill="var(--accent)" opacity=".5"/>
    ${repeat(16,i=>`<path d="M${220+Math.sin(i)*100} ${369+i*9}h${70+i*6}" stroke="#fff5d0" stroke-width="${1+i/6}" opacity=".75"/>`)}
    <path d="M0 419Q232 469 280 540H0ZM640 395Q485 430 368 540H640Z" fill="#0c212b"/>
    ${repeat(6,i=>`<path d="M${14+30*i} ${477+i*10}l37 -92 -16 8 19-63 19 63-16-8 37 92Z" fill="#0c212b"/>`)}
    <g fill="none" stroke="#182930" stroke-width="4" stroke-linecap="round"><path d="M152 119q16 -3 25 8 5-12 22-14M196 87q9-2 16 5 6-9 13-9"/></g>`;
  function food(kind,id){
    const warm=kind==='cafe';
    const bean=(x,y,r)=>`<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="26" ry="15" fill="#40231d"/><path d="M-22 0Q-7-6 0 0T22 0" fill="none" stroke="#c38453" stroke-width="3"/></g>`;
    const plate=`<ellipse cx="322" cy="361" rx="245" ry="105" fill="#431b11" opacity=".28"/><ellipse cx="314" cy="342" rx="246" ry="105" fill="#f7deae"/><ellipse cx="314" cy="332" rx="246" ry="103" fill="#fff5df"/><ellipse cx="314" cy="338" rx="207" ry="80" fill="#c67b43" opacity=".27"/>`;
    const bread=`<g transform="rotate(-15 310 298)"><path d="M129 279C141 191 290 118 408 160Q538 209 493 338C458 433 117 422 129 279Z" fill="url(#${id}shine)"/>
    ${repeat(4,i=>`<path d="M${185+68*i} ${209-14*Math.sin(i)}q50 8 66 103q-61-47-66-103" fill="#ffe0a3"/>`)}
    ${repeat(18,i=>`<circle cx="${201+15*i}" cy="${331+Math.sin(i*3)*18}" r="4" fill="#ffe8af"/>`)}</g>`;
    const pizza=`<g transform="rotate(-10 320 277)"><ellipse cx="320" cy="277" rx="210" ry="158" fill="#e89d46"/><ellipse cx="320" cy="277" rx="190" ry="138" fill="#b53c16"/><ellipse cx="320" cy="277" rx="182" ry="131" fill="#f9cc68"/>
      ${repeat(11,i=>`<circle cx="${320+Math.cos(i*2.4)*(35+i*13)}" cy="${277+Math.sin(i*2.4)*(25+i*9)}" r="21" fill="#d33b1b"/>`)}
      ${repeat(7,i=>`<path transform="translate(${320+Math.cos(i*2.2)*(68+i*14)} ${275+Math.sin(i*2.2)*(45+i*9)}) rotate(${i*37})" d="M0-36Q35 0 0 26Q-35 0 0-36" fill="#29734f"/>`)}</g>`;
    const cup=`<path d="M442 210c171-77 129 117-21 117" stroke="#ffeac4" stroke-width="32" fill="none"/>
      <path d="M143 195q13 186 151 190t158-190" fill="url(#${id}cup)"/>
      <ellipse cx="298" cy="195" rx="155" ry="66" fill="#fff6e4"/><ellipse cx="298" cy="200" rx="140" ry="54" fill="#482518"/>
      <ellipse cx="298" cy="209" rx="133" ry="45" fill="#c87736"/><g fill="#fff4d5" transform="translate(300 210) scale(1 .47)">
        ${repeat(4,i=>`<path transform="translate(0 ${-44+29*i}) scale(${.54+i*.15})" d="M0 25Q-105-13-96-60Q-42-58 0 25Q40-58 96-60Q105-13 0 25"/>`)}</g>
      <path d="M280 135c47-57-58-51-7-116M330 125c34-42-33-37-4-81" fill="none" stroke="#fff6da" stroke-width="9" opacity=".75" stroke-linecap="round"/>`;
    return `<circle cx="316" cy="245" r="211" fill="#ffe4a1" opacity=".5"/><path d="M0 284 640 242V540H0Z" fill="#742716" opacity=".3"/>${plate}${warm?cup:kind==='bakery'?bread:pizza}
      ${warm?bean(90,202,-33)+bean(499,443,-54)+bean(548,425,21)+bean(139,452,16):''}${star(111,96,.7)}${star(509,102)}`;
  }
  function product(kind,id,v){
    const item=kind==='books'?`<g transform="rotate(-12 320 270)">
      <rect x="170" y="80" width="292" height="391" rx="10" fill="#1e2228"/>
      <rect x="184" y="87" width="284" height="376" rx="8" fill="#fff7dc"/>
      <rect x="174" y="64" width="284" height="376" rx="6" fill="#25202c"/>
      <rect x="187" y="64" width="6" height="376" fill="#615c60"/>
      <path d="M228 131H414M254 159H392" stroke="#fff5dc" stroke-width="12" /></g>`:
      kind==='shoes'?`<g transform="translate(0 -18) rotate(-13 320 290)">
      <path d="M81 190Q99 148 133 196Q178 245 231 184L277 140Q292 122 304 150Q412 302 530 316Q587 323 570 380L73 375Q53 304 81 190" fill="#fff8e9" stroke="#232124" stroke-width="5"/>
      <path d="M76 255Q152 220 211 323L264 342 167 372H70ZM343 354Q372 263 459 296L542 319Q570 329 564 364Z" fill="var(--accent)" stroke="#262324" stroke-width="4"/>
      <path d="M62 346Q375 396 570 351Q587 391 539 404Q402 435 67 383Z" fill="#fffdf5" stroke="#262324" stroke-width="6"/>
      <path d="M66 375Q340 425 555 390L539 410Q271 444 74 391Z" fill="#222125"/>
      <path d="M143 244Q196 256 243 293L372 245 221 336Z" fill="#222125"/>
      ${repeat(5,i=>`<path d="M${252+22*i} ${208+14*i}l39 -28" stroke="#262324" stroke-width="9" stroke-linecap="round"/>`)}</g>`:
      kind==='clothing'?`<path d="M171 129 257 89Q320 136 383 89L469 129 564 247 478 305 441 256 461 458Q320 472 179 458L199 256 162 305 76 247Z" fill="#fff9e8" stroke="#1d2328" stroke-width="4"/>
        <path d="M256 91q62 76 128 0" fill="none" stroke="#222" stroke-width="14"/>`:
      `<path d="M232 208C228 20 409 20 408 208" fill="none" stroke="#22252a" stroke-width="26"/>
      <path d="M163 168H477L497 431Q500 470 455 470H177Q143 470 145 426Z" fill="#f8edd1" stroke="#1d2328" stroke-width="4"/>
      <path d="M162 194H477L497 431Q500 470 455 470H177Q143 470 145 426Z" fill="url(#${id}cup)"/>`;
    return `<circle cx="320" cy="245" r="222" fill="#fff" opacity=".19"/><ellipse cx="320" cy="461" rx="218" ry="30" opacity=".15"/>${item}
      ${kind==='shoes'?'':`<g transform="translate(320 295) rotate(${v*30})">${repeat(8,i=>`<ellipse cy="36" rx="20" ry="53" transform="rotate(${i*45})" fill="var(--accent)"/>`)}<circle r="25" fill="#121621"/></g>`}
      ${star(74,106,.8)}${star(535,152)}`;
  }
  function shape(id,v){
    return `<ellipse cx="321" cy="465" rx="200" ry="35" fill="url(#${id}shade)"/>
      <g transform="rotate(${-28+v*8} 320 260)">
      ${repeat(32,i=>`<ellipse cx="${203+i*7.6}" cy="${261+Math.sin(i/5)*23}" rx="${80+26*Math.cos(i/5)}" ry="${172+30*Math.cos(i/5)}" transform="rotate(${(i*3.2-44)+v*13} ${203+i*7.6} ${261+Math.sin(i/5)*23})" fill="url(#${id}foil)" stroke="#15101f" stroke-width="1.8"/>`)}
      </g>${star(109,130)}${star(511,401,.7)}${star(563,368,.36)}`;
  }
  function bullion(id,v){
    const metal='url(#'+id+'metal)';
    const coin=`<g transform="translate(315 272) rotate(-16)">
      <circle r="185" cy="12" fill="#75441c"/><circle r="185" fill="${metal}"/>
      <circle r="170" fill="none" stroke="#63390b" stroke-width="2"/>
      <circle r="151" fill="#c68b29" opacity=".4" stroke="#fff3bd" stroke-width="5"/>
      ${repeat(48,i=>`<path transform="rotate(${7.5*i})" d="M0 -140v${i%2?21:36}" stroke="#ffedb5" stroke-width="3"/>`)}
      <circle r="95" fill="${metal}"/><text text-anchor="middle" y="15" font-family="Georgia,serif" font-size="59" fill="#573616">24K</text>
      <text text-anchor="middle" y="45" font-size="17" letter-spacing="4" fill="#573616">GOLD</text></g>`;
    const band=(x,y,r,angle,w)=>`<g transform="translate(${x} ${y}) rotate(${angle})"><ellipse rx="${r}" ry="${r*.64}" fill="none" stroke="#704211" stroke-width="${w+6}"/><ellipse rx="${r}" ry="${r*.64}" cy="-6" fill="none" stroke="${metal}" stroke-width="${w}"/><ellipse rx="${r+w/2-4}" ry="${r*.64+w/2-4}" cy="-6" fill="none" stroke="#fff1af" stroke-width="3"/></g>`;
    return `<defs><linearGradient id="${id}metal" x2="1" y2=".38">${['#844309','#edb43d','#fff4bf','#c98824','#fff4c0','#ab6d17'].map((c,i)=>`<stop offset="${i/5}" stop-color="${c}"/>`).join('')}</linearGradient></defs>
      <rect width="640" height="540" fill="#172820"/><circle cx="110" cy="15" r="425" fill="#31493d"/>
      <path d="M0 455Q320 190 640 312V540H0Z" fill="#101c16"/><ellipse cx="330" cy="456" rx="272" ry="54" fill="url(#${id}shade)"/>
      ${v===0?coin:v===1?band(330,291,202,-30,39)+band(301,239,202,-30,31):band(322,282,154,35,76)+star(250,140,1.5)}
      ${star(515,117,.8)}${star(542,168,.32)}${star(108,390,.6)}`;
  }
  function handset(id,v){
    const skin=['#212b38','#75463b','#2f605d'][v%3];
    return `<defs>
      <linearGradient id="${id}finish" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".52"/><stop offset=".55" stop-color="${skin}"/><stop offset="1" stop-color="#0c111b"/></linearGradient>
      <linearGradient id="${id}wall" x2=".4" y2="1"><stop stop-color="#181e48"/><stop offset=".45" stop-color="var(--accent)"/><stop offset="1" stop-color="#080c23"/></linearGradient>
      <clipPath id="${id}glass"><rect width="196" height="406" rx="29"/></clipPath></defs>
      <ellipse cx="314" cy="470" rx="265" ry="42" fill="url(#${id}shade)"/>
      <g transform="translate(112 84) rotate(-12 100 200)">
        <rect width="207" height="406" rx="34" fill="${skin}" stroke="#101322" stroke-width="6"/>
        <rect width="207" height="406" rx="34" fill="url(#${id}finish)" stroke="#e4eaf7" stroke-width="2"/>
        <rect x="14" y="16" width="102" height="112" rx="26" fill="${skin}"/>
        ${[[44,47],[44,98],[87,73]].map(([x,y])=>`<g transform="translate(${x} ${y})"><circle r="21" fill="#0b0d18" stroke="#b3b9ca" stroke-width="3"/><circle r="13" stroke="#304666" fill="#111628"/><circle r="6" cx="-4" cy="-5" fill="#6378af" opacity=".65"/></g>`).join('')}
        <circle cx="88" cy="35" r="9" fill="#ffe9ca"/>
      </g>
      <g transform="translate(293 61) rotate(11 100 200)">
        <rect x="-7" y="-7" width="210" height="420" rx="36" fill="#0e1117" stroke="#cbcdda" stroke-width="3"/>
        <g clip-path="url(#${id}glass)"><rect width="196" height="406" fill="url(#${id}wall)"/>
        ${repeat(12,i=>`<ellipse transform="rotate(-33 80 210)" cx="80" cy="${168+i*10}" rx="140" ry="${65+i*3}" fill="none" stroke="#d5f4ff" opacity="${.88-i*.061}" stroke-width="${1+i*.48}"/>`)}
        </g><rect x="66" y="9" width="64" height="16" rx="8" fill="#090c16"/>
      </g>`;
  }
  function art(kind,id,v=0){
    const scene=kind==='phones'?handset(id,v):kind==='gold'?bullion(id,v):['travel','photo','blog'].includes(kind)?hill(v):['cafe','food','bakery'].includes(kind)?food(kind,id):
      ['store','clothing','shoes','books'].includes(kind)?product(kind,id,v):shape(id,v);
    return `<svg class="art" viewBox="0 0 640 540" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${id}bg" x2=".88" y2="1"><stop stop-color="var(--accent)"/><stop offset="1" stop-color="var(--soft)"/></linearGradient>
      <linearGradient id="${id}foil" x2=".31" y2="1"><stop stop-color="#fff"/><stop offset=".16" stop-color="var(--accent)"/><stop offset=".46" stop-color="#161320"/><stop offset=".7" stop-color="#252130"/><stop offset=".92" stop-color="var(--accent)"/><stop offset="1" stop-color="#fff"/></linearGradient>
      <linearGradient id="${id}cup"><stop stop-color="#fffafa"/><stop offset=".36" stop-color="#fff8e5"/><stop offset=".9" stop-color="#e8bb94"/><stop offset="1" stop-color="#d59a73"/></linearGradient>
      <linearGradient id="${id}shine" x2=".6" y2="1"><stop stop-color="#ffdd7b"/><stop offset=".7" stop-color="#ca6621"/><stop offset="1" stop-color="#914019"/></linearGradient>
      <radialGradient id="${id}shade"><stop stop-color="#151021" stop-opacity=".45"/><stop offset="1" stop-color="#151021" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="640" height="540" fill="url(#${id}bg)"/>${scene}</svg>`;
  }
  window.SiteArt=art;
})();
