// Isolated world on CORE's own hosted workspace only. This channel accepts a bounded list of
// spoken navigation labels. No URL, code, coordinates, screenshots or text entry.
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
    delete dialog.dataset.pageControl;delete dialog.dataset.pageActions;delete dialog.dataset.pageNested;delete dialog.dataset.pageDisplay;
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
        if(response.state){dialog.dataset.pageControl=response.state;dialog.dataset.pageActions='4';dialog.dataset.pageNested='1';dialog.dataset.pageDisplay='1';}
        else window.postMessage({kind:'core-live-click-result',id:response.id,code:response.code,completed:response.completed},location.origin);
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
    if(!['core-live-click','core-live-action'].includes(data?.kind)||typeof data.label!=='string'||data.label.length>72||!/^[-a-f0-9]{36}$/.test(data.id))return;
    const op=data.kind==='core-live-click'?'click':data.op;
    if(op==='steps'){
      if(!Array.isArray(data.steps)||data.steps.length<1||data.steps.length>4)return;
      const steps=data.steps.map(step=>({action:step?.action,label:step?.label}));
      if(steps.some(step=>typeof step.label!=='string'||step.label.length>72||typeof step.action!=='string'||step.action.length>16))return;
      if(data.replaces!=null&&!/^[-a-f0-9]{36}$/.test(data.replaces))return;
      port.postMessage({kind:'click',op,label:'steps',id:data.id,steps,replaces:data.replaces});return;
    }
    if(op==='displayOn'||op==='displayOff'){
      if(!/^[-a-f0-9]{36}$/.test(data.replaces))return;
      port.postMessage({kind:'click',op,label:data.label,id:data.id,replaces:data.replaces});return;
    }
    if(!['click','scroll','point','repeatTarget','numbers','number','clear','findDisplay'].includes(op))return;
    port.postMessage({kind:'click',op,label:data.label,id:data.id});
  });
  sync();
})();
