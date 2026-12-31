// Only the video explicitly shared in this dialog is eligible. No network or account calls.
(() => {
  'use strict';
  const $=id=>document.getElementById(id),desk=window.CoreLiveDesk,reader=window.CoreReader;
  const dialog=$('coreLiveDialog'),video=$('coreLiveVideo'),mirror=$('liveMirror'),crop=$('liveCrop');
  const state=$('liveWatchState'),mark=$('liveMarkState'),target=$('liveTarget'),tool=$('liveTool');
  const liveFrame=document.createElement('canvas'),probe=document.createElement('canvas');
  const ctx=mirror.getContext('2d'),raw=liveFrame.getContext('2d',{willReadFrequently:true});
  probe.width=192;probe.height=108;
  const mini=probe.getContext('2d',{willReadFrequently:true});
  const paused='Preview only. Watch reads visible English text locally for up to five minutes. Avoid sensitive windows.';
  const normalize=t=>t.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
  let session=null,version=0,hasStill=false,items=[],drag=null,lines=[],hit=-1,revision=0,previous=[],priorValues=[],stableValues=[],fresh=false;
  const metrics=window.CoreScreenQuestions.conversation();
  const watching=()=>!!session?.watch;
  const redraw=()=>{
    if(hasStill)desk.paint();
    else if(!mirror.hidden){
      ctx.drawImage(liveFrame,0,0);
      if(lines[hit]){
        const {x0,y0,x1,y1}=lines[hit].box;
        ctx.save();ctx.strokeStyle='#20f1ce';ctx.lineWidth=4;
        ctx.fillStyle='rgba(0,255,202,.14)';ctx.fillRect(x0-4,y0-4,x1-x0+8,y1-y0+8);
        ctx.strokeRect(x0-4,y0-4,x1-x0+8,y1-y0+8);ctx.restore();
      }
      draw(ctx);
    }
    $('liveUndo').disabled=$('liveErase').disabled=!items.length;
  };
  function draw(c,shapes=drag?[...items,drag]:items){
    c.save();c.lineCap=c.lineJoin='round';
    const size=Math.max(3,Math.round(c.canvas.width/200));
    c.lineWidth=size;c.shadowColor='#1119';c.shadowBlur=2;
    for(const shape of shapes){
      const {points,type,color,note}=shape,a=points[0],b=points.at(-1),dx=b.x-a.x,dy=b.y-a.y;
      c.beginPath();c.strokeStyle=c.fillStyle=color;
      if(type==='redact'){
        c.save();c.shadowBlur=0;c.fillStyle='#10131b';c.fillRect(a.x,a.y,dx,dy);c.restore();
        continue;
      }
      if(type==='box')c.rect(a.x,a.y,dx,dy);
      if(type==='circle')c.ellipse(a.x+dx/2,a.y+dy/2,Math.abs(dx/2),Math.abs(dy/2),0,0,Math.PI*2);
      if(type==='pen'){c.moveTo(a.x,a.y);for(const p of points)c.lineTo(p.x,p.y);}
      if(type==='arrow'){
        c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
        const theta=Math.atan2(dy,dx),len=Math.min(Math.hypot(dx,dy)*.6,size*5);
        for(const v of [-.55,.55]){c.moveTo(b.x,b.y);c.lineTo(b.x-len*Math.cos(theta+v),b.y-len*Math.sin(theta+v));}
      }
      if(type==='note'){
        c.font='bold '+Math.max(16,size*5)+'px system-ui';
        const w=Math.min(c.canvas.width-8,c.measureText(note).width+size*2),x=Math.max(0,Math.min(a.x,c.canvas.width-w)),y=Math.max(size*6,a.y);
        c.fillStyle=shape.background||'#101c30';c.fillRect(x,y-size*6,w,size*7);
        c.fillStyle=color;c.fillText(note,x+size,y-size,Math.max(1,w-size*2));
      }else c.stroke();
    }
    c.restore();
  }
  function resetMarks(){
    drag=null;items=[];hit=-1;target.value=$('liveLabel').value='';$('liveLabel').hidden=true;
    tool.value='crop';$('liveInk').value='#19dbef';
    mark.textContent='Draw on the preview. Saving a PNG includes visible private details.';
    $('liveUndo').disabled=$('liveErase').disabled=true;
  }
  function still(visible){metrics.reset();version++;hasStill=visible;$('liveMarks').hidden=!visible;resetMarks();}
  for(const canvas of [crop,mirror]){
    const point=e=>{
      const r=canvas.getBoundingClientRect();
      return {x:Math.max(0,Math.min(canvas.width-1,Math.round((e.clientX-r.left)*canvas.width/r.width))),
              y:Math.max(0,Math.min(canvas.height-1,Math.round((e.clientY-r.top)*canvas.height/r.height)))};
    };
    canvas.addEventListener('pointerdown',e=>{
      if(tool.value==='crop'||e.button!==0||!e.isPrimary)return;
      e.stopImmediatePropagation();e.preventDefault();
      const p=point(e);
      if(tool.value==='color'){
        const data=canvas.getContext('2d').getImageData(p.x,p.y,1,1).data;
        const hex='#'+Array.from(data.slice(0,3),v=>v.toString(16).padStart(2,'0')).join('');
        mark.textContent=hex+' at ('+p.x+', '+p.y+') in the preview.';$('liveInk').value=hex;return;
      }
      const note=$('liveLabel').value.trim();
      if(tool.value==='note'&&!note){$('liveLabel').focus();return;}
      if(items.length>=60){mark.textContent='Undo or clear a mark before adding more.';return;}
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,type:tool.value,points:[p],color:tool.value==='note'?$('liveNoteText').value:$('liveInk').value,background:$('liveNoteBg').value,note};redraw();
    },true);
    for(const evt of ['pointermove','pointerup','pointercancel'])canvas.addEventListener(evt,e=>{
      if(!drag||drag.id!==e.pointerId)return;
      e.stopImmediatePropagation();
      if(drag.type==='pen'&&drag.points.length<1200)drag.points.push(point(e));
      else drag.points[drag.type==='pen'?drag.points.length-1:1]=point(e);
      if(evt==='pointerup')items.push(drag);
      if(evt!=='pointermove')drag=null;
      redraw();
    },true);
  }
  tool.onchange=()=>{$('liveLabel').hidden=tool.value!=='note';};
  $('liveUndo').onclick=()=>{items.pop();redraw();};
  $('liveErase').onclick=()=>{items=[];redraw();};
  $('livePNG').onclick=()=>{
    const c=hasStill?crop:mirror;
    if(c.hidden||!dialog.open||!c.width)return;
    const token=version;
    c.toBlob(blob=>{
      if(!blob||token!==version||!dialog.open||document.hidden)return;
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='CORE-Live.png';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    },'image/png');
  };
  function clearWatch(){
    metrics.reset();
    $('liveTimeline').replaceChildren();
    if(session){
      if(session.frameId!=null)video.cancelVideoFrameCallback?.(session.frameId);
      session.ctrl.abort();clearTimeout(session.wake);clearTimeout(session.timer);clearTimeout(session.deadline);session=null;
    }
    version++;lines=[];previous=[];priorValues=[];stableValues=[];revision=0;fresh=false;
    mini.clearRect(0,0,probe.width,probe.height);
    mirror.width=mirror.height=liveFrame.width=liveFrame.height=0;
    mirror.hidden=$('liveMarks').hidden=$('liveEndWatch').hidden=true;
    $('liveWatchLines').replaceChildren();$('liveGetReader').disabled=false;
    $('liveStage').hidden=hasStill;resetMarks();
    dialog.dispatchEvent(new Event('livewatch'));
  }
  async function share(on,follow=false){
    clearWatch();$('liveWatch').hidden=!on;
    state.textContent='';$('liveStartWatch').hidden=$('liveGetReader').hidden=true;
    if(!on)return;
    const token=version,{ready,upgrade}=await reader.availability();
    if(token!==version)return;
    const button=$('liveGetReader');
    $('liveStartWatch').hidden=!ready;
    button.dataset.upgrade=String(upgrade);
    button.textContent=upgrade?'Get faster reader · 4 MB':'Get English reader · 7 MB';
    button.hidden=(ready&&!upgrade)||!reader.supported();
    state.textContent=reader.supported()?paused:'Reading is unavailable here. Freeze a frame to annotate it.';
    if(follow&&ready){void begin();return 'watching';}
    return reader.supported()?'setup':'unsupported';
  }
  async function install(follow=false,upgrade=false){
    if(session||video.hidden||!dialog.open)return;
    const ctrl=new AbortController();session={ctrl};
    $('liveStartWatch').hidden=true;$('liveGetReader').disabled=true;state.textContent='Checking reader files…';
    session.deadline=setTimeout(()=>ctrl.abort(),90000);
    try{
      await reader.install(ctrl.signal,upgrade);
      if(session?.ctrl===ctrl)return await share(true,follow);
    }catch{
      if(session?.ctrl===ctrl){
        clearWatch();$('liveStartWatch').hidden=!upgrade;
        state.textContent=upgrade?'Update interrupted. You can still watch with the installed reader.':'Download interrupted. Retry or freeze a frame.';
      }
    }
  };
  $('liveGetReader').onclick=()=>install(false,$('liveGetReader').dataset.upgrade==='true');
  const valid=s=>s===session&&!s.ctrl.signal.aborted&&performance.now()<s.until&&window.CoreLiveSession.visible()&&!video.hidden&&video.srcObject?.getVideoTracks().some(t=>t.readyState==='live');
  function sample(){
    mini.drawImage(video,0,0,probe.width,probe.height);
    return mini.getImageData(0,0,probe.width,probe.height).data;
  }
  function different(a,b){
    if(!a||!b)return true;
    let n=0;
    for(let i=0;i<a.length;i+=4){
      if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>50&&++n>4)return true;
    }
    return false;
  }
  function renderLines(){
    const list=$('liveWatchLines');list.replaceChildren();
    lines.forEach(({text,confidence},i)=>{
      const b=document.createElement('button');b.type='button';
      b.textContent=(confidence<65?'Check · ':'')+text;
      b.onclick=()=>{
        hit=i;redraw();$('liveSelection').value=text;
        $('liveSelection').dispatchEvent(new Event('input'));
        mark.textContent='Review the selected line before using it.';
      };
      list.append(b);
    });
  }
  // Keep a single recognition job. Fast mode samples delivered frames,
  // while Balanced only gets a short burst for an in-progress screen question.
  // Quiet stays on its timer. No speech text or raw frame queue is retained.
  function accelerated(s){
    const mode=$('liveScan').value;
    return mode==='fast'||(mode==='normal'&&performance.now()<s.burstUntil);
  }
  function probeChanged(s){
    if(!valid(s)||!accelerated(s)||s.busy||s.wake!=null||drag||!video.videoWidth||video.readyState<2)return;
    const now=performance.now();
    const earliest=Math.max(s.probed+100,s.started+($('liveScan').value==='fast'?250:450));
    if(earliest>now){
      // A static application may emit only one new frame. Coalesce that
      // last frame rather than waiting for another callback that may never come.
      s.wake=setTimeout(()=>{s.wake=null;probeChanged(s);},Math.ceil(earliest-now));
      return;
    }
    s.probed=now;
    if(!current())void scan(s);
  }
  function watchFrames(s){
    if(typeof video.requestVideoFrameCallback!=='function'||s.frameId!=null||!valid(s)||!accelerated(s))return;
    s.frameId=video.requestVideoFrameCallback(()=>{
      s.frameId=null;
      probeChanged(s);
      watchFrames(s);
    });
  }
  function prepareQuestion(){
    const s=session;
    if(!s?.watch||!s.worker||hasStill||!valid(s)||$('liveScan').value==='slow')return;
    s.burstUntil=performance.now()+1800;
    watchFrames(s);
    probeChanged(s);
  }
  async function scan(s){
    if(!valid(s)||s.busy||performance.now()>=s.until)return;
    clearTimeout(s.timer);clearTimeout(s.wake);s.wake=null;
    s.busy=true;
    try{await read(s);}
    catch{failed(s);}
    finally{
      s.busy=false;
      if(valid(s)){
        watchFrames(s);
        s.timer=setTimeout(()=>scan(s),({slow:3500,normal:1600,fast:700})[$('liveScan').value]||1600);
      }
    }
  }
  async function read(s){
    if(!valid(s))return;
    const delay=({slow:3500,normal:1600,fast:700})[$('liveScan').value]||1600;
    if(video.videoWidth&&video.readyState>=2&&!drag){
      const sampleNow=sample(),changed=different(sampleNow,s.last);
      if(changed||!fresh||performance.now()-s.checked>12000){
        fresh=false;
        const start=s.started=performance.now();
        const scale=Math.min(1,1440/Math.max(video.videoWidth,video.videoHeight));
        const scratch=document.createElement('canvas');
        scratch.width=Math.max(1,Math.round(video.videoWidth*scale));scratch.height=Math.max(1,Math.round(video.videoHeight*scale));
        scratch.getContext('2d').drawImage(video,0,0,scratch.width,scratch.height);
        let result;
        try{
          result=await s.worker.recognize(scratch);
          if(!valid(s))return;
          const stale=different(sampleNow,sample());
          if(stale){
            // Never put transient OCR in the preview, timeline or follow-up context.
            state.textContent='Screen changed, checking again…';
          }else if(!drag){
            if(changed&&revision){items=[];hit=-1;}
            liveFrame.width=mirror.width=scratch.width;liveFrame.height=mirror.height=scratch.height;raw.drawImage(scratch,0,0);
            const next=result.map(l=>({...l,text:desk.mask(l.text)}));
            metrics.observe(next);
            if(stableValues.length!==next.length||next.some((l,i)=>l.text!==stableValues[i].text))priorValues=stableValues;
            stableValues=next;
            if(!revision||next.length!==lines.length||next.some((l,i)=>l.text!==lines[i].text)){
              previous=lines.map(l=>l.text);revision++;
              const now=next.map(l=>l.text);
              if(revision>1){
                const timeline=$('liveTimeline'),row=document.createElement('div');
                row.textContent=Math.round((performance.now()-s.start)/1000)+'s · '+now.filter(t=>!previous.includes(t)).length+' appeared · '+previous.filter(t=>!now.includes(t)).length+' disappeared';
                timeline.prepend(row);if(timeline.children.length>4)timeline.lastChild.remove();
              }
            }
            lines=next;
            s.last=sampleNow;s.checked=performance.now();fresh=true;
            $('liveStage').hidden=true;mirror.hidden=$('liveMarks').hidden=false;
            renderLines();redraw();
            if(target.value.trim())find(target.value);
            state.textContent='Watching locally · '+lines.length+' lines · '+Math.round(s.checked-start)+' ms · '+Math.max(0,Math.ceil((s.until-s.checked)/1000))+'s left';
          }
        }finally{scratch.width=scratch.height=0;}
      }
    }
    if(valid(s)&&fresh&&s.checked&&performance.now()-s.checked>=delay){
      state.textContent='Watching locally · '+lines.length+' lines · '+Math.max(0,Math.ceil((s.until-performance.now())/1000))+'s left';
    }
  }
  function failed(s){
    if(s!==session)return;
    window.CoreLiveGuide?.pause();clearWatch();$('liveStartWatch').hidden=false;state.textContent='Reading stopped. Freeze a frame or retry. Screen preview remains on.';
  }
  async function begin(){
    if(session||video.hidden||!window.CoreLiveSession.visible())return;
    const s=session={ctrl:new AbortController(),watch:true,start:performance.now(),until:performance.now()+300000,checked:0,started:0,burstUntil:0,probed:0};
    $('liveStartWatch').hidden=$('liveGetReader').hidden=true;$('liveEndWatch').hidden=false;
    state.textContent='Starting the text reader on this device…';
    dialog.dispatchEvent(new Event('livewatch'));
    s.deadline=setTimeout(()=>{if(session===s)$('coreLiveStop').click();},300000);
    try{
      s.worker=await reader.open(s.ctrl.signal);await scan(s);
    }catch{failed(s);}
  };
  $('liveScan').addEventListener('change',()=>{
    if(session?.watch&&session.worker)watchFrames(session);
  });
  $('liveStartWatch').onclick=begin;
  $('liveEndWatch').onclick=()=>{window.CoreLiveGuide?.pause();void share(true);$('liveSelection').value='';$('liveUseLine').disabled=true;};
  const visibleLines=()=>hasStill?desk.recognized():lines;
  function find(text,verify=false){
    const key=normalize(text),all=visibleLines();
    if(!key||key.length>80)return {ok:false,text:'Use a label of 1–80 characters.'};
    target.value=text;
    const exact=[],parts=[];
    all.forEach((l,i)=>{
      const row=normalize(l.text);
      if(row===key)exact.push(i);
      else if(row.includes(key))parts.push(i);
    });
    const ids=exact.length?exact:parts;
    let message=ids.length>1?'Several lines match. Use a longer label.':'No match. Check the wording or read a closer crop.';
    let ok=false;
    if(!hasStill)hit=-1;
    if(ids.length===1){
      const i=ids[0],l=all[i];
      if(hasStill)desk.mark(i);else hit=i;
      const current=hasStill||(watching()&&fresh&&video.readyState>=2&&!different(session.last,sample()));
      ok=(!verify||exact.length===1)&&current&&l.confidence>=65;
      message=!current?'The screen has changed. Waiting for a stable frame.':ok?'Found “'+l.text+'”.':'Check this match visually. Verification needs a clear, complete line.';
    }
    redraw();mark.textContent=message;
    return {ok,text:message};
  }
  $('liveFind').onclick=async()=>{if(hasStill)await desk.readStill();if(dialog.open&&!$('liveMarks').hidden)find(target.value);};
  target.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('liveFind').click();}};
  function layout(){
    if(!hasStill&&(!watching()||!fresh||video.readyState<2||different(session.last,sample())))
      return {ok:false,text:'Wait for a stable reading before checking the layout.'};
    const canvas=hasStill?crop:mirror,all=visibleLines().filter(l=>l.confidence>=65&&l.box);
    if(!all.length)return {ok:false,text:'No clear labels. Read a closer crop or turn on Watch locally.'};
    const groups=new Map(),labels=[];
    for(const line of all){
      const {x0,y0,x1,y1}=line.box;
      const x=(x0+x1)/2/canvas.width,y=(y0+y1)/2/canvas.height;
      const region=(y<.33?'Upper':y<.67?'Middle':'Lower')+(x<.33?' left':x<.67?' centre':' right');
      if(!groups.has(region))groups.set(region,[]);
      groups.get(region).push(line.text.slice(0,75));
      if(/^(?:save|open|cancel|help|back|next|continue|close|settings|menu|edit|file|new|developer console|setup|test|run all|apex class)$/i.test(line.text.trim()))labels.push(line.text);
    }
    const hints=labels.length?'Possible controls · '+labels.slice(0,6).join(' / ')+'. Ask “Highlight '+labels[0]+'”.':'Only text positions are known.';
    const numeric=all.map(l=>l.text).filter(t=>/\d/.test(t));
    const total=numeric.length>=2&&numeric.length<=12&&numeric.every(t=>/^[-+]?\d+(?:\.\d+)?$/.test(t.trim()))?
        'Numeric lines · total '+numeric.reduce((n,t)=>n+Number(t),0)+'\n':'';
    return {ok:true,text:(hints+'\n'+total+[...groups].map(([key,rows])=>key+' · '+rows.slice(0,3).join(' / ')).join('\n')).slice(0,1200)};
  }
  function describe(diff){
    const all=visibleLines().map(l=>l.text);
    if(!all.length)return {ok:false,text:'Read a screenshot or start Watch locally on a shared window first.'};
    if(diff&&(hasStill||revision<2))return {ok:false,text:'Waiting for a second reading. Keep Watch locally on and change the shared window.'};
    const added=all.filter(t=>!previous.includes(t)),removed=previous.filter(t=>!all.includes(t));
    const text=diff?[added.length?'Appeared — '+added.join(' · '):'',removed.length?'Disappeared — '+removed.join(' · '):''].filter(Boolean).join('\n')||'No text changed.':all.join('\n');
    return {ok:true,text:text.slice(0,1600)};
  }
  function current(){
    if(hasStill)return true;
    try{return !!(watching()&&valid(session)&&fresh&&video.readyState>=2&&!different(session.last,sample()));}
    catch{return false;}
  }
  async function steady(guard){
    const job=session,until=performance.now()+15000;
    if(guard())prepareQuestion();
    while(guard()&&watching()&&job===session&&performance.now()<until&&!current())
      await new Promise(ok=>setTimeout(ok,130));
    return guard()&&job===session&&current();
  }
  window.CoreLiveSight=Object.freeze({share,still,watching,draw,find,describe,layout,visibleLines,
    forgetQuestion:metrics.forget,
    answerQuestion:intent=>current()?metrics.respond(intent,visibleLines(),hasStill?[]:priorValues):
      'The view changed. Ask again when it settles.',
    current,steady,prepareQuestion,begin,install,hasStill:()=>hasStill});
})();
