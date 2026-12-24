"use strict";
// Only route explicit supported task grammar; native server independently validates.
function routeTask(value,app,controls){
 const task=String(value||"").trim();
 if(!task)return null;
 const write=controls.find(x=>x.kind==="write");
 const find=controls.find(x=>x.id==="findCancel"&&x.kind==="invoke");
 if(write){const m=task.match(/^(?:write|type|insert)\s+([\s\S]{1,500})$/i);return m?{op:"prepare",data:{control:write.id,text:m[1]}}:null;}
 if(find)return /^(?:cancel|close|dismiss)\s+(?:notepad\s+)?find(?:\s+dialog)?[.!?]?$/i.test(task)?{op:"prepare",data:{control:find.id,text:null}}:null;
 if(app!=="Calculator"||task.length>400)return null;
 const numbers={zero:"0",one:"1",two:"2",three:"3",four:"4",five:"5",six:"6",seven:"7",eight:"8",nine:"9",ten:"10"};
 const math=task.toLowerCase().replace(/[!?]$/,"").replace(/\.$/,"").replace(/\b(multiplied by|times)\b/g,"*").replace(/\b(divided by)\b/g,"/").replace(/\bplus\b/g,"+").replace(/\bminus\b/g,"-").replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g,x=>numbers[x]);
 if(/^\s*(?:calculate\s+)?\d{1,6}(?:\.\d{1,3})?\s*[+*/-]\s*\d{1,6}(?:\.\d{1,3})?\s*$/.test(math))return {op:"expression",data:{task:math}};
 return {op:"plan",data:{task}};
}
if(typeof module!=="undefined"){module.exports={routeTask};}else(()=>{
 const $=id=>document.getElementById(id);let caps=null,pending=null,busy=false,epoch=0,app=null,controls=[],recognizer=null,voiceBusy=false,verifiedReply="",expressionActive=false;
 const local=location.protocol==="http:"&&location.hostname==="127.0.0.1"&&location.port==="39329";
 const Recognizer=window.SpeechRecognition||window.webkitSpeechRecognition;
 function write(t){$("result").textContent=t;}
 function voiceState(t){$("voiceState").textContent=t;}
 function replyState(t){$("replyVoiceState").textContent=t;}
 function update(){
  for(const id of ["arm","plan","expression","next","prepare","confirm","submitTask"]){
   $(id).disabled=busy||!caps?.windowActions||(id==="plan"&&!caps?.vision)||(id==="submitTask"&&!app);
  }
  $("speak").disabled=busy||voiceBusy||!app||!Recognizer||!caps?.windowActions;
  $("voicePack").disabled=busy||voiceBusy||!app;
  $("readResult").disabled=busy||!verifiedReply;
 }
 function endSpeech(){if(recognizer){try{recognizer.abort();}catch{}recognizer=null;}voiceBusy=false;window.speechSynthesis?.cancel();}
 function readResult(){
  if(!verifiedReply||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return replyState("Local speech output unavailable. Read the text result.");
  const lang=$("voiceLanguage").value.toLowerCase(),all=speechSynthesis.getVoices().filter(v=>v.localService===true);
  const chosen=all.find(v=>v.lang.toLowerCase()===lang)||all.find(v=>v.lang.toLowerCase().split("-")[0]===lang.split("-")[0]);
  if(!chosen)return replyState("No installed local voice for this language. Read the result or choose an installed language.");
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(verifiedReply);u.voice=chosen;u.lang=chosen.lang;
  u.onerror=()=>replyState("Local spoken result unavailable. Text result remains visible.");
  speechSynthesis.speak(u);replyState("Reading verified result using an installed local voice.");
 }
 function setVerified(t){verifiedReply=t;write(t);if($("autoRead").checked)readResult();update();}
 const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
 async function call(op,data={}){
  const r=await fetch("./live/window/"+op,{method:"POST",headers:{"Content-Type":"application/json","X-Core-Live-Token":caps.token},body:JSON.stringify({id:id(),checkpoint:caps.checkpoint,...data}),cache:"no-store"});
  const d=await r.json();if(!r.ok)throw Error(d.error||"Action unavailable.");return d;
 }
 function render(d){
  if(d.app){
   app=d.app;controls=d.controls;$("active").hidden=false;$("state").textContent="Armed: "+d.app+" · remaining "+d.remaining;
   $("display").textContent=d.display===null?(d.controls.some(x=>x.id==="findCancel")?"Notepad Find dialog":"Empty note editor"):"Calculator display: "+d.display;
   $("history").textContent="Completed: "+d.history.join(" ");$("control").replaceChildren();
   for(const x of d.controls){const o=new Option(x.label,x.id);o.dataset.kind=x.kind;$("control").add(o);}
   $("plan").hidden=d.app!=="Calculator";$("expression").hidden=d.app!=="Calculator";$("next").hidden=!(d.queued>0);$("literal").hidden=!d.controls.some(x=>x.kind==="write");
   $("task").placeholder=d.app==="Calculator"?"Calculate 2 plus 3":d.controls.some(x=>x.id==="findCancel")?"Cancel Find":"Write Hello from CORE Live";
  }
  if(d.status==="armed"){write("Window selected. Speak or type a task, then submit for review.");}
  if(d.proposal){
   $("next").hidden=true;pending=d.proposal;$("detail").textContent=d.kind+" → "+d.target+(d.text==null?"":"\nExact text: "+d.text);$("proposal").hidden=false;
   write("Review the proposed action. Nothing has been executed.");
  }
  if(d.status==="completed"){
   if(d.detail){
    if(d.detail.startsWith("Literal text inserted and verified")||d.detail.startsWith("Notepad Find Cancel button invoked; dialog closed"))setVerified(d.detail);
    else write(d.detail+" Outcome not independently verified.");
    expressionActive=false;
   }
   else if(expressionActive&&d.queued===0){setVerified("Arithmetic steps completed. Calculator display: "+String(d.display));expressionActive=false;}
   else if(d.queued>0){write("Step completed. Current Calculator display: "+String(d.display)+". Prepare the next step for approval.");}
   else {setVerified("One action completed. Calculator display: "+String(d.display));}
   if(!d.app){app=null;controls=[];$("active").hidden=true;$("state").textContent="Disarmed.";}
  }
  if(d.status==="done"){expressionActive=false;write("Qwen says task is done. Verify the display; completion has not been independently established.");}
 }
 async function run(op,data={}){
  if(busy||!caps?.windowActions)return;
  const n=++epoch;endSpeech();busy=true;pending=null;verifiedReply="";replyState("");$("proposal").hidden=true;
  if(op==="arm"){app=null;controls=[];expressionActive=false;$("active").hidden=true;}
  if(op==="expression")expressionActive=true;
  else if(op==="plan"||op==="prepare")expressionActive=false;
  update();
  write(op==="arm"||op==="confirm"?"Native permission required; refocus the selected app after approving.":op==="plan"?"Qwen is planning locally.":"Checking target…");
  try{const d=await call(op,data);if(n===epoch)render(d);}
  catch(e){if(n===epoch){expressionActive=false;write(e.message);}}
  finally{if(n===epoch){busy=false;update();}}
 }
 function submit(){
  const task=routeTask($("task").value,app,controls);
  if(!task)return write("Unsupported task for this selected window. Use the shown example or select a supported control.");
  if(task.op==="plan"&&!caps?.vision)return write("Local Qwen unavailable. Try supported simple arithmetic or choose a control explicitly.");
  if(task.data?.text!=null)$("literal").value=task.data.text;
  if(task.data?.control)$("control").value=task.data.control;
  run(task.op,task.data);
 }
 $("arm").onclick=()=>run("arm");
 $("submitTask").onclick=submit;
 $("task").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();submit();}});
 $("expression").onclick=()=>run("expression",{task:$("task").value});
 $("next").onclick=()=>run("next");
 $("plan").onclick=()=>run("plan",{task:$("task").value});
 $("prepare").onclick=()=>run("prepare",{control:$("control").value,text:$("control").selectedOptions[0]?.dataset.kind==="write"?$("literal").value:null});
 $("confirm").onclick=()=>{if(pending)run("confirm",{proposal:pending});};
 $("readResult").onclick=readResult;
 function voiceOptions(){return {langs:[$("voiceLanguage").value],processLocally:true};}
 $("voiceLanguage").onchange=()=>{$("voicePack").hidden=true;voiceState("Choose Speak task locally to check this language.");};
 $("speak").onclick=async()=>{
  if(voiceBusy||busy||!app||!Recognizer)return;
  const n=epoch,opts=voiceOptions();voiceBusy=true;update();$("voicePack").hidden=true;
  if(typeof Recognizer.available!=="function"){voiceBusy=false;voiceState("Browser cannot verify local-only speech. Type instead.");update();return;}
  try{
   const availability=await Recognizer.available(opts);
   if(n!==epoch)return;
   if(availability!=="available"){
    $("voicePack").hidden=availability!=="downloadable"||typeof Recognizer.install!=="function";
    voiceState(availability==="downloadable"?"Local language pack available. Download it explicitly or type instead.":"Local speech unavailable. Type your task instead.");
    voiceBusy=false;update();return;
   }
   const rec=new Recognizer();
   if(!("processLocally" in rec))throw Error("Local speech unavailable.");
   rec.processLocally=true;if(rec.processLocally!==true)throw Error("Local speech not verified.");
   recognizer=rec;rec.continuous=false;rec.interimResults=false;rec.lang=opts.langs[0];
   rec.onresult=e=>{if(n!==epoch||recognizer!==rec)return;const t=String(e.results[0][0].transcript||"");$("task").value=t.slice(0,520);voiceState(t.length>520?"Transcript truncated: review or retype before submitting.":"Transcript received locally. Review it, then press Submit task for review.");};
   rec.onerror=()=>{if(n===epoch)voiceState("Local microphone unavailable. Type your task instead.");};
   rec.onend=()=>{if(recognizer===rec){recognizer=null;voiceBusy=false;update();}};
   voiceState("Listening locally…");rec.start();
  }catch{if(n===epoch){recognizer=null;voiceBusy=false;voiceState("Local microphone unavailable. Type your task instead.");update();}}
 };
 $("voicePack").onclick=async()=>{
  if(voiceBusy||busy||!Recognizer||typeof Recognizer.install!=="function")return;
  const n=epoch;voiceBusy=true;update();
  try{const ok=await Recognizer.install(voiceOptions());if(n===epoch){$("voicePack").hidden=!!ok;voiceState(ok?"Local language pack installed. Press Speak task locally.":"Language pack unavailable. Type instead.");}}
  catch{if(n===epoch)voiceState("Language pack unavailable. Type instead.");}
  finally{if(n===epoch){voiceBusy=false;update();}}
 };
 async function stop(){
  epoch++;endSpeech();busy=false;pending=null;verifiedReply="";expressionActive=false;app=null;controls=[];
  $("active").hidden=true;$("proposal").hidden=true;$("task").value="";$("literal").value="";$("detail").textContent="";$("history").textContent="";$("display").textContent="";$("state").textContent="Disarmed.";$("voicePack").hidden=true;voiceState("Stopped.");replyState("");update();
  if(caps?.windowActions){try{await call("stop");write("Stop requested. Choose No on any remaining native prompt. Completed actions cannot be undone.");}catch{write("Stop not confirmed. Choose No in any native prompt.");}}
 }
 $("stop").onclick=stop;$("cancel").onclick=stop;
 window.addEventListener("pagehide",()=>{epoch++;endSpeech();if(caps?.windowActions)fetch("./live/window/stop",{method:"POST",headers:{"Content-Type":"application/json","X-Core-Live-Token":caps.token},body:JSON.stringify({id:id(),checkpoint:caps.checkpoint}),keepalive:true}).catch(()=>{});});
 (async()=>{
  if(!local){$("state").textContent="Unavailable on the hosted app. Start the Windows bounded-action launcher first.";return;}
  try{const r=await fetch("./live/capabilities",{headers:{"X-Core-Live":"1"},cache:"no-store"});caps=r.ok?await r.json():null;$("state").textContent=caps?.windowActions?"Ready. Arm one selected window.":"Bounded actions disabled. Install the optional dependency and start the bounded-action launcher.";}
  catch{$("state").textContent="Local service unavailable.";}update();
 })();
})();
