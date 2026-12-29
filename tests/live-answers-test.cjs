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
  ['Why does Venus get so hot?',/carbon dioxide.*traps/i],
  ['Which city is the Charminar located in?',/Hyderabad/i],
  ['Could you tell me where the Charminar is?',/Hyderabad/i],
  ['What country has Ulaanbaatar as its capital?',/Mongolia/i],
  ['Ulan Bator is the capital of which nation?',/Mongolia/i],
  ['Where are the Himalayas located?',/Nepal and China/i],
  ['When did Chandrayaan-3 land?',/23 August 2023/i],
  ['When did Apollo 11 land on the Moon?',/July 1969/],
  ['Which chemical element has the symbol Sn?',/^Tin \(Sn\)/],
  ['How many protons are in an atom of carbon?',/6 protons/],
  ['How many seconds are in 7 minutes?',/^420 seconds/],
  ['How many grams are there in 1.75 kilograms?',/^1,?750 grams/],
  ['How do solar panels turn sunlight into electricity?',/photovoltaic/i],
  ['How does a solar panel convert light into electricity?',/photovoltaic/i],
  ['How many grams are there in 3 minutes?',/different quantities/],
  ['Why is Venus so cold?',/look up|verify/i],
  ['In which city is gravity located?',/look up|verify/i],
  ['When did Apollo 11 land on Mars?',/look up|verify/i],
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
  ['what is my passcode',/private/i],
  ['whre is teh Charminar locatd',/Hyderabad/i],
  ['what does IDK stand for',/don.t know/i],['now explain ngl',/not gonna lie/i],
  ['use it in a sentence',/ngl.*hard/i],['no cap meaning in chat',/no exaggeration|truth|real|genuine/i],
  ['wht does idk mean',/don.t know/i],['ngl fr what is 25% of 80',/^20\b/],
  ['what is the country code FR',/France/],['how was ur day',/ready to chat/i],
  ['can we chat for a minute',/listening/],['my favorite color is green',/green/],
  ['actually my favourite colour is dark blue',/dark blue/],['what is my favorite color',/dark blue/],
  ['explain binary search',/half|halve/],['easier please',/guess|half/],
  ['what does n g l mean',/not gonna lie/i],['use it in a sentence',/ngl.*hard/i],
  ['im so boredd rn',/guessing game/i],['keyboard',/space bar/i],
  ['ngl that looks sus',/suspicious/i],['explaain gravty plzz',/masses|attract/i],
  ['I have a history exam tomorrow',/history/i],['actually I meant chemistry',/chemistry/i],
  ['can we make a plan for 20 minutes',/chemistry.*20 minutes/i],
  ['thnks a looot',/welcome|glad/i]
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
  assert.equal(model.qa.dialogue('im so boredd rn').kind,'bored');
  assert.equal(model.qa.dialogue('yes','I am studying physics').kind,'plan');
  const study=vm.runInContext('CoreStudy',runtime);
  for(const input of ['click teh Delete button','type ngl into username','my name is Helo','https://teh.example','def teh(x): return x','save file im_boredd.txt'])
    assert.equal(study.chatClean(input,model.qa),input);
  assert.equal(study.slangAsk('Is FR a country code?'),false);
  for(const history of [[],['My password is not-a-real-password'],['I have a biology exam','forget that']]){
    assert.doesNotMatch(model.reply({question:'what am I studying',history}).text,/biology|password/i);
  }
  assert.match(model.reply({question:'what am I studying',history:['I have a biology exam']}).text,/biology/i);
  assert.doesNotMatch(model.reply({question:'what am I studying'}).text,/biology/i);
  assert.match(model.reply({question:'what was my second question',history:['What is a black hole?','What is gravity?','What is evaporation?']}).text,/gravity/i);
  assert.match(model.reply({question:'what is my name',history:['My name is Sasha']}).text,/Sasha/);
  assert.doesNotMatch(model.reply({question:'what is my name',history:['My name is Sasha','new topic']}).text,/Sasha|DNS/);
  assert.doesNotMatch(model.reply({question:'what is my name',history:[]}).text,/Sasha|DNS/);
  const blocked=await ask({raw:'look up define resilient',online:true,auto:true,isolated:true});
  assert.match(blocked.text,/Kept local/);
  const ctrl=new AbortController();
  ctrl.abort();
  await assert.rejects(ask({raw:'look up define resilient',online:true,signal:ctrl.signal}),{name:'AbortError'});
  assert.deepEqual(requests,[]);
  console.log('PASS',cases.length,'local Live cases, private input exclusions, isolated screen and cancellation');
}
check().catch(error=>{console.error(error);process.exitCode=1;});

vm.runInContext(fs.readFileSync(path.join(root,'live-screen-questions.js'),'utf8'),runtime);
const screen=runtime.CoreScreenQuestions;
const row=(text,x=10,y=10,confidence=95)=>({text,confidence,box:{x0:x,y0:y,x1:x+60,y1:y+20}});
const question=(text,rows,last)=>screen.answer(screen.parse(text,true),rows,last);
assert.equal(screen.parse('Compare Africa and Asia',false),null);
assert.equal(screen.parse('Click Recommended',true),null);
assert.equal(screen.parse('expand Chart options then verify Chart options is expanded',true),null);
assert.deepEqual(requests,[]);
for(const seed of [43523,7523,46258,15392]){
  let x=seed;
  const roll=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x%200-100;};
  for(let n=0;n<25;n++){
    const a=roll(),b=roll(),c=roll();
    const rows=[row('East '+a),row('West '+b),row('North '+c)];
    if(n%2)rows.reverse();
    assert.equal(question('Total of East and West',rows),'East '+a+' + West '+b+' = '+(a+b)+'.');
    assert.ok(question('What is the difference between West and North on screen?',rows).startsWith('The difference is '+Math.abs(b-c)+' ('));
    assert.equal(question('How much did East change?',rows,[row('East '+c)]),'East went from '+c+' to '+a+(a===c?'. No change.':', '+(a>c?'up ':'down ')+Math.abs(a-c)+'.'));
    assert.ok(question('Compare East with West',rows).startsWith(a>=b?'East ':'West '));
  }
}
const labels=[row('Today',100,100),row('Yesterday',100,60),row('Next',220,100),row('Plan',15,100),row('Done',100,140)];
for(const [direction,label] of [['above','Yesterday'],['to the right of','Next'],['left of','Plan'],['below','Done']]){
  assert.ok(question('What is directly '+direction+' Today?',labels).includes('“'+label+'”'));
}
assert.match(question('What is below Today?',labels.concat(row('Extra',105,141))),/clear neighboring/);
assert.match(question('Compare alpha with beta',[row('Alpha: 20%'),row('Beta 12%')]),/8 percentage points/);
assert.match(question('total of cost and tax',[row('Cost ₹0.1'),row('Tax ₹0.20')]),/= ₹0.3\./);
assert.match(question('compare car and van',[row('Car 90 km'),row('Van 70 kg')]),/different units/);
for(const rows of [[row('Red 17'),row('Red 16')],[row('Red 20',0,0,39)],[row('Red 15 17')],[row('Red 94'),row('Red 15',10,10,35)]]){
  assert.match(question('What is the value of Red?',rows),/one clear row/);
}
assert.match(question('What is the value of Red?',[row('Red 17'),row('OTP 431')]),/private/);
assert.match(question('How much did East change?',[row('East 7')]),/two stable/);
console.log('PASS 400 generated row calculations plus spatial, ambiguity, masking and unit checks');
