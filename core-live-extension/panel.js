"use strict";
const $=id=>document.getElementById(id);let windowId,token=null,recognizer=null,voiceSequence=0,busy=false,paired=false,activeKind=null;
const LOCAL_PERMISSION="http://127.0.0.1/*";
function pairing(value){paired=!!value;$("pairState").textContent=paired?"Paired · read-only local Qwen":"Not paired";$("guide").disabled=!paired;$("qwenMic").disabled=!paired;$("pair").disabled=paired;}
function clearScreen(){$("screen").removeAttribute("src");$("screen").hidden=true;$("guidePointer").hidden=true;$("guideAnswer").textContent="";}
$("extensionId").textContent=chrome.runtime.id;
const setStatus=s=>$("status").textContent=s;
function hideReview(){token=null;$("review").hidden=true;$("summary").textContent=""}
async function call(kind,extra={}){try{return await chrome.runtime.sendMessage({kind,windowId,...extra})}catch(e){return {error:"Extension session ended. Click toolbar to re-arm."}}}
async function run(kind,extra={}){
 if(busy&&kind!=="stop")return;
 busy=true;activeKind=kind;const epoch=voiceSequence;try{
 const r=await call(kind,extra);if(epoch!==voiceSequence)return;
 if(r?.error){hideReview();setStatus(r.error);if(kind==="guide"||kind==="pair"){pairing(false);clearScreen();}return}
 if(typeof r?.paired==="boolean")pairing(r.paired);
 if(r?.review){token=r.token;$("summary").textContent=r.review;$("review").hidden=false;setStatus("Review required");return}
 hideReview();if(r?.status)setStatus(r.status);
 if(r?.controls){$("inventory").replaceChildren(...r.controls.map(c=>{const li=document.createElement("li");li.textContent=c.kind+" "+c.label;return li}));setStatus("Visible supported controls: "+r.controls.length)}
 if(r?.data){clearScreen();$("screen").src=r.data;$("screen").hidden=false;if(r.guide){$("guideAnswer").textContent=r.guide.summary;if(r.guide.action==="guide"){$("guidePointer").style.left=(r.guide.x/10)+"%";$("guidePointer").style.top=(r.guide.y/10)+"%";$("guidePointer").hidden=false;}setStatus("Local Qwen suggestion only · no action executed.");}else setStatus("Selected tab screenshot (local only).")}
 }finally{busy=false;activeKind=null}
}
function halt(){const epoch=++voiceSequence;if(recognizer){try{recognizer.abort()}catch{}recognizer=null};hideReview();$("task").value="";$("pairToken").value="";clearScreen();pairing(false);$("inventory").replaceChildren();setStatus("Stopped.");void call("stop").then(r=>{if(epoch===voiceSequence&&r?.status)setStatus(r.status);}).finally(()=>chrome.permissions.remove({origins:[LOCAL_PERMISSION]}).catch(()=>{}));}
$("stop").onclick=halt;
$("run").onclick=()=>run("command",{text:$("task").value});
$("task").onkeydown=e=>{if(e.key==="Enter")$("run").click()};
$("approve").onclick=()=>{const t=token;hideReview();if(t)run("approve",{token:t})};
$("reject").onclick=()=>{hideReview();run("reject")};
$("inspect").onclick=()=>run("inspect");$("capture").onclick=()=>run("capture");
$("allowLocal").onclick=async()=>{try{const ok=await chrome.permissions.request({origins:[LOCAL_PERMISSION]});setStatus(ok?"Local loopback permission granted. Now enter pairing token.":"Local connection permission declined.");}catch{setStatus("Local permission unavailable.")}};
$("pair").onclick=async()=>{if(busy)return;const code=$("pairToken").value.trim();$("pairToken").value="";if(!/^[A-Za-z0-9_-]{43}$/.test(code)){setStatus("Enter the 43-character local pairing token.");return;}if(!await chrome.permissions.contains({origins:[LOCAL_PERMISSION]})){setStatus("Allow local connection first.");return;}run("pair",{pairToken:code});};
$("guide").onclick=()=>{if(paired&&!busy){clearScreen();setStatus("Working locally · capturing one selected tab frame.");run("guide",{text:$("task").value,frameConsent:true});}};
async function listen(mode){
 if(recognizer||busy)return;const epoch=++voiceSequence;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR||typeof SR.available!=="function"){setStatus("On-device speech unavailable; type command.");return}
 try{
 const state=await SR.available({langs:["en-IN"],processLocally:true});if(epoch!==voiceSequence)return;
 if(state!=="available"){setStatus("Install the browser's on-device English speech pack, or type.");return}
 const r=new SR();r.processLocally=true;r.lang="en-IN";r.continuous=false;r.interimResults=true;
 if(r.processLocally!==true)throw Error("On-device speech unavailable");
 recognizer=r;const finals=new Map(),seen=new Set();
 r.onresult=e=>{if(epoch!==voiceSequence)return;for(let i=e.resultIndex||0;i<e.results.length;i++){const x=e.results[i];if(x.isFinal&&!finals.has(i)){const v=x[0].transcript.trim(),k=v.toLowerCase().replace(/\s+/g," ");if(v&&!seen.has(k)){seen.add(k);finals.set(i,v)}}}};
 r.onerror=()=>{if(epoch===voiceSequence){recognizer=null;voiceSequence++;setStatus("Microphone unavailable; type or try again.")}};
 r.onend=()=>{if(epoch!==voiceSequence)return;recognizer=null;const v=[...finals.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join(" ");if(v){$("task").value=v;if(mode==="guide"){if(!paired)return;clearScreen();setStatus("Working locally · capturing one selected tab frame.");run("guide",{text:v,frameConsent:true});}else run("command",{text:v})}else setStatus("No final speech detected.")};
 setStatus("Listening locally…");r.start();
 }catch(e){recognizer=null;setStatus("Local speech unavailable; type.");}
}
$("mic").onclick=()=>listen("command");$("qwenMic").onclick=()=>{if(paired)listen("guide");};
window.addEventListener("pagehide",halt);
function selectedChanged(){if(recognizer||activeKind==="guide"||activeKind==="pair")voiceSequence++;if(recognizer){try{recognizer.abort()}catch{}recognizer=null;}hideReview();$("inventory").replaceChildren();clearScreen();if(activeKind==="guide"||activeKind==="pair")pairing(false);if(paired)setStatus("Tab changed. Click the toolbar to re-arm before another Qwen capture.");}
chrome.tabs.onActivated.addListener(info=>{if(info.windowId===windowId)selectedChanged();});
chrome.tabs.onUpdated.addListener((id,info,tab)=>{if(tab.windowId===windowId&&tab.active&&(info.status==="loading"||info.url))selectedChanged();});
chrome.windows.getCurrent().then(w=>{windowId=w.id;run("state")});
