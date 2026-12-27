"use strict";
(function(){
const commands = new Map([["open calculator","calculator"],["open notepad","notepad"],["inspect foreground app","observe"],["which app is active","observe"]]);
const normalize = text => text.toLowerCase().trim().replace(/\s+/g," ").replace(/[.!?]$/,"");
function parse(text){return commands.get(normalize(text))||null;}
function safeProposal(value){
 if(!value||typeof value!=="object"||Object.keys(value).sort().join(",")!=="action,summary,x,y"||!["none","guide","calculator","notepad","observe"].includes(value.action)||typeof value.summary!=="string"||value.summary.length<1||value.summary.length>240)return null;
 if(value.action==="guide"){if(![value.x,value.y].every(n=>Number.isInteger(n)&&n>=0&&n<=1000))return null;}
 else if(value.x!==null||value.y!==null)return null;
 return value;
}
if (typeof module!=="undefined"){module.exports={parse,safeProposal};return;}
const $=id=>document.getElementById(id), labels={calculator:"Open Windows Calculator once",notepad:"Open Windows Notepad once",observe:"Read only the foreground executable name once"};
const local=location.protocol==="http:"&&location.hostname==="127.0.0.1"&&location.port==="39329";
const Recognizer=window.SpeechRecognition||window.webkitSpeechRecognition;
const lang=navigator.language||"en-IN", options={langs:[lang],processLocally:true};
let caps=null,stream=null,pending=null,proposed=null,speech=null,epoch=0,previous=null,spoken="";
let active=false,starting=false,stopping=false,voiceWanted=false,voiceChecking=false,speaking=false,turnTimer=0,replyTimer=0;
const result=t=>$("result").textContent=t,voiceStatus=t=>$("voiceState").textContent=t;
let follow=null;
const guidance=t=>$("followState").textContent=t;
const hint="Type a visual question first. Follow checks changed frames locally for up to five minutes. Suggestions only. Avoid private screens.";
function endFollow(){
 if(follow){
  clearTimeout(follow.timer);clearTimeout(follow.deadline);
  follow.probe.width=follow.probe.height=0;follow.last=null;follow=null;
 }
 guidance(hint);
}
async function interrupt(){
 endFollow();voiceWanted=false;pauseVoice();clearSpoken();clearFrame();
 if(pending?.kind!=="vision"){update();return;}
 const id=pending.id,n=epoch;pending={kind:"cancelling",id};update();
 try{
  const r=await request("stop",{id});
  if(epoch===n&&pending?.id===id)result(r.ok?"Reply interrupted. You can change the task.":"Interrupt unconfirmed. Stop Live if needed.");
 }catch{if(epoch===n)result("Interrupt could not be confirmed. Check the local service.");}
 finally{if(epoch===n&&pending?.id===id){pending=null;update();}}
}
function snapshot(f){
 const c=f.probe,ctx=c.getContext("2d",{willReadFrequently:true});
 ctx.drawImage($("screen"),0,0,c.width,c.height);
 return ctx.getImageData(0,0,c.width,c.height).data;
}
function sceneChanged(a,b){
 if(!a||!b)return true;
 let count=0;
 for(let i=0;i<a.length;i+=4){
  if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>65&&++count>12)return true;
 }
 return false;
}
async function checkFrame(f){
 if(!active||follow!==f||!stream||document.hidden)return;
 try{
  if(!pending&&!speaking&&!proposed&&frameReady($("screen"))){
   const sample=snapshot(f);
   if(sceneChanged(f.last,sample)){
    f.last=sample;guidance("Reading a changed frame · suggestions only");
    await analyze(f.task,f);
   }
  }
  if(follow===f)f.timer=setTimeout(()=>void checkFrame(f),2500);
 }catch{if(follow===f){endFollow();guidance("Reading failed. Check the selected window and try again.");update();}}
}
$("followScreen").addEventListener("click",()=>{
 if(follow){void interrupt();return;}
 if(!local||!caps?.vision||!active||!stream||pending||proposed||document.hidden)return;
 const task=$("command").value.trim();
 if(!task||task.length>500||parse(task)){guidance("Enter a visual question such as “Where is the title?”");return;}
 voiceWanted=false;pauseVoice();clearSpoken();
 const probe=document.createElement("canvas");probe.width=128;probe.height=72;
 const f=follow={task,probe,count:0};
 f.deadline=setTimeout(()=>{if(follow===f)void stop();},300000);
 update();void checkFrame(f);
});
$("interrupt").addEventListener("click",()=>void interrupt());
$("command").addEventListener("input",()=>{if(follow||pending?.kind==="vision"||speaking)void interrupt();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&(active||starting))void stop();});
function resetProposal(){proposed=null;$("proposal").hidden=true;}
function update(){
 const working=!!pending||starting||stopping;
 const state=stopping?"Stopping":pending?"Working"+(stream?" · Sharing":""):starting?"Choose a screen":proposed?"Review action"+(stream?" · Sharing":""):speech?"Listening"+(stream?" · Sharing":""):speaking?"Speaking"+(stream?" · Sharing":""):active?(stream?"Ready · Sharing":"Ready · Text / voice"):"Ready";
 $("sessionState").textContent=follow?"Following · "+state:state;$("sessionState").dataset.working=String(working);
 $("share").disabled=!local||!(caps?.enabled||caps?.vision)||active||working;
 $("stop").disabled=stopping||(!active&&!starting&&!pending);
 $("voice").disabled=!active||working||!!proposed||voiceChecking||!Recognizer;
 $("voice").textContent=speech?"Pause mic":"Listen";
 $("command").disabled=!active||working&&pending?.kind!=="vision";
 $("guideControls").hidden=!caps?.vision||!active;
 $("followScreen").disabled=!follow&&(!stream||working||!!proposed);
 $("followScreen").textContent=follow?"End follow":"Follow screen changes";
 $("interrupt").hidden=!(pending?.kind==="vision"||speaking);
 $("analyze").disabled=!active||working||!!proposed;
 $("propose").disabled=!active||working||!caps?.enabled||!!proposed;
 $("confirm").disabled=!active||working||!caps?.enabled||!proposed;
}
function clearFrame(){$("pointer").hidden=true;$("frame").removeAttribute("src");$("capture").hidden=true;}
function actionId(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");}
async function boot(){
 if(!local){$("deviceState").textContent="Open the local Windows companion via your CORE Live shortcut for Qwen and device actions.";$("visionState").textContent="This hosted address cannot use the local companion.";update();return;}
 try{const r=await fetch("./live/capabilities",{headers:{"X-Core-Live":"1"},cache:"no-store"});caps=r.ok?await r.json():null;
 if(caps?.schema!=="core-live/1")caps=null;
 $("windowActionLink").hidden=!caps?.windowActions;
 $("visionState").textContent=caps?.vision?"Qwen3.5-4B ready · local only":"Qwen disabled. Run the one-time Qwen setup and launcher.";
 $("deviceState").textContent=caps?.enabled?"Windows local controls available. Native approval required for each action.":"Native actions unavailable; screen guidance only when Qwen is ready.";
 }catch{$("deviceState").textContent="Local preview service unavailable.";}
 update();
}
function pauseVoice(){clearTimeout(turnTimer);if(speech){const rec=speech;speech=null;try{rec.abort();}catch{}}update();}
function queueVoice(){
 clearTimeout(turnTimer);
 if(active&&voiceWanted&&!starting&&!stopping&&!pending&&!proposed&&!speech&&!voiceChecking&&!speaking)
  turnTimer=setTimeout(()=>{void beginVoice();},350);
}
function clearSpoken(){
 clearTimeout(replyTimer);speaking=false;window.speechSynthesis?.cancel();spoken="";$("read").disabled=true;update();
}
function readReply(){
 if(!spoken||!window.speechSynthesis||!window.SpeechSynthesisUtterance){voiceStatus("Local speech output unavailable.");queueVoice();return;}
 const voice=speechSynthesis.getVoices().find(v=>v.localService===true&&v.lang.toLowerCase().split("-")[0]===lang.toLowerCase().split("-")[0]);
 if(!voice){voiceStatus("No installed local voice for this language.");queueVoice();return;}
 pauseVoice();clearTimeout(replyTimer);speechSynthesis.cancel();speaking=true;const n=epoch;
 const u=new SpeechSynthesisUtterance(spoken);u.voice=voice;u.lang=voice.lang;
 const ended=()=>{if(n!==epoch)return;clearTimeout(replyTimer);speaking=false;update();queueVoice();};
 u.onend=ended;u.onerror=ended;
 try{speechSynthesis.speak(u);replyTimer=setTimeout(()=>{if(n===epoch){speechSynthesis.cancel();ended();}},30000);}catch{ended();}
 update();
}
$("read").addEventListener("click",readReply);
const request=(path,body,keepalive=false)=>fetch("./live/"+path,{method:"POST",headers:{"Content-Type":"application/json","X-Core-Live-Token":caps.token},body:JSON.stringify({...body,checkpoint:caps.checkpoint}),cache:"no-store",keepalive});
function propose(cmd,source){
 pauseVoice();proposed=cmd;$("plan").textContent=(source==="qwen"?"Qwen proposes: ":"Requested: ")+labels[cmd]+". Native confirmation is still required.";$("proposal").hidden=false;result("Review this supported action. Nothing has executed.");update();
}
$("discard").addEventListener("click",()=>{resetProposal();result("Proposal cancelled.");update();queueVoice();});
$("confirm").addEventListener("click",async()=>{
 if(!active||!caps?.enabled||!proposed||pending)return;const id=actionId(),cmd=proposed;pauseVoice();clearSpoken();pending={id,kind:"native"};resetProposal();update();result("Waiting for native confirmation. Stop cancels pending execution.");
 try{const response=await request("execute",{id,command:cmd});const data=await response.json();if(pending?.id!==id)return;
  const message=response.ok&&data.status==="completed"?(cmd==="observe"?"Foreground app: "+data.app:labels[cmd]+" requested successfully."):data.status==="declined"?"Declined. Nothing executed.":data.status==="stopped"?"Stopped.":data.error||"Action unavailable.";
  result(message);spoken=message;$("read").disabled=false;
 }catch{if(pending?.id===id)result("Connection failed; verify on the device before retrying.");}
 finally{if(pending?.id===id){pending=null;update();if(spoken&&$("autoRead").checked)readReply();else queueVoice();}}
});
function stopVideo(){clearFrame();if(stream){const old=stream;stream=null;for(const track of old.getTracks())track.stop();}$("screen").srcObject=null;$("screen").hidden=true;$("screenState").textContent="Screen sharing is off.";}
function frameReady(video){return video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0;}
async function waitFrame(video){
 try{await Promise.race([video.play(),new Promise(r=>setTimeout(r,3500))]);}catch{}
 if(!frameReady(video))await new Promise(resolve=>{
  const done=()=>{clearTimeout(t);video.removeEventListener("loadeddata",done);resolve();};
  const t=setTimeout(done,3500);video.addEventListener("loadeddata",done,{once:true});
 });
 // A decoded video frame is required before automatic speech can submit.
 // Wait for the next presented frame when supported; sources with no
 // changing pixels may not deliver another frame, so use the decoded one.
 if(frameReady(video)&&typeof video.requestVideoFrameCallback==="function")await new Promise(resolve=>{
  let cb;const done=()=>{clearTimeout(t);if(cb!==undefined)video.cancelVideoFrameCallback?.(cb);resolve();};
  const t=setTimeout(done,450);cb=video.requestVideoFrameCallback(done);
 });
 return frameReady(video);
}
$("share").addEventListener("click",async()=>{
 if(!local||active||stopping||!(caps?.vision||caps?.enabled))return;
 active=true;starting=true;voiceWanted=true;const n=++epoch;result("");voiceStatus("");update();
 if(navigator.mediaDevices?.getDisplayMedia){
  try{
   const next=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
   if(n!==epoch){next.getTracks().forEach(t=>t.stop());return;}
   stream=next;const video=$("screen");video.srcObject=stream;video.hidden=false;
   stream.getVideoTracks()[0].addEventListener("ended",()=>{void stop();},{once:true});
   $("screenState").textContent="Sharing locally · selected screen only.";
   const ready=await waitFrame(video);if(n===epoch&&!ready)$("screenState").textContent="Sharing selected screen; waiting for first decoded frame.";
  }catch{if(n===epoch)$("screenState").textContent="Screen permission declined. Voice and text only.";}
 }else $("screenState").textContent="Screen capture unsupported. Voice and text only.";
 if(n!==epoch)return;starting=false;update();void beginVoice();
});
async function analyze(task,monitor=null){
 if(!active||!caps?.vision||pending||proposed)return;
 const video=$("screen");let frame=null;
 resetProposal();clearFrame();pauseVoice();clearSpoken();
 if(stream){
  if(!frameReady(video)){result("The selected screen is not ready. Try speaking again.");queueVoice();return;}
  const c=document.createElement("canvas"),factor=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight));
  c.width=Math.max(1,Math.round(video.videoWidth*factor));c.height=Math.max(1,Math.round(video.videoHeight*factor));
  c.getContext("2d").drawImage(video,0,0,c.width,c.height);frame=c.toDataURL("image/png");
  if(frame.length>2700000){endFollow();update();result("Frame too large. Share a smaller window.");queueVoice();return;}
 }
 const id=actionId();pending={id,kind:"vision"};update();
 if(frame){$("frame").src=frame;$("capture").hidden=false;}result("Qwen is working locally. CPU inference can take a minute or more.");
 try{const r=await request("vision",{id,task,frame,...(previous?{context:previous}:{})});const data=await r.json();if(pending?.id!==id||pending.kind!=="vision")return;
  const p=r.ok&&data.status==="proposal"&&data.brain==="Qwen3.5-4B (local)"?safeProposal(data.proposal):null;
  if(!p){if(monitor)endFollow();result(data.status==="stopped"?"Stopped.":"Local Qwen unavailable or returned an invalid response. Nothing was executed.");return;}
  if(monitor){
   if(follow!==monitor||document.hidden||!stream)return;
   if(sceneChanged(monitor.last,snapshot(monitor))){
    clearFrame();result("The screen changed while the reply was being prepared. Checking again.");return;
   }
   guidance("Following locally · "+(++monitor.count)+(monitor.count===1?" reading":" readings")+" · change the task to interrupt");
  }
  result("Qwen: "+p.summary);previous={task,answer:p.summary};$("history").textContent="Previous task: "+task;spoken=p.summary;$("read").disabled=false;
  if(frame&&p.action==="guide"){$("pointer").style.left=(p.x/10)+"%";$("pointer").style.top=(p.y/10)+"%";$("pointer").hidden=false;result("Qwen: "+p.summary+" (See Details for suggested location.)");}
  else if(!monitor&&caps.enabled&&Object.hasOwn(labels,p.action)){propose(p.action,"qwen");result("Qwen: "+p.summary+" Review the action before running.");}
 }catch{if(pending?.id===id&&pending.kind==="vision"){if(monitor)endFollow();result("Local Qwen connection failed. No action executed.");}}
 finally{if(pending?.id===id&&pending.kind==="vision"){pending=null;update();if(spoken&&$("autoRead").checked)readReply();else queueVoice();}}
}
function routeTask(raw){
 const task=String(raw||"").trim().replace(/\s+/g," ");
 if(!active||starting||stopping||pending||proposed||!task||task.length>500)return false;
 if(/^(?:stop|stop live|रुको|ఆపు)$/.test(normalize(task))){void stop();return true;}
 endFollow();$("command").value=task;pauseVoice();const cmd=parse(task);
 if(cmd&&caps?.enabled){clearSpoken();propose(cmd,"direct");return true;}
 if(caps?.vision){void analyze(task);return true;}
 result("Unsupported task without local Qwen. Nothing was executed.");queueVoice();return false;
}
$("commands").addEventListener("submit",e=>{e.preventDefault();routeTask($("command").value);});
$("propose").addEventListener("click",()=>{if(!active||pending||proposed)return;endFollow();const cmd=parse($("command").value);if(!caps?.enabled||!cmd){result("Unsupported command. Nothing was executed.");return;}clearSpoken();propose(cmd,"direct");});
async function stop(){
 endFollow();
 const n=++epoch;active=false;starting=false;voiceWanted=false;voiceChecking=false;pauseVoice();previous=null;clearSpoken();$("history").textContent="";$("command").value="";stopVideo();resetProposal();$("details").open=false;
 const id=pending?.id;pending=null;stopping=!!id;voiceStatus("");update();
 if(id&&(caps?.enabled||caps?.vision)){try{const r=await request("stop",{id});if(n===epoch)result(r.ok?"Stopped pending action. Choose No if the native dialog is still visible. Completed actions cannot be undone.":"Stop request unconfirmed; choose No in the native dialog.");}catch{if(n===epoch)result("Stop request failed; choose No in the native dialog.");}}
 else result("Session stopped.");
 if(n===epoch){stopping=false;update();}
}
$("stop").addEventListener("click",()=>{void stop();});
window.addEventListener("pagehide",()=>{endFollow();epoch++;active=false;voiceWanted=false;pauseVoice();clearSpoken();stopVideo();const id=pending?.id;pending=null;update();if(id&&caps){request("stop",{id},true).catch(()=>{});}});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&(active||pending))void stop();});
async function beginVoice(){
 if(!active||!voiceWanted||starting||stopping||pending||proposed||speaking||speech||voiceChecking)return;
 if(!Recognizer||typeof Recognizer.available!=="function"){voiceWanted=false;voiceStatus("Verified local speech is unavailable in this browser. Type instead.");update();return;}
 const n=epoch;voiceChecking=true;update();
 try{
  const availability=await Recognizer.available(options);if(n!==epoch||!active||!voiceWanted)return;
  if(availability!=="available"){
   voiceWanted=false;$("voicePack").hidden=availability!=="downloadable"||typeof Recognizer.install!=="function";
   voiceStatus(availability==="downloadable"?"Download the local speech pack, or type instead.":"Verified local speech is unavailable. Type instead.");return;
  }
  const rec=new Recognizer();if(!("processLocally" in rec))throw Error("Local speech unsupported.");rec.processLocally=true;if(rec.processLocally!==true)throw Error("Local speech unavailable.");
  speech=rec;rec.continuous=false;rec.interimResults=true;rec.lang=lang;const seen=new Set();let submitted=false;
  rec.onresult=e=>{
   if(n!==epoch||speech!==rec||submitted||!active)return;
   const finals=[];for(let i=Number.isInteger(e.resultIndex)?e.resultIndex:0;i<e.results.length;i++){
    const row=e.results[i];if(!row?.isFinal){voiceStatus("Hearing · "+String(row?.[0]?.transcript||"").slice(0,120));continue;}if(seen.has(i))continue;seen.add(i);const t=String(row[0]?.transcript||"").trim();if(t)finals.push(t);
   }
   if(!finals.length)return;
   submitted=true;const task=finals.join(" ").trim();voiceStatus("Heard: "+task);
   // Invalidate recognition synchronously before sending; repeated final events and
   // interim snapshots cannot re-enter routeTask. No auto-generated browser click.
   pauseVoice();routeTask(task);
  };
  rec.onerror=()=>{if(n!==epoch||speech!==rec)return;voiceWanted=false;voiceStatus("Local microphone unavailable or no speech heard. Tap Listen to retry, or type.");};
  rec.onend=()=>{if(n!==epoch||speech!==rec)return;speech=null;voiceWanted=false;update();if(!submitted)voiceStatus("Listening ended. Tap Listen to try again.");};
  voiceStatus("Listening locally… speak a task.");rec.start();
 }catch{if(n===epoch){speech=null;voiceWanted=false;voiceStatus("Local microphone unavailable. Tap Listen or type.");}}
 finally{if(n===epoch){voiceChecking=false;update();}}
}
$("voice").addEventListener("click",()=>{if(speech){voiceWanted=false;pauseVoice();voiceStatus("Microphone paused.");}else if(active){endFollow();voiceWanted=true;void beginVoice();}});
$("voicePack").addEventListener("click",async()=>{if(!active||typeof Recognizer?.install!=="function")return;const n=epoch;try{const ok=await Recognizer.install(options);if(n!==epoch)return;voiceStatus(ok?"Local speech installed. Tap Listen.":"Language pack unavailable.");if(ok)$("voicePack").hidden=true;}catch{if(n===epoch)voiceStatus("Language pack unavailable.");}});
update();boot();
})();
