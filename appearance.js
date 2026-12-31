// Local appearance preferences. No network, storage keys or model calls.
(() => {
  'use strict';
  const root=document.documentElement, profile=window.CoreProfile;
  const media=matchMedia('(prefers-color-scheme: light)');
  const card=document.querySelector('.appearance-settings');
  const status=document.getElementById('appearanceStatus');
  const note=document.getElementById('appearanceNote');
  const reset=document.getElementById('appearanceReset');
  const options=[...card.querySelectorAll('input[type=radio]')];
  let pending=false, selected;
  function paint(prefs){
    selected=prefs;
    root.dataset.theme=prefs.mode==='system'?(media.matches?'light':'dark'):prefs.mode;
    root.dataset.accent=prefs.accent;
    root.dataset.themeMode=prefs.mode;
    document.querySelector('meta[name=theme-color]').content=root.dataset.theme==='light'?'#f4f6f9':'#080b12';
    for(const input of options)input.checked=input.value===(input.name==='uiTheme'?prefs.mode:prefs.accent);
    note.textContent=prefs.saved?'Your appearance preferences are saved in your encrypted local account.':'Guest changes last for this session. Sign in to save personal preferences.';
  }
  function refresh(){paint(profile.appearance());}
  async function save(mode,accent){
    if(pending)return;
    const member=profile.current();
    pending=true;status.textContent='';for(const el of [...options,reset])el.disabled=true;
    paint({...selected,mode,accent});
    try{
      await profile.appearance({mode,accent});
      if(member===profile.current())status.textContent='Appearance updated.';
    }catch(error){if(member===profile.current())status.textContent='Could not save this preference. '+(error.message||'Try again.');}
    finally{pending=false;for(const el of [...options,reset])el.disabled=false;refresh();}
  }
  for(const input of options)input.addEventListener('change',()=>{
    if(input.checked)void save(input.name==='uiTheme'?input.value:selected.mode,input.name==='uiAccent'?input.value:selected.accent);
  });
  reset.addEventListener('click',()=>void save('dark','violet'));
  media.addEventListener('change',()=>{if(selected?.mode==='system')refresh();});
  window.addEventListener('coreprofile',e=>{if(e.detail?.reset)status.textContent='';refresh();});
  refresh();
})();
