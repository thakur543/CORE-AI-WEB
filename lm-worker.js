'use strict';
importScripts('./decoder.js?v=0.12.2','./programs.js?v=0.12.2','./reason.js?v=0.12.2','./engine.js?v=0.12.2');
const engine=CoreEngine.start();
engine.then(x=>self.postMessage({type:'ready',health:x.ready})).catch(()=>self.postMessage({type:'failed'}));
self.onmessage=async({data})=>{
  const {id,input}=data;
  try{
    const model=await engine;
    const reply=input.intentOnly?model.qa.intent(input.question):model.reply(input);
    self.postMessage({id,reply});
  }catch{
    self.postMessage({id,error:'The browser model could not process that request. Try a shorter message.'});
  }
};
