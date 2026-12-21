// Direct chat images. Only an explicit, tab-local opt-in can contact the user's renderer.
(() => {
  'use strict';
  const jobs=new Set(),pending=new Set();
  const setting=document.querySelector('#imageLocal');
  const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
  const button=(text,fn)=>{const b=make('button',text,'quiet-button');b.type='button';b.onclick=fn;return b;};
  let recent=null,useService=false,pair='',session=0;
  const cloud=document.querySelector('#imageGoogle'),code=document.querySelector('#imagePair'),notice=document.querySelector('#imageNote');
  const forget=()=>{recent=null;};
  function reset(){forget();for(const dispose of [...jobs])dispose();}
  function change(next,token=''){
    for(const request of pending)request.abort();
    session++;useService=next;pair=token;
    if(cloud){
      cloud.textContent=token?'Enabled':'Disabled';
      cloud.setAttribute('aria-pressed',String(!!token));
      code.value='';code.disabled=!!token;
      notice.textContent=token?'Enabled for this tab. Pairing is checked on the first image.':'';
    }
    if(setting){
      setting.textContent=next&&!token?'Enabled':'Disabled';
      setting.setAttribute('aria-pressed',String(next&&!token));
    }
    if(!next)for(const request of pending)request.abort();
    forget();
  }
  if(setting)setting.onclick=()=>change(!useService||!!pair);
  if(cloud)cloud.onclick=()=>{
    if(pair){change(false);return;}
    const token=code.value.trim();
    if(!/^pic_[A-Za-z0-9_-]{24}$/.test(token)){
      notice.textContent='Use the pic_ pairing code shown by your CORE AI launcher.';
      code.focus();return;
    }
    change(true,token);
  };
  window.addEventListener('coreprofile',e=>{if(e.detail.reset){change(false);reset();}});
  window.addEventListener('pagehide',()=>{change(false);});
  function parse(q,intent){
    const prior=recent;
    forget();
    return window.CoreArt.parse(q,intent,prior);
  }
  function label(a){
    const sky=a.theme==='Night'?' at night':a.theme==='Sunset'?' at sunset':'';
    if(a.scene==='Street'){
      const density=a.density==='busy'?'Busy':a.density==='quiet'?'Quiet':'City';
      return density+' street'+sky+(a.rain?' in the rain':'');
    }
    return ({City:'City skyline',Mountains:'Mountain lake',Ocean:'Ocean horizon',Forest:'Forest',Desert:'Desert dunes',Orbit:'Planet and orbits',Gold:'Gold rings',Abstract:'Geometric study'})[a.scene]+(['Gold','Orbit','Abstract'].includes(a.scene)?'':sky);
  }
  function canvas(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  function illustrate(plan){
    const c=canvas(1920,1080),g=c.getContext('2d');
    if(!g)throw Error('No drawing surface');
    g.scale(2,2);window.CoreArt.paint(g,plan.art,0);return c;
  }
  function png(source,plan){
    const result=canvas(1,1),p={...plan};
    if(p.height&&!p.width){
      const shape=window.CoreMedia.layout(source.width,source.height,p);
      p.width=Math.round(p.height*shape.w/shape.h);
    }
    const size=window.CoreMedia.draw(result,source,p);
    return new Promise((resolve,reject)=>{
      result.toBlob(blob=>{
        result.width=result.height=1;
        if(blob?.size)resolve({blob,width:size.w,height:size.h});else reject(Error('PNG encoding unavailable'));
      },'image/png');
    });
  }
  // Use only a fixed loopback service, never an endpoint taken from chat or the network.
  function brief(plan){
    const prompt=plan.art.prompt;
    const note=plan.art.realistic?'\nPhotographic rendering with natural textures, realistic depth, coherent light and physically plausible shadows.':'';
    return prompt+note+(prompt.includes('\nRevision: ')?'\nUse the latest revision for any changed details. Preserve the other instructions.':'');
  }
  async function requestImage(plan,signal,request=fetch,token=''){
    const q=brief(plan);
    if(!q||window.LessonEngine.secret.test(q))throw Error('Private brief');
    const fraction=plan.ratio==='Original'?16/9:plan.ratio.split(':').map(Number).reduce((a,b)=>a/b);
    const aspect=plan.width&&plan.height?plan.width/plan.height:fraction;
    const dim=v=>Math.max(384,Math.min(896,Math.round(v/64)*64));
    const near=[1,3/4,4/3,4/5,5/4,16/9,9/16,3/2,2/3].map(x=>Math.abs(Math.log(x/aspect)));
    const ratio=['1:1','3:4','4:3','4:5','5:4','16:9','9:16','3:2','2:3'][near.indexOf(Math.min(...near))];
    const address=token?'http://127.0.0.1:39326/images/generate':'http://127.0.0.1:7860/sdapi/v1/txt2img';
    const res=await request(address,{
      method:'POST',signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(token?{prompt:q,ratio,token}:{prompt:q,width:dim(640*Math.sqrt(aspect)),height:dim(640/Math.sqrt(aspect)),steps:22,
        seed:-1,batch_size:1,n_iter:1,send_images:true,save_images:false,do_not_save_samples:true,do_not_save_grid:true})
    });
    if(!res.ok||Number(res.headers.get('content-length'))>24000000)throw Error('No local response');
    const raw=(await res.json()).images?.[0];
    if(typeof raw!=='string'||raw.length>22000000)throw Error('Bad image response');
    const data=atob(raw.replace(/^data:image\/(?:png|jpeg|webp);base64,/,'')); 
    if(!data.startsWith('\x89PNG\r\n\x1a\n')&&!data.startsWith('\xff\xd8\xff')&&!(data.startsWith('RIFF')&&data.slice(8,12)==='WEBP'))throw Error('Unsupported image response');
    return new Blob([Uint8Array.from(data,ch=>ch.charCodeAt(0))]);
  }
  async function image(plan,controller,allow){
    let source,service=false,failed=false;
    const google=allow&&!!pair;
    if(allow&&useService){
      pending.add(controller);
      const timer=setTimeout(()=>controller.abort(),90000);
      try{
        const file=await requestImage(plan,controller.signal,fetch,pair);
        source=await createImageBitmap(file);
        if(source.width>4096||source.height>4096){source.close();source=null;throw Error('Oversized image');}
        service=true;
      }catch{failed=true;}
      finally{clearTimeout(timer);pending.delete(controller);}
    }
    if(!source){
      if(controller.signal.aborted)return {failed,google};
      if(plan.art.scene==='Custom'||google)return {failed,google};
      source=illustrate(plan);
    }
    try{return {...await png(source,service?{...plan,caption:''}:plan),service,failed,google};}
    finally{if(service)source.close();else source.width=source.height=1;}
  }
  async function open(el,first,current,allow=true,restoring=false){
    let drawing=null;
    let plan=first,objectURL='',request=null,editor=null,disposed=false,blob=null;
    const created=session;
    const valid=()=>!disposed&&current();
    const box=make('figure','','image-result'),pic=make('img'),bar=make('figcaption'),name=make('strong'),info=make('small');
    const state=make('p'),meta=make('div'),actions=make('div','','image-actions'),panel=make('div');
    const download=make('a','Download PNG','quiet-button');
    const revise=button('Edit',()=>{
      if(!valid()||!blob)return;
      if(editor){closeEditor();return;}
      const settings=window.CoreMedia.parse('Edit image','image');
      editor=window.CoreMedia.open(panel,{...settings,fromResult:true},valid,blob);
      revise.textContent='Close editor';revise.setAttribute('aria-expanded','true');
      panel.scrollIntoView?.({block:'nearest'});
    });
    const again=button('New version',async()=>{
      if(!valid()||request)return;
      if(created!==session){state.textContent='Image settings changed. Send a new prompt to use them.';return;}
      const next=window.CoreArt.vary(plan);
      await render(next);
    });
    const stop=button('Cancel',()=>{if(request){const job=request;request=null;job.abort();state.textContent='Image generation cancelled.';el.dataset.spoken=state.textContent;setBusy(false);}});
    function setBusy(active){
      stop.hidden=!active||!useService;again.disabled=active;
      actions.hidden=!blob&&!active;download.hidden=revise.hidden=again.hidden=!blob;
      bar.hidden=!blob&&!active;
    }
    function closeEditor(){
      editor?.();editor=null;panel.replaceChildren();revise.textContent='Edit';revise.setAttribute('aria-expanded','false');
    }
    function dispose(){
      disposed=true;request?.abort();request=null;closeEditor();
      if(objectURL)URL.revokeObjectURL(objectURL);
      pic.removeAttribute('src');blob=null;jobs.delete(dispose);
    }
    async function render(next){
      const job=request=new AbortController();
      const isRecent=recent===plan||!blob;
      setBusy(true);state.textContent='Creating your image…';
      try{
        const output=await image(next,job,allow);
        if(!valid()||job!==request)return;
        if(!output.blob){
          state.textContent=output.google?'Nano Banana did not return an image. Check your image pairing code, model access, quota and launcher.':output.failed?'The local image service did not return an image. Your prompt stayed on this device.':
            'I can’t illustrate this subject accurately with the built-in tools yet. I can draw street scenes, skylines, mountains, forests, deserts, oceans, planets and gold rings. For realistic or custom images, enable a local image model or Nano Banana in Runtime settings.';
          return;
        }
        const url=URL.createObjectURL(output.blob);
        closeEditor();if(objectURL)URL.revokeObjectURL(objectURL);
        objectURL=url;blob=output.blob;
        if(!restoring&&isRecent&&(!recent||recent===plan))recent=next;
        // Persist the local renderer settings only. Drop the original and revised prompts.
        if(!output.service){
          const {prompt,intent,...art}=next.art;
          drawing={...next,art};
        }
        plan=next;
        pic.alt=output.service?'Generated image':label(next.art);
        pic.width=output.width;pic.height=output.height;pic.src=url;pic.hidden=false;
        download.href=url;download.download='CORE-'+(output.service?'image':next.art.scene.toLowerCase())+'-'+next.art.seed+'.png';
        name.textContent=pic.alt;
        info.textContent=(output.google?'Nano Banana':output.service?'Local image model':'Local illustration')+' · '+output.width+' × '+output.height;
        state.textContent=output.failed?'The local image service was unavailable. I drew this illustration in your browser.':
          !output.service&&next.art.realistic?'This is a browser illustration. To render a photograph, enable a local image service or Nano Banana in Runtime settings and send the request again.':
          !output.service&&next.unsupported?'This is a stylized illustration. Some requested effects aren’t available.':'';
        el.dataset.spoken=pic.alt+' · '+info.textContent+'. Download the PNG before leaving this conversation.';
      }catch{
        if(valid()&&job===request)state.textContent='I couldn’t finish this image. Try a smaller resolution.';
      }finally{
        if(request===job){request=null;setBusy(false);}
        if(valid()&&!blob)el.dataset.spoken=state.textContent;
      }
    }
    state.setAttribute('role','status');pic.hidden=true;
    meta.append(name,info);actions.append(again,revise,download,stop);bar.append(meta,actions);box.append(pic,state,bar);
    el.classList.add('media-reply','image-reply');el.replaceChildren(box,panel);
    jobs.add(dispose);
    await render(first);
    return drawing;
  }
  window.CoreImages=Object.freeze({open,parse,forget,reset,illustrate,requestImage,brief});
})();
