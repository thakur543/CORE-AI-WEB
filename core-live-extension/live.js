// Isolated world on CORE's own hosted workspace only. This channel accepts one
// spoken control label. No URL, code, coordinates, screenshots or text entry.
(() => {
  'use strict';
  if(top!==self||location.origin!=='https://thakur543.github.io'||!/^\/CORE-AI-WEB\/(?:index\.html)?$/.test(location.pathname))return;
  let port=null,timer=null;
  const dialog=document.getElementById('coreLiveDialog');
  if(!dialog)return;
  const visible=()=>dialog.open&&dialog.dataset.floating==='true';
  function disconnect(){
    clearInterval(timer);timer=null;
    const old=port;port=null;old?.disconnect();
    delete dialog.dataset.pageControl;
  }
  function sync(){
    if(!visible()){disconnect();return;}
    if(port)return;
    try{
      const active=chrome.runtime.connect({name:'live-bar'});
      port=active;
      active.onDisconnect.addListener(()=>{if(port===active)disconnect();});
      active.onMessage.addListener(response=>{
        if(!visible()||port!==active)return;
        if(response.state)dialog.dataset.pageControl=response.state;
        else window.postMessage({kind:'core-live-click-result',id:response.id,code:response.code},location.origin);
      });
      timer=setInterval(()=>{if(visible())active.postMessage({kind:'ping'});else disconnect();},20000);
    }catch{disconnect();}
  }
  new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open','data-floating']});
  window.addEventListener('pagehide',disconnect);
  window.addEventListener('message',event=>{
    if(event.source!==window||event.origin!==location.origin||!visible()||!port)return;
    const data=event.data;
    if(data?.kind==='core-live-cancel'){port.postMessage({kind:'cancel'});return;}
    if(data?.kind!=='core-live-click'||typeof data.label!=='string'||data.label.length>72||!/^[-a-f0-9]{36}$/.test(data.id))return;
    port.postMessage({kind:'click',label:data.label,id:data.id});
  });
  sync();
})();
