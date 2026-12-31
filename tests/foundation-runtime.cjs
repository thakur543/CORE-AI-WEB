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
  vm.runInContext(fs.readFileSync('core-foundation.js','utf8'),modelCtx);
  const result=await modelCtx.window.CoreFoundation.ask({mode:'action_execute',question:'delete local files'});
  assert.match(result.text,/does not authorize or execute/);
  assert.equal(result.plan,undefined);
  assert.equal(modelCtx.window.CoreFoundation.health.chat_parameters,2213241664);
  const controller=new AbortController();controller.abort();
  await assert.rejects(modelCtx.window.CoreFoundation.ask({question:'hello',signal:controller.signal}),/cancelled/);
  console.log('PASS: one selected inference model, no compact intent calls while foundation active, and no generated action plan.');
})().catch(e=>{console.error(e);process.exitCode=1});
