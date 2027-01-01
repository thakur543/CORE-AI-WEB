// No network requests, model authority or executable dataset code.
self.window=self;
importScripts('./lesson-engine.js?v=0.17.0','./dataset-learning.js?v=1');
self.onmessage=e=>{
  try{const rows=CoreDatasetLearning.parse(e.data.raw,e.data.format);self.postMessage({ok:true,result:CoreDatasetLearning.fit(rows)});}
  catch(err){self.postMessage({ok:false,error:String(err.message||err).slice(0,300)});}
};
