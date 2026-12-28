'use strict';
// Exercise the shipped decoder and Live router together. No media, network or profiles.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),requests=[];
const runtime=vm.createContext({atob,URL,URLSearchParams,AbortController,DOMException,
  fetch:url=>{requests.push(String(url));throw Error('Unexpected network request');}});
runtime.window=runtime;
for(const name of ['facts','decoder','programs','reason','study','workbench','engine','lesson-engine',
    'web-lookup','live-tools','code-extras','salesforce','compose-code','live-answers']){
  vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),runtime,{filename:name+'.js'});
}
const model=vm.runInContext('CoreEngine',runtime).build(require(path.join(root,'core-lm.json')));
runtime.BrowserLM={ask:async input=>model.reply(input)};
const cases=[
  ['what is the capital of Kenya',/Nairobi/i],
  ['and Spain',/Madrid/i],
  ['what is the capital of Brazil',/Bras.lia/i],
  ['what time is it in Nepal',/Kathmandu/i],
  ['how about Berlin',/Berlin/],
  ['what is the time in London',/London/i],
  ['time in New York',/New York/i],
  ['what time is it in India',/Kolkata/i],
  ['what day is it today',/local time/i],
  ['अभी कितने बजे हैं',/local time/i],
  ['ఈ రోజు తేదీ ఏమిటి',/local time/i],
  ['time kya hai',/local time/i],
  ['what is 7 times 11',/^77$/],
  ['what is 437 plus 54',/^491$/],
  ['calculate 78 divided by 0',/undefined/],
  ['calculate 55 minus 184',/-129/],
  ['what is 10 percent of 210',/^21$/],
  ['convert 5 kilograms to grams',/5,?000/],
  ['convert 20 celsius to fahrenheit',/68/],
  ['what is RAM',/memory|holds data/i],
  ['what is a GPU',/graphics|parallel/i],
  ['explain gravity',/masses/i],
  ['what is a black hole',/event horizon/i],
  ['what is photosynthesis',/light/i],
  ['explain how rain forms',/evaporates/i],
  ['what is a neural network',/layers/i],
  ['what is Python',/programming/i],
  ['what does CPU stand for', /central processing unit/i],
  ['what is the solar system',/sun/i],
  ['why is the sky blue',/scatter/i],
  ['who founded Google',/Larry Page/i],
  ['who founded CORE AI',/Rajveer/i],
  ['how to create an Apex class',/apex|salesforce/i],
  ['what is a tuple',/tuple|immutable/i],
  ['what can core live do',/Open Projects/],
  ['what is my location',/permission/],
  ['what do you remember',/recap/i],
  ['look up my pin',/kept local/i],
  ['look up my screen',/kept local/i],
  ['look up my bank account',/kept local/i],
  ['what causes tides',/Moon/i],['what causes the violet atlas anomaly',/look up/i],
  ['what is my passcode',/private/i]
];

async function check(){
  const history=[],ask=runtime.CoreLiveAnswers.reply;
  let last;
  for(const [raw,match] of cases){
    const result=await ask({raw,history,last,online:true,signal:new AbortController().signal});
    assert.match(result.text,match,raw+' -> '+result.text.slice(0,120));
    assert.doesNotMatch(result.text,/I can explain programming concepts/);
    last=result;
    history.push(raw);
    if(history.length>16)history.shift();
  }
  for(const raw of ['look up my personal email','look up the last screenshot','look up my pin','look up card number 34567890']){
    const result=await ask({raw,online:true,auto:true,signal:new AbortController().signal});
    assert.match(result.text,/Kept local/);
  }
  const blocked=await ask({raw:'look up define resilient',online:true,auto:true,isolated:true});
  assert.match(blocked.text,/Kept local/);
  const ctrl=new AbortController();
  ctrl.abort();
  await assert.rejects(ask({raw:'look up define resilient',online:true,signal:ctrl.signal}),{name:'AbortError'});
  assert.deepEqual(requests,[]);
  console.log('PASS',cases.length,'local Live cases, private input exclusions, isolated screen and cancellation');
}
check().catch(error=>{console.error(error);process.exitCode=1;});
