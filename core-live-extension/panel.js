"use strict";
const $=id=>document.getElementById(id);let windowId,token=null,recognizer=null,voiceSequence=0,busy=false;
const setStatus=s=>$("status").textContent=s;
function hideReview(){token=null;$("review").hidden=true;$("summary").textContent=""}
async function call(kind,extra={}){try{return await chrome.runtime.sendMessage({kind,windowId,...extra})}catch(e){return {error:"Extension session ended. Click toolbar to re-arm."}}}
async function run(kind,extra={}){
 if(busy&&kind!=="stop")return;
 busy=true;const epoch=voiceSequence;try{
 const r=await call(kind,extra);if(epoch!==voiceSequence)return;
 if(r?.error){hideReview();setStatus(r.error);return}
 if(r?.review){token=r.token;$("summary").textContent=r.review;$("review").hidden=false;setStatus("Review required");return}
 hideReview();if(r?.status)setStatus(r.status);
 if(r?.controls){$("inventory").replaceChildren(...r.controls.map(c=>{const li=document.createElement("li");li.textContent=c.kind+" "+c.label;return li}));setStatus("Visible supported controls: "+r.controls.length)}
 if(r?.data){$("screen").src=r.data;$("screen").hidden=false;setStatus("Selected tab screenshot (local only).")}
 }finally{busy=false}
}
function halt(){voiceSequence++;if(recognizer){try{recognizer.abort()}catch{}recognizer=null};hideReview();$("task").value="";$("screen").removeAttribute("src");$("screen").hidden=true;$("inventory").replaceChildren();setStatus("Stopped.");void call("stop")}
$("stop").onclick=halt;
$("run").onclick=()=>run("command",{text:$("task").value});
$("task").onkeydown=e=>{if(e.key==="Enter")$("run").click()};
$("approve").onclick=()=>{const t=token;hideReview();if(t)run("approve",{token:t})};
$("reject").onclick=()=>{hideReview();run("reject")};
$("inspect").onclick=()=>run("inspect");$("capture").onclick=()=>run("capture");
$("mic").onclick=async()=>{
 if(recognizer)return;const epoch=++voiceSequence;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR||typeof SR.available!=="function"){setStatus("On-device speech unavailable; type command.");return}
 try{
 const state=await SR.available({langs:["en-IN"],processLocally:true});if(epoch!==voiceSequence)return;
 if(state!=="available"){setStatus("Install the browser's on-device English speech pack, or type.");return}
 const r=new SR();r.processLocally=true;r.lang="en-IN";r.continuous=false;r.interimResults=true;
 if(r.processLocally!==true)throw Error("On-device speech unavailable");
 recognizer=r;const finals=new Map(),seen=new Set();
 r.onresult=e=>{if(epoch!==voiceSequence)return;for(let i=e.resultIndex||0;i<e.results.length;i++){const x=e.results[i];if(x.isFinal&&!finals.has(i)){const v=x[0].transcript.trim(),k=v.toLowerCase().replace(/\s+/g," ");if(v&&!seen.has(k)){seen.add(k);finals.set(i,v)}}}};
 r.onerror=()=>{if(epoch===voiceSequence){recognizer=null;voiceSequence++;setStatus("Microphone unavailable; type or try again.")}};
 r.onend=()=>{if(epoch!==voiceSequence)return;recognizer=null;const v=[...finals.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join(" ");if(v){$("task").value=v;run("command",{text:v})}else setStatus("No final speech detected.")};
 setStatus("Listening locally…");r.start();
 }catch(e){recognizer=null;setStatus("Local speech unavailable; type.");}
};
window.addEventListener("pagehide",halt);
chrome.tabs.onActivated.addListener(info=>{if(info.windowId===windowId){hideReview();$("inventory").replaceChildren();$("screen").removeAttribute("src");$("screen").hidden=true}});
chrome.windows.getCurrent().then(w=>{windowId=w.id;run("state")});
