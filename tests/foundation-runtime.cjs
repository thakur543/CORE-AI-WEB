'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const calls=[];
const win={CoreFoundation:{start:async()=>{calls.push('foundation start');return {loaded:true,foundation:true};},
  ask:async input=>{calls.push('foundation answer');return {text:input.question};},stop:async()=>calls.push('foundation stop'),cancelAnswer:()=>calls.push('answer cancelled')}};
const ctx=vm.createContext({window:win,setTimeout,clearTimeout,Worker:class {constructor(){calls.push('compact worker');throw Error('test must not load compact model');}}});
vm.runInContext(fs.readFileSync('browser-runtime.js','utf8'),ctx);
(async()=>{
  await win.BrowserLM.select('foundation');
  assert.equal((await win.BrowserLM.start()).foundation,true);
  assert.equal(await win.BrowserLM.intent('hello'),null);
  assert.equal((await win.BrowserLM.ask({question:'hello'})).text,'hello');
  assert(!calls.includes('compact worker'));
  win.BrowserLM.cancelAnswer();assert(calls.includes('answer cancelled'));
  await win.BrowserLM.select('browser');
  assert.equal(win.BrowserLM.selected(),'browser');
  assert.equal(calls.filter(x=>x==='foundation stop').length,2);
  const modelCtx=vm.createContext({window:{},document:{getElementById(){return null;}},navigator:{},crypto:{},WebAssembly:{},URL,Blob,AbortController,setTimeout,clearTimeout});
  vm.runInContext(fs.readFileSync('facts.js','utf8'),modelCtx);
  vm.runInContext(fs.readFileSync('study.js','utf8'),modelCtx);
  vm.runInContext(fs.readFileSync('core-foundation-performance.js','utf8'),modelCtx);
  vm.runInContext(fs.readFileSync('core-foundation.js','utf8'),modelCtx);
  const result=await modelCtx.window.CoreFoundation.ask({mode:'action_execute',question:'delete local files'});
  assert.match(result.text,/does not authorize or execute/);
  assert.equal(result.plan,undefined);
  assert.equal(modelCtx.window.CoreFoundation.health.chat_parameters,2213241664);
  for(const [q,meaning] of [['What does ngl mean in an informal text? Give a short answer.','not gonna lie'],['What does idk stand for in texting?','I don’t know'],['What is the meaning of no cap in slang?','no exaggeration']]){
    const answer=await modelCtx.window.CoreFoundation.ask({question:q});
    assert.ok(answer.text.toLowerCase().includes(meaning.toLowerCase()),answer.text);
    assert.match(answer.mode,/dictionary/);
  }
  await assert.rejects(modelCtx.window.CoreFoundation.ask({question:'What is the country code FR?'}),/browser/);
  const controller=new AbortController();controller.abort();
  await assert.rejects(modelCtx.window.CoreFoundation.ask({question:'hello',signal:controller.signal}),/cancelled/);
  const local=modelCtx.window.CoreFoundation;
  for(const [verb,job] of [['patched','patch'],['reviewed','review'],['tested','test'],['shipped','shipping'],['verified','verification']]){
    for(let j=0;j<20;j++){
      const n=15+j*13,done=(j*37)%n;
      for(const phrase of ['and '+verb+' '+done+' of them',done+' were '+verb]){
        const got=await local.ask({question:'We have '+n+' items, '+phrase+'. How many still need '+job+'? Number only.'});
        assert.equal(got.text,String(n-done));assert.equal(got.mode,'Local count calculation');
        assert.equal(got.plan,undefined);
      }
    }
  }
  assert.match((await local.ask({question:'There are 7 laptops, 9 were repaired. How many remain?'})).text,/exceeds/);
  assert.equal((await local.ask({question:'We have 8 items and completed 8. How many items are left?'})).text,'8 − 8 = 0.');
  const alert='A suspicious sign-in notification appeared. How can I verify it?';
  const guide=await local.ask({question:alert});
  assert.match(guide.text,/official app/);assert.match(guide.mode,/FTC/);assert.equal(guide.plan,undefined);
  assert.match((await local.ask({question:'An urgent call asks for my OTP. Should I share it?'})).text,/private/);
  for(const args of [{question:alert,context:'file'}, {question:alert,mode:'writing'},
    {question:'We have 18 packages and shipped 4. How many need verification?'},
    {question:'There are 18 devices, 7 were updated. How many were updated?'},
    {question:'We have 9 items and tested 2 then checked 3. How many remain?'},
    {question:'Write a story about a suspicious account message. What should I call it?'}]){
    await assert.rejects(local.ask(args),/browser/);
  }
  await local.setTextVariant('original');
  await assert.rejects(local.ask({question:alert}),/browser/);
  await local.setTextVariant('v12');
  console.log('PASS 200 completion calculations, inconsistent counts, suspicious alerts and unrelated inputs.');
  // Only the test VM can call the private loader directly.
  const source=fs.readFileSync('core-foundation.js','utf8');
  const valid=fs.readFileSync('core-v12.gguf'),changed=Buffer.from(valid);
  assert.equal(valid.length,131456);
  assert.equal(valid.subarray(0,4).toString(),'GGUF');
  changed[valid.length-1]^=1;
  let stored=null,network=changed,attempts=0,writes=0;
  const preferences=new Map();
  const dir={async getFileHandle(name){
    assert.equal(name,'core-v12.gguf');
    return {async getFile(){if(!stored)throw Error('absent');return stored;},
      async createWritable(){return {async write(file){stored=file;writes++;},async close(){}};}};
  }};
  const testCtx=vm.createContext({
    window:{CoreFoundationPerformance:modelCtx.window.CoreFoundationPerformance},document:{getElementById:()=>null},
    navigator:{locks:{request:(_,fn)=>fn()}},crypto:require('node:crypto').webcrypto,AbortController,setTimeout,clearTimeout,
    localStorage:{getItem:k=>preferences.get(k),setItem:(k,v)=>preferences.set(k,v)},
    async fetch(url,options){
      attempts++;
      assert.match(url,/^\.\/core-v12\.gguf\?v=[a-f0-9]{12}$/);
      assert.equal(options.credentials,'omit');assert.equal(options.mode,'same-origin');
      assert.equal(options.referrerPolicy,'no-referrer');assert.equal(options.redirect,'error');
      assert.equal(options.body,undefined);
      return new Response(network);
    }
  });
  const script=source.replace('  window.CoreFoundation=Object.freeze','  window.readAdapter=dir=>loadAdapter(dir,epoch);\n  window.CoreFoundation=Object.freeze');
  vm.runInContext(script,testCtx);
  const core=testCtx.window.CoreFoundation,read=()=>testCtx.window.readAdapter(dir);
  assert.equal(core.textVariant(),'v12');
  await assert.rejects(read(),/could not be verified/);assert.equal(writes,0);
  network=valid;assert.equal((await read()).size,valid.length);assert.equal(writes,1);
  assert.equal(await read(),stored);assert.equal(attempts,2);
  stored=new Blob([changed]);await read();assert.equal(writes,2);assert.equal(attempts,3);
  await core.setTextVariant('original');
  assert.equal(core.textVariant(),'original');
  vm.runInContext(script,testCtx);
  assert.equal(testCtx.window.CoreFoundation.textVariant(),'original');
  await assert.rejects(core.setTextVariant('unknown'),/Unknown/);
  await core.setTextVariant('v12');assert.equal(preferences.get('coreai.foundationText.v12'),'v12');
  assert.equal(attempts,3);
  console.log('PASS V12 hash, same-origin download, offline reuse, repair and original model preference.');
  console.log('PASS: one selected inference model, no compact intent calls while foundation active, and no generated action plan.');
})().catch(e=>{console.error(e);process.exitCode=1});
