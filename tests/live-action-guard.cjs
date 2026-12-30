// Run the actual guide module in a small DOM fixture; browser tests separately
// cover actual event trust, animation, microphone and same-event stale finals.
const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm');
const nodes=new Map(),log=[];let active='command',panelOpen=true;
function node(id){
  if(nodes.has(id))return nodes.get(id);
  const listeners={};
  const n={id,value:'',checked:false,hidden:false,disabled:false,isConnected:true,children:[],
    dataset:{},textContent:'',addEventListener:(ev,f)=>listeners[ev]=f,
    replaceChildren(){this.children=[]},append(v){this.children.push(v)},
    dispatchEvent(e){listeners[e.type]?.(e)},removeAttribute(k){if(k==='data-planning')delete this.dataset.planning},
    scrollIntoView(){},focus(){},classList:{contains:k=>k==='active'&&id==='page-'+active}};
  n.click=()=>{if(id==='liveBack'){active='command';log.push(active)}else if(id.startsWith('nav-')){active=id.slice(4);log.push(active)}else n.onclick?.({isTrusted:false,currentTarget:n});};
  nodes.set(id,n);return n;
}
const document={getElementById:node,querySelector:s=>node('nav-'+s.match(/data-page="([^"]+)"/)?.[1]),createElement:()=>node('li'+Math.random()),hidden:false,body:node('body'),addEventListener(){},hasFocus:()=>true,activeElement:node('empty')};
const panel=node('coreLiveDialog');Object.defineProperty(panel,'open',{get:()=>panelOpen});
const window={CoreLiveDesk:{},CoreLiveSight:{watching:()=>false},CoreLiveInk:{clearPoint(){},close(){},known:()=>false},
 CoreLiveWorkflows:{classify:()=>null,normalize:q=>q,expand:s=>[s],usesBoard:()=>false,protectedText:()=>false},
 CoreBoard:{resetLive(){}},addEventListener(){}};
const ctx=vm.createContext({window,document,setTimeout,clearTimeout,Event:class{constructor(type){this.type=type}},matchMedia:()=>({matches:false}),console});
vm.runInContext(fs.readFileSync('live-guide.js','utf8'),ctx);
const g=window.CoreLiveGuide,review=node('liveReview'),rule=node('liveRules'),confirm=node('liveConfirm');
node('livePace').value='fast';
(async()=>{
  review.checked=true;
  let a=await g.direct('Open Projects');assert.equal(a.review,true);assert.deepEqual(log,[]);
  await g.direct(null,false,true);assert.deepEqual(log,[]);
  await g.direct(null,false,{isTrusted:false,currentTarget:confirm});assert.deepEqual(log,[]);
  await g.direct(null,false,{isTrusted:true,currentTarget:node('other')});assert.deepEqual(log,[]);
  a=await g.direct(null,false,{isTrusted:true,currentTarget:confirm});assert.equal(a.ok,true);assert.equal(active,'projects');
  // No event is required for policy changes to invalidate the running plan.
  review.checked=false;log.length=0;
  const delayed=g.direct('Open Assistant then Open Core Code');assert.deepEqual(log,['command']);
  await new Promise(r=>setTimeout(r,210));review.checked=true;
  a=await delayed;assert.equal(active,'command');assert.equal(panel.dataset.planning,'paused');assert.equal(a.review,true);
  await g.direct(null,false,{isTrusted:true,currentTarget:confirm});assert.equal(active,'code');
  // Stop clears the generation before the next step and invalidates old approval.
  review.checked=false;log.length=0;
  const stopped=g.direct('Open Projects then Open Assistant');assert.deepEqual(log,['projects']);
  g.resetPlan();await stopped;assert.deepEqual(log,['projects']);
  await g.direct(null,false,{isTrusted:true,currentTarget:confirm});assert.deepEqual(log,['projects']);
  // A changed deny rule pauses and a fresh approval still cannot override it.
  const revoked=g.direct('Open Assistant then Open Projects');assert.equal(active,'command');
  await new Promise(r=>setTimeout(r,210));rule.value='Never open Projects';rule.oninput();await revoked;assert.equal(panel.dataset.planning,'paused');
  a=await g.direct(null,false,{isTrusted:true,currentTarget:confirm});assert.equal(active,'command');assert.match(a.text,/block/);
  console.log('PASS actual guide: trusted review binding, stale/untrusted denial, policy revision, stop and revoked permission');
})().catch(e=>{console.error(e);process.exitCode=1});
