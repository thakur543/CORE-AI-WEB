// Local media tools. A selected file is decoded by the browser and never sent to search, chat or storage.
(() => {
  'use strict';
  const active=new Set();
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const kind=file=>/^image\/(?:png|jpeg|webp)$/i.test(file?.type)?'image':/^video\/(?:mp4|webm|ogg|quicktime)$/i.test(file?.type)?'video':'';
  function parse(raw,selected){
    const q=raw.normalize('NFKC').trim();
    if(!selected&&(!/\b(?:photos?|pictures?|images?|video|clips?|pic|photograph|mp4|jpeg|png|webm)\b/i.test(q)||
      !/\b(?:edit|crop|resize|rotate|flip|brighten|darken|trim|cut|mute|convert|add (?:a )?(?:title|text|caption|watermark)|make|turn|adjust|apply|change|black and white)\b/i.test(q)||
      /\b(?:html|css|javascript|python|apex|website|page|portfolio|function|script|gallery|write code|code for|create a video|how (?:can i|do i|to)|explain|tutorial|what is|don't|do not)\b/i.test(q)))return null;
    const video=selected?selected==='video':/\b(?:videos?|clip|mp4|webm)\b/i.test(q);
    const span=q.match(/\b(?:from|between|trim|cut)\s+(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?)?\s*(?:to|and|-)\s*(\d+(?:\.\d+)?)/i);
    const size=q.match(/\b(\d{2,4})\s*(?:x|×|by)\s*(\d{2,4})\b/i);
    const width=q.match(/(?:width(?: of)?|resize(?: (?:it|this|image|photo|the image))? to)\s*[:=]?\s*(\d{2,4})/i);
    const cap=q.match(/(?:caption|text|title|watermark)(?: (?:it|saying|that says|reading|with|is|as))*\s*[:=]?\s*["“]([^"”\n]{1,100})["”]/i)?.[1]||'';
    const rotation=q.match(/\b(?:rotate|turn)(?: it| the (?:photo|image|video)| by)*\s*(90|180|270)\b/i);
    const adjust=(name,fallback)=>{
      const m=q.match(new RegExp('(?:decrease|reduce|lower|increase|raise|set)?\\s*'+name+'(?: by| to| of)?\\s*([+-]?\\d{1,3})\\s*%','i'));
      return m?clamp(/ to /i.test(m[0])?Number(m[1]):100+(/lower|reduce|decrease/i.test(m[0])?-1:1)*Number(m[1]),0,200):fallback;
    };
    const fourK=/\b(?:4k|uhd)\b/i.test(q);
    const cutout=/\b(?:remove|replace) (?:this |the |my )?background\b/i.test(q);
    const unsupported=/\b(?:remove (?:the )?(?:people|objects?|watermark)|replace (?:the )?face|stabilize|generate|subtitles|transcribe|upscale|slow motion|animation|music|merge|join clips|face swap|retouch|green screen|speed up)\b/i.test(q);
    return {video,width:Number(size?.[1]||width?.[1]||(fourK?3840:0)),height:Number(size?.[2]||(fourK?2160:0)),
      cutout,backdrop:/dark blue|navy/i.test(q)?'Dark blue':video?'Black':'Transparent',threshold:32,
      ratio:/\bsquare\b|1:1/i.test(q)?'1:1':q.match(/\b(?:16:9|9:16|4:3|4:5|3:2)\b/i)?.[0]||'Original',
      rotate:rotation?Number(rotation[1])*(/left|counterclockwise|anti.clockwise/i.test(q)?-1:1):0,
      flip:/\b(?:mirror|flip horizontally|horizontal flip)\b/i.test(q),
      gray:/\b(?:gr[ea]yscale|black (?:and|&) white|monochrome)\b/i.test(q),
      brightness:adjust('brightness',/\b(?:brighten|brighter|improve (?:the )?lighting)\b/i.test(q)?118:/darken|darker/i.test(q)?82:100),
      contrast:adjust('contrast',100),saturation:adjust('saturation',100),caption:cap,unsupported,
      start:span?Number(span[1]):0,end:span?Number(span[2]):Number(q.match(/(?:first|trim to|duration of)\s*(\d+(?:\.\d+)?)\s*(?:s\b|seconds?)/i)?.[1]||0),
      mute:/\b(?:mute|muted|remove (?:the )?audio|without (?:sound|audio)|silent)\b/i.test(q)};
  }
  function layout(w,h,plan){
    if(!(w>0&&h>0))throw Error('No usable frames.');
    const swap=Math.abs(plan.rotate)%180===90;
    const rw=swap?h:w,rh=swap?w:h;
    const [a,b]=(plan.ratio||'Original').split(':').map(Number);
    const aspect=plan.width&&plan.height?plan.width/plan.height:a&&b?a/b:rw/rh;
    const cw=Math.min(rw,rh*aspect),ch=cw/aspect;
    const target=plan.width||cw;
    const max=plan.video?(target>1920||plan.height>1920?3840:1920):4096;
    const factor=Math.min(target/cw,max/cw,max/ch,Math.sqrt((plan.video?3840*2160:4096*4096)/(cw*ch)));
    const unit=plan.video?2:1;
    const pixels=x=>Math.max(unit,Math.round(x*factor/unit)*unit);
    return {w:pixels(cw),h:pixels(ch),sx:(w-(swap?ch:cw))/2,sy:(h-(swap?cw:ch))/2,sw:swap?ch:cw,sh:swap?cw:ch,swap};
  }
  function draw(canvas,source,plan){
    const g=layout(source.videoWidth||source.naturalWidth||source.width,source.videoHeight||source.naturalHeight||source.height,plan);
    if(canvas.width!==g.w||canvas.height!==g.h){canvas.width=g.w;canvas.height=g.h;}
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Canvas is unavailable.');
    ctx.clearRect(0,0,g.w,g.h);
    ctx.save();ctx.translate(g.w/2,g.h/2);
    if(plan.flip)ctx.scale(-1,1);
    ctx.rotate(plan.rotate*Math.PI/180);
    if(plan.brightness!==100||plan.contrast!==100||plan.saturation!==100||plan.gray)
      ctx.filter=`brightness(${plan.brightness}%) contrast(${plan.contrast}%) saturate(${plan.saturation}%) grayscale(${plan.gray?100:0}%)`;
    const dw=g.swap?g.h:g.w,dh=g.swap?g.w:g.h;
    ctx.imageSmoothingQuality=plan.video?'medium':'high';
    ctx.drawImage(source,g.sx,g.sy,g.sw,g.sh,-dw/2,-dh/2,dw,dh);
    ctx.restore();
    if(plan.cutout)removeBackdrop(ctx,g.w,g.h,plan);
    if(plan.caption){
      const size=Math.max(10,Math.round(Math.min(g.w,g.h)*.055));
      ctx.save();ctx.font='600 '+size+'px system-ui';ctx.fillStyle='white';ctx.shadowColor='black';ctx.shadowBlur=size*.22;
      ctx.textAlign='center';ctx.fillText(plan.caption,g.w/2,g.h-size*.9,g.w*.9);ctx.restore();
    }
    return g;
  }
  // A local colour key for uniform backgrounds. Compare against the top-left
  // patch. No inferred subject mask or semantic segmentation.
  function removeBackdrop(ctx,w,h,plan){
    const image=ctx.getImageData(0,0,w,h),d=image.data;
    const radius=Math.min(8,w,h),samples=radius*radius;
    let r=0,g=0,b=0;
    for(let y=0;y<radius;y++)for(let x=0;x<radius;x++){
      const i=(y*w+x)*4;r+=d[i];g+=d[i+1];b+=d[i+2];
    }
    r/=samples;g/=samples;b/=samples;
    const key=({'Dark blue':[9,29,56],White:[255,255,255],Black:[0,0,0]})[plan.backdrop];
    const tolerance=Math.max(1,Math.min(120,Number(plan.threshold)||32));
    for(let i=0;i<d.length;i+=4){
      const diff=Math.max(Math.abs(d[i]-r),Math.abs(d[i+1]-g),Math.abs(d[i+2]-b));
      if(diff>tolerance+10)continue;
      const keep=Math.max(0,(diff-tolerance)/10);
      if(!key)d[i+3]*=keep;
      else for(let k=0;k<3;k++)d[i+k]=Math.round(d[i+k]*keep+key[k]*(1-keep));
    }
    ctx.putImageData(image,0,0);
  }
  function open(el,plan,current,selectedFile){
    const make=(tag,text='')=>{const item=document.createElement(tag);item.textContent=text;return item;};
    const video=plan.video;
    let sampleStop=null,sampleClip=false;
    let disposed=false,src='',url='',ready=false,rec=null,stream=null,audio=null,processing=false,generation=0;
    const view=make('div');view.className='media-editor';
    const input=make('input');input.type='file';input.accept=video?'video/mp4,video/webm,video/quicktime,video/ogg':'image/png,image/jpeg,image/webp';
    const canvas=make('canvas');canvas.hidden=true;canvas.setAttribute('aria-label','Edited preview');
    const source=make(video?'video':'img');
    if(video){source.preload='auto';source.playsInline=true;source.muted=true;}
    const status=make('p','Choose one '+(video?'video clip':'PNG, JPEG or WebP photo')+' to preview your changes.');status.setAttribute('role','status');
    const fields=make('fieldset'),controls={};
    function field(title,key,type,value,choices){
      const label=make('label',title);
      const f=make(type==='select'?'select':'input');controls[key]=f;
      if(type==='select')for(const item of choices)f.add(new Option(item,item));
      else f.type=type;
      if(type==='checkbox')f.checked=Boolean(value);
      else f.value=value;
      label.append(f);fields.append(label);
      return f;
    }
    if(plan.art){
      field('Scene','scene','select',plan.art.scene,window.CoreArt.scenes);
      field('Palette','theme','select',plan.art.theme,['Day','Sunset','Violet','Blue','Night']);
    }
    field('Centre crop','ratio','select',plan.ratio,['Original','1:1','16:9','9:16','4:3','4:5','3:2']);
    field('Rotate clockwise','rotate','select',String((plan.rotate+360)%360),['0','90','180','270']);
    for(const k of ['width','height']){
      const f=field(k==='width'?'Width in pixels':'Height in pixels',k,'number',plan[k]||'');f.min=2;f.max=video?3840:4096;f.placeholder='Auto';
    }
    for(const k of ['brightness','contrast','saturation']){
      const f=field(k[0].toUpperCase()+k.slice(1)+' %',k,'number',plan[k]);f.min=0;f.max=200;
    }
    if(!plan.art){
      field('Remove solid background','cutout','checkbox',plan.cutout);
      field('Replace with','backdrop','select',plan.backdrop||(video?'Black':'Transparent'),video?['Black','White','Dark blue']:['Transparent','Black','White','Dark blue']);
      const threshold=field('Colour tolerance','threshold','number',plan.threshold||32);threshold.min=1;threshold.max=120;
      fields.append(make('p','Matches the top-left colour across the frame. Check edges and similar colours. 4K is an output size and can be slow on a phone.'));
    }
    field('Caption','caption','text',plan.caption).maxLength=100;
    field('Mirror','flip','checkbox',plan.flip);field('Black and white','gray','checkbox',plan.gray);
    if(video){
      field('Mute audio','mute','checkbox',plan.mute);
      for(const k of ['start','end']){
        const f=field((k==='start'?'Start':'End')+' in seconds',k,'number',plan[k]||'');f.min=0;f.step='0.01';f.placeholder=k==='start'?'0':'Full duration';
      }
    }
    const out=make('a','Download edited '+(video?'video':'photo'));out.className='quiet-button';out.hidden=true;
    const save=make('button',video?'Render WebM':'Prepare PNG');save.type='button';save.className='primary-button';save.disabled=true;
    const cancel=make('button','Cancel render');cancel.type='button';cancel.className='quiet-button';cancel.hidden=true;
    const sample=make('button',plan.art?'Rebuild scene':video?'Try a sample clip':'Try a sample image');sample.type='button';sample.className='quiet-button';
    const remove=make('button','Clear file');remove.type='button';remove.className='quiet-button';
    const actions=make('div');actions.className='answer-actions';actions.append(save,cancel,out,sample,remove);
    if(plan.art){
      const extra=make('details');
      extra.append(make('summary','Adjust scene and export settings'),fields,sample);
      view.append(make('h3','Motion studio'),canvas,status,actions,extra);
      remove.hidden=true;
    }else{
      view.append(make('h3',video?'Edit a video clip':plan.fromResult?'Edit image':'Edit a photo'));
      if(plan.fromResult){sample.hidden=remove.hidden=true;}
      else view.append(make('p','This runs in your browser. Your file stays on this device. '+(video?'WebM export runs in real time. Keep this tab open.':'Custom width and height centre-crop to fit.')),input);
      view.append(fields,canvas,status,actions);
    }
    if(plan.unsupported)view.append(make('p','Some requested effects are unavailable. Only the edits shown in these controls are included.'));
    el.classList.add('media-reply');el.replaceChildren(view);
    const valid=()=>!disposed&&current();
    const values=()=>{
      const p={video};
      for(const [key,f] of Object.entries(controls))p[key]=f.type==='checkbox'?f.checked:f.type==='number'||key==='rotate'?Number(f.value):f.value;
      if(p.height&&!p.width){const target=layout(source.videoWidth||source.naturalWidth,source.videoHeight||source.naturalHeight,p);p.width=Math.round(p.height*target.w/target.h);}
      if(video&&!p.end)p.end=Number.isFinite(source.duration)?source.duration:0;
      return p;
    };
    function revoke(){if(url)URL.revokeObjectURL(url);url='';out.removeAttribute('href');out.hidden=true;}
    function finish(){
      processing=false;source.pause?.();rec=null;
      stream?.getTracks().forEach(t=>t.stop());stream=null;
      fields.disabled=false;input.disabled=false;cancel.hidden=true;save.disabled=!ready;
    }
    function abort(){
      generation++;
      if(rec&&rec.state!=='inactive')rec.stop();
      finish();
    }
    function clear(){
      sampleStop?.();sampleStop=null;sampleClip=false;sample.disabled=false;ready=false;abort();revoke();
      if(src)URL.revokeObjectURL(src);
      src='';source.removeAttribute('src');source.load?.();input.value='';canvas.hidden=true;canvas.width=canvas.height=1;
      status.textContent='File cleared. Choose another file to start again.';
    }
    function dispose(){disposed=true;clear();audio?.ctx.close().catch(()=>{});active.delete(dispose);}
    active.add(dispose);
    remove.onclick=clear;
    cancel.onclick=()=>{abort();status.textContent='Render stopped.';};
    function preview(){
      if(!valid()||!ready||processing)return;
      revoke();
      try{
        const p=values();
        if(!fields.querySelectorAll('input:invalid').length&&(!video||Number.isFinite(p.end)&&p.start<p.end&&p.end<=source.duration+.005)){
          if(video&&Math.abs(source.currentTime-p.start)>.02){source.currentTime=p.start;return;}
          const g=draw(canvas,source,p);canvas.hidden=false;save.disabled=false;
          status.textContent=g.w+' × '+g.h+' px'+(video?' · '+(p.end-p.start).toFixed(2)+' s · '+(p.mute?'Muted':'Keep audio'):' · PNG');
        }else{save.disabled=true;status.textContent='Check the dimensions, settings and time range'+(video?(Number.isFinite(source.duration)?' (duration '+source.duration.toFixed(2)+' s)':' (enter an explicit end time in seconds)'):'')+'.';}
      }catch{status.textContent='Preview failed. Check the file and try an ordinary RGB image or a supported video.';save.disabled=true;}
    }
    fields.oninput=event=>{if(event.target===controls.ratio)controls.height.value='';preview();};
    if(plan.art){
      controls.scene.onchange=controls.theme.onchange=()=>{
        status.textContent='Select Rebuild scene to apply the new art direction.';
        save.disabled=true;revoke();
      };
    }
    if(video)source.onseeked=preview;
    source[video?'onloadeddata':'onload']=()=>{
      if(!valid()||!src)return;
      // The OS may deliver a shorter sample on busy devices. Never change the
      // end selected for an imported file.
      if(sampleClip&&Number.isFinite(source.duration)&&source.duration>0&&Number(controls.end.value)>source.duration)
        controls.end.value=String(Math.floor(source.duration*100)/100);
      ready=true;preview();
    };
    source.onerror=()=>{if(src&&valid()){ready=false;abort();status.textContent='The browser could not decode this file. Choose a different format.';}};
    function load(file){
      if(!file)return;
      clear();
      if(kind(file)!==(video?'video':'image')){status.textContent='Choose a supported '+(video?'video':'photo')+' file.';return;}
      status.textContent='Reading locally…';src=URL.createObjectURL(file);source.src=src;
    }
    input.onchange=()=>load(input.files[0]);
    sample.onclick=()=>{
      clear();
      const id=generation;
      const card=make('canvas');card.width=960;card.height=540;
      const c=card.getContext('2d');
      function paint(t){
        if(plan.art)return window.CoreArt.paint(c,{...plan.art,scene:controls.scene.value,theme:controls.theme.value},t);
        const fill=c.createLinearGradient(0,20,960,540);
        fill.addColorStop(0,'#08152f');fill.addColorStop(.6,'#594da7');fill.addColorStop(1,'#a64269');
        c.fillStyle=fill;c.fillRect(0,0,960,540);
        for(let i=1;i<=14;i++){
          c.beginPath();c.ellipse(480,270,110+17*i,47+5*i,Math.PI*i/14+t*0.75,0,Math.PI*2);
          c.strokeStyle='hsla('+(172+i*10)+',85%,80%,0.8)';c.lineWidth=2;c.stroke();
        }
        c.fillStyle='#fff';c.font='bold 22px system-ui';c.fillText('CORE  /  SAMPLE',34,46);
        c.font='17px system-ui';c.fillText(video?t.toFixed(1)+' s':'960 × 540',34,509);
      }
      paint(0);
      function use(blob){
        if(!valid()||generation!==id)return;
        if(!blob?.size){status.textContent='The sample could not be created.';return;}
        load(blob);sampleClip=video;
      }
      if(!video){card.toBlob(use,'image/png');return;}
      if(!window.MediaRecorder||!card.captureStream||!MediaRecorder.isTypeSupported('video/webm')){
        status.textContent='This browser cannot create a WebM recording.';return;
      }
      const capture=card.captureStream(24),data=[];
      let recorder;
      try{recorder=new MediaRecorder(capture,{mimeType:'video/webm'});}
      catch{capture.getTracks().forEach(t=>t.stop());status.textContent='WebM recording unavailable.';return;}
      sample.disabled=true;
      const start=performance.now();
      const timer=setInterval(()=>paint((performance.now()-start)/1000),42);
      const stop=()=>{
        clearInterval(timer);clearTimeout(end);
        if(recorder.state!=='inactive')recorder.stop();
        capture.getTracks().forEach(t=>t.stop());
      };
      const duration=plan.art?.duration||4;const end=setTimeout(stop,duration*1000+150);sampleStop=stop;
      recorder.ondataavailable=e=>data.push(e.data);
      recorder.onstop=()=>{if(id===generation){sampleStop=null;controls.start.value='0';controls.end.value=plan.art?String(duration):'3';use(new Blob(data,{type:'video/webm'}));}};
      status.textContent=plan.art?'Creating a '+duration+' second silent scene…':'Preparing a four-second silent sample…';
      recorder.start();
    };
    if(selectedFile)load(selectedFile);else if(plan.art)sample.onclick();
    function publish(blob,id){
      if(!valid()||generation!==id)return;
      finish();
      if(!blob?.size){status.textContent='No output was produced. Try a smaller size or a different browser.';return;}
      revoke();url=URL.createObjectURL(blob);out.href=url;out.download=video?'CORE-edit.webm':'CORE-edit.png';out.hidden=false;
      status.textContent='Ready · '+canvas.width+' × '+canvas.height+' px · '+Math.ceil(blob.size/1024)+' KB. Download before closing this thread.';
    }
    save.onclick=async()=>{
      if(!valid()||!ready||processing)return;
      const id=++generation,p=values();
      processing=true;revoke();fields.disabled=true;save.disabled=true;input.disabled=true;cancel.hidden=false;
      const fail=text=>{if(valid()&&id===generation){abort();status.textContent=text;}};
      try{
        if(!video){canvas.toBlob(b=>publish(b,id),'image/png');return;}
        if(!window.MediaRecorder||!canvas.captureStream||!MediaRecorder.isTypeSupported('video/webm'))return fail('WebM recording is unavailable. Try a current desktop version of Chrome.');
        if(!p.mute){
          if(!window.AudioContext)return fail('Audio export unavailable. Select Mute audio for a silent clip.');
          if(!audio){
            const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination();
            ctx.createMediaElementSource(source).connect(dest);audio={ctx,dest};
          }
          await audio.ctx.resume();
          if(!valid()||generation!==id)return;
        }
        source.muted=p.mute;
        if(Math.abs(source.currentTime-p.start)>.01){
          source.currentTime=p.start;
          if(source.seeking)await new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('Seek failed')),7000);
            source.addEventListener('seeked',()=>{clearTimeout(timer);resolve();},{once:true});
          });
        }
        if(!valid()||id!==generation)return;
        stream=canvas.captureStream(30);
        if(!p.mute)stream.addTrack(audio.dest.stream.getAudioTracks()[0].clone());
        const chunks=[];
        rec=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:canvas.width*canvas.height>2073600?18000000:4500000});
        rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
        rec.onerror=()=>fail('The browser could not record this clip.');
        rec.onstop=()=>publish(new Blob(chunks,{type:'video/webm'}),id);
        // Attach the track before painting the first frame. A slow 4K render
        // can otherwise reach the clip end before a single frame is captured.
        let started=false;
        rec.onstart=()=>{started=true;};
        rec.start(1000);
        draw(canvas,source,p);
        stream.getVideoTracks()[0]?.requestFrame?.();
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(!valid()||id!==generation||!rec)return;
        await source.play();
        const flushUntilReady=deadline=>{
          if(!valid()||id!==generation||!rec||rec.state!=='recording')return;
          if(started||performance.now()>=deadline){rec.stop();return;}
          status.textContent='Finishing video…';
          setTimeout(()=>flushUntilReady(deadline),60);
        };
        const frame=()=>{
          if(!valid()||id!==generation||!rec)return;
          try{
            draw(canvas,source,p);
            if(source.ended||source.currentTime>=p.end){source.pause();flushUntilReady(performance.now()+7000);return;}
            if(document.hidden)return fail('Rendering paused when the tab was hidden. Keep the tab visible and retry.');
            status.textContent='Rendering · '+Math.max(0,Math.floor(100*(source.currentTime-p.start)/(p.end-p.start)))+'%';
            requestAnimationFrame(frame);
          }catch{fail('A frame could not be processed. Try a shorter clip.');}
        };
        frame();
      }catch{fail('The browser could not export this media. For a video, try a short clip with Mute audio enabled.');}
    };
    return dispose;
  }
  function reset(){for(const dispose of [...active])dispose();}
  window.CoreMedia=Object.freeze({parse,kind,layout,draw,open,reset});
})();
