// One-point perspective. All distances are relative to eye level at the vanishing point.
(() => {
  'use strict';
  function street(g,art,t=0){
    const {seed,theme,rain,market}=art;
    const night=theme==='Night',evening=theme==='Sunset',purple=theme==='Violet',wet=!!rain;
    const crowded=art.density==='busy',quiet=art.density==='quiet';
    const R=i=>{const n=Math.sin((i+.09)*71.107+(seed%100000)*.002)*21391;return n-Math.floor(n);};
    const pick=(a,i)=>a[Math.floor(R(i)*a.length)];
    const TAU=Math.PI*2;
    const phase=t*TAU/(art.duration||4);
    const H=262,X=450+R(3)*60;
    const ink=night?'#0b102b':'#17273b',navy=night?'#111633':'#23394a',light='#fff1bd';
    const glow=night?'#fff7a4':'#ffcf6e';
    const sky=night?['#111637','#354c88','#f39582']:wet?['#537486','#9fbfc0','#e8e2bf']:evening?['#5f5699','#f69473','#ffdfa2']:purple?['#7e77bb','#ffb7ba','#ffe4b1']:['#4f9ec4','#b5d8dc','#fff3d1'];
    const walls=night?['#1b254a','#262444','#302545','#1f3550','#30304c']:['#efb478','#c96040','#dc8755','#e7c79d','#b6563b','#df9778'];
    const shade=night?['#0d122e','#121b39','#1c2045']:['#426177','#49516a','#824953','#67516a','#4e626d'];
    const accent=['#d84434','#f6ad38','#107c77','#f4dfb0','#ef7046'];
    const grad=(x,y,x2,y2,colors)=>{
      const c=g.createLinearGradient(x,y,x2,y2);
      colors.forEach((v,i)=>c.addColorStop(i/(colors.length-1),v));return c;
    };
    function rect(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h);}
    function oval(c,x,y,w,h=w){g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fillStyle=c;g.fill();}
    function poly(c,...points){g.beginPath();g.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);g.closePath();g.fillStyle=c;g.fill();}
    function line(c,w,...points){g.beginPath();g.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);g.strokeStyle=c;g.lineWidth=w;g.stroke();}
    function haze(x,y,r,c){
      const fade=g.createRadialGradient(x,y,0,x,y,r);fade.addColorStop(0,c);fade.addColorStop(1,'#ffaf5900');
      rect(fade,x-r,y-r,r*2,r*2);
    }
    const text=(s,x,y,size,color,max)=>{g.font='800 '+size+'px sans-serif';g.textAlign='center';g.fillStyle=color;g.fillText(s,x,y,max);};
    g.save();g.lineCap='round';g.lineJoin='round';
    rect(grad(0,0,0,H,sky),0,0,960,540);
    const sunX=X-28+R(88)*77, sunY=evening?150:71;
    if(!wet){
      haze(sunX,sunY,140,'#ffe4919c');oval(night?'#fff7dc':'#ffedb6',sunX,sunY,night?18:32);
      for(let i=0;i<12;i++){
        const x=292+R(i*2+52)*390+t*1.8,y=15+R(i+2)*122;
        if(night){oval(light,x,y,.9);continue;}
        oval('#fff4d593',x,y,12+R(i)*59,1+R(i+5)*5);
        oval('#fff8de8a',x+28,y-3,25,4);
      }
      for(let j=0;j<5;j++){
        const x=X-104+R(j+22)*70,y=60+R(j)*40;
        line(ink,1.2,x-5,y-1,x,y+2,x+4,y-2);
      }
    }
    // A hazy business district at the far end of the avenue.
    for(let layer=0;layer<3;layer++){
      let x=130;
      for(let i=0;x<837;i++){
        const id=layer*200+i+180;
        const w=12+R(id)*35,y=102+R(id*2.01)*100+layer*30;
        const c=(night?['#424a78','#25375e','#172340']:['#a9a5a5','#8593a1','#607789'])[layer];
        rect(c,x,y,w+1,H+12-y);rect(night?'#69648a':'#fbe4bf8f',x,y,w*.22,H-y);
        if(i%4===0){rect(c,x+w*.23,y-10,w*.55,10);line(c,1,x+w*.49,y-32,x+w*.49,y);}
        for(let h=7;h<H-y;h+=7)rect(night&&R(h+i)>.42?'#e9ad75':'#3a4e6d57',x+w*.27,y+h,w*.55,2);
        x+=w;
      }
    }
    rect(grad(0,H,0,540,night?['#665070','#1b2343','#111832']:wet?['#fcedd1','#77909c','#304b63']:['#dfb092','#8e7976','#514e5c']),0,H,960,540-H);
    function floor(s,a,b,z,z2,c){
      poly(c,X+s*a*z,H+z,X+s*b*z,H+z,X+s*b*z2,H+z2,X+s*a*z2,H+z2);
    }
    const curb=1.48;
    for(const s of [-1,1]){
      floor(s,curb,60,1,302,night?'#3d3450':'#c48e6d');
      floor(s,curb+.045,60,1,302,night?'#574960':'#d8af89');
      for(let z=12;z<276;z*=1.28){
        line(night?'#262442':'#886c6588',z/130,X+s*(curb+.04)*z,H+z,X+s*4*z,H+z-6);
        floor(s,.03,.052,z,z*1.13,'#ffcb73');
        floor(s,curb-.1,curb-.08,z,z*1.29,'#ffe4a4');
      }
      if(wet||night)for(let i=1;i<76;i++){
        const x=X+s*(12+R(i+s*77)*405),y=H+R(i+14)*242;
        rect(pick(['#ffe8ae51','#ff8d6b6e','#a9eaff57','#ffe49e28'],i),x,y,R(i+3)*5,12+R(i)*72);
      }
    }
    for(let i=-7;i<8;i++)floor(1,i*.183-.073,i*.183+.065,207,259,night?'#8e9ab5':'#ffedcc');
    // Vertical faces use two depth coordinates for perspective-correct windows.
    function block(s,a,b,i){
      const u=(z,k=2.63)=>X+s*k*z,y=(z,v)=>H+v*z;
      const color=pick(s<0?shade:walls,i),edge=s<0?'#11182d':night?'#070f2b':'#974735';
      const lit=night?glow:'#ffdfa4',glass=night?'#171d39':'#25374c';
      function face(c,z1,z2,t,bottom,k){
        poly(c,u(z1,k),y(z1,t),u(z2,k),y(z2,t),u(z2,k),y(z2,bottom),u(z1,k),y(z1,bottom));
      }
      const levels=2+Math.floor(R(i+1)*5),roof=-1.13-levels*1.28;
      const win=(b-a)/4;
      rect(edge,u(a),y(a,roof),s*(b-a)*2.64,(1-roof)*a);
      face(color,a,b,roof,1);
      face(edge,a,b,roof,roof+.12,2.60);face('#ffe1a0',a,b,roof+.12,roof+.15,2.6);
      if(a<86)line(ink,1,u(a+.18*(b-a)),y(a+.18*(b-a),roof-.85),u(a+.18*(b-a)),y(a+.18*(b-a),roof));
      for(let j=0;j<levels;j++){
        const v=-1.13-(j+1)*1.28;
        if(y(a,v+1.28)<0)continue;
        face('#08152b55',a,b,v+1.23,v+1.28);
        for(let k=0;k<4;k++){
          const l=a+win*(k+.11),r=l+win*.69;
          face(edge,l,r,v+.17,v+1.06);
          face((night&&R(k+22*j+i)>.38)?lit:glass,l+.045*win,r-.05*win,v+.23,v+1);
          face('#a6e7f24c',l+.07*win,l+.29*win,v+.25,v+.97);
          face('#14233290',l,r,v+.54,v+.59);
          face(s>0?'#ffdda6':'#98a8ad',l-win*.05,r+win*.05,v+1.06,v+1.11,2.59);
        }
        if(j%2===0&&a>43){
          face('#0f19267d',a,b,v+.98,v+1.18,2.49);
          for(let k=0;k<17;k++){
            const z=a+k*(b-a)/16;
            line(ink,1,u(z,2.49),y(z,v+.81),u(z,2.49),y(z,v+1.16));
          }
          face(ink,a,b,v+.8,v+.84,2.49);
        }
      }
      face(ink,a,b,-1.12,1.005);
      face(night?'#ffbd66':s<0?'#97644e':'#fbcb83',a,b,-.54,.87);
      for(let k=0;k<7;k++){
        const z=a+(b-a)*k/7;
        face(R(i*k+88)>.35?'#24374492':'#1d2439ca',z,z+(b-a)*.125,-.54,.87);
        face('#ffcf78',z,z+(b-a)*.108,-.46,-.427);
      }
      const awning=pick(accent,i+18);
      face(awning,a,b,-1.09,-.66);
      for(let k=0;k<12;k++){
        const l=a+(b-a)*k/12,r=l+(b-a)/12;
        const c=(k%2&& (market||i%3!==0))?'#fff2cf':awning;
        poly(c,u(l),y(l,-.65),u(r),y(r,-.65),u(r,2.13),y(r,-.32),u(l,2.13),y(l,-.32));
        face(c,l,r,-.32,-.22,2.13);
      }
      if(a>25){
        // Hanging signs face the viewer.
        const k=a*.55,x=u(a,2.29),top=y(a,-2.12);
        line(ink,Math.max(1,a*.032),u(a),top,x-s*k*.44,top);
        const sign=pick(['#c44237','#077877','#cf462d','#153f58'],i);
        rect(ink,x-k*.48,top+2,k*1.02,k*2.56);rect(sign,x-k*.45,top,k*.9,k*2.5);
        const name=market?pick(['TEA','FRUIT','CAFE','SPICE'],i+34):pick(['INN','BOOKS','CAFE','TEA','DELI','HOTEL'],i+14);
        for(let j=0;j<name.length;j++)text(name[j],x,top+k*(j+.87)*2.37/name.length,k*1.86/name.length,light,k*.78);
        if(night)haze(x,top+k*1.2,k*.96,'#ff874b42');
      }
      if(market&&a>19){
        const baseX=u(a,2.12),baseY=y(a,.7);
        rect('#7f4026',baseX-a*.44,baseY,a*.88,a*.27);
        for(let n=0;n<21;n++)oval(pick(['#efa90d','#eb4e20','#a4cb36'],n+i),baseX+(n%7-3)*a*.115,baseY-Math.floor(n/7)*a*.08,a*.067);
      }
    }
    for(const s of [-1,1]){
      let z=9;
      for(let i=0;z<195;i++){
        const next=z*(1.38+.25*R(905+i+s));
        block(s,z,next+.23,1000+i+s*43);z=next;
      }
    }
    // Street furniture and hanging utility lines.
    for(let k=0;k<4;k++){
      g.beginPath();g.moveTo(85,14+32*k);
      g.quadraticCurveTo(510,194+30*k,868,38+15*k);g.strokeStyle='#172434af';g.lineWidth=.8+k*.18;g.stroke();
    }
    for(const s of [-1,1]){
      for(const z of [26,48,91,161]){
        const x=X+s*1.57*z,top=H-z*1.06;
        line(ink,z*.044,x,H+z,x,top,x-s*.31*z,top);
        line(ink,z*.072,x,H+z,x,H+z*.53);
        oval(ink,x-s*.31*z,top,z*.115,z*.048);
        oval(light,x-s*.31*z,top+2,z*.091,z*.023);
        if(night||wet)haze(x-s*.31*z,top+6,z*.38,'#ffc04e70');
      }
    }
    line(ink,4,X+165,366,X+165,185,X+74,185);
    for(const [x,lit] of [[X+80,0],[X+146,2]]){
      rect(ink,x-6,185,14,36);
      for(let j=0;j<3;j++)oval(j===lit?['#ff4a28','#ffce38','#52efa0'][j]:'#3a424b',x+1,192+j*11,4);
    }
    function person(x,y,h,i){
      g.save();g.translate(x,y);g.scale(h/100,h/100);
      const stride=Math.sin(i+phase*2)*9,skin=pick(['#b56846','#df9861','#834d3c','#f7bb80'],i+3);
      const shirt=pick(['#ffb02b','#007e86','#dd4536','#f3dec0','#245878','#e78661','#3b4269'],i*3.3);
      oval('#10162462',0,0,17,3);
      for(const s of [-1,1]){
        line(ink,7,s*5,-43,s*(6+stride*.4),-23,s*(6+stride),-3);
        line(navy,4,s*(6+stride),-2,s*(6+stride)+5,-2);
        line(shirt,6,s*10,-71,s*15,-54,s*(14-stride*.38),-42);
      }
      rect(skin,-4,-83,8,11);oval(skin,0,-87,8.3,10);
      oval(ink,-1,-93,8.8,6.2);oval(ink,-7,-88,3,7);
      poly(shirt,-11,-76,10,-76,14,-41,-14,-41);
      if(i%3===0){line(navy,2,-9,-74,10,-44);rect('#9d4f2d',3,-53,14,15);}
      if(i%4===2){
        line(ink,1.8,-7,-73,-8,-54);line(ink,1.8,7,-73,8,-54);
        rect('#373b4a',-8,-67,16,22);rect('#7b6553',-6,-57,12,9);
      }
      if(i%7===1){oval('#963e2c',0,-95,11,4);oval('#963e2c',0,-99,7,5);}
      if(i%5===0)oval(ink,-1,-85,9,11);
      if(wet&&i%2){
        line(ink,1.6,12,-51,12,-109);
        g.beginPath();g.arc(11,-93,30,Math.PI,TAU);g.fillStyle=pick(accent,i);g.fill();
      }
      g.restore();
    }
    function vehicle(x,y,w,i,bus,taxi){
      g.save();g.translate(x,y);g.scale(w/100,w/100);
      const paint=bus?'#cd3a31':taxi?'#f9ad19':pick(['#bd3e31','#30718a','#f0eada','#537883','#efb138'],i);
      const top=bus?-114:-68;
      oval('#141b2ba8',0,0,57,6);
      for(const s of [-1,1]){rect('#0d1729',s*36-7,-23,14,22);rect(ink,s*50-5,top+27,10,6);}
      poly(paint,-49,-11,-48,-40,-37,top+4,-30,top,30,top,37,top+4,48,-40,49,-11);
      if(taxi){rect('#f7de77',-12,top-8,24,8);text('TAXI',0,top-2,6,ink,22);}
      if(bus){rect(ink,-32,top+4,64,12);text('24   CENTRAL',0,top+13,8,glow,60);}
      const wind=top+(bus?19:5);
      poly(ink,-41,-41,-33,wind,33,wind,41,-41);
      poly('#528096',-37,-45,-30,wind+2,29,wind+2,36,-45);
      poly('#c9efe763',-30,wind+2,0,wind+2,-20,-45,-37,-45);
      line(ink,2,0,wind,0,-42);
      rect('#1016274f',-48,-27,96,13);rect(ink,-47,-15,94,6);rect(ink,-21,-30,42,13);
      for(let k=0;k<3;k++)rect('#9aa6ac',-19,-28+k*4,38,1);
      rect(light,-10,-15,20,6);
      for(const s of [-1,1]){
        rect(ink,34*s-10,-33,20,11);rect('#fff9da',34*s-8,-31,16,7);
        if(night||wet)haze(34*s,-28,29,'#fff2ae9e');
      }
      line('#fff4d878',2,-38,-37,38,-37);
      g.restore();
    }
    const objects=[];
    for(const s of [-1,1]){
      if(art.people){
        const n=crowded?53:quiet?4:22;
        for(let j=0;j<n;j++){
          const i=j+47*(s+1)+690;
          const z=10+Math.pow((j+R(i))/n,1.75)*256;
          const x=X+s*(1.54+R(i+15)*.78)*z+3*Math.sin(i+phase);
          objects.push({z,draw:()=>person(x,H+z,z*(.68+R(i+2)*.32),i)});
        }
      }
      if(art.traffic){
        const depths=crowded?[10,15,21,29,39,54,76,111,165]:quiet?[45]:[13,21,37,65,112];
        depths.forEach((d,j)=>{
          const i=j+31*s+234,bus=s===1&&j===depths.length-2&&art.bus;
          const z=d*(s===1?.84:1)*(1+.018*Math.sin(phase+i));
          const x=X+s*z*(.64+R(i)*.25);
          objects.push({z,draw:()=>vehicle(x,H+z,z*(bus?1.05:.92),i,bus,!bus&&art.taxi&&(s<0&&j===depths.length-1||R(i)>.84&&j<depths.length-2))});
        });
      }
    }
    if(art.people&&crowded){
      for(let j=0;j<7;j++){
        const z=74+R(j+400)*13;
        objects.push({z,draw:()=>person(X+(j-3)*19+6*Math.sin(phase),H+z,z*.84,307+j)});
      }
    }
    objects.sort((a,b)=>a.z-b.z).forEach(o=>o.draw());
    if(night||evening)haze(X,H-18,180,'#f68c4b6e');
    if(wet)for(let i=0;i<600;i++){
      const x=R(i)*988,y=(R(i+60)*565+t*390)%565;
      line('#dcefff73',.5+R(i+.3),x,y,x-4,y+12);
    }
    g.restore();
  }
  window.CoreStreet=Object.freeze({paint:street});
})();
