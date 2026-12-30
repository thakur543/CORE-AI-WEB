// Inject time, delivered frames, and a deferred recognizer. The actual sight
// code has to serialize work, discard stale results and detach on Stop.
'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','live-sight.js'),'utf8');
const drain=()=>new Promise(r=>setImmediate(r));
async function scenario(mode,withFrames=true){
  let now=10,pixels=0,serial=0,peak=0,active=0;
  const tasks=new Map(),frames=new Map(),pending=[],calls=[],seen=[],els={};
  const stub=()=>({
    value:'',hidden:false,children:[],open:true,
    addEventListener(type,cb){this['on'+type]=cb;},
    dispatchEvent(){},replaceChildren(){this.children=[];},append(c){this.children.push(c);},prepend(c){this.children.unshift(c);},
    getContext(){return {canvas:this,drawImage(){},clearRect(){},save(){},restore(){},
      getImageData(){return {data:new Uint8ClampedArray(100).fill(pixels)}}};}
  });
  const el=id=>els[id]??=stub();
  const v=el('coreLiveVideo');
  v.videoWidth=800;v.videoHeight=600;v.readyState=3;
  v.srcObject={getVideoTracks:()=>[{readyState:'live'}]};
  if(withFrames){
    v.requestVideoFrameCallback=cb=>{const id=++serial;frames.set(id,cb);return id;};
    v.cancelVideoFrameCallback=id=>frames.delete(id);
  }
  const frame=(ms,value)=>{
    now+=ms;pixels=value;
    for(const [id,t] of tasks){
      if(t.ms<700&&t.due<=now){
        tasks.delete(id);t.cb();
      }
    }
    const queue=Array.from(frames.values());frames.clear();
    assert.ok(queue.length<=1);
    for(const f of queue)f();
  };
  const reader={open:async()=>({recognize:()=>{
    active++;peak=Math.max(active,peak);calls.push([now,pixels]);
    const value='Item '+pixels;
    return new Promise(resolve=>pending.push(()=>{active--;resolve([{text:value,confidence:99}]);}));
  }})};
  const finish=async()=>{assert.equal(pending.length,1);pending.shift()();await drain()};
  const env={window:{CoreLiveSession:{visible:()=>true},CoreReader:reader,CoreLiveDesk:{mask:x=>x},
      CoreScreenQuestions:{conversation:()=>({reset(){},observe:r=>seen.push(r[0].text),forget(){}})}},
    document:{createElement:stub,getElementById:el},performance:{now:()=>now},Event,AbortController,
    setTimeout:(cb,ms)=>{const id=++serial;tasks.set(id,{cb,ms,due:now+ms});return id;},clearTimeout:id=>tasks.delete(id)};
  el('liveScan').value=mode;
  vm.runInNewContext(source,env);
  const sight=env.window.CoreLiveSight;
  sight.prepareQuestion();
  assert.equal(calls.length,0,'no shared session');
  const startup=sight.begin();
  await drain();await finish();await startup;
  assert.equal(sight.current(),true);
  assert.deepEqual(seen,['Item 0']);
  if(mode==='slow'){
    frame(900,100);sight.prepareQuestion();
    assert.equal(calls.length,1);assert.equal(frames.size,0);
    assert.ok(Array.from(tasks.values()).some(t=>t.ms===3500));
  }else if(!withFrames){
    frame(650,110);sight.prepareQuestion();
    await finish();
    assert.deepEqual(seen,['Item 0','Item 110']);
  }else{
    if(mode==='normal'){
      // No continuous boost while quiet. A partial may request *local reads only*.
      assert.equal(frames.size,0);
      sight.prepareQuestion();
    }
    for(let i=1;i<=6;i++)frame(100,0);
    assert.equal(calls.length,1,'stable pixels must not trigger repeated OCR');
    frame(10,60);
    assert.equal(pending.length,0,'coalesce immediately following frame');
    now+=100;
    // Deliberately deliver no further video frames before the deferred check.
    for(const [id,t] of tasks){
      if(t.ms<700&&t.due<=now){tasks.delete(id);t.cb()}
    }
    assert.equal(pending.length,1);
    for(let i=0;i<15;i++){frame(20,120);sight.prepareQuestion();}
    await finish();
    assert.deepEqual(seen,['Item 0'],'discard a stale result');
    assert.equal(sight.current(),false);
    frame(500,120);
    await finish();
    assert.deepEqual(seen,['Item 0','Item 120']);
    assert.equal(sight.current(),true);
    if(mode==='normal'){
      frame(2000,120);assert.equal(frames.size,0,'expire the speech burst');
      sight.prepareQuestion();
    }
    frame(550,220);
    assert.equal(pending.length,1);
    assert.equal(peak,1);
  }
  const late=[...frames.values()];
  await sight.share(false);
  for(const tick of late)tick();
  if(pending.length)await finish();
  assert.equal(sight.current(),false);
  assert.equal(sight.visibleLines().length,0);
  assert.ok(!seen.includes('Item 220'),'late recognition after stop');
  assert.equal(tasks.size+frames.size,0,'Stop must release timers and video listeners');
}
(async()=>{
  for(const name of ['fast','normal','slow'])await scenario(name);
  await scenario('normal',false);
  console.log('PASS frame-driven reading, partial questions, Quiet, timer fallback, serialization, stale results and Stop');
})().catch(e=>{console.error(e);process.exitCode=1});
