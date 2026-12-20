// Scene graphics are painted from geometric layers, without a remote image service.
(() => {
  'use strict';
  function parse(q,intent){
    if(/\b(?:website|web ?page|portfolio|html|code|script|python|javascript|photo gallery|teach|how|explain|what|why|do not|don['’]t|never|not|without|crop|edit|resize|trim|rotate|this (?:image|photo|video)|my (?:image|photo|video))\b/i.test(q))return;
    if(!/\b(?:create|generate|make|animate|draw|illustrate|paint|design|render|produce)\b/i.test(q))return;
    const video=/\b(?:animation|animated|animate|clip|video|movie|motion poster)\b/i.test(q);
    if(!video&&!/\b(?:image|picture|photo|graphic|illustration|poster|wallpaper|artwork|draw|paint|illustrate)\b/i.test(q))return;
    const editor=window.CoreMedia.parse(q,video?'video':'image');
    const scene=/\b(?:city|nightlife|skyline|skyscrapers?|buildings?)\b|शहर|ciudad|ville|مدينة|城市/i.test(q)?'City':
      /\b(?:mountains?|hills?|alps|peaks?|valley)\b|पहाड़|montaña|montagne|جبال|山/i.test(q)?'Mountains':
      /\b(?:sea|water|beach|ocean|waves?|sunset|sunrise|island)\b|समुद्र|सूर्यास्त|playa|mer|بحر|海/i.test(q)?'Ocean':
      /\b(?:star[s]?|space|galaxy|moon|nebula|cosmos|planet)\b/i.test(q)?'Orbit':
      /\b(?:gold|rings?|jewel(?:lery|ry|ery)|bangles?)\b/i.test(q)?'Gold':'Abstract';
    const theme=/\b(?:night|moon|dark|midnight|stars)\b/i.test(q)?'Night':/\b(?:blue|azure|cool|ice)\b/i.test(q)?'Blue':
      /\b(?:pink|purple|lavender|lilac|violet)\b/i.test(q)?'Violet':scene==='Orbit'?'Night':'Sunset';
    const duration=Number(q.match(/\b(\d{1,3})\s*(?:s|sec|seconds?)\b/i)?.[1]||4);
    const title=q.match(/["“]([^"”\n]{1,72})["”]/)?.[1]||'';
    let seed=11;for(const c of q.toLowerCase())seed=(seed*31+c.codePointAt(0))>>>0;
    const poster=scene==='Abstract'&&!/abstract|geometr/i.test(q)?q.replace(/^.*?\b(?:photo|image|poster|video|illustration|picture|animation|draw|paint|graphic)\b\s*(?:(?:of|about|showing|for)\s+)?/i,'').split(/\s+(?:with|in|using)\s+/i)[0].slice(0,52):'';
    return {...editor,art:{scene,theme,seed,duration:Math.max(1,Math.min(12,duration)),intent:intent?.kind},
      start:0,end:0,mute:true,unsupported:duration>12||/\b(?:photorealistic|realistic|music|audio|4k|3d|speech)\b/i.test(q),
      caption:editor.caption||title||poster};
  }
  function paint(g,art,t){
    const {scene,theme,seed,duration}=art;
    const palette={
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
    for(let i=1;i<=95;i++){
      g.globalAlpha=.45+.37*Math.sin(i+phase);
      circle(sun,rand(i)*960,rand(i+183)*248,.5+rand(i+42)*1.5);
    }
    g.globalAlpha=1;
    if(scene==='Gold'||scene==='Orbit'||scene==='Abstract'){
      const gold=scene==='Gold';
      if(gold)box('#102b26',0,0,960,540);
      const shine=g.createLinearGradient(260,100,650,400);
      [gold?'#af6514':edge,sun,gold?'#bf7217':mid,sun].forEach((c,i)=>shine.addColorStop(i/3,c));
      g.save();g.translate(480,257);
      if(scene==='Orbit')circle(shine,0,0,138);
      const n=gold?3:scene==='Orbit'?4:22;
      for(let i=0;i<n;i++){
        const tilt=gold?-.44+i*.41+.12*Math.sin(phase):scene==='Orbit'?-.38+i*.03:i*.14+phase*.5;
        const radius=gold?170:168+i*(scene==='Orbit'?35:6);
        g.strokeStyle=shine;g.lineWidth=gold?25:2.5;g.beginPath();
        g.ellipse(0,0,radius,75+27*Math.cos(phase+i*.17),tilt,0,2*Math.PI);g.stroke();
        if(!gold)circle(sun,radius*Math.cos(tilt),radius*Math.sin(tilt),scene==='Orbit'?6:2);
      }
      g.restore();return;
    }
    const sunX=352+rand(93)*260;
    circle(sun,sunX,226+24*Math.cos(phase),75);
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
  window.CoreArt=Object.freeze({parse,paint});
})();
