const HOST_NAME='com.coreai.runtime';
const TRUSTED_ORIGIN='https://thakur543.github.io';
const TRUSTED_PATH='/CORE-AI-WEB/';

function validAction(action){return ['status','start','stop','restart'].includes(action);}
function callNative(action,sendResponse){
  chrome.runtime.sendNativeMessage(HOST_NAME,{action},response=>{
    const error=chrome.runtime.lastError;
    if(error){sendResponse({ok:false,error:error.message||'CORE AI native helper is not installed.'});return;}
    sendResponse(response||{ok:false,error:'Native helper returned no response.'});
  });
}
chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(sender.id!==chrome.runtime.id||!message||message.type!=='CORE_AI_RUNTIME')return false;
  if(!validAction(message.action)){sendResponse({ok:false,error:'Unsupported runtime action.'});return false;}
  callNative(message.action,sendResponse);return true;
});
chrome.runtime.onMessageExternal.addListener((message,sender,sendResponse)=>{
  let trusted=false;
  try{const page=new URL(sender.url||'');trusted=page.origin===TRUSTED_ORIGIN&&page.pathname.startsWith(TRUSTED_PATH);}catch(_){}
  if(!trusted||!message||message.type!=='CORE_AI_RUNTIME'){sendResponse({ok:false,error:'Runtime requests are accepted only from the official CORE AI website.'});return false;}
  if(!validAction(message.action)){sendResponse({ok:false,error:'Unsupported runtime action.'});return false;}
  callNative(message.action,sendResponse);return true;
});
