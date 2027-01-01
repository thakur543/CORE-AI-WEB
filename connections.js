// Connection results are ephemeral UI. They never enter the model or web context.
(() => {
  'use strict';
  const services={
    gmail:{title:'Gmail',scope:'gmail.readonly',intro:'Search your inbox. CORE requests read-only mail access and reads only the sender, subject and date of up to five matches.'},
    calendar:{title:'Google Calendar',scope:'calendar.events.readonly',intro:'Read the next five events on your primary calendar, optionally filtered by a search term.'}
  };
  const scopes=k=>'https://www.googleapis.com/auth/'+services[k].scope;
  const tokens=new Map(),outputs=new Set();
  const make=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
  const button=(text,fn)=>{const el=make('button',text);el.type='button';el.className='quiet-button';el.onclick=fn;return el;};
  let pending=null,clientId='';
  try{clientId=localStorage.getItem('core.google.client')||'';}catch{}
  const valid=id=>/^\d{4,30}-[a-z0-9_-]{8,100}\.apps\.googleusercontent\.com$/i.test(id);
  const changed=()=>window.dispatchEvent(new Event("coreconnections"));
  function connected(){return Object.keys(services).filter(k=>tokens.get(k)?.until>Date.now()).map(k=>({key:k,title:services[k].title}));}
  function clear(k){
    const record=tokens.get(k);
    if(record){clearTimeout(record.timer);record.abort.abort();tokens.delete(k);changed();}
    for(const item of outputs){
      if(!item.root.isConnected){outputs.delete(item);continue;}
      if(item.k===k){item.list.replaceChildren();item.query.value='';item.refresh();}
    }
  }
  function cancel(){
    if(pending){clearInterval(pending.timer);pending.popup.close();pending=null;}
  }
  function reset(){cancel();for(const k of Object.keys(services))clear(k);}
  function connect(k,id,status){
    if(!valid(id)){status.textContent='Enter a Google web client ID ending in .apps.googleusercontent.com. Never enter a password or client secret.';return;}
    cancel();
    const popup=window.open('./google-connect.html','_blank','popup,width=510,height=640');
    if(!popup){status.textContent='Allow pop-ups for CORE AI to sign in with Google.';return;}
    const deadline=Date.now()+180000;
    const state=crypto.randomUUID();
    const timer=setInterval(()=>{
      if(popup.closed||Date.now()>deadline){cancel();status.textContent='Connection cancelled or timed out.';}
    },600);
    pending={k,id,popup,timer,state,status};
    status.textContent='Continue in the Google connection window.';
  }
  window.addEventListener('message',e=>{
    if(!pending||e.origin!==location.origin||e.source!==pending.popup)return;
    const {k,id,popup,state,status}=pending;
    if(e.data?.type==='core-google-ready'){
      popup.postMessage({type:'core-google-init',scope:scopes(k),id,state},location.origin);
      return;
    }
    const data=e.data;
    if(data?.type!=='core-google-result'||data.state!==state)return;
    cancel();
    const ttl=Math.min(Number(data.seconds),3600)-30;
    if(!(ttl>0)||!data.token||data.scope!==scopes(k)){status.textContent='Access was not granted. Check the client ID, origin and Google permissions.';return;}
    if(clientId!==id){for(const key of tokens.keys())clear(key);}
    clientId=id;
    try{localStorage.setItem('core.google.client',id);}catch{}
    clear(k);
    tokens.set(k,{token:data.token,until:Date.now()+ttl*1000,timer:setTimeout(()=>clear(k),ttl*1000),abort:new AbortController()});
    for(const item of outputs){if(item.root.isConnected)item.refresh();}
    status.textContent='Connected for this session. Choose Search to read results here.';changed();
  });
  async function queryAPI(k,term,record,request=fetch){
    const google='https://www.googleapis.com/calendar/v3/calendars/primary/events';
    const mail='https://gmail.googleapis.com/gmail/v1/users/me/messages';
    const get=async url=>{
      const res=await request(url,{headers:{Authorization:'Bearer '+record.token},signal:record.abort.signal,
        credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'});
      if(!res.ok)throw Error(res.status===401?'expired':'unavailable');
      return res.json();
    };
    if(k==='calendar'){
      const params=new URLSearchParams({timeMin:new Date().toISOString(),singleEvents:'true',orderBy:'startTime',maxResults:'5',
        fields:'items(summary,start(dateTime,date))',q:term});
      return ((await get(google+'?'+params)).items||[]).slice(0,5).map(x=>[
        x.summary||'Busy',x.start?.dateTime?new Date(x.start.dateTime).toLocaleString():x.start?.date||'']);
    }
    const rows=(await get(mail+'?'+new URLSearchParams({maxResults:'5',q:term||'in:inbox',fields:'messages(id)'}))).messages||[];
    return Promise.all(rows.slice(0,5).map(async row=>{
      const msg=await get(mail+'/'+encodeURIComponent(row.id)+'?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date&fields=payload(headers)');
      const header=n=>msg.payload?.headers?.find(x=>x.name.toLowerCase()===n)?.value||'';
      return [header('subject')||'(no subject)',[header('from'),header('date')].filter(Boolean).join(' · ')];
    }));
  }
  function panel(where,k,term='',options={}){
    const service=services[k],root=make('section'),title=make('h3',service.title),status=make('p'),list=make('div'),query=make('input');
    root.className='connection-card';status.setAttribute('role','status');list.className='connection-results';
    query.type='search';query.autocomplete='off';query.placeholder=k==='gmail'?'e.g. is:unread':'Optional event title';query.value=term;query.maxLength=140;
    query.setAttribute('aria-label',service.title+' search');
    const setup=make('details'),id=make('input');
    id.value=clientId;id.placeholder='Google web client ID';id.setAttribute('aria-label',service.title+' web client ID');id.autocomplete='off';
    setup.append(make('summary','Connect '+service.title),make('p','Enable the '+service.title+' API in Google Cloud. Register this exact JavaScript origin on a web client and enter its public client ID.'),make('code',location.origin),id,
      button('Continue with Google',()=>connect(k,id.value.trim(),status)),make('p','Only the public client ID is saved. You can revoke access in your Google Account.'));
    const search=button('Search',async()=>{
      const entry=tokens.get(k);
      if(!entry||entry.until<=Date.now()){clear(k);status.textContent='Please reconnect to continue.';return;}
      search.disabled=true;list.replaceChildren();status.textContent='Reading up to five matches…';
      try{
        const data=await queryAPI(k,query.value.trim(),entry);
        if(entry!==tokens.get(k)||!root.isConnected)return;
        status.textContent=data.length?data.length+' shown · private to this view':'No matches.';
        for(const [heading,detail] of data){
          const row=make('article');row.append(make('strong',heading),make('p',detail));list.append(row);
        }
      }catch(error){
        if(entry!==tokens.get(k))return;
        if(error.message==='expired')clear(k);
        status.textContent='Could not read '+service.title+'. Check your connection, API and access permissions.';
      }finally{search.disabled=false;}
    });
    const disconnect=button('Disconnect',()=>{cancel();clear(k);});
    const clearView=button('Clear results',()=>{list.replaceChildren();query.value='';status.textContent='Cleared.';});
    const controls=make('div');controls.className='answer-actions';controls.append(search,clearView,disconnect);
    function refresh(){
      const live=tokens.has(k);setup.hidden=live;controls.hidden=query.hidden=!live;
      status.textContent=live?'Connected · read only':'Disconnected';
      if(!live&&clientId&&!id.value)id.value=clientId;
    }
    root.append(title,make('p',service.intro),setup,query,controls,status,list);
    if(k==='gmail'){
      const link=make('a','Open Gmail composer ↗');link.href='https://mail.google.com/mail/?view=cm&fs=1';link.target='_blank';link.rel='noopener noreferrer';root.append(link);
    }
    where.append(root);refresh();
    for(const x of outputs)if(!x.root.isConnected)outputs.delete(x);
    outputs.add({k,root,list,query,refresh});
    if(term&&!tokens.has(k))setup.open=true;
    if(options.autoSearch&&tokens.get(k)?.until>Date.now())search.click();
  }
  function mount(){
    const host=document.querySelector('#services');
    if(host)for(const key of Object.keys(services))panel(host,key);
  }
  function command(q){
    if(/[\n\r{}`]|^.{0,48}:\s/i.test(q))return null;
    const key=/\b(?:gmail|my (?:emails?|inbox|mail|messages))\b/i.test(q)?'gmail':/\b(?:google calendar|my (?:schedule|calendar|events|meetings))\b/i.test(q)?'calendar':'';
    if(!key||/^(?:what is|explain|how (?:do|can) i (?:write|code))/i.test(q))return null;
    return {key,term:q.match(/\b(?:for|matching|about)\s+(.+)/i)?.[1]?.slice(0,140)||(/\bunread\b/i.test(q)?'is:unread':'')};
  }
  // Selected connections route only the user's explicit read-only question.
  // This is a bounded metadata search, not an LLM answering from private bodies.
  function selectedCommand(k,q){
    if(!services[k]||typeof q!=='string')return null;
    const text=q.trim().slice(0,400);
    if(!text||/[\n\r{}`]/.test(text)||/^(?:(?:please|can you|could you|would you)\s+)*(?:send|forward|delete|trash|archive|mark as read|reply to|schedule|reschedule|cancel|create|edit|modify|invite|book)\b/i.test(text))return {key:k,unsupported:true};
    let term=text.match(/\b(?:for|matching|about|containing|with subject)\s+(.+)/i)?.[1]?.replace(/[?!.]+$/,'').trim()||'';
    if(k==='gmail'){
      const direct=text.match(/(?:^|\s)((?:from|to|subject|is|in|after|before|label):[^\n\r]+)/i);
      if(direct)term=direct[1].replace(/[?!.]+$/,'');
      else if(/\bunread\b/i.test(text))term=['is:unread',term].filter(Boolean).join(' ');
      else if(!term&&/\b(?:inbox|emails?|messages?|mail)\b/i.test(text))term='in:inbox';
    }
    const supported=!!term||/\b(?:show|find|search|list|read|check|next|upcoming|what|any|when|who|meeting|event|calendar|schedule|appointment)\b/i.test(text);
    return {key:k,term:term.slice(0,140),autoSearch:supported};
  }
  window.addEventListener('pagehide',reset);
  window.CoreConnections=Object.freeze({mount,panel,command,reset,queryAPI,connected,selectedCommand});
})();
