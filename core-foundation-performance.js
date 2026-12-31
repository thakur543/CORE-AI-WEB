// Pure policy helpers; do not load models or send data.
(() => {
  'use strict';
  const normalize=value=>['auto','cpu','gpu'].includes(value)?value:'auto';
  function plan(mode,adapter,ram){
    mode=normalize(mode);
    if(mode==='cpu')return {layers:0,reason:'CPU selected',software:false};
    if(!adapter)return {layers:0,reason:'WebGPU unavailable',software:false};
    const info=adapter.info||{};
    const software=info.isFallbackAdapter===true||adapter.isFallbackAdapter===true||
      /swiftshader|llvmpipe|software|lavapipe|warp/i.test([info.vendor,info.architecture,info.device,info.description].filter(Boolean).join(' '));
    if(mode==='auto'&&software)return {layers:0,reason:'Software WebGPU skipped',software:true};
    if(mode==='gpu')return {layers:99999,reason:'Full WebGPU requested',software};
    return {layers:ram&&ram<8?12:99999,reason:'Automatic WebGPU requested',software};
  }
  function observedLayers(message){
    const m=String(message).match(/offloaded\s+(\d+)\s*(?:\/\s*\d+)?\s+layers\s+to\s+(?:GPU|WebGPU)/i);
    return m?Number(m[1]):null;
  }
  function backend(plan,layers){
    if(!plan.layers||layers===0)return {kind:'cpu',label:'CPU',layers:0,reason:plan.reason};
    if(Number.isInteger(layers)&&layers>0)return {kind:plan.software?'software-webgpu':'webgpu',label:plan.software?'WebGPU · software adapter':'WebGPU',layers,reason:plan.reason};
    return {kind:'unverified',label:'WebGPU requested · offload unverified',layers:null,reason:plan.reason};
  }
  function checkAnswer(value){return typeof value==='string'&&/^jupiter[.!]?$/i.test(value.trim());}
  window.CoreFoundationPerformance=Object.freeze({normalize,plan,observedLayers,backend,checkAnswer});
})();
