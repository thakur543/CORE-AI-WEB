// One dedicated worker per workspace. Replies are discarded if the worker is replaced.
(() => {
  'use strict';
  let worker=null,boot=null,next=0,selected='browser',bootReject=null,bootTimer=null,transition=Promise.resolve();
  const queue=new Map();
  const failure='Could not load the CORE-LM browser files. Refresh the page online or retry in Runtime settings.';
  function stop(){
    worker?.terminate();worker=null;boot=null;clearTimeout(bootTimer);bootTimer=null;
    if(bootReject){const reject=bootReject;bootReject=null;reject(Error('Browser session ended.'));}
    for(const item of queue.values()){clearTimeout(item.timer);item.reject(Error('Browser session ended.'));}
    queue.clear();
  }
  function start(){
    if(boot)return boot;
    boot=new Promise((resolve,reject)=>{
      let w;
      try{w=worker=new Worker('./lm-worker.js?v=0.19.0-r1');}
      catch{reject(Error(failure));return;}
      bootReject=reject;const timer=bootTimer=setTimeout(fail,65000);
      function fail(){
        clearTimeout(timer);
        if(worker!==w)return;
        stop();reject(Error(failure));
      }
      w.onerror=fail;w.onmessageerror=fail;
      w.onmessage=({data})=>{
        if(worker!==w)return;
        if(data.type==='failed'){fail();return;}
        if(data.type==='ready'){
          clearTimeout(timer);bootTimer=null;bootReject=null;resolve(data.health);return;
        }
        const item=queue.get(data.id);
        if(!item)return;
        clearTimeout(item.timer);queue.delete(data.id);
        if(data.error)item.reject(Error(data.error));else item.resolve(data.reply);
      };
    });
    boot.catch(()=>{if(!worker)boot=null;});
    return boot;
  }
  async function ask(input){
    await start();
    if(!worker)throw Error(failure);
    const id=++next;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{queue.delete(id);reject(Error('Browser model timed out. Retry the question.'));},10000);
      queue.set(id,{timer,resolve,reject});
      worker.postMessage({id,input});
    });
  }
  async function select(value){
    const chosen=value==='foundation'?'foundation':'browser';
    if(chosen===selected)return transition;
    selected=chosen;stop();
    transition=transition.catch(()=>{}).then(()=>window.CoreFoundation?.stop());return transition;
  }
  const dispatch=async input=>{
    const requested=selected;await transition;if(requested!==selected)throw Error('Model selection changed.');
    if(requested==='foundation')return window.CoreFoundation.ask(input);
    // Callbacks and AbortSignal are not cloneable and only belong to the local foundation path.
    const {onChunk,onProgress,signal,...safe}=input;return ask(safe);
  };
  window.BrowserLM=Object.freeze({select,selected:()=>selected,cancelAnswer:()=>{if(selected==='foundation')window.CoreFoundation?.cancelAnswer();},
    start:async()=>{await transition;return selected==='foundation'?window.CoreFoundation.start():start();},
    ask:input=>window.CoreAdapt?window.CoreAdapt.answer(input,dispatch):dispatch(input),intent:async question=>{await transition;return selected==='foundation'?null:ask({intentOnly:true,question:question.slice(0,500)});}});
})();
