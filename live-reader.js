// Only these fixed, verified public assets can be downloaded. Crop pixels are
// delivered to an isolated local worker after initialization. No task or image cache.
(() => {
  'use strict';
  const pack=[
    {
        "url": "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js",
        "bytes": 123724,
        "hash": "aca1229639fc9907d86f96e825955a2b7c5716d17f3bc3acd71f9c7ab66181fc"
    },
    {
        "url": "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js",
        "bytes": 3938277,
        "hash": "8f04aa0cc81e7bde33f80e92fa01a7a665f0b4884d098acf5de9c7104a11dfaa"
    },
    {
        "url": "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz",
        "bytes": 2952873,
        "hash": "45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91"
    }
];
  const fastCore={
    url:'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js',
    bytes:3938657,
    hash:'ce20eda9533cbed1e6c2b4276fbae1e0adc61b6754b5513084be601787b457cf'
  };
  // A tiny no-argument WebAssembly function executes i8x16.splat then drop.
  // Validate its encoding only. No platform sniffing or external feature probe.
  const simd=(()=>{
    try{return WebAssembly.validate(Uint8Array.of(
      0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,9,1,7,0,65,0,253,15,26,11
    ));}catch{return false;}
  })();
  const [workerFile,portableCore,languageFile]=pack;
  const storeName='core-live-ocr:'+new URL('./',location.href).href+':1';
  const supported=()=>!!(window.caches&&window.Worker&&window.WebAssembly&&crypto.subtle&&isSecureContext);
  async function checked(response,spec) {
    if(!response?.ok||!response.body)throw Error('Download unavailable');
    const view=new Uint8Array(spec.bytes), reader=response.body.getReader();
    let i=0;
    try{
      while(true){
        const {done,value}=await reader.read();
        if(done) break;
        if(value.length+i>view.length){await reader.cancel();throw Error('Size mismatch');}
        view.set(value,i);i+=value.length;
      }
    }finally{reader.releaseLock();}
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',view)),v=>v.toString(16).padStart(2,'0')).join('');
    if(i!==view.length||digest!==spec.hash)throw Error('Integrity check failed');
    return view;
  }
  // Preserve existing installations. Looking up a pack or opening the worker
  // must never trigger a download. Both versions share the worker and language.
  async function installedCore(cache){
    const keys=new Set((await cache.keys()).map(r=>r.url));
    if(!keys.has(workerFile.url)||!keys.has(languageFile.url))return null;
    if(simd&&keys.has(fastCore.url))return fastCore;
    return keys.has(portableCore.url)?portableCore:null;
  }
  async function availability(){
    if(!supported())return {ready:false,upgrade:false};
    try{
      const core=await installedCore(await caches.open(storeName));
      return {ready:!!core,upgrade:simd&&core===portableCore};
    }catch{return {ready:false,upgrade:false};}
  }
  const ready=async()=>(await availability()).ready;
  async function install(signal,upgrade=false){
    if(!supported())throw Error('Local text reading unavailable');
    signal.throwIfAborted();
    const cache=await caches.open(storeName);
    if(upgrade){
      if(!simd||await installedCore(cache)!==portableCore)throw Error('Reader changed');
      // Keep the old installation usable if the extra download fails.
      for(const spec of [workerFile,languageFile]){
        signal.throwIfAborted();
        await checked(await cache.match(spec.url),spec);
      }
    }
    const files=upgrade?[fastCore]:[workerFile,simd?fastCore:portableCore,languageFile];
    for(const spec of files){
      signal.throwIfAborted();
      const res=await fetch(spec.url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal});
      const bytes=await checked(res,spec);
      signal.throwIfAborted();
      await cache.put(spec.url,new Response(bytes));
    }
  }
  const remove=()=>caches.delete(storeName);
  // Tesseract can assign high confidence to a misread digit at small type
  // sizes. Recheck the same immutable pixels twice before exposing a number.
  const smallNumber=line=>{
    const {y0,y1}=line.box;
    return y1-y0<=18&&/\d/.test(line.text)&&/^[\p{L} .'-]{0,50}\s*[:=]?\s*[$€£₹]?\s*-?\d[\d.,]*(?:\s*[%\p{L}]+)?$/u.test(line.text);
  };
  async function refine(canvas,lines,read,signal){
    const small=lines.filter(smallNumber);
    if(!small.length)return lines;
    const regions=small.slice(0,12).map(line=>{
      const {x0,x1,y0,y1}=line.box;
      const x=Math.max(0,x0-8),y=Math.max(0,y0-5);
      return {line,x,y,w:Math.min(x1+8,canvas.width)-x,h:Math.min(y1+5,canvas.height)-y};
    }).filter(r=>r.w>0&&r.w<=640&&r.h>0);
    const votes=new Map();
    const source=canvas.getContext('2d');
    for(const r of regions){
      const {data}=source.getImageData(r.x,r.y,r.w,1);
      let sum=0;
      for(let i=0;i<data.length;i+=4)sum+=data[i]+2*data[i+1]+data[i+2];
      r.dark=sum/data.length<128;
    }
    // One sheet per scale, with fixed gaps and exact box membership. A
    // second OCR pass may never borrow a number from the row above or below.
    if(regions.length)for(const scale of [2,3]){
      signal.throwIfAborted();
      const sheet=document.createElement('canvas');
      const gap=14;
      sheet.width=Math.max(...regions.map(r=>r.w))*scale+2*gap;
      sheet.height=regions.reduce((n,r)=>n+r.h*scale+gap,gap);
      try{
        const ctx=sheet.getContext('2d');
        ctx.fillStyle='white';ctx.fillRect(0,0,sheet.width,sheet.height);
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        let top=gap;
        for(const r of regions){
          r.top=top;r.bottom=top+r.h*scale;
          ctx.filter=r.dark?'invert(1)':'none';
          ctx.drawImage(canvas,r.x,r.y,r.w,r.h,gap,top,r.w*scale,r.h*scale);
          top=r.bottom+gap;
        }
        const checks=await read(sheet);
        signal.throwIfAborted();
        for(const r of regions){
          const hits=checks.filter(l=>l.box.y0<r.bottom&&l.box.y1>r.top);
          if(hits.length!==1)continue;
          const hit=hits[0];
          if(hit.box.y0<r.top||hit.box.y1>r.bottom||!(hit.confidence>=70))continue;
          if(!votes.has(r.line))votes.set(r.line,[]);
          votes.get(r.line).push(hit);
        }
      }finally{sheet.width=sheet.height=0;}
    }
    const normalize=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ');
    const shape=s=>normalize(s).replace(/\d/g,'#');
    return lines.map(line=>{
      if(!small.includes(line))return line;
      const [a,b]=votes.get(line)||[];
      if(a&&b&&normalize(a.text)===normalize(b.text)&&shape(a.text)===shape(line.text)){
        return {...line,text:normalize(a.text),confidence:Math.min(a.confidence,b.confidence)};
      }
      return {...line,text:line.text.replace(/\d+/g,'?')+' (enlarge to check)',confidence:0,uncertainNumber:true};
    });
  }
  async function open(signal){
    const cache=await caches.open(storeName);
    const active=await installedCore(cache);
    if(!active)throw Error('Install the local reader first');
    const [runtime,core,language]=await Promise.all(
      [workerFile,active,languageFile].map(async s=>checked(await cache.match(s.url),s))
    );
    signal.throwIfAborted();
    const src=URL.createObjectURL(new Blob([core,'\n;self.fetch=()=>Promise.reject(Error("Network disabled"));self.importScripts=()=>{throw Error("External loads disabled")};\n',runtime],{type:'text/javascript'}));
    let worker,timer;
    let closed=false;
    function close(){
      closed=true; worker?.terminate();clearTimeout(timer);URL.revokeObjectURL(src);
      signal.removeEventListener('abort',close);
    }
    signal.addEventListener('abort',close,{once:true});
    try{
      worker=new Worker(src);
      let serial=0;
      const call=(action,payload)=>new Promise((resolve,reject)=>{
        signal.throwIfAborted();
        const jobId='core-'+(++serial);
        function done(error,data) {
          clearTimeout(timer);signal.removeEventListener('abort',cancel);
          worker.onmessage=worker.onerror=worker.onmessageerror=null;
          if(error)reject(error);else resolve(data);
        }
        const cancel=()=>done(new DOMException('Stopped','AbortError'));
        signal.addEventListener('abort',cancel,{once:true});
        timer=setTimeout(()=>done(Error('Text reader timed out')),30000);
        worker.onerror=worker.onmessageerror=()=>done(Error('Local worker unavailable'));
        worker.onmessage=({data:m})=>{
          if(m.jobId!==jobId||m.status==='progress')return;
          done(m.status==='resolve'?null:Error('Text reader could not process the crop'),m.data);
        };
        worker.postMessage({workerId:'local',jobId,action,payload});
      });
      await call('load',{options:{lstmOnly:true}});
      await call('loadLanguage',{langs:[{code:'eng',data:language}],options:{lstmOnly:true,cacheMethod:'none'}});
      await call('initialize',{langs:'eng',oem:1,config:{}});
      await call('setParameters',{params:{tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'}});
      // A watch session serializes frames through this worker. Closing it also
      // drops the in-memory language state and recognition buffers.
      async function read(canvas){
        if(closed)throw Error('Reader closed');
        const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if(!image)throw Error('No image');
        const data=await call('recognize',{image:new Uint8Array(await image.arrayBuffer()),options:{},output:{blocks:true,text:true}});
        return (data.blocks||[]).flatMap(b=>b.paragraphs||[]).flatMap(p=>p.lines||[])
          .filter(l=>l.bbox&&l.text?.trim()).slice(0,65).map(l=>({text:l.text.trim().slice(0,320),confidence:l.confidence,box:l.bbox}));
      }
      async function recognize(canvas){
        const lines=await read(canvas);
        signal.throwIfAborted();
        return refine(canvas,lines,read,signal);
      }
      return {recognize,close};
    }catch(error){close();throw error;}
  }
  async function recognize(canvas,signal){
    const worker=await open(signal);
    try{return await worker.recognize(canvas);}finally{worker.close();}
  }
  window.CoreReader=Object.freeze({ready,install,remove,recognize,supported,open,availability});
})();
