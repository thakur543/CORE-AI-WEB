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
let caps=null, stream=null, pending=null, proposed=null, speech=null, epoch=0;
const local = location.protocol==="http:" && location.hostname==="127.0.0.1" && location.port==="39329";
function result(message){$("result").textContent=message;}
function resetProposal() {proposed=null;$("proposal").hidden=true;}
function update(){ $("propose").disabled=!caps?.enabled||!!pending; $("confirm").disabled=!caps?.enabled||!!pending;
 $("analyze").disabled=!caps?.vision||!stream||!!pending; }
function clearFrame(){ $("pointer").hidden=true;$("frame").removeAttribute("src");$("capture").hidden=true; }
function actionId(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");}
async function boot(){
 if(!local){$("deviceState").textContent="Native controls are disabled on the public website and mobile browser.";update();return;}
 try{const r=await fetch("./live/capabilities",{headers:{"X-Core-Live":"1"},cache:"no-store"});
 caps=r.ok?await r.json():null;
 if(caps?.schema!=="core-live/1")caps=null;
 $("visionState").textContent=caps?.vision?"Qwen3.5-4B ready to analyze a selected frame locally.":"Qwen disabled; run the one-time setup and local Qwen launcher.";
 $("deviceState").textContent=caps?.enabled?"Windows local controls available. Each action requires a native confirmation.":"Native controls disabled. Launch the Windows preview with permission.";
 }catch{$("deviceState").textContent="Local preview service unavailable.";}
 update();
}
$("commands").addEventListener("submit",e=>{e.preventDefault();resetProposal();const cmd=parse($("command").value);if(!caps?.enabled||pending)return result("Native controls unavailable.");if(!cmd)return result("Unsupported command. Nothing was executed.");proposed=cmd;$("plan").textContent=labels[cmd];$("proposal").hidden=false;result("Review the proposed action.");});
$("discard").addEventListener("click",()=>{resetProposal();result("Proposal cancelled.");});
const request=(path,body)=>fetch("./live/"+path,{method:"POST",headers:{"Content-Type":"application/json","X-Core-Live-Token":caps.token},body:JSON.stringify({...body,checkpoint:caps.checkpoint}),cache:"no-store"});
$("confirm").addEventListener("click",async()=>{
 if(!caps?.enabled||!proposed||pending)return;const id=actionId();const cmd=proposed;
 pending={id};resetProposal();update();result("Waiting for native confirmation. Stop cancels pending execution.");
 try{const response=await request("execute",{id,command:cmd});const data=await response.json();if(pending?.id!==id)return;result(response.ok&&data.status==="completed"?(cmd==="observe"?"Foreground app: "+data.app:labels[cmd]+" requested successfully."):data.status==="declined"?"Declined. Nothing executed.":data.status==="stopped"?"Stopped.":data.error||"Action unavailable.");}catch{if(pending?.id===id)result("Connection failed; verify on the device before retrying.");}finally{if(pending?.id===id)pending=null;update();}
});
function stopVideo(){clearFrame();if(stream){for(const track of stream.getTracks())track.stop();stream=null;}$("screen").srcObject=null;$("screen").hidden=true;$("screenState").textContent="Screen sharing is off.";update();}
$("share").addEventListener("click",async()=>{if(!navigator.mediaDevices?.getDisplayMedia){$("screenState").textContent="Screen sharing isn't supported here.";return;}stopVideo();const n=++epoch;try{const next=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});if(n!==epoch){next.getTracks().forEach(t=>t.stop());return;}stream=next;$("screen").srcObject=stream;$("screen").hidden=false;$("screenState").textContent="Screen preview is local. Stop when finished.";stream.getVideoTracks()[0].addEventListener("ended",()=>{void stop();},{once:true});update();}catch{$("screenState").textContent="Screen access not granted."; }});
$("analyze").addEventListener("click",async()=>{
 if(!caps?.vision||!stream||pending)return;
 const task=$("command").value.trim();if(!task)return result("Describe what you want CORE Live to do.");
 const video=$("screen");if(!video.videoWidth||!video.videoHeight)return result("Wait for the shared window preview.");
 resetProposal();clearFrame();
 const c=document.createElement("canvas"),factor=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight));
 c.width=Math.max(1,Math.round(video.videoWidth*factor));c.height=Math.max(1,Math.round(video.videoHeight*factor));
 c.getContext("2d").drawImage(video,0,0,c.width,c.height);
 const frame=c.toDataURL("image/png");if(frame.length>2700000)return result("Frame too large. Share a smaller window.");
 const id=actionId();pending={id,kind:"vision"};update();$("frame").src=frame;$("capture").hidden=false;result("Qwen is analyzing one frame on this laptop. No cloud API.");
 try{const r=await request("vision",{id,task,frame});const data=await r.json();if(pending?.id!==id)return;
  const proposal=r.ok&&data.status==="proposal"&&data.brain==="Qwen3.5-4B (local)"?safeProposal(data.proposal):null;
  if(!proposal)return result(data.status==="stopped"?"Stopped.":"Local vision unavailable or returned an invalid response. Nothing was executed.");
  result("Qwen proposal: "+proposal.summary);
  if(proposal.action==="guide"){$("pointer").style.left=(proposal.x/10)+"%";$("pointer").style.top=(proposal.y/10)+"%";$("pointer").hidden=false;}
  else if(caps.enabled&&Object.hasOwn(labels,proposal.action)){
   proposed=proposal.action;$("plan").textContent="Qwen proposes: "+labels[proposed]+". Review before running.";$("proposal").hidden=false;
  }
 }catch{if(pending?.id===id)result("Local vision connection failed. No action executed.");}
 finally{if(pending?.id===id)pending=null;update();}
});
async function stop(){epoch++;stopVideo();resetProposal();if(speech){speech.abort();speech=null;}const id=pending?.id;pending=null;update();
 if(id&&(caps?.enabled||caps?.vision)){try{const r=await request("stop",{id});result(r.ok?"Stopped pending action. Choose No if the native dialog is still visible. Actions already completed cannot be undone.":"Stop request could not be confirmed; choose No in the native dialog.");}catch{result("Stop request failed; choose No in the native dialog.");}}else result("Session stopped.");}
$("stop").addEventListener("click",stop);window.addEventListener("pagehide",()=>{epoch++;stopVideo();if(speech)speech.abort();if(pending?.id&&(caps?.enabled||caps?.vision)){fetch("./live/stop",{method:"POST",headers:{"Content-Type":"application/json","X-Core-Live-Token":caps.token},body:JSON.stringify({checkpoint:caps.checkpoint,id:pending.id}),keepalive:true}).catch(()=>{});}});
const Recognizer=window.SpeechRecognition||window.webkitSpeechRecognition;
$("voice").disabled=!Recognizer;
$("voice").addEventListener("click",()=>{if(!Recognizer||speech)return;const rec=new Recognizer();speech=rec;rec.continuous=false;rec.interimResults=false;rec.lang=navigator.language||"en-IN";rec.onresult=e=>{$("command").value=e.results[0][0].transcript;result("Dictation received. Prepare and confirm manually.");};rec.onerror=()=>result("Dictation unavailable.");rec.onend=()=>{speech=null;};try{rec.start();}catch{speech=null;result("Dictation unavailable.");}});
boot();
})();
