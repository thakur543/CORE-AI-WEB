'use strict';
// Only fixed developer fixtures in this test. Never execute user or model input.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const runtime=vm.createContext({atob});
for(const name of ['decoder','reason','study','workbench','programs','engine']){
  vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),runtime,{filename:name+'.js'});
}
const {reply}=vm.runInContext('CoreEngine',runtime).build(require(path.join(root,'core-lm.json')));
const ask=(question,history=[])=>reply({question,history,context:''});
const scores={};
function test(group,pass){
  const row=scores[group]??={passed:0,total:0};
  row.total++;if(pass)row.passed++;
}
for(let i=1;i<=30;i++){
  const a=i+2,b=i%4+1,c=i%6+1,d=i+7;
  const x=i-15,y=29-i;
  const prompt='Solve '+a+'x + '+b+'y = '+(a*x+b*y)+' and '+c+'x - '+d+'y = '+(c*x-d*y);
  test('equations',ask(prompt).text.includes('x = '+x+', y = '+y+'\n'));
}
for(const [question,expected] of [
  ['x+y=3, x-y=2','x = 5/2, y = 1/2'],
  ['0x+0y=0, 0x+0y=1','No solution'],
  ['2x+2y=3, 4x+4y=6','Infinitely many'],
  ['x + y = 4, 3x + 3y = 15','No solution']
])test('equations',ask(question).text.includes(expected));
for(const [q,need] of [
  ['Fix KeyError: "category"',/missing.*key|key.*missing/i],
  ['TypeError: reading is not a function',/callable/i],
  ["TypeError: Cannot read properties of undefined (reading 'id')",/loading/i],
  ['Why do I get ModuleNotFoundError: No module named "river"?',/interpreter/i],
  ['Debug JSONDecodeError: Expecting value',/content-type/i],
  ['Error: listen EADDRINUSE',/port/i]
])test('debugging',need.test(ask(q).text));
const tasks=[
  ['a moving average','movingAverage','moving_average',[
    [[[2,4,6,8],2],[3,5,7]],[[[-4,0,1,11],3],[-1,4]],[[[],2],[]],[[[4],2],[]],[[[23.25,-9],1],[23.25,-9]],[[[1],0],'reject']]],
  ['merge overlapping intervals','mergeIntervals','merge_intervals',[
    [[[[5,7],[1,3],[3,4]]],[[1,4],[5,7]]],[[[[2,8],[1,10],[4,5]]],[[1,10]]],[[[]],[]],[[[[3,1]]],'reject']]],
  ['find the first non-repeating character','firstUnique','first_unique',[
    [['swiss'],'w'],[['aabb'],null],[[''],null],[['😎a😎न'],'a'],[['我我😀🐦🐦'],'😀']]]
];
for(const [task,js,py,cases] of tasks){
  const q='Write a JavaScript function for '+task;
  const answer=ask(q),translated=ask('Now in Python',[q]);
  for(const [language,entry,result] of [['javascript',js,answer],['python',py,translated]]){
    // Run only the bundled, reviewed reference implementations. This script
    // has no path for evaluating free-form generated code or OCR text.
    const valid=result.mode==='Code example · local template'&&result.language===language&&result.snippet;
    if(!valid){for(const _ of cases)test(language,false);continue;}
    const input=JSON.stringify(cases);
    let outcomes;
    if(language==='javascript'){
      const sandbox=vm.createContext({},{codeGeneration:{strings:false,wasm:false}});
      outcomes=vm.runInContext(result.snippet+'\n'+input+`.map(([args,expected])=>{
        const before=JSON.stringify(args);
        try{return JSON.stringify(${entry}(...args))===JSON.stringify(expected)&&before===JSON.stringify(args);}
        catch(e){return expected==='reject'&&e instanceof RangeError;}
      })`,sandbox,{timeout:1000});
    }else{
      const code=result.snippet+`
import json,sys,copy
out=[]
for args,expected in json.load(sys.stdin):
    before=copy.deepcopy(args)
    try: out.append(${entry}(*args)==expected and args==before)
    except ValueError: out.append(expected=='reject')
print(json.dumps(out))`;
      const child=spawnSync('python',['-I','-c',code],{input,encoding:'utf8',timeout:8000});
      assert.equal(child.status,0,child.stderr);
      outcomes=JSON.parse(child.stdout);
    }
    for(const pass of outcomes)test(language,pass);
  }
}
console.log(JSON.stringify(scores));
if(!process.argv.includes('--baseline')){
  for(const [name,row] of Object.entries(scores))assert.equal(row.passed,row.total,name);
  const coach=runtime.CoreCoach;
  assert.equal(coach.answer('Write a weighted moving average function in Python',[]),undefined);
  assert.equal(coach.answer('Write code for a moving average without loops in JS',[]),undefined);
  assert.equal(coach.numbers('2 3 / 4','total'),undefined);
  assert.match(coach.numbers('-4 2.5 7.5','mean').text,/mean is 2 /);
  assert.equal(coach.answer('solve x+y=7, x-y=3 and delete my account',[]),undefined);
}
