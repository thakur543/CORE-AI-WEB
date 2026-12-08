(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const BASE = 'http://127.0.0.1:39321';
  const CONTROL_BASE = 'http://127.0.0.1:39322';
  let history = [], busy = false, connected = false, loaded = false, inferenceVerified = false, toastTimer, memoryEnabled = true;
  let remoteMode = sessionStorage.getItem('coreai.remoteMode') === '1';
  let remoteBase = sessionStorage.getItem('coreai.remoteBase') || '';
  let remoteToken = sessionStorage.getItem('coreai.remoteToken') || '';
  function runtimeUrl(path) { return remoteMode ? remoteBase.replace(/\/$/, '') + '/remote' + path : BASE + path; }
  function runtimeHeaders(headers={}) { return remoteMode ? Object.assign({}, headers, {Authorization:'Bearer '+remoteToken}) : headers; }
  function updateRemoteUi() {
    const laptopActions=$('.remote-laptop-actions'); if(laptopActions) laptopActions.hidden=remoteMode;
    const mode=$('#remoteModeStatus');
    if(mode) mode.textContent=remoteMode ? 'REMOTE DEVICE MODE · '+remoteBase : 'LOCAL DEVICE MODE · this computer';
    const url=$('#remoteUrlInput'), token=$('#remoteTokenInput');
    if(url && remoteBase) url.value=remoteBase;
    if(token && remoteToken) token.value=remoteToken;
    ['#startRuntimeButton','#stopRuntimeButton','#startCoreLmFromChrome','#stopCoreLmFromChrome'].forEach(sel=>{const el=$(sel);if(el)el.disabled=remoteMode;});
    const connect=$('#connectRuntimeButton'), settingsConnect=$('#connectCoreLmButton');
    if(connect) connect.textContent=remoteMode?'Check remote status':'Check status';
    if(settingsConnect) settingsConnect.textContent=remoteMode?'Check remote status':'Check status';
  }
  let threadId = newThreadId();
  function newThreadId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'thread-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,10);
  }
  function toast(message) {
    const el = $('#toast'); el.textContent = message; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
  }
  function status(data) {
    connected = Boolean(data && data.ok);
    loaded = Boolean(data && data.loaded);
    if (!connected) inferenceVerified = false;
    const state = !connected ? 'OFFLINE' : (!loaded ? 'NO MODEL' : (inferenceVerified ? 'INFERENCE OK' : 'SERVER ONLINE'));
    $('#engineStatus').textContent = state;
    $('#engineSub').textContent = !connected
      ? 'Local inference service is not responding.'
      : (!loaded ? 'Server online · no active checkpoint found'
        : (inferenceVerified ? 'CORE-LM has completed a chat generation successfully.' : 'Checkpoint found · first chat request has not yet been verified.'));
    $('#pulseModel').textContent = !connected ? 'Not connected' : (!loaded ? 'CORE-LM waiting for checkpoint' : 'CORE-LM server online');
    $('#pulseCaption').textContent = !connected
      ? 'The local WSL inference server is offline'
      : (!loaded ? 'An active checkpoint is required' : (inferenceVerified ? 'A chat generation has succeeded in this session' : 'Checkpoint detected; testing inference on first message'));
    $('#pulseProvider').textContent = remoteMode ? 'CORE-LM · REMOTE' : 'CORE-LM · LOOPBACK';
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
    const startButton = $('#startRuntimeButton');
    if (startButton) startButton.textContent = connected ? 'CORE-LM connected ✓' : '▶ Start CORE-LM';
  }
  const MODE_PRESETS = {
    general: {label:'General assistant', instruction:'You are CORE AI, a helpful general assistant. Answer clearly, accurately and honestly. State uncertainty when needed.'},
    code: {label:'Code assistant', instruction:'You are CORE AI in code mode. Give correct, secure, runnable code with concise explanations. Never claim tests were run unless they were.'},
    writing: {label:'Writing assistant', instruction:'You are CORE AI in writing mode. Produce clear, natural writing in the requested tone while preserving the intended meaning.'},
    research: {label:'Research & analysis', instruction:'You are CORE AI in research and analysis mode. Organize facts, assumptions and uncertainty. Live web search is not connected in this browser build; never claim to have searched the web.'}
  };
  let selectedMode = localStorage.getItem('coreai.assistantMode') || 'general';
  if (!MODE_PRESETS[selectedMode]) selectedMode = 'general';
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
    const button = $('#agentModeButton');
    if (label) label.textContent = config.label;
    if (button) button.title = config.label + ' is a response-style preset, not a different model.';
    document.querySelectorAll('#agentModeMenu [data-mode]').forEach(item => item.classList.toggle('selected', item.dataset.mode === selectedMode));
  }
  async function addAttachments(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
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
    if (added) toast(added + ' text file' + (added === 1 ? '' : 's') + ' attached. File contents are read locally.');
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
    try {
      const r = await fetch(runtimeUrl('/health'), options('GET', {signal:AbortSignal.timeout(6000)}));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const h = await r.json();
      if (!h || h.ok !== true) throw new Error('Invalid CORE-LM health response');
      status(h);
      if (show) toast(h.loaded ? 'CORE-LM is connected and ready.' : 'Server online, but no .pt checkpoint is loaded.');
      return h;
    } catch (e) {
      status(null);
      if (show) toast('Cannot reach ' + BASE + '. Check the CORE AI local controller and allow Loopback Network access for this site.');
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

  async function controlRuntime(action) {
    if(remoteMode && action!=='status') { toast('Start or stop CORE-LM from the Windows laptop.'); throw new Error('Remote mode does not expose laptop start/stop controls.'); }
    if(remoteMode && action==='status') return checkRuntime(true);
    const controls = ['#startRuntimeButton','#stopRuntimeButton','#startCoreLmFromChrome','#stopCoreLmFromChrome','#connectRuntimeButton','#connectCoreLmButton']
      .map(selector => $(selector)).filter(Boolean);
    controls.forEach(button => button.disabled = true);
    toast(action === 'start' ? 'Starting CORE-LM on this computer…' : action === 'stop' ? 'Stopping CORE-LM…' : 'Checking CORE-LM…');
    try {
      const result = await callLocalController(action);
      if (result.health) status(result.health);
      else status(null);
      if (action === 'start') {
        toast(result.starting ? 'CORE-LM is starting. Check status in a few seconds.' : (result.message || 'CORE-LM started.'));
        if (result.health?.ok) await checkRuntime(false);
      } else if (action === 'stop') {
        toast(result.message || 'CORE-LM stopped.');
      } else {
        toast(result.message || (result.health?.loaded ? 'CORE-LM ready.' : 'CORE-LM offline.'));
      }
      return result;
    } catch (error) {
      toast(error.message || String(error));
      throw error;
    } finally {
      controls.forEach(button => button.disabled = false);
    }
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
    row.append(avatar, content);
    $('#messages').appendChild(row);
    $('#messages').scrollTop = $('#messages').scrollHeight;
    return content;
  }
  async function send(inputId) {
    const input = $(inputId);
    const message = input.value.trim();
    const sentAttachments = attachments.slice();
    if ((!message && !sentAttachments.length) || busy) return;
    const requestText = message || 'Please review and summarize the attached file.';
    if (requestText.length > 4000) { toast('Keep each message under 4,000 characters.'); return; }
    const attachmentNames = sentAttachments.map(item => item.name);
    const userHistoryText = requestText + (attachmentNames.length ? '\n[Attached files: ' + attachmentNames.join(', ') + ']' : '');
    const displayText = userHistoryText;
    const attachmentContext = buildAttachmentContext(sentAttachments);

    busy = true;
    $('#sendButton').disabled = true;
    $('#followupSend').disabled = true;
    $('#page-command').classList.add('chat-active');
    $('#chatPanel').classList.remove('hidden');
    if (!history.length) $('#chatTitle').textContent = requestText.slice(0,46) + (requestText.length > 46 ? '…' : '');
    history.push({role:'user',content:userHistoryText});
    append('user',displayText);
    input.value = '';
    attachments.splice(0, sentAttachments.length);
    renderAttachments();
    const answer = append('assistant','Connecting to CORE-LM…');
    try {
      const h = connected && loaded ? {ok:true,loaded:true} : await checkRuntime(false);
      if (!h || !h.ok) throw new Error('CORE-LM is offline. Start the local runtime, then check its status.');
      if (!h.loaded) throw new Error('The server is running, but no checkpoint is loaded.');
      answer.textContent = 'CORE-LM is generating…';
      const prior = history.slice(-8,-1).map(m => {
        const marker = m.role === 'assistant' ? '<|assistant|>' : '<|user|>';
        return marker + '\n' + m.content.slice(0,650) + '\n<|end|>';
      }).join('\n');
      const projectContext = $('#includeProjectContext')?.checked ? await buildProjectContext(1200) : '';
      const workspaceContext = window.CoreWorkspace?.buildPromptContext ? await window.CoreWorkspace.buildPromptContext(requestText).catch(() => '') : '';
      const contextParts = [];
      const mode = MODE_PRESETS[selectedMode] || MODE_PRESETS.general;
      if (projectContext) contextParts.push('[LOCAL PROJECT CONTEXT — user opted in]\n' + projectContext);
      if (workspaceContext) contextParts.push('[LOCAL KNOWLEDGE AND ENABLED PROMPT EXTENSIONS]\n' + workspaceContext);
      if (attachmentContext) contextParts.push('[ATTACHED TEXT — read locally; excerpt may be truncated]\n' + attachmentContext);
      const promptContextBlock = contextParts.length ? contextParts.join('\n\n') + '\n\n' : '';
      const systemPrompt = '<|system|>\n' + mode.instruction + '\n<|end|>\n';
      const prompt = systemPrompt + (prior ? prior + '\n' : '') + '<|user|>\n' + promptContextBlock + 'USER REQUEST:\n' + requestText + '\n<|end|>\n<|assistant|>\n';
      const r = await fetch(runtimeUrl('/generate'), options('POST', {
        headers:runtimeHeaders({'Content-Type':'application/json'}),
        body:JSON.stringify({prompt:prompt.slice(-3900),max_new_tokens:160,temperature:.65,top_k:20,thread_id:threadId}),
        signal:AbortSignal.timeout(180000)
      }));
      const result = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(result.detail || result.error || ('CORE-LM returned HTTP ' + r.status));
      const responseText = typeof result.text === 'string' ? result.text.trim() : '';
      if (!responseText) throw new Error('CORE-LM returned no text. Check the checkpoint and local server log.');
      answer.innerHTML = renderMarkdown(responseText);
      history.push({role:'assistant',content:responseText});
      try { await window.CoreWorkspace?.saveConversation?.({threadId, user:userHistoryText, assistant:responseText}); } catch (memoryError) { console.warn('CORE AI local memory save failed:', memoryError); }
      inferenceVerified = true;
      status({ok:true,loaded:true});
    } catch (e) {
      let message = e.message || 'CORE-LM request failed.';
      if (e instanceof TypeError || /failed to fetch|networkerror/i.test(message)) {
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
        if (!health?.ok) {
          message = 'The chat request failed and CORE-LM is now unreachable. The WSL inference service may have stopped or crashed. Check the core-lm.service log in Ubuntu.';
          const pill = $('#runtimeLabel');
          if (pill) pill.textContent = 'LOCAL · OFFLINE';
        } else if (permission === 'denied') {
          message = 'Chrome is blocking CORE AI from reaching your loopback service. Open this site’s Settings → Local network / Loopback network and change the permission to Allow, then reload.';
          const pill = $('#runtimeLabel');
          if (pill) pill.textContent = 'LOCAL · ACCESS BLOCKED';
        } else if (permission === 'prompt') {
          message = 'Chrome reports that loopback access has not been granted yet. Open this site’s Settings → Local network / Loopback network, set it to Allow, reload the page, and try again.';
          const pill = $('#runtimeLabel');
          if (pill) pill.textContent = 'LOCAL · PERMISSION NEEDED';
        } else {
          message = 'CORE-LM health is reachable, but Chrome could not complete the /generate request. The loopback permission is not reported as denied. Check the site’s Local network / Loopback network setting. If it is already Allow, the WSL server may be closing the generation request; inspect: journalctl -u core-lm.service -n 60 --no-pager';
          const pill = $('#runtimeLabel');
          if (pill) pill.textContent = 'LOCAL · CHAT ERROR';
        }
      }
      answer.classList.add('error');
      answer.textContent = message;
      toast(message);
    }
    finally {
      busy = false;
      $('#sendButton').disabled = false;
      $('#followupSend').disabled = false;
      input.focus();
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
    const title = $('#projectHomeTitle');
    if (title) title.textContent = open ? projectRootHandle.name : 'NO PROJECT OPEN';
    const desc = $('#projectHomeDescription');
    if (desc) desc.textContent = open ? 'Your selected project is ready. Open Code Workspace to browse and edit text files.' : 'Choose a project folder to browse and edit its source files in Code Workspace.';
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
    for await (const [name, handle] of projectDirectoryHandle.entries()) {
      if (name.startsWith('.')) continue;
      projectEntries.push({name, handle, kind:handle.kind});
      if (projectEntries.length >= 300) break;
    }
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
    if (!isSupportedTextFile(name)) { toast('This file type is not enabled for editing.'); return; }
    try {
      const file = await handle.getFile();
      if (file.size > MAX_EDIT_FILE_BYTES) { toast('Files larger than 1 MB are not opened in the browser editor.'); return; }
      const text = await file.text();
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
    if (!window.showDirectoryPicker) {
      toast('This Chrome browser does not support local project folders. Use the latest desktop Chrome version.');
      return;
    }
    try {
      const handle = await window.showDirectoryPicker({mode:'readwrite'});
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
    if (!activeFileHandle) return;
    const button = $('#saveCodeFileButton');
    button.disabled = true;
    try {
      const permission = await activeFileHandle.queryPermission({mode:'readwrite'});
      const granted = permission === 'granted' || await activeFileHandle.requestPermission({mode:'readwrite'}) === 'granted';
      if (!granted) throw new Error('Chrome did not grant write access to this file.');
      const writable = await activeFileHandle.createWritable();
      await writable.write($('#codeEditor').value);
      await writable.close();
      $('#codeSaveStatus').textContent = 'SAVED LOCALLY · ' + new Date().toLocaleTimeString();
      toast('Saved ' + activeFileName + ' to your selected project folder.');
    } catch (error) {
      toast('Could not save file: ' + error.message);
      button.disabled = false;
      return;
    }
    button.disabled = false;
  }
  function closeProject() {
    projectRootHandle = null; projectDirectoryHandle = null; projectDirectoryStack = []; projectEntries = [];
    clearCodeEditor('Open a project folder to begin editing.');
    renderCodeDirectory();
    updateProjectHome(); indexedProjectFiles=[]; projectIndexReady=false; setProjectIntelEnabled(false); setProjectIntelStatus('Open a project folder, then select Index project.'); renderProjectIntel([]);
    toast('Project closed in CORE AI. Your files were not changed.');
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
    if(!projectRootHandle) return;
    const button=$('#indexProjectButton'); button.disabled=true;
    setProjectIntelStatus('Indexing selected folder locally…');
    try {
      indexedProjectFiles=await walkProjectFiles(projectRootHandle);
      projectIndexReady=true;
      const limited=indexedProjectFiles.length>=PROJECT_MAX_FILES;
      setProjectIntelStatus(indexedProjectFiles.length+' supported text files indexed'+(limited?' (maximum scan reached)':'')+'. Files remain on this device.');
      setProjectIntelEnabled(true);
      renderProjectIntel([]);
    } catch(error) { setProjectIntelStatus('Index failed: '+error.message); }
    finally { button.disabled=false; }
  }
  async function searchProject() {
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
    setProjectIntelStatus(matches+' matches in '+scanned+' scanned files'+(matches>results.length?' (showing first '+results.length+')':'.'));
    renderProjectIntel(results);
  }
  async function showProjectOverview() {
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
    setProjectIntelStatus('Overview calculated locally from the selected folder.');
    renderProjectIntel(results);
  }
  async function showFileSymbols() {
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
    const health = connected && loaded ? {ok:true,loaded:true} : await checkRuntime(false);
    if (!health?.ok || !health.loaded) throw new Error('CORE-LM is not ready. Start the local runtime and load a checkpoint first.');
    const response = await fetch(runtimeUrl('/generate'), options('POST', {
      headers: runtimeHeaders({'Content-Type':'application/json'}),
      body: JSON.stringify(payload || {}),
      signal: AbortSignal.timeout(180000)
    }));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || data.error || ('CORE-LM returned HTTP ' + response.status));
    const generated = typeof data.text === 'string' ? data.text.trim() : '';
    if (!generated) throw new Error('CORE-LM returned no generated text.');
    return generated;
  }
  window.CoreRuntime = Object.freeze({
    generate: generateWithCoreLM,
    check: () => checkRuntime(false)
  });

  function setPage(name) {
    const page = name || 'command';
    const target = $('#page-' + page);
    if (!target) {
      console.warn('CORE AI: unknown workspace page:', page);
      toast('That workspace is not available in this browser build.');
      return;
    }
    document.querySelectorAll('.page-view').forEach(element => element.classList.toggle('active', element === target));
    document.querySelectorAll('[data-page]').forEach(element => element.classList.toggle('active', element.dataset.page === page));
    const labels = {command:'ASSISTANT',code:'CODE WORKSPACE',projects:'PROJECTS',web:'WEB RESEARCH',agents:'AGENT STUDIO',plugins:'PLUGIN HUB',memory:'KNOWLEDGE & MEMORY',mcp:'MCP CONNECTIONS',sessions:'RECENT SESSIONS',starred:'STARRED SESSIONS',settings:'SYSTEM SETTINGS'};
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
    async openThread(threadKey) {
      const items = await window.CoreWorkspace?.getThreadMessages?.(threadKey);
      if (!items || !items.length) { toast('This saved session is no longer available.'); return; }
      history = [];
      threadId = items[0].threadId || threadKey || newThreadId();
      $('#messages').replaceChildren();
      $('#chatPanel').classList.remove('hidden');
      $('#page-command').classList.add('chat-active');
      $('#chatTitle').textContent = String(items[0].user || 'Saved conversation').slice(0,46);
      setPage('command');
      for (const item of items) {
        history.push({role:'user',content:String(item.user||'')});
        append('user',String(item.user||''));
        history.push({role:'assistant',content:String(item.assistant||'')});
        append('assistant',String(item.assistant||''));
      }
      $('#messages').scrollTop = $('#messages').scrollHeight;
    }
  });

  async function memoryRequest(path, method='GET', body=null) {
    const extra = {signal:AbortSignal.timeout(15000)};
    if (body !== null) { extra.headers = {'Content-Type':'application/json'}; extra.body = JSON.stringify(body); }
    const response = await fetch(runtimeUrl(path), options(method, Object.assign({},extra,{headers:runtimeHeaders(extra.headers||{})})));
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.detail || data.error || ('Memory service returned HTTP ' + response.status));
    return data;
  }
  function renderMemoryResults(items) {
    const box = $('#memoryResults');
    if (!box) return;
    box.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('p'); empty.className = 'memory-empty'; empty.textContent = 'No matching saved conversations yet.';
      box.appendChild(empty); return;
    }
    for (const item of items) {
      const card = document.createElement('article'); card.className = 'memory-result';
      const meta = document.createElement('div'); meta.className = 'memory-result-meta';
      meta.textContent = 'Saved conversation · relevance ' + item.score + ' · ' + new Date(item.created_at).toLocaleString();
      const question = document.createElement('p'); question.className = 'memory-question'; question.textContent = 'You: ' + item.user;
      const answer = document.createElement('p'); answer.className = 'memory-answer'; answer.textContent = 'CORE-LM: ' + item.assistant;
      card.append(meta, question, answer); box.appendChild(card);
    }
  }
  async function refreshMemory() {
    const data = await memoryRequest('/memory/status');
    memoryEnabled = Boolean(data.enabled);
    $('#memoryStatusText').textContent = data.turns_stored + ' saved turns across ' + data.threads_stored + ' threads · Stored on this PC only';
    $('#memoryToggleButton').textContent = memoryEnabled ? 'Disable memory' : 'Enable memory';
    $('#memoryModeText').textContent = memoryEnabled ? 'Memory is ON. Successful chats are stored locally and relevant past chats can be recalled.' : 'Memory is OFF. New chats are not stored and old chats are not retrieved.';
    return data;
  }
  async function searchMemory() {
    const query = $('#memorySearchInput').value.trim();
    if (!query) { toast('Enter a phrase to search your saved chats.'); return; }
    const data = await memoryRequest('/memory/search','POST',{query});
    renderMemoryResults(data.results || []);
  }
  async function toggleMemory() {
    const data = await memoryRequest('/memory/toggle','POST',{enabled:!memoryEnabled});
    memoryEnabled = Boolean(data.enabled);
    await refreshMemory();
    toast(memoryEnabled ? 'Local conversation memory enabled.' : 'Local conversation memory disabled.');
  }
  async function clearMemory() {
    if (!window.confirm('Delete all saved CORE AI conversation memory from this computer? This cannot be undone.')) return;
    const data = await memoryRequest('/memory/clear','POST',{});
    renderMemoryResults([]);
    await refreshMemory();
    toast('All saved conversation memory has been deleted.');
  }
  async function exportMemory() {
    if (!window.confirm('Export your saved conversations into the CORE-LM training data folder? Review the file before using it for training.')) return;
    const data = await memoryRequest('/memory/export','POST',{limit_threads:500});
    toast('Exported ' + data.turns_exported + ' turns. Review personal_chat_memory.jsonl before training.');
  }
  function chooseAttachments() { $('#attachmentInput')?.click(); }
  $('#attachButton')?.addEventListener('click', chooseAttachments);
  $('#followupAttachButton')?.addEventListener('click', chooseAttachments);
  $('#attachmentInput')?.addEventListener('change', async event => {
    await addAttachments(event.target.files);
    event.target.value = '';
  });
  $('#agentModeButton')?.addEventListener('click', event => {
    event.stopPropagation();
    const menu = $('#agentModeMenu');
    if (!menu) return;
    menu.hidden = !menu.hidden;
    $('#agentModeButton').setAttribute('aria-expanded', String(!menu.hidden));
  });
  $('#agentModeMenu')?.addEventListener('click', event => {
    const option = event.target.closest('[data-mode]');
    if (!option || !MODE_PRESETS[option.dataset.mode]) return;
    selectedMode = option.dataset.mode;
    localStorage.setItem('coreai.assistantMode', selectedMode);
    $('#agentModeMenu').hidden = true;
    $('#agentModeButton').setAttribute('aria-expanded','false');
    updateModeUi();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.mode-picker')) {
      const menu = $('#agentModeMenu');
      if (menu) menu.hidden = true;
      $('#agentModeButton')?.setAttribute('aria-expanded','false');
    }
    const remove = event.target.closest('[data-remove-attachment]');
    if (remove) {
      const index = attachments.findIndex(item => item.id === remove.dataset.removeAttachment);
      if (index >= 0) attachments.splice(index, 1);
      renderAttachments();
    }
  });
  updateModeUi();
  renderAttachments();
  document.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => setPage(b.dataset.page)));
  $$('[data-prompt]').forEach(b => b.addEventListener('click', () => { $('#promptInput').value = b.dataset.prompt || ''; $('#promptInput').focus(); }));
  $('#sendButton').addEventListener('click', () => send('#promptInput'));
  $('#followupSend').addEventListener('click', () => send('#followupInput'));
  $('#promptInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send('#promptInput'); } });
  $('#followupInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send('#followupInput'); } });
  // Runtime startup is automatic on page open; there are no manual Start/Stop controls.
  $('#newThreadButton').addEventListener('click', () => {
    history=[]; threadId=newThreadId(); $('#messages').replaceChildren();
    $('#chatPanel').classList.add('hidden'); $('#page-command').classList.remove('chat-active');
    attachments.splice(0, attachments.length); renderAttachments();
    $('#chatTitle').textContent='New conversation'; $('#promptInput').focus();
  });

  $('#connectRemoteDeviceButton')?.addEventListener('click', async () => {
    const raw=$('#remoteUrlInput').value.trim().replace(/\/$/,'');
    const token=$('#remoteTokenInput').value.trim();
    let parsed;
    try { parsed=new URL(raw); } catch { toast('Enter the HTTPS tunnel URL shown on your laptop.'); return; }
    if(parsed.protocol!=='https:' || !parsed.hostname.endsWith('.trycloudflare.com') || parsed.pathname!=='/' || parsed.search || parsed.hash) { toast('For this setup, use the HTTPS trycloudflare.com URL printed by the laptop.'); return; }
    if(token.length<32 || token.length>160) { toast('The pairing token looks invalid. Copy the full token from the laptop.'); return; }
    remoteBase=parsed.origin; remoteToken=token; remoteMode=true;
    sessionStorage.setItem('coreai.remoteMode','1'); sessionStorage.setItem('coreai.remoteBase',remoteBase); sessionStorage.setItem('coreai.remoteToken',remoteToken);
    connected=false; loaded=false; updateRemoteUi();
    const h=await checkRuntime(false);
    if(h?.ok) toast(h.loaded?'Connected to your laptop CORE-LM.':'Laptop controller connected, but no model is loaded.');
    else toast('Could not connect. Check the laptop is online and the tunnel/token are current.');
  });
  $('#disconnectRemoteDeviceButton')?.addEventListener('click', () => {
    remoteMode=false; remoteBase=''; remoteToken=''; sessionStorage.removeItem('coreai.remoteMode'); sessionStorage.removeItem('coreai.remoteBase'); sessionStorage.removeItem('coreai.remoteToken');
    connected=false; loaded=false; updateRemoteUi(); checkRuntime(false); toast('Remote device disconnected. Local mode restored.');
  });
  $('#startRemoteAccessButton')?.addEventListener('click', async () => {
    const output=$('#remotePairOutput'); output.textContent='Starting secure tunnel on this laptop…';
    try {
      const result=await callLocalController('remote-start');
      if(!result.ok) throw new Error(result.error||'Could not start remote access.');
      output.textContent='PHONE URL:\n'+result.url+'\n\nPAIRING TOKEN:\n'+result.token+'\n\nEnter both values on your phone in Remote Device Mode.';
      toast('Remote access is ready. Copy the URL and token to your phone.');
    } catch(e) { output.textContent=e.message; toast(e.message); }
  });

  $('#memoryRefreshButton')?.addEventListener('click', () => refreshMemory().then(() => toast('Memory status refreshed.')).catch(e => toast(e.message)));
  $('#memoryToggleButton')?.addEventListener('click', () => toggleMemory().catch(e => toast(e.message)));
  $('#memoryClearButton')?.addEventListener('click', () => clearMemory().catch(e => toast(e.message)));
  $('#memoryExportButton')?.addEventListener('click', () => exportMemory().catch(e => toast(e.message)));
  $('#memorySearchButton')?.addEventListener('click', () => searchMemory().catch(e => toast(e.message)));
  $('#memorySearchInput')?.addEventListener('keydown', e => { if (e.key === 'Enter') searchMemory().catch(err => toast(err.message)); });
  const agents=[['Research Agent','INFORMATION DISCOVERY','Search integration is not connected in this browser build.','⌕'],['Developer Agent','CODE & ENGINEERING','Use CORE-LM chat for local code assistance.','⌘'],['Computer Automation','APPROVAL GATED','Desktop automation is not active in the hosted browser.','⏵'],['Knowledge Curator','MEMORY','Persistent memory is not enabled in this preview.','◉']];
  $('#agentGrid').innerHTML=agents.map(a=>'<article class="agent-card"><span class="agent-glyph code">'+a[3]+'</span><h3>'+a[0]+'</h3><small>'+a[1]+'</small><p>'+a[2]+'</p></article>').join('');
  const plugins=[['Web Research','Preview','Search provider not connected'],['MCP Bridge','Foundation','Tool transport not active'],['Computer Automation','Desktop only','No browser action broker'],['Developer Tools','Preview','Local model chat only']];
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

  status(null);
  updateRemoteUi();
  updateProjectHome();

  // The hosted page cannot launch a local process directly. The one-time
  // Windows helper is scheduled at logon and exposes a fixed loopback API.
  // On every page open, ask that helper to start the existing WSL systemd
  // service; remote sessions only check the paired laptop.
  async function autoStartRuntime() {
    const sub = $('#engineSub');
    const pill = $('#runtimeLabel');
    if (sub) sub.textContent = remoteMode ? 'Connecting to paired CORE-LM…' : 'Starting your local CORE-LM automatically…';
    if (pill) pill.textContent = remoteMode ? 'REMOTE · CONNECTING' : 'LOCAL · STARTING';
    try {
      if (remoteMode) {
        const h = await checkRuntime(false);
        if (!h?.ok || !h.loaded) throw new Error('The paired laptop runtime is not responding. Check that the laptop is online and CORE-LM is running.');
      } else {
        let result = null;
        let lastError = null;
        for (let attempt = 0; attempt < 3 && !result; attempt++) {
          try {
            result = await callLocalController('start');
          } catch (error) {
            lastError = error;
            if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 1200));
          }
        }
        if (!result) throw lastError || new Error('The local WSL auto-start helper did not respond.');
        if (result.health?.ok && result.health.loaded) {
          status(result.health);
        } else {
          let health = null;
          for (let attempt = 0; attempt < 8 && !health?.loaded; attempt++) {
            health = await checkRuntime(false);
            if (!health?.loaded && attempt < 7) await new Promise(resolve => setTimeout(resolve, 1500));
          }
          if (!health?.ok || !health.loaded) throw new Error(result.message || 'CORE-LM did not become ready. Check the WSL systemd service.');
          status(health);
        }
      }
      if (sub) sub.textContent = remoteMode ? 'Paired laptop server is online; first chat will verify inference.' : 'Local server is online; first chat will verify inference.';
      if (pill) pill.textContent = remoteMode ? 'REMOTE · SERVER UP' : 'LOCAL · SERVER UP';
    } catch (error) {
      if (sub) sub.textContent = 'Automatic connection needs local setup.';
      if (pill) pill.textContent = remoteMode ? 'REMOTE · OFFLINE' : 'LOCAL · SETUP NEEDED';
      console.warn('CORE AI automatic runtime startup failed:', error);
      toast(error.message || 'CORE-LM automatic startup failed.');
    }
  }
  autoStartRuntime();
})();