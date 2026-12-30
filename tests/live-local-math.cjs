'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=vm.createContext({URL,URLSearchParams,AbortController,DOMException,
  fetch:()=>{throw Error('Unexpected network')},BrowserLM:{ask:async()=>({text:'Unmatched'})}});
ctx.window=ctx;
for(const f of ['web-lookup','live-tools','live-answers'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8'),ctx);
const reply=(raw,last)=>ctx.CoreLiveAnswers.reply({raw,last,isolated:true,online:true,auto:true});
async function check(){
  let seed=71143;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};
  for(let i=0;i<200;i++){
    const from=new Date(Date.UTC(2026,8,7,random(24),random(60)));
    const stamp=from.toISOString().slice(11,16);
    const by=random(2880),direction=i%2?-1:1;
    const expected=new Date(from.getTime()+direction*by*60000);
    const q=i%2?'What is '+by+' minutes before '+stamp+'?':
      'A class starts at '+stamp+' and lasts '+Math.floor(by/60)+' hours and '+by%60+' minutes. When will it end?';
    const first=await reply(q);
    assert.equal(first.text.slice(0,5),expected.toISOString().slice(11,16),q);
    assert.equal(/next day|previous day|days /.test(first.text),from.getUTCDate()!==expected.getUTCDate(),q);
    const after=await reply('add 45 minutes',first);
    assert.equal(after.text.slice(0,5),new Date(expected.getTime()+45*60000).toISOString().slice(11,16));
    const a=random(200)+1,b=random(200)+1,x=random(a),y=random(80);
    const stock=await reply('We have '+a+' short rods and '+b+' long rods. Remove '+x+' short rods then add '+y+' long rods. How many in total?');
    assert.equal(stock.text,(a-x+b+y)+' total. '+(a-x)+' short rods and '+(b+y)+' long rods.');
    const next=await reply('Now remove 1 long rods',stock);
    assert.equal(next.text,(a-x+b+y-1)+' total. '+(a-x)+' short rods and '+(b+y-1)+' long rods.');
    assert.equal(stock.inventory.counts[1],b+y);
  }
  let a=await reply('It is 11:42 PM. What time will it be in thirty-eight minutes?');
  assert.equal(a.text,'12:20 AM the next day.');
  a=await reply('Actually, make that half an hour',a);
  assert.equal(a.text,'12:12 AM the next day.');
  a=await reply('What if it starts at 12:40 AM instead?',a);
  assert.equal(a.text,'1:10 AM.');
  assert.equal((await reply('What time is one hour and five minutes after 21:56?')).text,'23:01.');
  assert.equal((await reply('18 minutes before 12:00 PM')).text,'11:42 AM.');
  assert.match((await reply('89 minutes after 25:00')).text,/valid clock/);
  assert.match((await reply('1 hour before 14:78')).text,/valid clock/);
  assert.match((await reply('I have 1 chair and 8 desks. Remove 2 chair. How many in total?')).text,/removes more/);
  assert.match((await reply('We have 3 bags and 9 pens. Add 3 boxes. How many are left?')).text,/starting counts/);
  assert.equal((await reply('There are 9 oranges and 6 apples. Remove 3 oranges and add 4 apples. How many fruits total, and how many apples?')).text,'16 total. 6 oranges and 10 apples.');
  for(const q of ['another 30 minutes','10 minutes after 12:30 then click Yes','4 hours after 14:00 in Berlin',
    'Where is 12:42?','I have 2 red pens and 2 blue pens. Remove 1 red pens. How many cats?',
    'I have 2 lemons and 3 lemons. Remove 2 lemons. How many in total?','I have 2 cars and 1 boat. Remove 1 boat. How many fruits total?']){
    const res=await reply(q);assert.ok(!res.offset&&!res.inventory,q);
  }
  console.log('PASS 800 local time, count and follow-up turns and boundary cases');
}
check().catch(e=>{console.error(e);process.exitCode=1});
