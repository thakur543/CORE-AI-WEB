// Navigation and local search share one, session-scoped view of the current transcript.
(() => {
  'use strict';
  const $=s=>document.querySelector(s),P=window.CoreProfile;
  const routes=[
    ['New chat','new','ask assistant conversation start thread'],
    ['Universal search','search','find command palette ctrl k'],
    ['General assistant','mode','everyday questions math patterns number sequences explanations science school study courses world knowledge language spelling reasoning algebra conversions','general'],
    ['Writing assistant','mode','editing drafting wording email summarization translation grammar documents','writing'],
    ['Code assistant','mode','programming debugging technical reasoning schema csv json validation','code'],
    ['Core Code','code','coding developer programming tasks audit import export javascript python html css salesforce apex workspace'],
    ['Plugins','plugins','apps hub connected accounts new prompt plugin code review research brief'],
    ['More','more','extra menu tools options'],
    ['Projects','projects','folder local files directory open close project'],
    ['Recents','sessions','chat history recent sessions saved conversations'],
    ['CORE Bot','bot','background assistant tasks reminders scheduler watch release activity'],
    ['Agent Studio','agents','create run edit agents project planner software engineer research analyst'],
    ['Knowledge & Memory','memory','profile account email phone login sign in log out logout sign out end guest session lock unlock create user feedback learn from chats corrections answers lessons recall facts preferences save chats privacy export backup restore delete'],
    ['MCP Connections','mcp','servers model context protocol'],
    ['Starred','starred','favorites bookmarks star saved chats'],
    ['Profile','profile','edit profile name email avatar photo theme appearance colour'],
    ['Runtime settings','settings','engines models browser inference status desktop core lm local legacy system'],
    ['Voice & language','voice','translation speech dictate microphone audio hands free voice chat'],
    ['Google apps','plugins','gmail calendar email inbox search messages google drive connections oauth'],
    ['Project files','code','open editor read save folder browse','openProjectFromCode'],
    ['Project intelligence','code','index overview symbols search include project context','projectIntelStatus'],
    ['Website builder','code','create page shop preview test design build site generate code','taskInput'],
    ['Online sources','settings','web search internet research time weather coordinates location','webToggleSettings'],
    ['Image generation','settings','art drawing pictures photos realistic local renderer photography artwork','imageLocal'],
    ['Photo & video editor','attach','media attachment upload image crop trim rotate resize edit text files'],

    ['Desktop runtime','settings','windows chrome loopback permission legacy wsl service connection start status browser inference','runtimeChoice'],
    ['Training','settings','research 516m checkpoints preview model','researchTraining'],
    ['Remote device','settings','mobile pair laptop url token tunnel','remoteUrlInput']
  ];
  const fold=x=>String(x).normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  function groups(turns){
    const threads=new Map();
    turns.forEach((t,i)=>{
      if(!t.threadId)return;
      if(!threads.has(t.threadId))threads.set(t.threadId,{id:t.threadId,items:[],updated:'',order:i});
      const entry=threads.get(t.threadId);
      entry.items.push(t);
      if(t.time>=entry.updated){entry.updated=t.time;entry.order=i;}
    });
    for(const row of threads.values()){
      row.items.sort((a,b)=>a.time.localeCompare(b.time));
      row.title=row.items[0].user.trim().replace(/\s+/g,' ')||'Chat';
    }
    return [...threads.values()].sort((a,b)=>b.updated.localeCompare(a.updated)||b.order-a.order);
  }
  function search(raw,threads,folder=''){
    const q=fold(raw),words=q.split(' '),all=x=>words.every(w=>x.includes(w));
    const features=routes.filter(([label,,alt])=>all(fold(label+' '+alt)))
      .sort((a,b)=>Number(fold(b[0]).startsWith(q))-Number(fold(a[0]).startsWith(q)));
    const chats=[];
    for(const row of threads){
      const title=row.title;
      let excerpt='',turn;
      if(q&&!all(fold(title))){
        const found=row.items.find(t=>all(fold(t.user+' '+t.assistant)));
        turn=found?.id;
        const content=found?fold(found.user+' '+found.assistant):fold(row.items.map(r=>r.user+'\n'+r.assistant).join('\n'));
        if(!all(content))continue;
        const i=content.indexOf(words[0]),start=Math.max(i-28,0);
        excerpt=(start?'…':'')+content.slice(start,start+130);
      }
      chats.push({title,id:row.id,excerpt,turn});
    }
    return {features,chats,folder:folder&&all(fold(folder+' project'))?folder:''};
  }
  const node=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
  let pageId=null,folder='',threads=[],update=()=>{},paint=()=>{},mounted=false;
  function project(name){folder=name;paint();}
  function select(id){pageId=id;update();}
  function bind({page,drawer,chat}){
    const dialog=$('#searchPanel'),input=$('#searchInput'),out=$('#findResults'),info=$('#findInfo');
    if(mounted||!dialog?.showModal)return;
    mounted=true;
    $('.nav-key').textContent=/Mac|iPad|iPhone/.test(navigator.platform)?'⌘ K':'Ctrl K';
    const menu=$('#morePanel'),more=$('#navMore'),recent=$('#recentHistory'),nav=$('#navDrawer');
    const profileMenu=$('#profileMenu'),profileButton=$('#navProfile');
    const small=()=>matchMedia('(max-width:760px)').matches;
    const showThread=(id,turn)=>{drawer(false);window.CoreChat.openThread(id,turn);};
    const order=new Map();
    let scope='';
    const guest=$('#navAvatar').firstElementChild.cloneNode(true);
    update=()=>{
      for(const [id,btn] of order){
        if(id===pageId)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current');
      }
    };
    paint=()=>{
      const entry=$('#navProject');
      entry.firstElementChild.textContent=folder||'No projects';
      entry.classList.toggle('has-project',!!folder);entry.title=folder||'Open Projects';
      if(dialog.open)find();
    };
    function refresh(){
      const state=P.view();
      scope=state.profile?'This profile only':'Guest tab only';
      threads=groups(state.turns);
      const avatar=$('#navAvatar'),details=P.personal(),display=details.name||'Guest';
      $('#navName').textContent=display;
      $('#profileMenuName').textContent=display;
      $('#personalProfileTitle').textContent=display;
      profileButton.setAttribute('aria-label',display+' account menu');
      profileButton.title=display+' · Account menu';
      $('#navUnlock').hidden=!!state.profile;
      if(details.photo){const img=document.createElement('img');img.src=details.photo;img.alt='';avatar.replaceChildren(img);}
      else if(state.profile||display!=='Guest')avatar.textContent=display.split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase();
      else avatar.replaceChildren(guest.cloneNode(true));
      const keep=document.activeElement,rows=[];
      order.clear();
      for(const {title,id} of threads){
        const b=node('button',title,'nav-item recent-chat');
        b.title=title;b.dir='auto';b.onclick=()=>showThread(id);
        if(keep?.parentNode===recent&&keep.title===title)b.dataset.refocus='1';
        order.set(id,b);rows.push(b);
      }
      if(!rows.length){
        const empty=node('button',state.profile?(state.settings.history?'No recent chats':'Turn on chat saving'):'Save chats with a profile','nav-item empty-recent');
        empty.onclick=()=>{drawer(false);if(state.profile)page('memory');else if(window.CoreAccountUI)window.CoreAccountUI.open('create');else window.CoreMemoryUI.profile('create');};
        rows.push(empty);
      }
      recent.replaceChildren(...rows);update();
      recent.querySelector('[data-refocus]')?.focus({preventScroll:true});
      if(dialog.open)find();
    }
    let delay,sticky=false;
    function hide(){
      clearTimeout(delay);menu.hidden=true;sticky=false;more.setAttribute('aria-expanded','false');
    }
    function show(pinned=false){
      clearTimeout(delay);sticky=sticky||pinned;
      menu.hidden=false;more.setAttribute('aria-expanded','true');
      const r=more.getBoundingClientRect();
      menu.style.left=Math.max(8,Math.min(r.right+6,innerWidth-menu.offsetWidth-10))+'px';
      menu.style.top=Math.max(8,Math.min(r.top-6,innerHeight-menu.offsetHeight-10))+'px';
    }
    const leave=()=>{if(!sticky)delay=setTimeout(hide,220);};
    more.onpointerenter=e=>{if(e.pointerType==='mouse'&&matchMedia('(hover:hover)').matches)show();};
    more.onpointerleave=menu.onpointerleave=leave;
    menu.onpointerenter=()=>clearTimeout(delay);
    more.onclick=e=>{if(sticky)hide();else{show(true);if(!e.detail)menu.querySelector('button').focus();}};
    more.onkeydown=e=>{if(['ArrowRight','ArrowDown'].includes(e.key)){e.preventDefault();show(true);menu.querySelector('button').focus();}};
    menu.onkeydown=e=>{
      const items=[...menu.querySelectorAll('button')],i=items.indexOf(document.activeElement);
      if(e.key==='ArrowLeft'){hide();more.focus();}
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
      }
    };
    menu.onclick=hide;
    for(const ev of ['pointerdown','focusin'])document.addEventListener(ev,e=>{
      if(!menu.hidden&&!menu.contains(e.target)&&!more.contains(e.target))hide();
    });
    window.addEventListener('resize',hide);$('.nav-scroll').addEventListener('scroll',hide);
    const profileItems=()=>[...profileMenu.querySelectorAll('button:not([hidden])')];
    function hideProfile(focus=false){
      profileMenu.hidden=true;profileButton.setAttribute('aria-expanded','false');
      if(focus)profileButton.focus({preventScroll:true});
    }
    function showProfile(){
      hide();profileMenu.hidden=false;profileButton.setAttribute('aria-expanded','true');profileItems()[0]?.focus({preventScroll:true});
    }
    profileButton.onclick=()=>profileMenu.hidden?showProfile():hideProfile(true);
    profileButton.onkeydown=e=>{
      if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();showProfile();}
    };
    profileMenu.onkeydown=e=>{
      const items=profileItems(),i=items.indexOf(document.activeElement);
      if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)&&items.length){
        e.preventDefault();
        const n=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
        items[n].focus();
      }
      if(e.key==='Tab')hideProfile(false);
    };
    for(const ev of ['pointerdown','focusin'])document.addEventListener(ev,e=>{
      if(!profileMenu.hidden&&!profileMenu.contains(e.target)&&!profileButton.contains(e.target))hideProfile(false);
    });
    window.addEventListener('resize',()=>hideProfile(false));
    function clear(){input.value='';out.replaceChildren();info.textContent='';}
    function close(){if(dialog.open)dialog.close();clear();}
    function route([,key,,anchor]){
      if(key==='search'){input.value='';find();input.focus();return;}
      close();
      if(key==='new')return chat();
      if(key==='more'){
        document.body.classList.remove('compact-nav');
        if(small())drawer(true);show(true);menu.querySelector('button').focus();return;
      }
      if(key==='mode'){
        page('command');document.querySelector('[data-mode="'+anchor+'"]')?.click();
        $($('#page-command').classList.contains('chat-active')?'#followupInput':'#promptInput').focus();return;
      }
      if(key==='voice'||key==='attach'){
        page('command');
        const active=$('#page-command').classList.contains('chat-active');
        $(key==='voice'?(active?'[data-voice="followupInput"]':'[data-voice="promptInput"]'):(active?'#followupAttachButton':'#attachButton')).click();return;
      }
      page(key);
      if(anchor)requestAnimationFrame(()=>{const el=$('#'+anchor);el?.scrollIntoView({block:'center'});el?.focus({preventScroll:true});});
    }
    function find(){
      const {features,chats,folder:hit}=search(input.value,threads,folder);
      out.replaceChildren();
      function result(title,tag,fn){
        const b=node('button','','find-hit');b.type='button';
        const text=node('span',title);text.dir='auto';b.append(text);
        if(tag)b.append(node('small',tag));b.onclick=fn;out.append(b);
      }
      function list(){
        if(!chats.length)return;
        out.append(node('h3','Recents'));
        for(const item of chats)result(item.title,item.excerpt,()=>{close();showThread(item.id,item.turn);});
      }
      if(!input.value.trim())list();
      if(hit){out.append(node('h3','Projects'));result(hit,'',()=>route(['','code']));}
      if(features.length){
        out.append(node('h3','Tools and settings'));
        for(const row of features)result(row[0],'',()=>route(row));
      }
      if(input.value.trim())list();
      const count=features.length+chats.length+Number(!!hit);
      if(!count)out.append(node('p','No matches. Try a tool name or a word from the conversation.'));
      info.textContent=count+' result'+(count===1?'':'s')+' · '+scope;
      out.scrollTop=0;
    }
    function open(){hide();drawer(false);clear();find();dialog.showModal();input.focus();}
    dialog.addEventListener('close',clear);$('#findClose').onclick=close;input.oninput=find;
    dialog.onclick=e=>{if(e.target===dialog&&!(e.clientX>=dialog.getBoundingClientRect().left&&e.clientX<=dialog.getBoundingClientRect().right&&e.clientY>=dialog.getBoundingClientRect().top&&e.clientY<=dialog.getBoundingClientRect().bottom))close();};
    dialog.onkeydown=e=>{
      if(e.isComposing)return;
      const list=[...out.querySelectorAll('button')];
      if(e.key==='Enter'&&e.target===input){e.preventDefault();list[0]?.click();}
      if(list.length&&['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();const i=list.indexOf(e.target),d=e.key==='ArrowDown'?1:-1;
        list[(i<0?(d===1?0:list.length-1):(i+d+list.length)%list.length)].focus();
      }
    };
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!profileMenu.hidden){e.preventDefault();e.stopPropagation();hideProfile(true);return;}
      if(e.key==='Escape'&&!menu.hidden){e.preventDefault();hide();more.focus();return;}
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();open();}
    },true);
    $('#navFind').onclick=open;$('#navNew').onclick=chat;
    $('#navFolder').onclick=()=>{page('projects');$('#openProjectFromProjects').click();};
    $('#navProject').onclick=()=>page(folder?'code':'projects');
    $('#navUnlock').onclick=()=>{hideProfile();drawer(false);if(window.CoreAccountUI)window.CoreAccountUI.open();else window.CoreMemoryUI.profile('unlock');};
    $('#profileMemory').onclick=()=>{hideProfile();page('memory');};
    $('#profileEdit').onclick=()=>{hideProfile();page('profile');};
    $('#profileSettings').onclick=()=>{hideProfile();page('settings');};
    $('#lockQuick').onclick=()=>{hideProfile();drawer(false);};
    $('#navCollapse').onclick=()=>{hide();hideProfile();document.body.classList.add('compact-nav');$('#navExpand').focus();};
    $('#navExpand').onclick=()=>{document.body.classList.remove('compact-nav');$('#navCollapse').focus();};
    window.addEventListener('coreprofile',e=>{
      if(e.detail.reset){close();hide();hideProfile();threads=[];pageId=null;$('.nav-scroll').scrollTop=0;}
      refresh();
    });
    refresh();paint();
  }
  window.CoreNav=Object.freeze({bind,groups,search,select,project});
})();
