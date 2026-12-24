const $ = id => document.getElementById(id);
const status = text => { $('status').textContent = text; };
const canvas = $('frame');
const manifest = await fetch('./model-manifest.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Model manifest unavailable');return r.json()});
let worker=null, ready=false, busy=false, eligible=false, epoch=0, capture=null;

async function preflight() {
  try {
    const runtime=await import('./vendor/transformers.web.js');
    const h=await import('./vendor/noble/sha2.js'), utils=await import('./vendor/noble/utils.js');
    if(typeof runtime.Qwen3_5ForConditionalGeneration!=='function'||typeof runtime.AutoProcessor!=='function'||utils.bytesToHex(h.sha256(new TextEncoder().encode('abc')))!=='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')throw Error('Pinned runtime import failed.');
    document.body.dataset.runtime='ready';
    if (!isSecureContext || !navigator.gpu) throw Error('WebGPU is unavailable; no model download started.');
    const adapter = await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
    if (!adapter) throw Error('No WebGPU adapter; no model download started.');
    const info = adapter.info || {};
    if (adapter.isFallbackAdapter || info.isFallbackAdapter || /swiftshader|llvmpipe|software|basic render|warp/i.test([info.vendor,info.architecture,info.device,info.description].filter(Boolean).join(' '))) throw Error('Software/fallback adapter is not a practical 4B inference device; no model download started.');
    if (!adapter.features.has('shader-f16')) throw Error('GPU lacks shader-f16 needed by the vision encoder; no model download started.');
    if (adapter.limits.maxBufferSize < 536870912 || adapter.limits.maxStorageBufferBindingSize < 268435456) throw Error('GPU buffer limits are too low for this conservative 4B configuration; no model download started.');
    if (navigator.deviceMemory && navigator.deviceMemory < 8) throw Error('Browser reports less than 8 GB device memory; no model download started.');
    if (!navigator.storage?.getDirectory || !navigator.storage?.estimate) throw Error('Local browser storage is unavailable.');
    const root=await navigator.storage.getDirectory(), dir=await root.getDirectoryHandle('core-live-qwen-'+manifest.revision,{create:true});
    let existing=0;
    for(const entry of manifest.files){
      try {const file=await (await dir.getFileHandle(entry.path.replaceAll('/','__'))).getFile(); if(file.size===entry.bytes) existing+=entry.bytes;}catch(_){}
    }
    const estimate=await navigator.storage.estimate();
    const free=(estimate.quota??0)-(estimate.usage??0);
    if(free<manifest.total_bytes-existing+536870912) throw Error('Not enough browser storage for verified model files and safety margin.');
    eligible=true; $('prepare').disabled=false;
    status('Hardware/storage preflight passed; GPU memory and inference still need testing. Model download begins only on your click.');
    document.body.dataset.preflight='eligible';
  }catch(err){
    eligible=false; $('prepare').disabled=true; status(err.message ?? String(err));
    document.body.dataset.preflight='blocked';
  }
}
function refreshAsk(){ $('ask').disabled=!(ready&&!busy&&canvas.width&&canvas.height&&$('task').value.trim()); }
function clearFrame(){canvas.width=canvas.height=0;canvas.hidden=true; $('answer').textContent='';refreshAsk();}
function stop(){
  epoch++; if(worker){worker.terminate();worker=null;} if(capture){capture.getTracks().forEach(t=>t.stop());capture=null;}
  ready=busy=false; clearFrame(); $('session').hidden=true; $('prepare').disabled=!eligible; $('stop').disabled=true;
  $('task').value=''; status('Stopped. Frame, task and running model cleared. Verified model files remain in browser storage.');
}
$('prepare').addEventListener('click',()=>{
  if(!eligible||worker)return;
  const token=++epoch; $('prepare').disabled=true; $('stop').disabled=false; status('Preparing verified model files…');
  worker=new Worker('./worker.js',{type:'module'});
  worker.onmessage=event=>{
    if(token!==epoch)return;
    const m=event.data;
    if(m.type==='progress')status(m.message);
    if(m.type==='ready'){ready=true; $('session').hidden=false; status('Local Qwen model ready. Choose one frame and ask.');refreshAsk();}
    if(m.type==='answer'){busy=false;$('answer').textContent=m.text;status('Local inference completed. No OS action executed.');refreshAsk();}
    if(m.type==='error'){worker?.terminate();worker=null;ready=busy=false;clearFrame();$('session').hidden=true;$('prepare').disabled=!eligible;$('stop').disabled=true;status('Local model unavailable: '+m.message);}
  };
  worker.onerror=event=>{if(token===epoch){worker?.terminate();worker=null;ready=busy=false;clearFrame();$('session').hidden=true;$('prepare').disabled=!eligible;$('stop').disabled=true;status('Local runtime failed: '+(event.message||'unknown worker error'));}};
  worker.postMessage({type:'prepare'});
});
$('stop').addEventListener('click',stop);
window.addEventListener('pagehide',stop);
function draw(source,width,height){
  const scale=Math.min(1,448/Math.max(width,height));
  canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);
  canvas.hidden=false; $('answer').textContent='';refreshAsk();
}
$('fixture').addEventListener('click',()=>{if(!ready||busy)return;canvas.width=canvas.height=224;const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,224,224);c.fillStyle='#0044ff';c.fillRect(40,40,144,144);canvas.hidden=false;$('task').value='What color is the square? Answer in one word.';refreshAsk();});
$('file').addEventListener('change',async()=>{
  const file=$('file').files?.[0]; if(!ready||busy||!file||file.size>10*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))return;
  const token=epoch; try {const image=await createImageBitmap(file);if(token===epoch&&ready)draw(image,image.width,image.height);image.close();}catch(_){status('Invalid local image.');}
  $('file').value='';
});
$('capture').addEventListener('click',async()=>{
  if(!ready||busy||capture)return; const token=epoch; let stream;
  try{if(!navigator.mediaDevices?.getDisplayMedia)throw Error('Screen capture unsupported; choose screenshot instead.');
    stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
    if(token!==epoch||!ready)return;
    capture=stream; const video=document.createElement('video');video.muted=true;video.srcObject=stream;
    await video.play(); if(token!==epoch||!ready)return;
    if(!video.videoWidth||!video.videoHeight)throw Error('No display frame available.');
    draw(video,video.videoWidth,video.videoHeight); status('One still captured; screen sharing ended. No upload.');
  }catch(err){if(token===epoch)status(err.message||'Capture cancelled.');}finally{stream?.getTracks().forEach(t=>t.stop());if(capture===stream)capture=null;}
});
$('task').addEventListener('input',refreshAsk);
$('ask').addEventListener('click',()=>{
  if(!ready||busy||!worker||!canvas.width||!canvas.height)return;
  const task=$('task').value.trim(); if(!task||task.length>500)return;
  const rgb=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  const bytes=new Uint8Array(canvas.width*canvas.height*3);for(let i=0,j=0;i<rgb.length;i+=4){bytes[j++]=rgb[i];bytes[j++]=rgb[i+1];bytes[j++]=rgb[i+2];}
  busy=true;refreshAsk();$('answer').textContent='';status('Qwen is analyzing the selected local frame…');
  worker.postMessage({type:'infer',task,width:canvas.width,height:canvas.height,bytes},[bytes.buffer]);
});
await preflight();
