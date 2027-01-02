// Local appearance preferences. No network, storage keys or model calls.
(() => {
  'use strict';
  const root=document.documentElement, profile=window.CoreProfile;
  const media=matchMedia('(prefers-color-scheme: light)');
  const card=document.querySelector('.appearance-settings');
  const status=document.getElementById('appearanceStatus');
  const note=document.getElementById('appearanceNote');
  const reset=document.getElementById('appearanceReset');
  const tint=document.getElementById('glassTint'),tintValue=document.getElementById('glassTintValue');
  const options=[...card.querySelectorAll('input[type=radio]')];
  const dropdown=document.getElementById('accentDropdown'),trigger=document.getElementById('accentTrigger');
  const swatch=document.getElementById('accentSelectedSwatch'),accentName=document.getElementById('accentSelectedName');
  let pending=false, selected, tintTimer=0;
  function closeAccent(focus=false){
    if(!dropdown.open)return;
    dropdown.open=false;
    if(focus)trigger.focus({preventScroll:true});
  }
  function paintTint(value){
    const n=Number.isInteger(value)&&value>=0&&value<=100?value:35;
    root.dataset.glassTint=String(n);
    root.style.setProperty('--liquid-opacity',`${38+n*.54}%`);
    root.style.setProperty('--liquid-readable-opacity',`${60+n*.35}%`);
    root.style.setProperty('--liquid-edge-opacity',`${86+n*.12}%`);
    root.style.setProperty('--liquid-blur',`${(2+n*.14).toFixed(2)}px`);
    root.style.setProperty('--liquid-live-opacity',String(n<=35?.12+n*.002:.19+(n-35)*.006));
    root.style.setProperty('--glass-slider-progress',`${n}%`);
    tint.value=String(n);tintValue.textContent=n===0?'Clear':n===100?'Tinted':n+'% tinted';
    tint.setAttribute('aria-valuetext',tintValue.textContent);
  }
  function paint(prefs){
    selected=prefs;
    root.dataset.theme=prefs.mode==='system'?(media.matches?'light':'dark'):prefs.mode;
    root.dataset.accent=prefs.accent;
    root.dataset.themeMode=prefs.mode;
    paintTint(prefs.glass);
    document.querySelector('meta[name=theme-color]').content=({light:'#f4f6f9',dim:'#15202b',dark:'#0a0a0b','lights-out':'#000000'})[root.dataset.theme]||'#0a0a0b';
    for(const input of options)input.checked=input.value===(input.name==='uiTheme'?prefs.mode:prefs.accent);
    const accent=options.find(input=>input.name==='uiAccent'&&input.value===prefs.accent);
    swatch.dataset.swatch=prefs.accent;
    accentName.textContent=accent?.parentElement.textContent.trim()||'Violet';
    note.textContent=prefs.saved?'Your appearance preferences are saved in your encrypted local account.':'Guest changes last for this session. Sign in to save personal preferences.';
  }
  function refresh(){paint(profile.appearance());}
  async function save(mode,accent,glass=Number(tint.value)){
    if(pending)return;
    clearTimeout(tintTimer);
    const member=profile.current();
    pending=true;status.textContent='';for(const el of [...options,reset,tint])el.disabled=true;
    paint({...selected,mode,accent,glass});
    try{
      await profile.appearance({mode,accent,glass});
      if(member===profile.current())status.textContent='Appearance updated.';
    }catch(error){if(member===profile.current())status.textContent='Could not save this preference. '+(error.message||'Try again.');}
    finally{pending=false;for(const el of [...options,reset,tint])el.disabled=false;refresh();}
  }
  for(const input of options)input.addEventListener('change',()=>{
    if(input.checked)void save(input.name==='uiTheme'?input.value:selected.mode,input.name==='uiAccent'?input.value:selected.accent);
  });
  // Radio semantics retain native keyboard arrows; a direct selection closes the dropdown.
  dropdown.addEventListener('click',e=>{
    if(e.target.matches('input[name="uiAccent"]')&&!e.target.disabled)closeAccent(true);
  });
  dropdown.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&dropdown.open){e.preventDefault();e.stopPropagation();closeAccent(true);}
    else if(e.key==='Enter'&&e.target.matches('input[name="uiAccent"]')){
      e.preventDefault();e.target.click();closeAccent(true);
    }
  });
  document.addEventListener('pointerdown',e=>{if(!dropdown.contains(e.target))closeAccent();});
  tint.addEventListener('input',()=>paintTint(Number(tint.value)));
  tint.addEventListener('change',()=>{
    clearTimeout(tintTimer);const owner=profile.current();
    tintTimer=setTimeout(()=>{if(owner===profile.current())void save(selected.mode,selected.accent,Number(tint.value));},140);
  });
  reset.addEventListener('click',()=>{closeAccent();void save('dark','violet',35);});
  media.addEventListener('change',()=>{if(selected?.mode==='system')refresh();});
  window.addEventListener('coreprofile',e=>{if(e.detail?.reset){clearTimeout(tintTimer);status.textContent='';closeAccent();}refresh();});
  refresh();
})();

// Liquid glass: the real checkbox/button remains the only interactive control.
// Visual wrappers never change a default, submit a permission, or save state.
(() => {
  'use strict';
  const selector='input[type=checkbox],button.web-toggle';
  const controls=new WeakMap();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const active=new Set();
  const restingX=on=>on?17:0;
  const transform=(x,sx=1,sy=1)=>`translateX(${x}px) scale(${sx},${sy})`;
  const state=control=>control.matches('input')?control.checked:control.getAttribute('aria-pressed')==='true';

  // A small local vector field simulates a convex glass lens. No image is read
  // from a page or sent anywhere; the map is purely mathematical.
  function refraction(){
    if(!CSS.supports('backdrop-filter','url(#core-glass-refraction)'))return;
    try{
      const canvas=document.createElement('canvas');canvas.width=96;canvas.height=64;
      const ctx=canvas.getContext('2d'),map=ctx.createImageData(96,64);
      for(let y=0;y<64;y++)for(let x=0;x<96;x++){
        const u=(x+0.5)/48-1,v=(y+0.5)/32-1;
        const r=Math.min(1,Math.hypot(u,v)),bend=.35+.65*r*r;
        const i=(y*96+x)*4;
        map.data[i]=Math.round(128-100*u*bend);
        map.data[i+1]=Math.round(128-100*v*bend);
        map.data[i+2]=128;map.data[i+3]=255;
      }
      ctx.putImageData(map,0,0);
      const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
      svg.setAttribute('aria-hidden','true');svg.setAttribute('width','0');svg.setAttribute('height','0');
      svg.style.cssText='position:absolute;pointer-events:none;overflow:hidden';
      const defs=document.createElementNS(ns,'defs'),filter=document.createElementNS(ns,'filter');
      for(const [k,v] of Object.entries({id:'core-glass-refraction',x:'0%',y:'0%',width:'100%',height:'100%',primitiveUnits:'objectBoundingBox','color-interpolation-filters':'sRGB'}))filter.setAttribute(k,v);
      const image=document.createElementNS(ns,'feImage');
      for(const [k,v] of Object.entries({href:canvas.toDataURL('image/png'),x:'0',y:'0',width:'1',height:'1',preserveAspectRatio:'none',result:'lens-map'}))image.setAttribute(k,v);
      const displacement=document.createElementNS(ns,'feDisplacementMap');
      for(const [k,v] of Object.entries({in:'SourceGraphic',in2:'lens-map',scale:'.15',xChannelSelector:'R',yChannelSelector:'G'}))displacement.setAttribute(k,v);
      filter.append(image,displacement);defs.append(filter);
      const surface=filter.cloneNode(true);surface.id='core-glass-surface-refraction';
      surface.querySelector('feDisplacementMap').setAttribute('scale','.055');
      defs.append(surface);svg.append(defs);document.body.append(svg);
      document.documentElement.dataset.glassRefraction='true';
    }catch{/* A blur/saturation lens remains available on older browsers. */}
  }
  function sync(control){
    const visual=controls.get(control);if(!visual)return;
    const on=state(control);
    if(on===visual.on)return;
    const from=visual.on;
    visual.on=on;
    let x=restingX(from),sx=1,sy=1;
    if(visual.motion){
      try{const m=new DOMMatrixReadOnly(getComputedStyle(visual.lens).transform);x=m.e;sx=m.a;sy=m.d;}catch{}
      visual.motion.cancel();visual.motion=null;active.delete(visual);
    }
    if(reduced.matches||!visual.lens.animate||!visual.lens.isConnected)return;
    const target=restingX(on),frames=[];
    // A damped spring sampled into keyframes: overshoot, recoil and rest.
    // The soft capsule lengthens in motion, compresses on recoil, then restores.
    for(let i=0;i<=36;i++){
      const t=i/36;
      const progress=i===36?1:1-Math.exp(-6.8*t)*(Math.cos(11*t)+(6.8/11)*Math.sin(11*t));
      const stretch=t<=.50?.24*Math.sin(Math.PI*t/.50):
                    t<.83?-.065*Math.sin(Math.PI*(t-.50)/.33):0;
      const blend=Math.exp(-12*t);
      const scaleX=i===36?1:1+stretch+(sx-1)*blend;
      const scaleY=i===36?1:1-stretch*.38+(sy-1)*blend;
      frames.push({offset:t,transform:transform(x+(target-x)*progress,scaleX,scaleY)});
    }
    const motion=visual.lens.animate(frames,{duration:560,easing:'linear',fill:'none'});
    visual.motion=motion;active.add(visual);
    const cleanup=()=>{if(visual.motion===motion){visual.motion=null;active.delete(visual);}};
    motion.onfinish=cleanup;motion.oncancel=cleanup;
  }
  function mount(control){
    if(controls.has(control)||!control.isConnected||control.parentElement?.classList.contains('core-glass-switch'))return;
    const wrapper=document.createElement('span');wrapper.className='core-glass-switch';
    const track=document.createElement('span');track.className='core-glass-track';track.setAttribute('aria-hidden','true');
    const lens=document.createElement('span');lens.className='core-glass-lens';lens.setAttribute('aria-hidden','true');
    control.before(wrapper);wrapper.append(track,lens,control);
    controls.set(control,{lens,on:state(control),motion:null});
  }
  function scan(node){
    if(node.nodeType!==1)return;
    if(node.matches(selector))mount(node);
    for(const control of node.querySelectorAll(selector))mount(control);
  }
  function init(){
    if(!CSS.supports('selector(:has(*))'))return;
    refraction();scan(document.body);
    const observer=new MutationObserver(records=>{
      for(const record of records){
        if(record.type==='attributes'){
          if(record.target.matches(selector)){mount(record.target);sync(record.target);}
        }else for(const node of record.addedNodes)scan(node);
      }
    });
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['checked','aria-pressed']});
    // Checked properties can change without changing an HTML attribute.
    // Capture real native input/change first; CSS :has always reflects any
    // programmatic state changes even if no DOM event was emitted.
    for(const event of ['input','change'])document.addEventListener(event,e=>{if(e.target.matches?.(selector)){mount(e.target);sync(e.target);}},true);
    // Re-sync on profile changes and pointer/keyboard activation to avoid using
    // a stale start position when a script restored checked properties.
    for(const event of ['pointerdown','keydown'])document.addEventListener(event,e=>{
      const target=e.target.closest?.(selector)||e.target.closest?.('label')?.querySelector(selector);
      if(target){mount(target);sync(target);}
    },true);
    window.addEventListener('coreprofile',()=>{for(const control of document.querySelectorAll(selector))sync(control);});
    reduced.addEventListener('change',()=>{if(reduced.matches)for(const visual of [...active])visual.motion?.cancel();});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

// Adaptive scrolling glass chrome. One passive, frame-coalesced listener keeps
// text legible at scroll edges. Pointer sheen is decorative and never takes focus.
(() => {
  'use strict';
  const header=document.querySelector('.topbar'),root=document.documentElement;
  const messages=document.querySelector('#chatPanel .messages');
  let queued=false;
  function update(){
    queued=false;
    const chat=messages&&messages.closest('#page-command')?.classList.contains('chat-active')&&messages.closest('#page-command')?.classList.contains('active');
    const top=!!chat&&messages.scrollTop>4;
    const bottom=!!chat&&messages.scrollHeight-messages.clientHeight-messages.scrollTop>4;
    header.dataset.glassScrolled=String(window.scrollY>8||top);
    if(messages){messages.dataset.glassTop=String(top);messages.dataset.glassBottom=String(bottom);}
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(update);}}
  window.addEventListener('scroll',schedule,{passive:true});
  document.addEventListener('scroll',schedule,{passive:true,capture:true});
  window.addEventListener('resize',schedule,{passive:true});
  if(messages&&window.MutationObserver)new MutationObserver(schedule).observe(messages,{childList:true,subtree:true});
  if(header&&window.MutationObserver)new MutationObserver(schedule).observe(document.querySelector('#page-command'),{attributes:true,attributeFilter:['class']});
  const targets=['#startLiveNow','#topSettingsButton','#navOpen','#liveStart'];
  function pointer(e){
    if(e.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const el=e.currentTarget,r=el.getBoundingClientRect();
    el.style.setProperty('--liquid-light-x',Math.round((e.clientX-r.left)/Math.max(1,r.width)*100)+'%');
    el.style.setProperty('--liquid-light-y',Math.round((e.clientY-r.top)/Math.max(1,r.height)*100)+'%');
  }
  function init(){
    for(const selector of targets){const el=document.querySelector(selector);if(!el)continue;
      el.addEventListener('pointermove',pointer,{passive:true});
      el.addEventListener('pointerleave',()=>{el.style.removeProperty('--liquid-light-x');el.style.removeProperty('--liquid-light-y');});
    }
    schedule();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
