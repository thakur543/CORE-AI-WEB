// Drive the private second-pass helper in isolation. No browser data or network.
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'..','live-reader.js'),'utf8');
const rect=(x,y,w,h)=>({x0:x,y0:y,x1:x+w,y1:y+h});
const line=(text,box=rect(18,20,75,10),confidence=95)=>({text,box,confidence});
const surfaces=[];
const canvas={width:720,height:400,getContext:()=>({getImageData:()=>({data:new Uint8ClampedArray(120)})})};
const ctx=vm.createContext({document:{createElement(name){
  assert.equal(name,'canvas');
  const sheet={width:0,height:0,getContext:()=>({drawImage(){},fillRect(){}})};
  surfaces.push(sheet);return sheet;
}}});
const refine=vm.runInContext(source.slice(source.indexOf('  const smallNumber='),source.indexOf('  async function open(signal)'))+'\nrefine',ctx);
const check=(inputs,outputs)=>{
  let calls=0;
  return refine(canvas,inputs,async()=>{assert(calls<2);return outputs[calls++]},new AbortController().signal);
};
(async()=>{
 const x=line('Stars 67'),y=line('North 55',rect(20,64,78,10));
 const noChange=line('Zoom 72',rect(20,100,65,28));
 const keep=await check([noChange,line('No digits')],[]);
 assert.equal(keep[0],noChange);
 const checked=await check([x],[[line('Stars 97')],[line('Stars 97')]]);
 assert.equal(checked[0].text,'Stars 97');
 assert.equal(checked[0].box,x.box);
 for(const invalid of [
   [[],[]],[[line('Stars 67')],[line('Stars 97')]],
   [[line('Stars 67')],[line('Stars 67',undefined,60)]],
   [[line('Stars -67')],[line('Stars -67')]],
   [[line('Stars 6.7')],[line('Stars 6.7')]],
   [[line('Stars 67 kg')],[line('Stars 67 kg')]],
   [[line('Stars 67'),line('Stars 67')],[line('Stars 67')]],
   [[line('Other 67')],[line('Other 67')]],
   [[line('Stars 67',rect(0,4,40,20))],[line('Stars 67')]]
 ]){
   const [r]=await check([x],invalid);
   assert.equal(r.uncertainNumber,true);
   assert.equal(r.confidence,0);
   assert(!/\d/.test(r.text));
 }
 const mixed=await check([x,y],[[line('North 55'),line('Stars 67',rect(12,77,63,10))],
                                  [line('North 55'),line('Stars 67',rect(12,95,63,10))]]);
 assert(mixed.every(r=>r.uncertainNumber));
 const many=await check(Array.from({length:13},()=>line('Stars 67')),[[line('Stars 67')],[line('Stars 67')]]);
 assert(many[12].uncertainNumber);
 const controller=new AbortController();
 let n=0;
 await assert.rejects(refine(canvas,[x],async()=>{n++;controller.abort();return [line('Stars 67')]},controller.signal),{name:'AbortError'});
 assert.equal(n,1);
 await assert.rejects(refine(canvas,[x],async()=>{throw Error('worker failed')},new AbortController().signal),/worker failed/);
 assert(surfaces.every(s=>!s.width&&!s.height));
 console.log('PASS small digits, coordinates, two-pass agreement, signs, units, no cross-row borrowing, cap, Stop and buffer cleanup');
})().catch(e=>{console.error(e);process.exitCode=1});
