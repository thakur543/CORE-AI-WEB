// Session-only, no network or actions. Use the runtime's parser and calculator.
'use strict';
const assert=require('node:assert/strict');
const runtime=require('node:vm').createContext({window:{}});
require('node:vm').runInContext(require('node:fs').readFileSync(require('node:path').join(__dirname,'..','live-screen-questions.js'),'utf8'),runtime);
const screen=runtime.window.CoreScreenQuestions;
let now=0;
const thread=screen.conversation(()=>now);
const row=(text,confidence=94)=>({text,confidence});
let lines=[],previous=[];
function frame(...values){
  previous=lines;lines=values.map(v=>typeof v==='string'?row(v):v);thread.observe(lines);
}
function ask(q){
  const intent=screen.parse(q,true);assert(intent,q);
  return thread.respond(intent,lines,previous);
}
for(const q of ['click the higher one','open the smaller','submit both','add them then click OK','buy them']){
  assert.equal(screen.parse(q,true),null);
}
assert.equal(screen.parse('Add them',false),null);
let seed=802312;
function next(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed%151-75;}
for(let i=0;i<100;i++){
  const a=next(),b=next(),c=next(),d=next();
  const label=['Oak','Dover','Kite','Lavender','Kaveri'][i%5];
  frame(label+' '+a+' kg','Fir '+b+' kg');
  assert.match(ask('Compare '+label+' with Fir'),a===b?/equal/:/higher/);
  assert.ok(ask('What is their average?').endsWith('is '+((a+b)/2)+' kg.'));
  frame('Fir '+d+' kg',label+' '+c+' kg');
  assert.ok(ask('Add them up').endsWith('= '+(c+d)+' kg.'));
  const low=ask(['Which one is lower now?','kaunsa kam hai','कौन सा कम है','ఏది తక్కువ'][i%4]);
  assert.ok(c===d?low.includes('equal'):low.startsWith((c<d?label:'Fir')+' '+Math.min(c,d)+' kg is lower'));
  assert.ok(ask('By how much?').startsWith('The difference is '+Math.abs(c-d)+' kg'));
  const change=ask('Which one changed more?'),x=Math.abs(c-a),y=Math.abs(d-b);
  assert.ok(x===y?change.includes('same amount'):change.startsWith((x>y?label:'Fir')+' changed more'));
  thread.reset();
}
frame('Mango ₹0.10','Pear ₹0.13');
assert.match(ask('What is the average of Mango and Pear?'),/₹0\.115\./);
assert.match(ask('రెండింటి మొత్తం'),/= ₹0\.23/);
now+=45001;
assert.match(ask('add them'),/Name the two/);
frame('River 35%','Cliff 13%');
assert.match(ask('Which is lower, River or Cliff?'),/^Cliff 13% is lower/);
assert.match(ask('What is their average?'),/underlying/);
for(const bad of [['Fog 29'],['Fog 4','Fog 2','Lake 7'],['Fog 18','Lake 5','OTP 555'],
                  [row('Fog 15',20),'Lake 1'],['Fog 18 kg','Lake 1 ms'],['Fog 4 g','Lake 5 g'],['[hidden]'],[]]){
  frame('Fog 25','Lake 80');
  ask('compare fog to lake');
  frame(...bad);
  frame('Fog 25','Lake 80');
  assert.match(ask('average them'),/Name the two/);
}
frame('Orchid 52','Rose 43');ask('compare orchid and rose');
thread.forget();assert.match(ask('Which one is higher?'),/Name the two/);
thread.reset();
for(const n of [1,5,3,12,11,10,9,8]){frame('Stock '+n);frame('Stock '+n);}
assert.match(ask('What is the trend for Stock?'),/fluctuated over 6 readings .*3 → 12 → 11 → 10 → 9 → 8.*up 5/);
frame('Stock 11','Passcode 991');
assert.match(ask('show trend for stock'),/private/);
frame('Stock 10');frame('Stock 5');
assert.match(ask('show trend for stock'),/three stable/);
frame('Stock 2');assert.match(ask('show trend for stock'),/fell .*down 8/);
frame('Stock 2 kg');assert.match(ask('show trend for stock'),/three stable/);
thread.reset();assert.match(ask('show trend for stock'),/three stable/);
console.log('PASS 100 changing pairs, six questions each, plus time, ambiguity, privacy and unit boundaries');

// A tiny unconfirmed number must not anchor a comparison or carry into history.
const blurry={...row('Beach ? (enlarge to check)',0),uncertainNumber:true};
frame('Field 45','Beach 22');
assert.match(ask('Compare Field and Beach'),/higher/);
frame('Field 48',blurry);
assert.match(ask('Which is lower?'),/small digits/);
assert.match(ask('What is the total of Field and Beach?'),/small digits/);
assert.match(ask('Show the trend for Field'),/small digits/);
frame('Field 51','Beach 20');
assert.match(ask('How much did Beach change?'),/small digits/);
assert.match(ask('Which is lower?'),/Name the two/);
assert.match(ask('Show the trend for Field'),/three stable/);
assert.match(ask('What is the total of Field and Beach?'),/= 71/);
console.log('PASS unconfirmed numbers cannot affect totals, changes, history or follow-ups');
