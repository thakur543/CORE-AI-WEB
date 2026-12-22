'use strict';
importScripts('./decoder.js?v=0.16.1','./programs.js?v=0.16.1','./reason.js?v=0.16.1','./study.js?v=0.16.1','./workbench.js?v=0.16.1','./engine.js?v=0.16.1');
const engine=CoreEngine.start();
engine.then(x=>self.postMessage({type:'ready',health:x.ready})).catch(()=>self.postMessage({type:'failed'}));
self.onmessage=async({data})=>{
  const {id,input}=data;
  try{
    const model=await engine;
    let reply;
    if(input.intentOnly){
      const clean=CoreStudy.correct(input.question,model.qa);
      const hint=model.qa.intent(clean);
      const study=!!CoreStudy.respond(clean,model.qa);
      reply=hint||study||clean!==input.question?{...hint,study,corrected:clean!==input.question?clean:undefined}:null;
    }else reply=model.reply(input);
    self.postMessage({id,reply});
  }catch{
    self.postMessage({id,error:'The browser model could not process that request. Try a shorter message.'});
  }
};
