// Profile details are device-only; the online email action verifies ownership separately.
(() => {
  'use strict';
  const P=window.CoreProfile,$=s=>document.getElementById(s);
  const form=$('personalForm'),avatar=$('personalAvatar'),file=$('personalPhoto');
  let photo='',operation=0,saving=false;
  function renderPhoto(){
    avatar.replaceChildren();
    if(photo){const img=document.createElement('img');img.src=photo;img.alt='';avatar.append(img);}
    else avatar.textContent=($('personalName').value.trim()||'Guest').split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase();
    $('personalRemove').disabled=!photo||saving;
  }
  function refresh(){
    operation++;const p=P.personal();
    $('personalName').value=p.name;$('personalEmail').value=p.email;photo=p.photo;file.value='';
    $('personalStatus').textContent='';$('personalNote').textContent=p.saved?'Saved privately on this device.':'Guest changes last for this tab.';
    $('identityPanel').hidden=!p.signInEmail;
    $('identityAddress').textContent=p.signInEmail;
    $('identityChange').hidden=!p.online;
    $('identityChange').open=false;
    $('identityCurrent').value=p.online?p.signInEmail:'';$('identityPassword').value='';$('identityNew').value='';$('identityStatus').textContent='';
    renderPhoto();
  }
  $('personalName').addEventListener('input',renderPhoto);
  $('personalRemove').onclick=()=>{operation++;photo='';file.value='';renderPhoto();};
  file.addEventListener('change',async()=>{
    const input=file.files[0],op=++operation,g=P.current();file.value='';
    if(!input)return;
    try{
      if(!['image/png','image/jpeg','image/webp'].includes(input.type)||input.size>8*1024*1024)throw Error('Choose a JPG, PNG or WebP photo up to 8 MB.');
      const img=await createImageBitmap(input);
      try{
        if(op!==operation||g!==P.current())return;
        const c=document.createElement('canvas');c.width=c.height=256;
        const ctx=c.getContext('2d'),side=Math.min(img.width,img.height);
        ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);
        ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,256,256);
        photo=c.toDataURL('image/jpeg',.85);renderPhoto();
        $('personalStatus').textContent='Photo ready. Save profile to apply.';
      }finally{img.close();}
    }catch(e){if(op===operation&&g===P.current())$('personalStatus').textContent=e.message||'Could not read photo.';}
  });
  form.onsubmit=async e=>{
    e.preventDefault();if(saving)return;
    const g=P.current();saving=true;
    for(const el of form.elements)el.disabled=true;
    try{
      await P.personal({name:$('personalName').value,email:$('personalEmail').value,photo});
      if(g===P.current())$('personalStatus').textContent='Profile saved.';
    }catch(err){if(g===P.current())$('personalStatus').textContent=err.message||'Could not save profile.';}
    finally{saving=false;for(const el of form.elements)el.disabled=false;renderPhoto();}
  };
  $('identityForm').onsubmit=async e=>{
    e.preventDefault();const g=P.current(),submit=$('identitySubmit');
    if(submit.disabled)return;
    const pass=$('identityPassword').value;$('identityPassword').value='';
    submit.disabled=true;$('identityStatus').textContent='Verifying your account…';
    try{
      const result=await window.CoreAccounts.changeOnlineEmail($('identityCurrent').value,pass,$('identityNew').value,()=>g===P.current()&&document.querySelector('#page-profile').classList.contains('active'));
      if(g===P.current())$('identityStatus').textContent=result;
    }catch(err){if(g===P.current())$('identityStatus').textContent=err.message||'Could not verify your account.';}
    finally{submit.disabled=false;}
  };
  window.addEventListener('coreprofile',e=>{if(e.detail?.reset)refresh();});
  window.CorePersonalProfile=Object.freeze({refresh,leave(){operation++;$('identityPassword').value='';}});
  refresh();
})();
