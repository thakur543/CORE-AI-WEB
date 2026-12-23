// One dedicated worker per workspace. Replies are discarded if the worker is replaced.
(() => {
  'use strict';
  let worker=null,boot=null,next=0;
  const queue=new Map();
  const failure='Could not load the CORE-LM browser files. Refresh the page online or retry in Runtime settings.';
  function stop(){
    worker?.terminate();worker=null;boot=null;
    for(const item of queue.values()){clearTimeout(item.timer);item.reject(Error('Browser session ended.'));}
    queue.clear();
  }
  function start(){
    if(boot)return boot;
    boot=new Promise((resolve,reject)=>{
      let w;
      try{w=worker=new Worker('./lm-worker.js?v=0.16.3-observation-preview');}
      catch{reject(Error(failure));return;}
      const timer=setTimeout(fail,65000);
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
          clearTimeout(timer);resolve(data.health);return;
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
  window.BrowserLM=Object.freeze({start,ask,intent:question=>ask({intentOnly:true,question:question.slice(0,500)})});
})();
