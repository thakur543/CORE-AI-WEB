// Isolate Google's sign-in script from the workspace DOM. Loaded only on connect.
(() => {
  'use strict';
  const start=document.querySelector('#authorize'),notice=document.querySelector('#notice');
  const owner=window.opener;
  if(!owner){notice.textContent='Open this window from the CORE AI Plugin Hub.';return;}
  let initialized=false;
  window.addEventListener('message',e=>{
    if(initialized||e.origin!==location.origin||e.source!==owner||e.data?.type!=='core-google-init')return;
    const {scope,id,state}=e.data;
    if(!/^https:\/\/www\.googleapis\.com\/auth\/(?:gmail|calendar\.events)\.readonly$/.test(scope))return;
    initialized=true;
    document.querySelector('#access').textContent='Read-only access to '+(scope.includes('gmail')?'Gmail':'calendar events')+'. No messages will be sent or events changed.';
    const sdk=document.createElement('script');
    sdk.src='https://accounts.google.com/gsi/client';
    sdk.onerror=()=>{notice.textContent='Google sign-in was blocked. Check your browser settings.';};
    sdk.onload=()=>{
      start.disabled=false;
      start.onclick=()=>{
        start.disabled=true;
        try{
          const auth=window.google.accounts.oauth2;
          const client=auth.initTokenClient({client_id:id,scope,include_granted_scopes:false,prompt:'select_account',
            callback:res=>{
              const allowed=!res.error&&auth.hasGrantedAllScopes(res,scope);
              owner.postMessage({type:'core-google-result',state,scope,token:allowed?res.access_token:'',seconds:res.expires_in},location.origin);
              notice.textContent='Returning to CORE AI…';
            },error_callback:()=>{start.disabled=false;notice.textContent='Check popup permissions or close this window.';}});
          client.requestAccessToken();
        }catch{start.disabled=false;notice.textContent='Could not start Google authorization.';}
      };
    };
    document.head.append(sdk);
  });
  owner.postMessage({type:'core-google-ready'},location.origin);
})();
