(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const INTEGRATED = 'http://127.0.0.1:39326';
  const LEGACY = 'http://127.0.0.1:39321';
  const isLocalWorkspace = ['http://localhost:39326',INTEGRATED].includes(location.origin);
  const choice = $('#runtimeChoice');
  choice.value = localStorage.getItem('coreai.inferenceEngine')==='foundation'?'foundation':'browser';
  function foundation(){return choice.value==='foundation';}
  function inBrowser(){return !remoteMode && ['browser','foundation'].includes(choice.value);}
  let browserFailure='',foundationInstalling=false;
  function base() { return choice.value==='legacy' ? LEGACY : (isLocalWorkspace ? location.origin : INTEGRATED); }
  function integrated() { return !remoteMode && choice.value==='integrated'; }
  let requestNumber = 0, verifiedRun = '';
  function offlineHelp() {
    if(inBrowser())return browserFailure||(foundation()?'Install the original 2.21B model in Runtime settings or check its status.':'Starting CORE-LM in this browser…');
    if(remoteMode) return 'The paired laptop is unreachable. Check the tunnel and its token.';
    if(!integrated()) return 'The legacy service on 39321 is offline. Select CORE AI 0.17.0 in Runtime settings to use the checked chat models.';
    return 'Desktop service on 39326 is unavailable. Choose Browser in Runtime settings to use CORE-LM here, or start the optional desktop service.';
  }
  function resetConnection() {
    requestNumber++;
    verifiedRun='';
    inferenceVerified=false;
    status(null);
  }
  function modelKey(h) {
    return JSON.stringify([runtimeUrl(''),h?.checkpoint,h?.coding?.run]);
  }
  function confirmModel(health,result,url) {
    if(url!==runtimeUrl('/generate') || (integrated() &&
       (result.checkpoint!==health.checkpoint || result.run_id!==health.run_id ||
        result.coding_run!==health.coding.run || result.engine!=='CORE-LM'))) {
      resetConnection();
      throw new Error('The runtime or checkpoint changed. Check status before sending again.');
    }
  }
  const CONTROL_BASE = 'http://127.0.0.1:39322';
  let history = [], busy = false, connected = false, loaded = false, inferenceVerified = false, toastTimer;
  // Pairing secrets live only in this tab's active runtime.
  let remoteMode=false, remoteBase='', remoteToken='';
  for(const k of ['coreai.remoteToken','coreai.remoteBase','coreai.remoteMode'])sessionStorage.removeItem(k);
  function runtimeUrl(path) { return remoteMode ? remoteBase.replace(/\/$/, '') + '/remote' + path : base() + path; }
  function runtimeHeaders(headers={}) { return remoteMode ? Object.assign({}, headers, {Authorization:'Bearer '+remoteToken}) : headers; }
  function updateRemoteUi() {
    const laptopActions=$('.remote-laptop-actions'); if(laptopActions) laptopActions.hidden=remoteMode;
    const mode=$('#remoteModeStatus');
    if(mode) mode.textContent=remoteMode ? 'REMOTE DEVICE MODE · '+remoteBase : 'LOCAL DEVICE MODE · this computer';
    const url=$('#remoteUrlInput'), token=$('#remoteTokenInput');
    if(url && remoteBase) url.value=remoteBase;
    if(token)token.value='';
    ['#startRuntimeButton','#stopRuntimeButton','#startCoreLmFromChrome','#stopCoreLmFromChrome'].forEach(sel=>{const el=$(sel);if(el)el.disabled=remoteMode;});
    const connect=$('#connectRuntimeButton'), settingsConnect=$('#connectCoreLmButton');
    if(connect) connect.textContent=remoteMode?'Check remote status':'Check status';
    if(settingsConnect) settingsConnect.textContent=remoteMode?'Check remote status':'Check status';
  }
  let threadId = newThreadId(),leavingPage=false,openThreadSerial=0;
  // Store only an opaque conversation selector for this tab, never messages
  // or an identity. The unlocked encrypted vault remains the sole source.
  const activeThreadKey='core-ai.open-chat/1';
  function activeThread(){try{return sessionStorage.getItem(activeThreadKey)||'';}catch{return '';}}
  function clearActiveThread(){try{sessionStorage.removeItem(activeThreadKey);}catch{}}
  function rememberThread(id){
    if(!window.CoreProfile.canRestoreThread(id)){clearActiveThread();return;}
    try{sessionStorage.setItem(activeThreadKey,id);}catch{}
  }
  window.addEventListener('pagehide',()=>{leavingPage=true;},{capture:true});
  window.addEventListener('pageshow',()=>{leavingPage=false;},{capture:true});
  function newThreadId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'thread-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,10);
  }
  function toast(message) {
    const el = $('#toast'); el.textContent = message; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
  }
  function browserStatus(data) {
    const ready=Boolean(data?.loaded);
    const adapter=data?.text_adapter;const v12=adapter==='V12',trained=adapter==='Local trained';
    const state=ready?(inferenceVerified?'INFERENCE OK':'READY'):(browserFailure?'RETRY':'LOADING');
    $('#runtimeLabel').textContent='BROWSER · '+state;
    $('#engineStatus').textContent=state;
    $('#engineSub').textContent=ready?(data.foundation?'CORE-LM · '+(data.backend_label||'local')+' · answers + code':'CORE-LM · answers + code'):offlineHelp();
    $('#coreLmEndpointText').textContent='On this device · no loopback connection';
    $('#coreLmStatusLine').textContent=ready?(data.foundation?(trained?'Private trained adapter loaded locally. ':v12?'V12 adapter loaded locally. ':'Original foundation loaded locally. ')+(data.backend_label||'Local')+(data.backend==='cpu'&&data.backend_reason?' ('+data.backend_reason+')':'')+(Number.isInteger(data.gpu_layers)&&data.gpu_layers>0?' · '+data.gpu_layers+' GPU layers':'')+'. The model cannot control your device.':'CORE-LM verified. Answers, technical topics and code use the same model.'):offlineHelp();
    $('#activeCheckpoints').textContent=ready?(data.foundation?(adapter?adapter+' · 65,536 trained adapter parameters\n':'')+'Original 2.21B foundation · 2,213,241,664 source model parameters\n4-bit language weights + BF16 vision projector · '+data.run_id+'\n'+(data.backend_label||'Local inference'):'Browser · '+Number(data.chat_parameters).toLocaleString('en-US')+' parameters\nCORE-LM · '+data.run_id):'';
    $('#foundationPanel').hidden=!foundation();
    $('#researchTraining').textContent='One shared checkpoint runs all chat tasks. Private conversations stay separate from model training.';
    $('#researchPreview').hidden=true;
    $('#startCoreLmFromChrome').hidden=true;
    $('.local-card').classList.toggle('runtime-online',ready);
    $('#connectCoreLmButton').textContent=browserFailure?'Retry browser':'Check status';
    choice.disabled=busy||foundationInstalling;$('#foundationAcceleration').value=window.CoreFoundation.acceleration();$('#foundationText option[value=trained]').disabled=!window.CoreProfile?.trainedAdapter();$('#foundationText').value=window.CoreFoundation.textVariant();$('#foundationAcceleration').disabled=$('#foundationText').disabled=!foundation()||busy||foundationInstalling;
  }
  function status(data) {
    connected = Boolean(data && data.ok);
    loaded = Boolean(data && data.loaded);
    if (!connected || !loaded || verifiedRun!==modelKey(data)) inferenceVerified = false;
    $('.runtime-indicator').classList.toggle('ready',connected&&loaded);
    if(inBrowser()){browserStatus(data);return;}
    $('#connectCoreLmButton').textContent=remoteMode?'Check remote status':'Check status';
    const paired = integrated() && loaded && data?.contract==='core-workspace/1';
    $('#coreLmEndpointText').textContent=remoteMode?'Paired laptop':base();
    $('#activeCheckpoints').textContent=paired ?
      'Chat · CORE-LM '+data.version+' · '+Number(data.chat_parameters).toLocaleString('en-US')+' parameters\nAnswers · '+data.run_id+'\nCode · '+data.coding.run :
      (loaded ? 'Other runtime · '+(data.checkpoint||'checkpoint not reported') : 'No verified chat checkpoint');
    $('#researchTraining').textContent='The live workspace uses one CORE-LM checkpoint. Experimental candidates remain offline and are not loaded into chat.';
    $('#researchPreview').hidden=true;
    choice.disabled=remoteMode||busy;
    $('#startCoreLmFromChrome').hidden=remoteMode||integrated();
    const state = !connected ? 'OFFLINE' : (!loaded ? 'NO MODEL' : (inferenceVerified ? 'INFERENCE OK' : 'SERVER ONLINE'));
    $('#engineStatus').textContent = state;
    $('#engineSub').textContent = !connected
      ? 'Local inference service is not responding.'
      : (!loaded ? 'Server online · no active checkpoint found'
        : (inferenceVerified ? 'CORE-LM has completed a chat generation successfully.' : 'Checkpoint found · first chat request has not yet been verified.'));
    const statusLine = $('#coreLmStatusLine');
    if (statusLine) statusLine.textContent = !connected
      ? 'OFFLINE · The local inference endpoint is not responding.'
      : (!loaded ? 'CONNECTED · No active checkpoint was found.' : (inferenceVerified ? 'CONNECTED · Chat generation verified.' : 'CONNECTED · Server responds; chat generation not yet verified.'));
    const runtimeLabel = $('#runtimeLabel');
    if (runtimeLabel) runtimeLabel.textContent = !connected
      ? (remoteMode ? 'REMOTE · OFFLINE' : 'LOCAL · OFFLINE')
      : (!loaded ? 'LOCAL · NO MODEL' : (inferenceVerified ? (remoteMode ? 'REMOTE · INFERENCE OK' : 'LOCAL · INFERENCE OK') : (remoteMode ? 'REMOTE · SERVER UP' : 'LOCAL · SERVER UP')));
    $('.local-card').classList.toggle('runtime-online', connected && loaded);
    const runtimeStatusButton = $('#connectRuntimeButton');
    if (runtimeStatusButton) runtimeStatusButton.textContent = connected ? 'CORE-LM connected ✓' : 'Check status';
    if(paired){
      $('#engineSub').textContent='CORE-LM '+data.version+' · answers + code';
      if(runtimeLabel) runtimeLabel.textContent='0.9.5 · '+(inferenceVerified?'INFERENCE OK':'READY');
    }
    if(!connected && statusLine) statusLine.textContent=offlineHelp();
    const startButton = $('#startRuntimeButton');
    if (startButton) startButton.textContent = connected ? 'CORE-LM connected ✓' : '▶ Start CORE-LM';
  }
  const MODE_PRESETS = {
    general: {label:'General assistant', instruction:'You are CORE AI, a helpful general assistant. Answer clearly, accurately and honestly. State uncertainty when needed.'},
    code: {label:'Code assistant', instruction:'You are CORE AI in code mode. Give correct, secure, runnable code with concise explanations. Never claim tests were run unless they were.'},
    writing: {label:'Writing assistant', instruction:'You are CORE AI in writing mode. Produce clear, natural writing in the requested tone while preserving the intended meaning.'},
    action: {label:'Action planner · preview', instruction:'Select a supported tool and propose a plan. Only user-confirmed local calculations may execute.'},
  };
  let selectedMode = 'general', selectedPlugin = '';
  const attachments = [];
  const ATTACHMENT_EXTENSIONS = new Set(['.txt','.md','.markdown','.csv','.json','.js','.cjs','.mjs','.ts','.tsx','.jsx','.py','.html','.htm','.css','.scss','.xml','.yml','.yaml','.toml','.sql','.log','.sh','.ps1','.bat','.cmd']);
  const MAX_ATTACHMENT_FILE_BYTES = 256 * 1024;
  const MAX_ATTACHMENT_CONTEXT_CHARS = 1800;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function renderInlineMarkdown(value) {
    return escapeHtml(value)
      .replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  }
  function renderMarkdown(value) {
    const parts = String(value).split(/\x60{3}([\s\S]*?)\x60{3}/g);
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        const code = part.replace(/^\s*[\w+#.-]+\s*\n/, '');
        return '<pre><code>' + escapeHtml(code) + '</code></pre>';
      }
      const lines = part.split(/\r?\n/);
      const output = [];
      let paragraph = [];
      let listType = '';
      const flushParagraph = () => {
        if (paragraph.length) output.push('<p>' + paragraph.map(renderInlineMarkdown).join('<br>') + '</p>');
        paragraph = [];
      };
      const closeList = () => {
        if (listType) output.push(listType === 'ol' ? '</ol>' : '</ul>');
        listType = '';
      };
      for (const line of lines) {
        const heading = line.match(/^(#{1,3})\s+(.+)$/);
        const bullet = line.match(/^\s*[-*]\s+(.+)$/);
        const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);
        const quote = line.match(/^>\s?(.*)$/);
        if (!line.trim()) { flushParagraph(); closeList(); continue; }
        if (heading) {
          flushParagraph(); closeList();
          const level = heading[1].length;
          output.push('<h' + level + '>' + renderInlineMarkdown(heading[2]) + '</h' + level + '>');
        } else if (bullet || numbered) {
          flushParagraph();
          const nextType = bullet ? 'ul' : 'ol';
          if (listType !== nextType) { closeList(); listType = nextType; output.push('<' + listType + '>'); }
          output.push('<li>' + renderInlineMarkdown((bullet || numbered)[1]) + '</li>');
        } else if (quote) {
          flushParagraph(); closeList();
          output.push('<blockquote>' + renderInlineMarkdown(quote[1]) + '</blockquote>');
        } else if (/^\s*([-*_]\s*){3,}$/.test(line)) {
          flushParagraph(); closeList(); output.push('<hr>');
        } else {
          closeList(); paragraph.push(line);
        }
      }
      flushParagraph(); closeList();
      return output.join('');
    }).join('');
  }
  function renderAttachments() {
    const markup = attachments.map(item =>
      '<span class="attachment-chip"><span class="attachment-chip-name" title="' + escapeHtml(item.name) + '">📎 ' + escapeHtml(item.name) + '</span>' +
      '<button type="button" data-remove-attachment="' + escapeHtml(item.id) + '" aria-label="Remove ' + escapeHtml(item.name) + '">×</button></span>'
    ).join('');
    ['#attachmentList','#chatAttachmentList'].forEach(selector => {
      const host = $(selector);
      if (host) host.innerHTML = markup;
    });
  }
  function updateModeUi() {
    const config = MODE_PRESETS[selectedMode] || MODE_PRESETS.general;
    const label = $('#agentModeLabel');
    if (label) label.textContent = selectedMode==='general'?'Automatic':config.label;
    document.querySelectorAll('#responsePresets [data-mode]').forEach(item => item.setAttribute('aria-pressed',String(item.dataset.mode===selectedMode)));
  }
  async function addAttachments(fileList, folder=false) {
    const owner=window.CoreProfile.current(),thread=threadId;
    const valid=()=>owner===window.CoreProfile.current()&&thread===threadId;
    const allFiles=Array.from(fileList || []);
    // Directory picker includes only files the user explicitly selects. Do not
    // read hidden directories, credentials, binary or oversized files.
    const files=folder?allFiles.filter(f=>{
      const path=f.webkitRelativePath||f.name;
      return path.split('/').every(part=>part&&!part.startsWith('.')&&!/^(?:node_modules|__pycache__|credentials|secrets|passwords|private[-_]?key)(?:[._-]|$)/i.test(part))&&ATTACHMENT_EXTENSIONS.has(f.name.slice(f.name.lastIndexOf('.')).toLowerCase())&&f.size<=MAX_ATTACHMENT_FILE_BYTES;
    }).slice(0,Math.max(0,5-attachments.length)):allFiles;
    if(folder&&!files.length){toast('No supported text documents in this folder, or the five-file limit is reached.');return;}
    if (!files.length) return;
    if(files.some(f=>window.CoreMedia?.kind(f))){
      if(files.length!==1||attachments.length){toast('Choose one photo or video on its own.');return;}
      const file=files[0];
      attachments.push({id:newThreadId(),name:file.name,size:file.size,media:file});
      renderAttachments();
      toast('Ready for local editing. Describe the changes and press Send.');
      return;
    }
    if(attachments.some(f=>f.media)){toast('Send the media edit first, or remove its attachment.');return;}
    let added = 0;
    for (const file of files) {
      const dot = file.name.lastIndexOf('.');
      const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
      if (!ATTACHMENT_EXTENSIONS.has(ext)) {
        toast(file.name + ': unsupported. Attach text, code, Markdown, JSON or CSV files.');
        continue;
      }
      if (file.size > MAX_ATTACHMENT_FILE_BYTES) {
        toast(file.name + ': larger than 256 KB. Choose a smaller text file.');
        continue;
      }
      if (attachments.length >= 5) {
        toast('You can attach up to 5 files to one message.');
        break;
      }
      try {
        const content = await file.text();
        if(!valid())return;
        if (content.includes('\0')) {
          toast(file.name + ': this appears to be a binary file and cannot be attached as text.');
          continue;
        }
        attachments.push({id:newThreadId(), name:file.name, size:file.size, content});
        added++;
      } catch (error) {
        toast('Could not read ' + file.name + ': ' + (error.message || String(error)));
      }
    }
    renderAttachments();
    if (added) toast(added + ' text file' + (added === 1 ? '' : 's') + ' attached locally.'+(folder&&allFiles.length>added?' Other folder files were skipped (unsupported, hidden, oversized or over the limit).':''));
  }
  function buildAttachmentContext(items) {
    let remaining = MAX_ATTACHMENT_CONTEXT_CHARS;
    const chunks = [];
    for (const item of items) {
      if (remaining <= 0) break;
      const slice = item.content.slice(0, remaining);
      const truncated = slice.length < item.content.length;
      chunks.push('[ATTACHED FILE: ' + item.name + (truncated ? ' · excerpt truncated' : '') + ']\n' + slice);
      remaining -= slice.length;
    }
    return chunks.join('\n\n');
  }

  function options(method, extra={}) {
    const defaults={method,mode:'cors',cache:'no-store'};
    if(!remoteMode) defaults.targetAddressSpace='loopback';
    return Object.assign(defaults,extra);
  }
  async function checkRuntime(show=true) {
    const id=++requestNumber;
    if(inBrowser()){
      browserFailure='';
      if(foundation()&&!loaded)status(null);
      try{
        await window.BrowserLM.select(choice.value);
        if(foundation())$('#coreLmStatusLine').textContent='Checking and loading the local 2.21B model…';
        const h=await window.BrowserLM.start();
        if(!inBrowser()||id!==requestNumber)return null;
        status(h);
        if(show)toast('Browser models are ready.');
        return h;
      }catch(error){
        if(inBrowser()&&id===requestNumber){
          browserFailure=foundation()?(error.message||'Could not load the local 2.21B model.'):'Could not start the browser model. Refresh online, then retry in Runtime settings.';
          status(null);if(show)toast(browserFailure);
        }
        return null;
      }
    }
    try {
      const r=await fetch(runtimeUrl('/health'),options('GET',{
        headers:runtimeHeaders(),signal:AbortSignal.timeout(6000)
      }));
      if(!r.ok) throw new Error('HTTP '+r.status);
      const h=await r.json();
      if(id!==requestNumber) return null;
      if(h?.ok!==true) throw new Error('Invalid health response');
      if(integrated() && (h.contract!=='core-workspace/1'||h.engine!=='CORE-LM'||h.version!=='0.9.5'||
         !h.checkpoint||!h.run_id||!h.coding?.run||(!isLocalWorkspace && !h.web_enabled))) {
        status(null);
        $('#coreLmStatusLine').textContent='Unexpected runtime. Use the matching CORE AI 0.17.0 launcher.';
        if(show) toast($('#coreLmStatusLine').textContent);
        return null;
      }
      status(h);
      if(show) toast(h.loaded?'Connected to '+(h.version||'CORE-LM')+'.':'The service needs a checkpoint.');
      return h;
    } catch(error) {
      if(id!==requestNumber) return null;
      status(null);
      if(show) toast(offlineHelp());
      return null;
    }
  }

  async function callLocalController(action) {
    let response;
    try {
      response = await fetch(CONTROL_BASE + '/control', options('POST', {
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({action}),
        signal: AbortSignal.timeout(action === 'start' || action === 'restart' ? 125000 : 20000)
      }));
    } catch (error) {
      throw new Error('CORE AI could not reach its local WSL auto-start helper at ' + CONTROL_BASE + '. Install the one-time CORE AI Web Auto-Start helper from your complete bundle, then allow this site Local Network access in Chrome.');
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || ('Local controller returned HTTP ' + response.status));
    return data;
  }

  function append(role, text, error=false) {
    const row = document.createElement('article');
    row.className = 'turn ' + role;
    const avatar = document.createElement('div');
    avatar.className = 'turn-avatar';
    avatar.textContent = role === 'user' ? 'Y' : 'C';
    avatar.setAttribute('aria-hidden','true');
    const content = document.createElement('div');
    content.className = 'message ' + role + (error ? ' error' : '');
    if (role === 'assistant' && !error) content.innerHTML = renderMarkdown(text);
    else content.textContent = text;
    if(role==='assistant'&&document.createElementNS){
      const body=document.createElement('div');body.className='response-body';
      body.append(content);row.append(avatar,body);
    }else row.append(avatar, content);
    $('#messages').appendChild(row);
    $('#messages').scrollTop = $('#messages').scrollHeight;
    return content;
  }
  function displayBrowserReply(el,reply){
    el.textContent='';
    el.classList.add('browser-reply');
    if(reply.language||['form','jsEven','reverse','fizz','factorial'].includes(reply.topic)){
      const pre=document.createElement('pre'),code=document.createElement('code');
      if(reply.snippet&&reply.explanation)el.append(document.createTextNode(reply.explanation));
      code.textContent=reply.snippet||reply.text;pre.append(code);el.append(pre);
      const btn=document.createElement('button');btn.type='button';btn.className='secondary-button';
      btn.textContent='Copy code';
      btn.onclick=async()=>{try{await navigator.clipboard.writeText(reply.snippet||reply.text);btn.textContent='Copied ✓';}catch{toast('Select the code and copy it manually.');}};
      el.append(btn);
      if(reply.snippet&&reply.check){
        const note=document.createElement('p');note.textContent='Checks to run — '+reply.check;el.append(note);
      }
    }else el.textContent=reply.text;
    el.title=reply.mode;
  }
  async function showSite(answer,site,valid,ticket){
    let plan=site;
    const summary=await window.CoreSites.create(answer,site,toast,valid,async next=>{
      plan=next;
      if(!ticket||!valid())return;
      try{
        if(!await window.CoreProfile.updateSite(ticket,next)&&valid())toast('Chat saving is paused. Download HTML to keep your changes.');
      }catch{if(valid())toast('Could not save the catalogue. Download HTML to keep your changes.');}
    });
    if(valid()&&answer.classList.contains('site-reply')){
      const open=document.createElement('button');open.className='quiet-button';open.textContent='Continue in Core Code';
      open.onclick=()=>{if(valid()){setPage('code');board?.openSite(plan);}};
      answer.append(open);
    }
    return summary;
  }
  function toolsForReply(el,question,text,ticket,valid,options={}){
    if(!question||window.LessonEngine.secret.test(question)||window.CoreConnections?.command(question)||window.CoreDatasetLearning?.command(question))return;
    const attribution=Array.isArray(options.lookup?.sources)?options.lookup.sources.slice(0,12).filter(x=>x&&typeof x.title==='string'&&window.CoreLookup?.safeLink(x.url)):[];
    if(attribution?.length)text+='\n\nSources and attribution:\n'+attribution.map(x=>x.title.slice(0,160)+' '+window.CoreLookup.safeLink(x.url)).join('\n');
    window.CoreMemoryUI.actions(el,{question,text,ticket,valid,canLearn:!options.special,
      retry:()=>{
        if(busy)return toast('Wait for this reply to finish.');
        if(options.attachment)return toast('Attach the original file and send the request again.');
        if($('#includeProjectContext')?.checked)return toast('Turn off project context before retrying a saved request.');
        if(window.LessonEngine.intent(question)?.kind==='forget')return toast('Send the request yourself to remove a saved fact.');
        const latest=ticket&&window.CoreProfile.view().turns.find(t=>t.id===ticket.id);
        send('#followupInput',{question,site:latest?.site||options.site});
      }
    });
  }
  async function send(inputId,retry=null) {
    const input = $(inputId);
    const message = retry?.question||input.value.trim();
    const sentAttachments = retry?[]:attachments.slice();
    const chosenPlugin=retry?'':selectedPlugin;
    closeComposerMenu();
    if ((!message && !sentAttachments.length) || busy) return;
    const media=sentAttachments.find(a=>a.media)?.media;
    let requestText = message || (media?'Edit this '+(window.CoreMedia.kind(media)==='video'?'video':'photo'):'Please review and summarize the attached file.');
    if(requestText.length>12000){toast('Keep a brief under 12,000 characters.');return;}
    if(requestText.length>4000&&!media&&!window.CoreSites?.request(requestText)){
      toast('Use up to 4,000 characters for chat or 12,000 for a website brief.');return;
    }
    const attachmentNames = sentAttachments.map(item => item.name);
    const userHistoryText = requestText + (attachmentNames.length ? '\n[Attached files: ' + attachmentNames.join(', ') + ']' : '');
    const displayText = userHistoryText;
    const attachmentContext = media?'':buildAttachmentContext(sentAttachments);

    busy = true;
    choice.disabled=true;$('#foundationAcceleration').disabled=$('#foundationText').disabled=true;
    $('#sendButton').disabled = true;
    $('#followupSend').disabled = true;
    $('#page-command').classList.add('chat-active');
    $('#chatPanel').classList.remove('hidden');
    const member=window.CoreProfile.current(), thread=threadId;
    const current=()=>member===window.CoreProfile.current() && thread===threadId;
    const userTurn={role:'user',content:userHistoryText,private:true};
    history.push(userTurn);
    window.CoreNav?.select(threadId);
    append('user',displayText);
    if(!retry)input.value = '';
    attachments.splice(0, sentAttachments.length);
    selectedPlugin='';renderPluginSelection();
    renderAttachments();
    const answer = append('assistant','Checking local memory…');
    const buddy=window.CoreBuddy?.begin('chat',chosenPlugin?'research':sentAttachments.length?'files':window.CoreBuddy.workKind(requestText,selectedMode));
    let buddyOutcome='done';
    let language=null,privateView=!!sentAttachments.length,corrected=false;
    let ticket,transcript='',localFollowup=false,drawing=null,sitePlan=null,lookupMeta=null,learned='';
    const saveError=()=>{if(current())toast('Chat not saved. Check your profile and available device storage.');};
    answer.setAttribute('dir','auto');
    try {
      if(chosenPlugin){
        if(history.at(-1)===userTurn)history.pop();
        privateView=true;window.CoreImages?.forget();window.CoreOnline?.forget();
        const request=window.CoreConnections?.selectedCommand(chosenPlugin,requestText);
        answer.textContent='';
        if(sentAttachments.length||$('#includeProjectContext')?.checked||remoteMode||window.LessonEngine.secret.test(requestText)){
          answer.textContent='Remove attachments, project context, remote mode and sensitive details before using a connected plugin.';
        }else if(!window.CoreConnections?.connected().some(x=>x.key===chosenPlugin)){
          answer.textContent='That plugin is not connected anymore. Reconnect it in Plugins and send your question again.';
        }else if(!request||request.unsupported){
          answer.textContent='This connected plugin is read-only. You can search email metadata or view upcoming calendar events; sending, editing, deleting and other changes are not supported.';
        }else window.CoreConnections.panel(answer,request.key,request.term,{autoSearch:request.autoSearch});
        // Unlike ordinary chat, selected private plugin queries/results never
        // enter the saved conversation or later model context.
        return;
      }
      const learnRequest=window.CoreDatasetLearning?.command(requestText);
      if(learnRequest){
        window.CoreBuddy?.phase(buddy,'files');
        privateView=true;window.CoreOnline?.forget();window.CoreImages?.forget();
        if(sentAttachments.length||remoteMode||$('#includeProjectContext')?.checked){
          answer.textContent='For dataset learning, turn off remote and project context and use a separate file or public URL in Knowledge & Memory.';
        }else{
          answer.textContent=learnRequest.kind==='status'?window.CoreDatasetUI.status():'Pair the local trainer, review the dataset source and start 2.21B adapter fine-tuning. The foundation weights stay frozen.';
          const btn=document.createElement('button');btn.className='quiet-button';btn.type='button';btn.textContent='Dataset learning';
          btn.onclick=()=>{if(current())window.CoreDatasetUI.open(learnRequest);};answer.append(btn);
          const progress=document.createElement('p');progress.setAttribute('role','status');progress.className='live-note';
          const refreshDataset=()=>{if(current()&&answer.isConnected)progress.textContent=window.CoreDatasetUI.status();else window.removeEventListener('coredataset',refreshDataset);};
          window.addEventListener('coredataset',refreshDataset);answer.append(progress);refreshDataset();
          if(learnRequest.kind==='train'&&!retry)window.CoreDatasetUI.open(learnRequest);
        }
        history.push({role:'assistant',content:'',private:true});return;
      }
      const protectedReply=CoreWorkbench.policy(requestText,attachmentContext);
      if(protectedReply){
        window.CoreOnline?.forget();privateView=true;
        displayBrowserReply(answer,protectedReply);
        history.push({role:'assistant',content:'',private:true});
        return;
      }
      // Explicit experimental mode: CORE-LM must see the request before any
      // legacy feature-routing or execution. Only explicit local calculator or consented observation clicks may run.
      if(selectedMode==='action'){
        privateView=true;window.CoreOnline?.forget();window.CoreImages?.forget();
        if(!inBrowser()||sentAttachments.length||$('#includeProjectContext')?.checked||window.LessonEngine.secret.test(requestText)){
          answer.textContent='Use the verified browser CORE-LM with a non-sensitive text request only. No action was executed.';
        }else{
          answer.textContent='CORE-LM is selecting a tool…';
          const result=await window.BrowserLM.ask({question:requestText,mode:'action'});
          if(!current())return;
          displayBrowserReply(answer,result);
          // Only a user click on this local, read-only calculator can execute.
          if(result.plan?.status==='proposal'&&result.plan.selected==='calculation'&&result.plan.steps?.[0]?.tool==='calculator.compute'){
            const run=document.createElement('button');run.type='button';run.className='secondary-button';run.textContent='Run local calculator';
            run.onclick=async()=>{
              if(!current()||run.disabled||!inBrowser())return;
              run.disabled=true;
              try{
                const response=await window.BrowserLM.ask({question:requestText,mode:'action_execute'});
                if(!current())return;
                const report=document.createElement('p');report.textContent=response.text;
                answer.append(report);
                run.textContent=response.plan?.executed===true?'Calculation completed':'Calculation not executed';
              }catch{if(current()){run.textContent='Calculation failed';run.disabled=false;}}
            };
            answer.append(run);
          }
          // This branch is reachable only in the separate opt-in local Windows
          // preview. The public website never contacts any localhost service.
          if(result.plan?.status==='proposal'&&result.plan.selected==='desktop_observe'&&
             result.plan.steps?.[0]?.tool==='desktop.observe'){
            const note=document.createElement('p');
            note.textContent='Foreground observation requires the opt-in local Windows preview. No device data has been read.';
            answer.append(note);
            if(location.origin==='http://127.0.0.1:39328'){
              try{
                const capability=await fetch('/action/capabilities',{headers:{'X-Core-Action-Preview':'1'},cache:'no-store'}).then(r=>r.ok?r.json():null);
                if(current()&&capability?.schema==='core-action-preview/1'&&capability.desktop_observe===true&&
                   capability.checkpoint===result.plan.checkpoint&&typeof capability.token==='string'){
                  const inspect=document.createElement('button');inspect.type='button';inspect.className='secondary-button';
                  inspect.textContent='Inspect foreground app once';
                  note.textContent='The Windows preview can request native permission to read one executable name.';
                  inspect.onclick=async()=>{
                    if(!current()||inspect.disabled)return;inspect.disabled=true;
                    try{
                      const response=await fetch('/action/observe-desktop',{method:'POST',headers:{'Content-Type':'application/json','X-Core-Preview-Token':capability.token},
                        body:JSON.stringify({tool:'desktop.observe',checkpoint:result.plan.checkpoint}),cache:'no-store',signal:AbortSignal.timeout(95000)});
                      const observed=await response.json().catch(()=>null);
                      if(!current())return;
                      note.textContent=observed?.status==='completed'&&observed.tool==='desktop.observe'&&typeof observed.app==='string'&&/^[A-Za-z0-9_. -]{1,96}[.]exe$/i.test(observed.app)?
                        'Local observation result: '+observed.app:observed?.status==='declined'?'Observation declined. No app data was read.':'Observation unavailable. No additional data was requested.';
                    }catch{if(current())note.textContent='Observation unavailable.';}
                    if(current())inspect.textContent='Observation request finished';
                  };
                  answer.append(inspect);
                }
              }catch{/* Hosted or unapproved server: keep device observation disabled. */}
            }
          }
        }
        history.push({role:'assistant',content:'',private:true});return;
      }
      // Resolve document requests before any string in their body can select a connector.
      const localInput=!media&&(CoreWorkbench.validate(requestText)||CoreWorkbench.structured(requestText)||
        CoreWorkbench.documents(requestText,attachmentContext)||CoreWorkbench.diagnostic(requestText)||CoreWorkbench.writing(requestText)||CoreWorkbench.translate(requestText));
      const connection=!localInput&&window.CoreConnections?.command(requestText);
      if(connection){
        window.CoreBuddy?.phase(buddy,'research');
        window.CoreImages?.forget();privateView=true;
        window.CoreOnline?.forget();
        answer.textContent='';
        if(sentAttachments.length||window.LessonEngine.secret.test(requestText))answer.textContent='Remove attachments and any sensitive details first.';
        else window.CoreConnections.panel(answer,connection.key,connection.term);
        history.push({role:'assistant',content:'',private:true});
        return;
      }
      // Record the original question before inference, even if the user leaves mid-reply.
      if(!sentAttachments.length&&!$('#includeProjectContext')?.checked){
        try{ticket=await window.CoreProfile.begin(thread,message);}catch{saveError();}
        if(!current())return;
        if(ticket)rememberThread(thread);
      }
      if(localInput){
        if(localInput.language||localInput.code)window.CoreBuddy?.phase(buddy,'code');
        window.CoreOnline?.forget();
        displayBrowserReply(answer,localInput);
        if(!sentAttachments.length)transcript=localInput.text;
        history.push({role:'assistant',content:'',private:true});
        return;
      }
      if(!sentAttachments.length&&inBrowser()&&!window.LessonEngine.secret.test(requestText)&&window.CoreLanguages){
        const fixed=CoreStudy.correct(requestText);
        corrected=fixed!==requestText;
        requestText=fixed;
        // A complete local website brief can run while the first download is in flight.
        const localSite=!loaded&&window.CoreSites?.request(requestText);
        language=localSite?{question:requestText}:await window.CoreLanguages.prepare(requestText,!$('#includeProjectContext')?.checked);
        if(!current())return;
        if(language.text){
          window.CoreImages?.forget();answer.textContent=transcript=language.text;
          history.push({role:'assistant',content:'',private:true});return;
        }
        requestText=language.question;
        if(!language.translated&&!language.localBrief&&requestText.length<=500&&language.intent?.corrected){
          requestText=language.intent.corrected;corrected=true;
        }
        const translatedConnection=window.CoreConnections.command(requestText);
        if(translatedConnection){
          privateView=true;answer.textContent='';
          window.CoreConnections.panel(answer,translatedConnection.key,translatedConnection.term);
          history.push({role:'assistant',content:'',private:true});return;
        }
      }
      const personalContext=!media&&!sentAttachments.length&&!$('#includeProjectContext')?.checked&&!window.LessonEngine.secret.test(requestText)&&!remoteMode;
      const chat=personalContext?window.CoreContext?.collect(window.CoreProfile.view(),thread,history,ticket,requestText):null;
      if(chat){
        const memory=window.CoreContext.recall(requestText,chat);
        const idea=!memory&&window.CoreContext.brainstorm(requestText,chat,language?.intent);
        if(memory||idea){
          window.CoreImages?.forget();window.CoreOnline?.forget();
          const r=memory||idea;
          displayBrowserReply(answer,r);
          if(memory){
            privateView=true;
            if(memory.brandInChat)userTurn.brandInChat=memory.brandInChat;
          }
          else {transcript=r.text;localFollowup=true;}
          history.push({role:'assistant',content:r.text,private:true});return;
        }
      }
      // Art briefs have their own output. Only an edit request should ask for a file.
      if(media)window.CoreImages?.forget();
      const edit=(!media&&window.CoreImages?.parse(requestText,language?.intent,chat||{}))||window.CoreMedia?.parse(requestText,window.CoreMedia?.kind(media));
      if(edit){
        window.CoreBuddy?.phase(buddy,'image');
        window.CoreOnline?.forget();
        if(edit.ask){answer.textContent=transcript=edit.ask;}
        else if(window.LessonEngine.secret.test(requestText))answer.textContent='Remove sensitive details before editing a file.';
        else if(!media&&sentAttachments.length)answer.textContent='Media edits use the local file picker. Send the editing instructions without text attachments.';
        else if(edit.art&&!edit.video){
          drawing=await window.CoreImages.open(answer,edit,current,!remoteMode&&!$('#includeProjectContext')?.checked);
          transcript=answer.dataset.spoken||answer.textContent||'Image request';
          if(drawing)transcript=transcript.split('. Download the PNG')[0];
          if(!answer.querySelector('img[src]'))buddyOutcome='error';
        }else if(edit.art?.scene==='Custom'){
          answer.textContent='I can animate a street, city, forest, desert, mountains, ocean, planet or abstract design. This subject is outside the available scenes.';
          transcript=answer.textContent;
        }else {
          window.CoreMedia.open(answer,edit,current,media);
          transcript=edit.video?'Video workspace opened.':'Image editor opened.';
        }
        if(!current())return;
        history.push({role:'assistant',content:'',private:true});
        answer.scrollIntoView?.({block:'nearest'});
        return;
      }
      const prefs=window.CoreProfile.preferences();
      let site=retry?.site?{...retry.site,revision:retry.site.revision+1}:window.CoreSites?.request(requestText,language?.intent);
      if(!retry&&site&&site.revision===1&&prefs.theme&&!/\b(?:dark|light|bright|white|black|midnight|night|theme)\b/i.test(requestText)){
        site={...site,dark:prefs.theme==='dark'};learned='Applied your '+prefs.theme+' theme preference.';
      }
      if(site){
        window.CoreBuddy?.phase(buddy,'code');
        window.CoreOnline?.forget();
        let summary;
        if(sentAttachments.length){
          summary='The website builder uses the text of your message. Please describe the site without attachments. No file was included.';
          answer.textContent=summary;
        }else if(window.LessonEngine.secret.test(requestText)){
          summary='Please remove any credentials or sensitive identifiers from the site description before building a downloadable page.';
          answer.textContent=summary;
        }else{
          summary=await showSite(answer,site,current,ticket);
          if(current()&&answer.classList.contains('site-reply')){
            sitePlan=site;
            if(language?.localBrief)answer.append(document.createTextNode(' Basic translation only. Check the design and item details.'));
          }
        }
        if(!current())return;
        transcript=summary;
        history.push({role:'assistant',content:summary,private:true});
        answer.scrollIntoView?.({block:'start'});
        return;
      }
      const tool=async phase=>{
        if(!current())return true;
        const handled=await window.CoreOnline?.handle(requestText,{
          phase,original:message,study:language?.intent?.study,corrected,blocked:Boolean((language?.lang&&!language?.translated)||sentAttachments.length||$('#includeProjectContext')?.checked||remoteMode),
          el:answer,toast,current,record:(text,meta)=>{transcript=text;lookupMeta=meta;}
        });
        if(!current())return true;
        if(!handled)return false;
        // Keep both sides of the lookup out of model context and training.
        history.push({role:'assistant',content:'',private:true});
        answer.scrollIntoView?.({block:'start'});
        return true;
      };
      if(await tool('device'))return;
      const personal=await window.CoreProfile.answer(requestText,personalContext);
      if(!current())return;
      if(personal){
        privateView=true;
        window.CoreOnline?.forget();
        answer.classList.add('browser-reply');answer.textContent=personal.text;
        history.push({role:'assistant',content:personal.text,private:true});
        window.CoreMemoryUI.attach(answer,requestText,personal.text,personal);
        $('#messages').scrollTop=$('#messages').scrollHeight;
        return;
      }
      if(!sentAttachments.length&&!$('#includeProjectContext')?.checked){
        const last=history.slice(0,-1).reverse().find(x=>x.role==='user');
        const sequence=CoreReason.pattern(requestText,last&&(!last.private||last.local)?[last.content]:[],language?.intent);
        if(sequence){
          transcript=sequence.text;localFollowup=true;
          displayBrowserReply(answer,sequence);userTurn.private=true;userTurn.local=true;
          history.push({role:'assistant',content:sequence.text,private:true});
          return;
        }
      }
      if(!sentAttachments.length&&inBrowser()&&prefs.code&&/\b(?:write|create|make|give me|generate|implement)\b.*\b(?:code|function)\b/i.test(requestText)&&
         !/\b(?:in|using|with|python|javascript|js|py|java|html|php|apex|typescript|ruby|go|c|cpp|rust|sql|language|bash|swift|kotlin|dart|scala|hindi)\b/i.test(requestText)){
        requestText=requestText.replace(/\b(function|code)\b/i,prefs.code+' $1');
        learned='Applied your '+(prefs.code==='python'?'Python':'JavaScript')+' preference.';
      }
      if(await tool('first'))return;
      if(inBrowser()){
        answer.textContent=loaded?'Generating on this device…':'Loading CORE-LM…';
        const health=await checkRuntime(false);
        if(!current()||!inBrowser())return;
        if(!health?.loaded){
          if(await tool('miss'))return;
          throw Error(offlineHelp());
        }
        const project=$('#includeProjectContext')?.checked ? await buildProjectContext(1200) : '';
        const context=[attachmentContext,project].filter(Boolean).join('\n');
        if(!current()||!inBrowser())return;
        const previous=foundation()?history.slice(0,-1).filter(t=>!t.private).slice(-8).map(t=>({role:t.role,content:t.content})):history.slice(0,-1).filter(t=>(!t.private||t.local)&&t.role==='user').slice(-32).map(t=>t.content);
        const streaming=foundation();
        let painted=0;
        const onChunk=text=>{
          if(!current()||!foundation()||!answer.isConnected)return;
          const now=performance.now();
          // Show the first token immediately and limit layout work on long streams.
          if(painted&&now-painted<45)return;
          painted=now;
          const box=$('#messages'),near=box.scrollHeight-box.scrollTop-box.clientHeight<100;
          answer.dataset.streaming='true';answer.setAttribute('aria-busy','true');answer.textContent=text;
          if(near)box.scrollTop=box.scrollHeight;
        };
        const onProgress=p=>{if(current()&&foundation()&&!painted)answer.textContent='Reading context locally… '+p+'%';};
        const result=await window.BrowserLM.ask({question:requestText,mode:selectedMode,context,history:previous,noLearning:!!(sentAttachments.length||remoteMode||$('#includeProjectContext')?.checked),
          ...(streaming?{onChunk,onProgress}:{})});
        delete answer.dataset.streaming;answer.removeAttribute('aria-busy');
        if(!current()||!inBrowser())return;
        if(['Needs more information','Clarification'].includes(result.mode)&&await tool('miss'))return;
        if(result.mode?.startsWith('Related explanation')&&!result.localEvidence&&await tool('related'))return;
        displayBrowserReply(answer,result);
        if(result.truncated){const note=document.createElement('small');note.className='site-hint';note.textContent='Reached the local answer length limit. Ask to continue.';answer.append(note);}
        userTurn.private=Boolean(context);
        history.push({role:'assistant',content:result.text,private:Boolean(context)});
        if(!context){
          window.CoreMemoryUI.attach(answer,requestText,result.text,null,true,result.mode);
          transcript=result.text;localFollowup=true;
        }else window.CoreMemoryUI.attach(answer,requestText,'',{source:result.mode});
        if(!current())return;
        verifiedRun=modelKey(health);inferenceVerified=true;status(health);
        $('#messages').scrollTop=$('#messages').scrollHeight;
        return;
      }
      answer.textContent='Connecting to CORE-LM…';
      const h = await checkRuntime(false);
      if(!current())return;
      if (!h || !h.ok) {
        if(!sentAttachments.length && /^(?:hi+|hello|hey|hlo)(?: core(?: ai)?)?$/.test(window.LessonEngine.key(requestText))){
          answer.textContent='Hi! The model is offline. You can still use local memory and save corrections. '+offlineHelp();
          window.CoreMemoryUI.attach(answer,requestText,'',{source:'Built-in greeting · model offline'});
          return;
        }
        if(integrated()&&await tool('miss'))return;
        throw new Error(offlineHelp());
      }
      if (!h.loaded) throw new Error('The server is running, but no checkpoint is loaded.');
      const pendingModel=modelKey(h);
      answer.textContent = 'CORE-LM is generating…';
      const prior = history.slice(-8,-1).filter(m=>!m.private).map(m => {
        const marker = m.role === 'assistant' ? '<|assistant|>' : '<|user|>';
        return marker + '\n' + m.content.slice(0,650) + '\n<|end|>';
      }).join('\n');
      const projectContext = $('#includeProjectContext')?.checked ? await buildProjectContext(1200) : '';
      const workspaceContext = !remoteMode && window.CoreWorkspace?.buildPromptContext ? await window.CoreWorkspace.buildPromptContext(requestText).catch(() => '') : '';
      const contextParts = [];
      const mode = MODE_PRESETS[selectedMode] || MODE_PRESETS.general;
      if (projectContext) contextParts.push('[LOCAL PROJECT CONTEXT — user opted in]\n' + projectContext);
      if (workspaceContext) contextParts.push('[LOCAL KNOWLEDGE AND ENABLED PROMPT EXTENSIONS]\n' + workspaceContext);
      if (attachmentContext) contextParts.push('[ATTACHED TEXT — read locally; excerpt may be truncated]\n' + attachmentContext);
      const promptContextBlock = contextParts.length ? contextParts.join('\n\n') + '\n\n' : '';
      const systemPrompt = '<|system|>\n' + mode.instruction + '\n<|end|>\n';
      const prompt = systemPrompt + (prior ? prior + '\n' : '') + '<|user|>\n' + promptContextBlock + 'USER REQUEST:\n' + requestText + '\n<|end|>\n<|assistant|>\n';
      if(!current())return;
      if(!connected || modelKey(h)!==pendingModel) throw new Error('Runtime changed. Send again.');
      const url = runtimeUrl('/generate');
      const r = await fetch(url, options('POST', {
        headers:runtimeHeaders({'Content-Type':'application/json'}),
        body:JSON.stringify({prompt:prompt.slice(-3900),max_new_tokens:160,temperature:.65,top_k:20,thread_id:threadId}),
        signal:AbortSignal.timeout(180000)
      }));
      const result = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(result.detail || result.error || ('CORE-LM returned HTTP ' + r.status));
      if(!current())return;
      confirmModel(h,result,url);
      if(integrated()&&['unsure','unavailable'].includes(result.mode)&&await tool('miss'))return;
      const responseText = typeof result.text === 'string' ? result.text.trim() : '';
      if (!responseText) throw new Error('CORE-LM returned no text. Check the checkpoint and local server log.');
      if(integrated() && ['code model','code composition'].includes(result.mode)){
        const pre=document.createElement('pre'), code=document.createElement('code');
        code.textContent=responseText; pre.append(code); answer.replaceChildren(pre);
      } else answer.innerHTML = renderMarkdown(responseText);
      if(integrated()) answer.title='CORE-LM '+h.version+' · '+result.mode;
      userTurn.private=false;
      history.push({role:'assistant',content:responseText});
      if(!sentAttachments.length){
        window.CoreMemoryUI.attach(answer,requestText,responseText,null);
        $('#messages').scrollTop=$('#messages').scrollHeight;
        transcript=responseText;
      }
      if(!current())return;
      if(url===runtimeUrl('/generate')) { verifiedRun=modelKey(h); inferenceVerified=true; status(h); }
    } catch (e) {
      buddyOutcome='error';
      if(!current())return;
      let message = e.message || 'CORE-LM request failed.';
      if(e.name==='TimeoutError') message='Generation timed out. Check Runtime settings and retry.';
      if (!inBrowser() && (e instanceof TypeError || /failed to fetch|networkerror/i.test(message))) {
        inferenceVerified = false;
        let health = null;
        try { health = await checkRuntime(false); } catch {}
        let permission = 'unknown';
        try {
          if (navigator.permissions?.query) {
            const permissionStatus = await navigator.permissions.query({name:'loopback-network'});
            permission = permissionStatus.state;
          }
        } catch {}
        if(!remoteMode && permission==='denied'){
          message='Chrome is blocking loopback access. Allow local network access for this site or open the local workspace.';
        } else if(!health?.ok) {
          message=offlineHelp();
        } else {
          message='The server responded to a health check but generation failed. Check the selected model and its terminal output.';
          $('#runtimeLabel').textContent='CHAT ERROR';
        }
      }
      if(!current())return;
      answer.classList.add('error');
      answer.textContent = message;
      if(!chosenPlugin&&!sentAttachments.length && !window.LessonEngine.intent(requestText) && !window.LessonEngine.secret.test(requestText)){
        window.CoreMemoryUI.attach(answer,requestText,'',null);
      }
      transcript=message;
      toast(message);
    }
    finally {
      window.CoreBuddy?.end(buddy,current()?buddyOutcome:'cancelled');
      delete answer.dataset.streaming;answer.removeAttribute('aria-busy');
      if(current()&&transcript&&!privateView&&!window.LessonEngine.secret.test(message+' '+transcript)&&!sentAttachments.length&&!$('#includeProjectContext')?.checked){
        userTurn.turn={user:message,assistant:transcript,drawing,site:sitePlan,lookup:lookupMeta};
      }
      if(ticket&&current()){
        try{await window.CoreProfile.finish(ticket,transcript,localFollowup,drawing,sitePlan,lookupMeta);}catch{saveError();}
      }
      busy = false;
      choice.disabled=remoteMode||foundationInstalling;$('#foundationAcceleration').disabled=$('#foundationText').disabled=!foundation()||foundationInstalling;
      $('#sendButton').disabled = false;
      $('#followupSend').disabled = false;
      if(current()){
        if(!privateView)await window.CoreLanguages?.render(answer,language,current).catch(()=>{});
        if(current()){
          window.CoreVoice?.finish(answer,privateView);
          if(corrected&&!privateView&&!language?.translated&&!language?.localBrief&&requestText.length<=240){
            const interpretation=document.createElement('small');interpretation.className='site-hint';
            interpretation.textContent='Read as “'+requestText+'”';answer.append(interpretation);
          }
          if(learned){
            const hint=document.createElement('small');hint.className='site-hint';hint.textContent=learned;answer.append(hint);
          }
          toolsForReply(answer,message,transcript,ticket,current,{attachment:sentAttachments.length,site:sitePlan,
            lookup:lookupMeta,special:privateView||!!sitePlan||!!drawing||answer.classList.contains('live-answer')||answer.classList.contains('media-reply')});
          if(!answer.classList.contains('site-reply')&&!answer.classList.contains('live-answer')&&!answer.classList.contains('media-reply'))$('#messages').scrollTop=$('#messages').scrollHeight;
        }
      }
      if(current()&&!window.matchMedia?.('(pointer: coarse)').matches)input.focus({preventScroll:answer.classList.contains('site-reply')||answer.classList.contains('live-answer')||answer.classList.contains('media-reply')});
    }
  }
  let projectRootHandle = null;
  let projectDirectoryHandle = null;
  let projectDirectoryStack = [];
  let projectEntries = [];
  let activeFileHandle = null;
  let activeFileName = '';
  const MAX_EDIT_FILE_BYTES = 1024 * 1024;
  const TEXT_FILE_EXTENSIONS = new Set(['.txt','.md','.markdown','.js','.cjs','.mjs','.ts','.tsx','.jsx','.json','.html','.htm','.css','.scss','.less','.py','.bat','.cmd','.ps1','.yml','.yaml','.toml','.xml','.sql','.c','.h','.cpp','.hpp','.java','.go','.rs','.sh','.gitignore','.env.example','.svg','.log']);

  function projectPathLabel() {
    return [projectRootHandle?.name, ...projectDirectoryStack.map(handle => handle.name)].filter(Boolean).join(' / ');
  }
  function updateProjectHome() {
    const open = Boolean(projectRootHandle);
    window.CoreNav?.project(projectRootHandle?.name||'');
    const title = $('#projectHomeTitle');
    if (title) title.textContent = open ? projectRootHandle.name : 'NO PROJECT OPEN';
    const desc = $('#projectHomeDescription');
    if (desc) desc.textContent = open ? 'Your selected project is ready. Open Core Code to browse and edit text files.' : 'Choose a project folder to browse and edit its source files in Core Code.';
    const openCode = $('#openCodeWorkspaceButton');
    if (openCode) openCode.disabled = !open;
    const close = $('#closeProjectButton');
    if (close) close.disabled = !open;
  }
  function isSupportedTextFile(name) {
    const dot = name.lastIndexOf('.');
    return dot >= 0 && TEXT_FILE_EXTENSIONS.has(name.slice(dot).toLowerCase());
  }
  function clearCodeEditor(message='Select a text file from the project explorer.') {
    activeFileHandle = null; activeFileName = '';
    const editor = $('#codeEditor');
    if (editor) { editor.value = ''; editor.disabled = true; }
    if ($('#codeFileTitle')) $('#codeFileTitle').textContent = 'No file selected';
    if ($('#codeFileStatus')) $('#codeFileStatus').textContent = 'NO FILE OPEN';
    if ($('#codeSaveStatus')) $('#codeSaveStatus').textContent = 'LOCAL FILES · NO EXECUTION';
    if ($('#codeEditorHint')) $('#codeEditorHint').textContent = message;
    if ($('#saveCodeFileButton')) $('#saveCodeFileButton').disabled = true;
  }
  async function renderCodeDirectory() {
    const list = $('#codeFileList');
    if (!list) return;
    if (!projectRootHandle || !projectDirectoryHandle) {
      list.innerHTML = '<div class="code-empty">Open a project folder to browse files.</div>';
      if ($('#codeProjectName')) $('#codeProjectName').textContent = 'No project selected';
      if ($('#codeBreadcrumb')) $('#codeBreadcrumb').textContent = 'PROJECT FILES';
      if ($('#codeUpButton')) $('#codeUpButton').disabled = true;
      return;
    }
    projectEntries = [];
    const directory=projectDirectoryHandle;
    for await (const [name, handle] of directory.entries()) {
      if(directory!==projectDirectoryHandle)return;
      if (name.startsWith('.')) continue;
      projectEntries.push({name, handle, kind:handle.kind});
      if (projectEntries.length >= 300) break;
    }
    if(directory!==projectDirectoryHandle)return;
    projectEntries.sort((a,b) => a.kind === b.kind ? a.name.localeCompare(b.name) : (a.kind === 'directory' ? -1 : 1));
    list.replaceChildren();
    if (!projectEntries.length) {
      const empty = document.createElement('div'); empty.className = 'code-empty'; empty.textContent = 'This folder is empty.'; list.appendChild(empty);
    }
    projectEntries.forEach((entry,index) => {
      const button = document.createElement('button');
      button.className = 'code-file-entry' + (entry.kind === 'directory' ? ' directory' : ' file');
      button.type = 'button';
      button.innerHTML = '<span class="code-entry-icon">' + (entry.kind === 'directory' ? '▸' : '·') + '</span><span class="code-entry-name"></span><span class="code-entry-kind">' + (entry.kind === 'directory' ? 'FOLDER' : 'FILE') + '</span>';
      button.querySelector('.code-entry-name').textContent = entry.name;
      button.addEventListener('click', () => entry.kind === 'directory' ? enterProjectDirectory(entry.handle) : openProjectFile(entry.handle, entry.name));
      list.appendChild(button);
    });
    $('#codeProjectName').textContent = projectRootHandle.name;
    $('#codeBreadcrumb').textContent = projectPathLabel();
    $('#codeUpButton').disabled = projectDirectoryStack.length === 0;
    updateProjectHome();
  }
  async function enterProjectDirectory(handle) {
    projectDirectoryStack.push(projectDirectoryHandle);
    projectDirectoryHandle = handle;
    clearCodeEditor();
    await renderCodeDirectory();
  }
  async function goProjectUp() {
    if (!projectDirectoryStack.length) return;
    projectDirectoryHandle = projectDirectoryStack.pop();
    clearCodeEditor();
    await renderCodeDirectory();
  }
  async function openProjectFile(handle, name) {
    const owner=window.CoreProfile.current();
    if (!isSupportedTextFile(name)) { toast('This file type is not enabled for editing.'); return; }
    try {
      const file = await handle.getFile();
      if (file.size > MAX_EDIT_FILE_BYTES) { toast('Files larger than 1 MB are not opened in the browser editor.'); return; }
      const text = await file.text();
      if(owner!==window.CoreProfile.current())return;
      if (text.includes('\u0000')) { toast('Binary files cannot be opened in the code editor.'); return; }
      activeFileHandle = handle;
      activeFileName = name;
      $('#codeEditor').value = text;
      $('#codeEditor').disabled = false;
      $('#codeFileTitle').textContent = name;
      $('#codeFileStatus').textContent = 'EDITING LOCAL FILE';
      $('#codeSaveStatus').textContent = 'UNSAVED CHANGES WILL STAY ON THIS DEVICE';
      $('#codeEditorHint').textContent = 'Review your changes before saving. This workspace does not execute files.';
      $('#saveCodeFileButton').disabled = false;
    } catch (error) { toast('Could not open file: ' + error.message); }
  }
  async function openProjectFolder() {
    const owner=window.CoreProfile.current();
    if (!window.showDirectoryPicker) {
      toast('This Chrome browser does not support local project folders. Use the latest desktop Chrome version.');
      return;
    }
    try {
      const handle = await window.showDirectoryPicker({mode:'readwrite'});
      if(owner!==window.CoreProfile.current())return;
      projectRootHandle = handle;
      projectDirectoryHandle = handle;
      projectDirectoryStack = [];
      clearCodeEditor('Select a text file from the project explorer.');
      await renderCodeDirectory();
      updateProjectHome();
      indexedProjectFiles=[]; projectIndexReady=false; setProjectIntelEnabled(true); setProjectIntelStatus('Project opened. Select Index project to scan source files locally.');
      toast('Project folder opened. Files remain local to this browser session.');
    } catch (error) {
      if (error.name !== 'AbortError') toast('Could not open project folder: ' + error.message);
    }
  }
  async function saveProjectFile() {
    const owner=window.CoreProfile.current();
    if (!activeFileHandle) return;
    const handle=activeFileHandle,content=$('#codeEditor').value;
    const button = $('#saveCodeFileButton');
    button.disabled = true;
    try {
      const permission = await handle.queryPermission({mode:'readwrite'});
      const granted = permission === 'granted' || await handle.requestPermission({mode:'readwrite'}) === 'granted';
      if (!granted) throw new Error('Chrome did not grant write access to this file.');
      if(owner!==window.CoreProfile.current()||activeFileHandle!==handle)return;
      const writable = await handle.createWritable();
      if(owner!==window.CoreProfile.current()||activeFileHandle!==handle){await writable.abort();return;}
      await writable.write(content);
      await writable.close();
      if(owner!==window.CoreProfile.current()||activeFileHandle!==handle)return;
      $('#codeSaveStatus').textContent = 'SAVED LOCALLY · ' + new Date().toLocaleTimeString();
      toast('Saved ' + activeFileName + ' to your selected project folder.');
    } catch (error) {
      toast('Could not save file: ' + error.message);
      button.disabled = false;
      return;
    }
    button.disabled = false;
  }
  function closeProject(quiet=false) {
    projectRootHandle = null; projectDirectoryHandle = null; projectDirectoryStack = []; projectEntries = [];
    clearCodeEditor('Open a project folder to begin editing.');
    renderCodeDirectory();
    updateProjectHome(); indexedProjectFiles=[]; projectIndexReady=false; setProjectIntelEnabled(false); setProjectIntelStatus('Open a project folder, then select Index project.'); renderProjectIntel([]);
    if(quiet!==true)toast('Project closed in CORE AI. Your files were not changed.');
  }


  const PROJECT_SKIP_DIRS = new Set(['.git','.hg','.svn','node_modules','vendor','dist','build','.next','.venv','venv','__pycache__','coverage','runs','checkpoints']);
  const PROJECT_MAX_FILES = 2500;
  let indexedProjectFiles = [];
  let projectIndexReady = false;
  function setProjectIntelStatus(message) {
    const el = $('#projectIntelStatus');
    if (el) el.textContent = message;
  }
  function setProjectIntelEnabled(enabled) {
    const indexButton=$('#indexProjectButton');
    if(indexButton) indexButton.disabled=!enabled;
    ['#projectSearchInput','#projectSearchButton','#projectOverviewButton','#includeProjectContext']
      .forEach(selector => { const el=$(selector); if(el) el.disabled=!enabled || !projectIndexReady; });
    const symbols=$('#projectSymbolsButton');
    if(symbols) symbols.disabled=!enabled || !projectIndexReady || !activeFileHandle;
  }
  async function walkProjectFiles(rootHandle) {
    const files=[];
    async function visit(directory, prefix='') {
      for await (const [name,handle] of directory.entries()) {
        if (name.startsWith('.') || (handle.kind==='directory' && PROJECT_SKIP_DIRS.has(name))) continue;
        const path=prefix ? prefix+'/'+name : name;
        if (handle.kind==='directory') await visit(handle,path);
        else if (isSupportedTextFile(name)) {
          files.push({path,name,handle});
          if(files.length>=PROJECT_MAX_FILES) return;
        }
        if(files.length>=PROJECT_MAX_FILES) return;
      }
    }
    await visit(rootHandle);
    return files;
  }
  function renderProjectIntel(items) {
    const box=$('#projectIntelResults');
    if(!box) return;
    box.replaceChildren();
    if(!items.length) {
      const empty=document.createElement('div'); empty.className='code-empty'; empty.textContent='No results to show.'; box.appendChild(empty); return;
    }
    for(const item of items) {
      const row=document.createElement('div'); row.className='project-intel-result';
      const title=document.createElement('strong'); title.textContent=item.title;
      const detail=document.createElement('span'); detail.textContent=item.detail || '';
      row.append(title,detail);
      if(item.action) {
        const button=document.createElement('button'); button.className='secondary-button'; button.textContent='Open file';
        button.addEventListener('click',()=>openProjectFile(item.action.handle,item.action.name));
        row.appendChild(button);
      }
      box.appendChild(row);
    }
  }
  async function indexProject() {
    const owner=window.CoreProfile.current();
    if(!projectRootHandle) return;
    const button=$('#indexProjectButton'); button.disabled=true;
    setProjectIntelStatus('Indexing selected folder locally…');
    try {
      const entries=await walkProjectFiles(projectRootHandle);
      if(owner!==window.CoreProfile.current())return;
      indexedProjectFiles=entries;
      projectIndexReady=true;
      const limited=indexedProjectFiles.length>=PROJECT_MAX_FILES;
      setProjectIntelStatus(indexedProjectFiles.length+' supported text files indexed'+(limited?' (maximum scan reached)':'')+'. Files remain on this device.');
      setProjectIntelEnabled(true);
      renderProjectIntel([]);
    } catch(error) { setProjectIntelStatus('Index failed: '+error.message); }
    finally { button.disabled=false; }
  }
  async function searchProject() {
    const owner=window.CoreProfile.current();
    if(!projectIndexReady) { toast('Index the project first.'); return; }
    const query=$('#projectSearchInput').value.trim().toLocaleLowerCase();
    if(query.length<2) { toast('Enter at least two characters.'); return; }
    if(query.length>200) { toast('Search text is limited to 200 characters.'); return; }
    const results=[]; let matches=0; let scanned=0;
    for(const entry of indexedProjectFiles) {
      if(results.length>=100) break;
      try {
        const file=await entry.handle.getFile();
        if(file.size>MAX_EDIT_FILE_BYTES) continue;
        const content=await file.text();
        if(content.includes('\u0000')) continue;
        scanned++;
        const lines=content.split(/\r?\n/);
        for(let i=0;i<lines.length;i++) {
          if(!lines[i].toLocaleLowerCase().includes(query)) continue;
          matches++;
          if(results.length<100) results.push({title:entry.path+':'+(i+1),detail:lines[i].trim().slice(0,220),action:entry});
        }
      } catch { /* inaccessible or changed file */ }
    }
    if(owner!==window.CoreProfile.current())return;
    setProjectIntelStatus(matches+' matches in '+scanned+' scanned files'+(matches>results.length?' (showing first '+results.length+')':'.'));
    renderProjectIntel(results);
  }
  async function showProjectOverview() {
    const owner=window.CoreProfile.current();
    if(!projectIndexReady) return;
    const counts={}, dirs={}; let bytes=0; const largest=[];
    for(const entry of indexedProjectFiles) {
      const ext=(entry.name.match(/\.[^.]+$/)||['[no extension]'])[0].toLowerCase();
      counts[ext]=(counts[ext]||0)+1;
      const top=entry.path.includes('/')?entry.path.split('/')[0]:'(root)';
      dirs[top]=(dirs[top]||0)+1;
      try { const file=await entry.handle.getFile(); bytes+=file.size; largest.push({path:entry.path,size:file.size}); } catch {}
    }
    largest.sort((a,b)=>b.size-a.size);
    const results=[
      {title:'Project: '+projectRootHandle.name,detail:indexedProjectFiles.length+' supported text files · '+(bytes/1024).toFixed(1)+' KiB total'},
      {title:'File types',detail:Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,v])=>k+' '+v).join(' · ')},
      {title:'Top-level folders',detail:Object.entries(dirs).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,v])=>k+' ('+v+')').join(' · ')},
      ...largest.slice(0,5).map(f=>({title:'Largest: '+f.path,detail:(f.size/1024).toFixed(1)+' KiB'}))
    ];
    if(owner!==window.CoreProfile.current())return;
    setProjectIntelStatus('Overview calculated locally from the selected folder.');
    renderProjectIntel(results);
  }
  async function showFileSymbols() {
    const owner=window.CoreProfile.current();
    if(!activeFileHandle) { toast('Open a source file first.'); return; }
    try {
      const file=await activeFileHandle.getFile();
      if(file.size>MAX_EDIT_FILE_BYTES) throw new Error('File exceeds the 1 MiB outline limit.');
      const content=await file.text(); const ext=(activeFileName.match(/\.([^.]+)$/)||[])[1]?.toLowerCase()||'';
      const symbols=[];
      content.split(/\r?\n/).forEach((line,index)=>{
        let m;
        if(ext==='py') {
          if((m=line.match(/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/))) symbols.push({name:m[1],kind:'function',line:index+1});
          else if((m=line.match(/^\s*class\s+([A-Za-z_]\w*)\b/))) symbols.push({name:m[1],kind:'class',line:index+1});
        } else {
          if((m=line.match(/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([\w$]+)\s*\(/))) symbols.push({name:m[1],kind:'function',line:index+1});
          else if((m=line.match(/^\s*(?:export\s+)?class\s+([\w$]+)\b/))) symbols.push({name:m[1],kind:'class',line:index+1});
          else if((m=line.match(/^\s*(?:export\s+)?(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|(?:\([^)]*\)|[\w$]+)\s*=>)/))) symbols.push({name:m[1],kind:'function',line:index+1});
        }
        if((m=line.match(/\b(TODO|FIXME|HACK|XXX)\b[:\s-]*(.*)/i))) symbols.push({name:m[1].toUpperCase()+(m[2]?': '+m[2].trim().slice(0,70):''),kind:'note',line:index+1});
      });
      const items=symbols.slice(0,300).map(s=>({title:s.kind.toUpperCase()+' · '+s.name,detail:'Line '+s.line}));
      if(owner!==window.CoreProfile.current())return;
      setProjectIntelStatus(symbols.length+' symbols and code notes found in '+activeFileName+'.');
      renderProjectIntel(items);
    } catch(error) { setProjectIntelStatus('Outline unavailable: '+error.message); }
  }
  async function buildProjectContext(maxChars=2200) {
    if(!projectIndexReady || !projectRootHandle) return '';
    const parts=['PROJECT: '+projectRootHandle.name,'INDEXED TEXT FILES: '+indexedProjectFiles.length];
    const preferred=indexedProjectFiles.filter(f=>['README.md','package.json','pyproject.toml','Cargo.toml','go.mod'].includes(f.path));
    for(const entry of preferred.slice(0,4)) {
      try {
        const file=await entry.handle.getFile(); if(file.size>12000) continue;
        parts.push('FILE '+entry.path+'\n'+(await file.text()).slice(0,Math.min(5000,maxChars/3)));
      } catch {}
    }
    if(activeFileHandle) {
      try {
        const file=await activeFileHandle.getFile();
        if(file.size<=MAX_EDIT_FILE_BYTES) parts.push('OPEN FILE '+activeFileName+'\n'+(await file.text()).slice(0,Math.min(9000,maxChars/2)));
      } catch {}
    }
    let result=parts.join('\n\n');
    if(result.length>maxChars) result=result.slice(0,maxChars-40)+'\n[Project context trimmed]';
    return result;
  }

  async function generateWithCoreLM(payload) {
    const pageGeneration=window.CoreProfile.current(),browser=inBrowser();
    const health = await checkRuntime(false);
    if(pageGeneration!==window.CoreProfile.current()||browser!==inBrowser())throw Error('Runtime changed. Try again.');
    if(browser){
      if(!health?.loaded)throw Error(offlineHelp());
      const question=payload?.task||payload?.prompt||'';
      if(window.LessonEngine.secret.test(question))throw Error('Remove credentials before running this task.');
      const result=await window.BrowserLM.ask({question});
      if(pageGeneration!==window.CoreProfile.current()||!inBrowser())throw Error('Session changed.');
      return result.text;
    }
    if (!health?.ok || !health.loaded) throw new Error('CORE-LM is not ready. Start the local runtime and load a checkpoint first.');
    const url=runtimeUrl('/generate');
    const response = await fetch(url, options('POST', {
      headers: runtimeHeaders({'Content-Type':'application/json'}),
      body: JSON.stringify({prompt:payload?.prompt,max_new_tokens:180,temperature:.65,top_k:20}),
      signal: AbortSignal.timeout(180000)
    }));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || data.error || ('CORE-LM returned HTTP ' + response.status));
    confirmModel(health,data,url);
    const generated = typeof data.text === 'string' ? data.text.trim() : '';
    if (!generated) throw new Error('CORE-LM returned no generated text.');
    return generated;
  }
  window.CoreRuntime = Object.freeze({
    generate: generateWithCoreLM,
    check: () => checkRuntime(false)
  });

  function drawer(show){
    $('#navDrawer').classList.toggle('drawer-open',show);
    $('#navOpen').setAttribute('aria-expanded',String(show));
    $('#navShade').hidden=!show;
    const main=$('.main-area');
    if(main)main.inert=show;
    if(show)$('#navClose').focus();
  }
  window.matchMedia?.('(min-width: 761px)').addEventListener?.('change',()=>drawer(false));
  $('#navOpen').onclick=()=>drawer(true);
  $('#navClose').onclick=$('#navShade').onclick=()=>{drawer(false);$('#navOpen').focus();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open]'))drawer(false);});
  function setPage(name) {
    drawer(false);
    window.CoreVoice?.stop();
    const page = name || 'command';
    window.CoreNav?.select(page==='command'?threadId:null);
    if(page==='profile')window.CorePersonalProfile?.refresh();
    else window.CorePersonalProfile?.leave();
    const target = $('#page-' + page);
    if (!target) {
      console.warn('CORE AI: unknown workspace page:', page);
      toast('That workspace is not available in this browser build.');
      return;
    }
    closeComposerMenu();
    window.CoreBot?.onPageChange(page);
    document.querySelectorAll('.page-view').forEach(element => element.classList.toggle('active', element === target));
    document.querySelectorAll('[data-page]').forEach(element => element.classList.toggle('active', element.dataset.page === page));
    const labels = {command:'ASSISTANT',bot:'CORE BOT',code:'CORE CODE',projects:'PROJECTS',agents:'AGENT STUDIO',plugins:'PLUGIN HUB',memory:'KNOWLEDGE & MEMORY',mcp:'MCP CONNECTIONS',sessions:'RECENT SESSIONS',starred:'STARRED SESSIONS',settings:'SYSTEM SETTINGS',profile:'PROFILE'};
    const breadcrumb = $('#pageCrumb');
    if (breadcrumb) breadcrumb.textContent = labels[page] || 'ASSISTANT';
    const onPageChange = window.CoreWorkspace?.onPageChange;
    if (typeof onPageChange === 'function') {
      Promise.resolve().then(() => onPageChange(page)).catch(error => {
        console.error('CORE AI workspace module failed:', error);
        toast(error.message || 'Workspace module failed to open.');
      });
    }
    if (page === 'code' || page === 'projects') {
      renderCodeDirectory().catch(error => toast(error.message));
      updateProjectHome();
    }
  }
  window.CoreChat = Object.freeze({
    async openThread(threadKey,turnId) {
      if(busy){toast('Wait for the current reply to finish.');return;}
      const member=window.CoreProfile.current(),request=++openThreadSerial;
      const items = await window.CoreWorkspace?.getThreadMessages?.(threadKey);
      if(member!==window.CoreProfile.current()||request!==openThreadSerial||busy||leavingPage)return;
      if (!items || !items.length) { toast('This saved session is no longer available.'); return; }
      window.CoreBuddy?.cancel('chat');window.CoreBuddy?.cancel('image');
      window.CoreVoice?.stop();window.CoreImages?.reset();window.CoreSites?.reset(); window.CoreOnline?.reset(); window.CoreMedia?.reset();
      history = [];
      attachments.splice(0);renderAttachments();selectedPlugin='';selectedMode='general';updateModeUi();renderPluginSelection();
      $('#promptInput').value='';$('#followupInput').value='';
      threadId = items[0].threadId || threadKey || newThreadId();
      rememberThread(threadId);
      $('#messages').replaceChildren();
      $('#chatPanel').classList.remove('hidden');
      $('#page-command').classList.add('chat-active');
      setPage('command');
      let match;
      for (const item of items) {
        history.push({role:'user',content:String(item.user||''),private:true,local:item.local===true,turn:item});
        const bubble=append('user',String(item.user||''));
        if(turnId&&item.id===turnId)match=bubble;
        history.push({role:'assistant',content:String(item.assistant||''),private:true});
        const past=append('assistant','');
        past.textContent=String(item.assistant||'');
        const live=()=>member===window.CoreProfile.current()&&threadKey===threadId&&past.isConnected!==false;
        // Version 0.13 stored only a text summary. Rebuild these locally from the original brief.
        const legacy=!item.site&&/^I (?:built|updated) .{1,90} with .+\./.test(item.assistant||'');
        const plan=item.site||(legacy&&window.CoreSites.request(item.user));
        if(plan){
          const saved={id:item.id,generation:member};
          await showSite(past,plan,live,saved);
          if(!live())return;
          if(past.classList.contains('site-reply')&&legacy){
            const hint=document.createElement('small');
            hint.textContent='Rebuilt from your earlier website request.';past.append(hint);
            try{await window.CoreProfile.updateSite(saved,plan);}catch{if(live())toast('Could not save the restored website.');}
            if(!live())return;
          }
        }else if(item.drawing?.art){
          const restore=document.createElement('button');
          restore.type='button';restore.className='quiet-button';restore.textContent='Show illustration';
          const valid=()=>member===window.CoreProfile.current()&&threadKey===threadId&&past.isConnected;
          restore.onclick=()=>{
            if(valid())window.CoreImages.open(past,item.drawing,valid,false,true);
          };
          past.append(document.createElement('br'),restore);
        }else if(!window.CoreOnline?.renderSaved(past,item.assistant,item.lookup,toast,live))window.CoreMemoryUI.attach(past,item.user,item.assistant,null);
        toolsForReply(past,item.user,item.assistant,{id:item.id,generation:member},live,{site:plan,lookup:item.lookup,special:!!(plan||item.drawing||item.lookup)});
      }
      if(match){
        match.classList.add('found-turn');match.scrollIntoView?.({block:'start'});
      }else $('#messages').scrollTop = $('#messages').scrollHeight;
    }
  });

  const addMenu=$('#composerAddMenu');
  let menuAnchor=null;
  const ACCEPTS={image:'.png,.jpg,.jpeg,.webp',video:'.mp4,.webm,.mov,.ogv',document:[...ATTACHMENT_EXTENSIONS].join(',')};
  function renderPluginSelection(){
    const live=window.CoreConnections?.connected()||[];
    const name=live.find(x=>x.key===selectedPlugin)?.title;
    for(const selector of ['#promptPluginSlot','#chatPluginSlot']){
      const host=$(selector);if(!host)continue;host.replaceChildren();
      if(!selectedPlugin)continue;
      const chip=document.createElement('span');chip.className='attachment-chip';
      const title=document.createElement('span');title.textContent=(name||({gmail:'Gmail',calendar:'Google Calendar'}[selectedPlugin]||'Plugin'))+(name?' · next message':' · reconnect needed');
      const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove selected plugin');
      remove.onclick=()=>{selectedPlugin='';renderPluginSelection();};chip.append(title,remove);host.append(chip);
    }
  }
  function renderConnectedMenu(){
    const host=$('#composerConnectedPlugins');host.replaceChildren();
    const connected=window.CoreConnections?.connected()||[];
    if(!connected.length){const p=document.createElement('div');p.className='no-connected';p.textContent='No connected plugins';host.append(p);return;}
    for(const item of connected){
      const button=document.createElement('button');button.type='button';button.dataset.pluginKey=item.key;
      const icon=document.createElement('span');icon.className='composer-menu-icon';icon.setAttribute('aria-hidden','true');icon.textContent=item.key==='gmail'?'✉':'▦';
      const labels=document.createElement('span'),name=document.createElement('strong'),note=document.createElement('small');
      name.textContent=item.title;note.textContent='Read-only · use for next message';labels.append(name,note);button.append(icon,labels);host.append(button);
    }
  }
  function positionComposerMenu(){
    if(!menuAnchor||addMenu.hidden)return;
    const a=menuAnchor.getBoundingClientRect(),pad=10,gap=8;
    // Keep the overlay outside the composer. On short viewports let the menu
    // scroll within the available space rather than moving the conversation.
    const above=Math.max(0,a.top-pad-gap),below=Math.max(0,innerHeight-a.bottom-pad-gap);
    const up=above>=120||above>=below,room=up?above:below;
    addMenu.style.maxHeight=Math.max(1,Math.min(room,innerHeight-2*pad))+'px';
    const m=addMenu.getBoundingClientRect();
    addMenu.style.left=Math.max(pad,Math.min(a.left,innerWidth-m.width-pad))+'px';
    addMenu.style.top=Math.max(pad,Math.min(up?a.top-m.height-gap:a.bottom+gap,innerHeight-m.height-pad))+'px';
  }
  function closeComposerMenu(focus=false){
    if(!addMenu)return;
    const anchor=menuAnchor;addMenu.hidden=true;menuAnchor=null;
    anchor?.setAttribute('aria-expanded','false');
    if(focus&&anchor?.isConnected)anchor.focus({preventScroll:true});
  }
  function openComposerMenu(anchor){
    if(menuAnchor===anchor&&!addMenu.hidden){closeComposerMenu(true);return;}
    closeComposerMenu();menuAnchor=anchor;renderConnectedMenu();addMenu.hidden=false;
    anchor.setAttribute('aria-expanded','true');positionComposerMenu();addMenu.querySelector('button')?.focus({preventScroll:true});
  }
  for(const id of ['#attachButton','#followupAttachButton'])$(id).addEventListener('click',()=>openComposerMenu($(id)));
  addMenu.addEventListener('click',event=>{
    const attach=event.target.closest('[data-attach-kind]'),plugin=event.target.closest('[data-plugin-key]');
    if(attach){
      const kind=attach.dataset.attachKind;closeComposerMenu();
      if(selectedPlugin){toast('Remove the selected plugin before attaching a file.');return;}
      const input=kind==='folder'?$('#folderAttachmentInput'):$('#attachmentInput');
      if(kind==='folder'&&!('webkitdirectory' in input)){toast('This browser cannot select folders. Choose individual documents instead.');return;}
      if(kind!=='folder'){input.accept=ACCEPTS[kind];input.multiple=kind==='document';}
      input.value='';input.click();
    }else if(plugin){
      if(attachments.length){closeComposerMenu();toast('Remove attachments before selecting a connected plugin.');return;}
      if(!window.CoreConnections?.connected().some(x=>x.key===plugin.dataset.pluginKey)){closeComposerMenu();toast('Reconnect this plugin first.');return;}
      const currentInput=menuAnchor?.id==='followupAttachButton'?'#followupInput':'#promptInput';
      selectedPlugin=plugin.dataset.pluginKey;renderPluginSelection();closeComposerMenu();$(currentInput).focus({preventScroll:true});
    }else if(event.target.closest('#composerManagePlugins')){closeComposerMenu();setPage('plugins');}
  });
  window.addEventListener('resize',positionComposerMenu);
  window.addEventListener('scroll',positionComposerMenu,true);
  window.addEventListener('coreconnections',()=>{renderPluginSelection();if(!addMenu.hidden){renderConnectedMenu();positionComposerMenu();}});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!addMenu.hidden){event.preventDefault();closeComposerMenu(true);}});
  $('#attachmentInput').addEventListener('change',async event=>{await addAttachments(event.target.files);event.target.value='';});
  $('#folderAttachmentInput').addEventListener('change',async event=>{await addAttachments(event.target.files,true);event.target.value='';});
  $('#responsePresets').addEventListener('click',event=>{
    const option=event.target.closest('[data-mode]');if(!option||!MODE_PRESETS[option.dataset.mode]||busy)return;
    selectedMode=option.dataset.mode;updateModeUi();
  });
  $('#responsePresetBack').addEventListener('click',()=>{setPage('command');});
  document.addEventListener('click', event => {
    if(!event.target.closest('#composerAddMenu,#attachButton,#followupAttachButton'))closeComposerMenu();
    const remove = event.target.closest('[data-remove-attachment]');
    if (remove) {
      const index = attachments.findIndex(item => item.id === remove.dataset.removeAttachment);
      if (index >= 0) attachments.splice(index, 1);
      renderAttachments();
    }
  });
  updateModeUi();
  renderAttachments();renderPluginSelection();
  document.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => {
    if(b.id==='navProfile'&&!window.CoreProfile.view().profile&&window.CoreAccountUI){drawer(false);window.CoreAccountUI.open();return;}
    setPage(b.dataset.page);
  }));
  $$('[data-prompt]').forEach(b => b.addEventListener('click', () => { $('#promptInput').value = b.dataset.prompt || ''; $('#promptInput').focus(); }));
  $('#sendButton').addEventListener('click', () => send('#promptInput'));
  $('#followupSend').addEventListener('click', () => send('#followupInput'));
  $('#promptInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send('#promptInput'); } });
  $('#followupInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send('#followupInput'); } });
  choice.addEventListener('change',async()=>{
    newThread();browserFailure='';resetConnection();
    localStorage.setItem('coreai.inferenceEngine',choice.value);
    await window.BrowserLM.select(choice.value);
    checkRuntime(true);
  });
  $('#foundationAcceleration').value=window.CoreFoundation.acceleration();$('#foundationText option[value=trained]').disabled=!window.CoreProfile?.trainedAdapter();$('#foundationText').value=window.CoreFoundation.textVariant();
  async function changeFoundation(event){
    if(!foundation()||busy||foundationInstalling)return;
    foundationInstalling=true;choice.disabled=true;$('#foundationAcceleration').disabled=$('#foundationText').disabled=true;$('#foundationInstall').disabled=true;$('#foundationRemove').disabled=true;
    try{
      if(event.target.id==='foundationText')await window.CoreFoundation.setTextVariant(event.target.value);
      else await window.CoreFoundation.setAcceleration(event.target.value);
      browserFailure='';resetConnection();await checkRuntime(true);
    }
    finally{foundationInstalling=false;choice.disabled=busy;$('#foundationAcceleration').disabled=$('#foundationText').disabled=busy;$('#foundationInstall').disabled=false;$('#foundationRemove').disabled=false;}
  }
  $('#foundationAcceleration').addEventListener('change',changeFoundation);
  $('#foundationText').addEventListener('change',changeFoundation);
  $('#foundationInstall').addEventListener('click',async()=>{
    if(!foundation()||foundationInstalling||busy)return;
    const button=$('#foundationInstall');foundationInstalling=true;button.disabled=true;choice.disabled=true;$('#foundationAcceleration').disabled=$('#foundationText').disabled=true;
    $('#foundationRemove').disabled=true;$('#foundationCancel').hidden=false;
    try{await window.CoreFoundation.stop();await window.CoreFoundation.install();resetConnection();await checkRuntime(false);}
    catch(error){$('#foundationStatus').textContent=error.message;toast(error.message);}
    finally{foundationInstalling=false;button.disabled=false;choice.disabled=busy;$('#foundationAcceleration').disabled=$('#foundationText').disabled=busy;$('#foundationRemove').disabled=false;$('#foundationCancel').hidden=true;}
  });
  $('#foundationCancel').addEventListener('click',()=>window.CoreFoundation.cancelInstall());
  $('#foundationRemove').addEventListener('click',async()=>{
    if(!foundation()||busy||foundationInstalling)return;
    const button=$('#foundationRemove');button.disabled=true;$('#foundationInstall').disabled=true;
    try{await window.CoreFoundation.remove();resetConnection();$('#foundationStatus').textContent='Local model removed. Install again to use it.';}
    catch(error){toast(error.message);}
    finally{button.disabled=false;$('#foundationInstall').disabled=false;}
  });
  $('#connectCoreLmButton').addEventListener('click',()=>checkRuntime(true));
  $('#startCoreLmFromChrome').addEventListener('click',async()=>{
    if(choice.value!=='legacy'||remoteMode) return;
    try { await callLocalController('start'); if(!integrated()&&!remoteMode) await checkRuntime(true); }
    catch(error) { toast(error.message); }
  });
  function newThread(preserveActive=false){
    openThreadSerial++;if(!preserveActive)clearActiveThread();
    window.CoreBuddy?.cancel('chat');window.CoreBuddy?.cancel('image');
    window.BrowserLM.cancelAnswer();window.CoreVoice?.stop();window.CoreImages?.reset();window.CoreSites?.reset(); window.CoreOnline?.reset(); window.CoreMedia?.reset();
    history=[]; threadId=newThreadId(); $('#messages').replaceChildren();
    window.CoreNav?.select(threadId);
    $('#chatPanel').classList.add('hidden'); $('#page-command').classList.remove('chat-active');
    attachments.splice(0, attachments.length); renderAttachments();selectedPlugin='';selectedMode='general';updateModeUi();renderPluginSelection();closeComposerMenu();
    $('#promptInput').value=''; $('#followupInput').value='';
  }
  window.CoreNav?.bind({page:setPage,drawer,chat:()=>{newThread();setPage('command');$('#promptInput').focus();}});
  window.addEventListener('coreprofile',e=>{
    $('#foundationText option[value=trained]').disabled=!window.CoreProfile?.trainedAdapter();$('#foundationText').value=window.CoreFoundation.textVariant();
    if(!e.detail.reset)return;
    window.CoreConnections?.reset();selectedMode='general';updateModeUi();selectedPlugin='';renderPluginSelection();
    if($('#page-plugins')?.classList.contains('active'))setPage('plugins');
    // During refresh/unlock or same-profile sync retain the selector.
    // Explicit logout/guest expiry clears it, and a different vault cannot use it.
    const unlocked=!!window.CoreProfile.view().profile;
    const keep=leavingPage||e.detail.restoring||unlocked;
    newThread(keep);
    for(const name of ['sessions','starred']){
      const pane=$('#page-'+name);pane?.replaceChildren();
      if(pane?.classList.contains('active'))setPage('memory');
    }
    remoteMode=false;remoteBase='';remoteToken='';
    $('#remotePairOutput').textContent=''; $('#remoteUrlInput').value='';
    $('#researchOutput')?.replaceChildren(); if($('#researchInput')) $('#researchInput').value='';
    $('#attachmentInput').value='';$('#folderAttachmentInput').value='';
    updateRemoteUi();resetConnection();
    // Project handles, searches and drafts belong only to this unlocked session.
    if(projectRootHandle||activeFileHandle)closeProject(true);
    if($('#projectSearchInput'))$('#projectSearchInput').value='';
    if($('#includeProjectContext'))$('#includeProjectContext').checked=false;
    $('#projectIntelResults')?.replaceChildren();
    if($('#remoteTokenInput'))$('#remoteTokenInput').value='';
    setPage('command');
    const agentOutput=$('#wm-agent-output');if(agentOutput)agentOutput.textContent='';
    if(!busy)checkRuntime(false);
    if(unlocked&&!leavingPage){
      const last=activeThread();
      if(last&&window.CoreProfile.canRestoreThread(last))window.CoreChat.openThread(last).catch(()=>{clearActiveThread();});
      else clearActiveThread();
    }
  });

  $('#connectRemoteDeviceButton')?.addEventListener('click', async () => {
    const raw=$('#remoteUrlInput').value.trim().replace(/\/$/,'');
    const token=$('#remoteTokenInput').value.trim();
    let parsed;
    try { parsed=new URL(raw); } catch { toast('Enter the HTTPS tunnel URL shown on your laptop.'); return; }
    if(parsed.protocol!=='https:' || !parsed.hostname.endsWith('.trycloudflare.com') || parsed.pathname!=='/' || parsed.search || parsed.hash) { toast('For this setup, use the HTTPS trycloudflare.com URL printed by the laptop.'); return; }
    if(token.length<32 || token.length>160) { toast('The pairing token looks invalid. Copy the full token from the laptop.'); return; }
    remoteBase=parsed.origin; remoteToken=token; remoteMode=true;
    newThread();
    resetConnection(); updateRemoteUi();
    const h=await checkRuntime(false);
    if(h?.ok) toast(h.loaded?'Connected to your laptop CORE-LM.':'Laptop controller connected, but no model is loaded.');
    else toast('Could not connect. Check the laptop is online and the tunnel/token are current.');
  });
  $('#disconnectRemoteDeviceButton')?.addEventListener('click', () => {
    remoteMode=false; remoteBase=''; remoteToken=''; newThread();
    resetConnection(); updateRemoteUi(); checkRuntime(false); toast('Remote device disconnected. Local mode restored.');
  });
  $('#startRemoteAccessButton')?.addEventListener('click', async () => {
    const generation=window.CoreProfile.current();
    const output=$('#remotePairOutput'); output.textContent='Starting secure tunnel on this laptop…';
    try {
      const result=await callLocalController('remote-start');
      if(generation!==window.CoreProfile.current())return;
      if(!result.ok) throw new Error(result.error||'Could not start remote access.');
      output.textContent='PHONE URL:\n'+result.url+'\n\nPAIRING TOKEN:\n'+result.token+'\n\nEnter both values on your phone in Remote Device Mode.';
      toast('Remote access is ready. Copy the URL and token to your phone.');
    } catch(e) { output.textContent=e.message; toast(e.message); }
  });

  const agents=[['Research Agent','INFORMATION DISCOVERY','Explore topics and compare evidence in the assistant.','⌕'],['Developer Agent','CODE & ENGINEERING','Use CORE-LM chat for local code assistance.','⌘'],['Computer Automation','APPROVAL GATED','Desktop automation is not active in the hosted browser.','⏵'],['Knowledge Curator','MEMORY','Review local facts and corrected answers in Knowledge & Memory.','◉']];
  $('#agentGrid').innerHTML=agents.map(a=>'<article class="agent-card"><span class="agent-glyph code">'+a[3]+'</span><h3>'+a[0]+'</h3><small>'+a[1]+'</small><p>'+a[2]+'</p></article>').join('');
  const plugins=[['MCP Bridge','Foundation','Tool transport not active'],['Computer Automation','Desktop only','No browser action broker'],['Developer Tools','Preview','Local model chat only']];
  $('#pluginGrid').innerHTML=plugins.map(p=>'<article class="plugin-card"><div class="plugin-card-top"><span class="plugin-icon">◇</span><div><h3>'+p[0]+'</h3><div class="plugin-category">'+p[1]+'</div></div><div class="plugin-toggle"><span class="coming-soon">PREVIEW</span></div></div><p>'+p[2]+'</p><div class="plugin-card-foot"><span class="plugin-note">NOT EXECUTING</span><span class="plugin-capability">BROWSER BUILD</span></div></article>').join('');
  $('#openProjectFromProjects')?.addEventListener('click', openProjectFolder);
  $('#openProjectFromCode')?.addEventListener('click', openProjectFolder);
  $('#openCodeWorkspaceButton')?.addEventListener('click', () => setPage('code'));
  $('#codeUpButton')?.addEventListener('click', () => goProjectUp().catch(e => toast(e.message)));
  $('#saveCodeFileButton')?.addEventListener('click', () => saveProjectFile());
  $('#closeProjectButton')?.addEventListener('click', closeProject);
  $('#codeEditor')?.addEventListener('input', () => { if ($('#codeSaveStatus')) $('#codeSaveStatus').textContent = 'UNSAVED CHANGES'; });
  $('#indexProjectButton')?.addEventListener('click', () => indexProject());
  $('#projectSearchButton')?.addEventListener('click', () => searchProject().catch(e => toast(e.message)));
  $('#projectSearchInput')?.addEventListener('keydown', e => { if(e.key==='Enter') searchProject().catch(err=>toast(err.message)); });
  $('#projectOverviewButton')?.addEventListener('click', () => showProjectOverview().catch(e => toast(e.message)));
  $('#projectSymbolsButton')?.addEventListener('click', () => showFileSymbols().catch(e => toast(e.message)));

  window.CoreVoice?.init(id=>send('#'+id));
  const board=window.CoreBoard?.init(toast);
  $('#taskImport').previousElementSibling?.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#taskImport').click();}});
  status(null);
  updateRemoteUi();
  updateProjectHome();

  // Never start a legacy checkpoint while probing the integrated service.
  async function connect() {
    const first=await checkRuntime(false);
    if(first?.loaded||remoteMode)return;
    if(inBrowser()){
      // One automatic retry for slow first visits. BrowserLM still verifies the weights.
      if(!foundation()&&navigator.onLine!==false)setTimeout(recoverBrowser,1800);
      return;
    }
    if(choice.value==='legacy'){
      try {
        await callLocalController('start');
        if(!integrated()&&!remoteMode) await checkRuntime(true);
      } catch(error) { toast(error.message); }
    } else if(!first?.ok) toast(offlineHelp());
  }
  function recoverBrowser(){
    if(inBrowser()&&!foundation()&&!remoteMode&&!loaded){
      browserFailure='';
      status(null);
      return checkRuntime(false);
    }
  }
  window.addEventListener('online',recoverBrowser);
  connect();
})();
