(() => {
'use strict';
const DB='core-ai-workspace-v082', $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dbp, agentsSeed=[['Research Analyst','Research and evidence synthesis','Separate facts from assumptions; summarize evidence and uncertainties.'],['Software Engineer','Software development','Analyze requirements, propose maintainable code, and include tests and security considerations.'],['Project Planner','Project planning','Create milestones, dependencies, deliverables, risks and acceptance criteria.']];
function db(){if(dbp)return dbp;dbp=new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{for(const n of ['agents','plugins','memory','servers'])if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,{keyPath:'id'});};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});return dbp;}
async function all(n){const d=await db();return new Promise((ok,no)=>{const r=d.transaction(n).objectStore(n).getAll();r.onsuccess=()=>ok(r.result||[]);r.onerror=()=>no(r.error);});}
async function put(n,v){const d=await db();return new Promise((ok,no)=>{const t=d.transaction(n,'readwrite');t.objectStore(n).put(v);t.oncomplete=ok;t.onerror=()=>no(t.error);});}
async function del(n,id){const d=await db();return new Promise((ok,no)=>{const t=d.transaction(n,'readwrite');t.objectStore(n).delete(id);t.oncomplete=ok;t.onerror=()=>no(t.error);});}
async function clear(n){const d=await db();return new Promise((ok,no)=>{const t=d.transaction(n,'readwrite');t.objectStore(n).clear();t.oncomplete=ok;t.onerror=()=>no(t.error);});}
function page(p,body){const el=$('#page-'+p);if(el)el.innerHTML='<div class="content-page wm-page">'+body+'</div>';}
function toast(s){const e=$('#toast');if(e){e.textContent=s;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),3500);}}
async function seed(){if(!(await all('agents')).length)for(const [name,role,instructions] of agentsSeed)await put('agents',{id:crypto.randomUUID(),name,role,instructions,builtin:true});if(!(await all('plugins')).length)for(const [name,instructions] of [['Research Brief','Structure as objective, findings, evidence, uncertainty and next actions.'],['Code Review','Prioritize correctness, security, regressions and maintainability.'],['Structured Output','Return the exact structured format requested; do not invent fields.']])await put('plugins',{id:crypto.randomUUID(),name,instructions,enabled:false,builtin:true});}
async function agents(){await seed();const a=await all('agents');page('agents',\`<div class="wm-head"><div><div class="eyebrow">LOCAL TASK PROFILES</div><h1>Agent Studio</h1><p>Agent profiles run only when you click Run. They use the connected local CORE-LM service.</p></div><button class="primary-button" id="wm-add-agent">＋ Create agent</button></div><div class="wm-grid">\${a.map(x=>\`<article class="wm-card"><span class="wm-chip">\${x.builtin?'BUILT IN':'CUSTOM'}</span><h3>\${esc(x.name)}</h3><p>\${esc(x.role)}</p><p>\${esc(x.instructions)}</p><button data-run-agent="\${x.id}">Run agent</button> <button data-edit-agent="\${x.id}">Edit</button>\${x.builtin?'':\` <button data-delete-agent="\${x.id}">Delete</button>\`}</article>\`).join('')}</div><pre id="wm-agent-output" class="wm-output">Agent output appears here.</pre>\`);}
async function plugins(){await seed();const a=await all('plugins');page('plugins',\`<div class="wm-head"><div><div class="eyebrow">SAFE PROMPT EXTENSIONS</div><h1>Plugin Hub</h1><p>Prompt-only extensions are stored in this browser and added to new CORE-LM prompts when enabled.</p></div><button class="primary-button" id="wm-add-plugin">＋ New prompt plugin</button></div><p class="wm-note">This hosted web build does not execute JavaScript, shell commands or arbitrary plugin packages. Desktop plugins are separate.</p><div class="wm-grid">\${a.map(x=>\`<article class="wm-card"><h3>\${esc(x.name)}</h3><p>\${esc(x.instructions)}</p><label><input type="checkbox" data-toggle-plugin="\${x.id}" \${x.enabled?'checked':''}> Enable</label> \${x.builtin?'':\`<button data-delete-plugin="\${x.id}">Delete</button>\`}</article>\`).join('')}</div>\`);}
async function memory(){const a=(await all('memory')).sort((x,y)=>(y.time||'').localeCompare(x.time||''));const enabled=localStorage.getItem('coreai.memory.enabled')!=='0';page('memory',\`<div class="wm-head"><div><div class="eyebrow">LOCAL BROWSER STORAGE</div><h1>Knowledge & Memory</h1><p>Conversation memory is stored in this browser profile using IndexedDB. It is not encrypted or synced to the hosted site.</p></div><div><button id="wm-toggle-memory">\${enabled?'Disable memory':'Enable memory'}</button> <button id="wm-export-memory">Export JSON</button> <button id="wm-clear-memory">Delete all</button></div></div><input id="wm-memory-search" placeholder="Search saved conversations and notes"><div id="wm-memory-list" class="wm-list">\${a.map(x=>\`<article class="wm-card"><b>\${esc(x.title||'Conversation')}</b><small>\${esc(x.time||'')}</small><p>\${esc(x.user||'')}</p><p>\${esc(x.assistant||'')}</p></article>\`).join('')||'<p>No saved conversations yet. New assistant replies will appear here when memory is enabled.</p>'}</div><p class="wm-note">Do not save passwords, API keys or highly sensitive information. Disabling memory stops new saves and retrieval; it does not delete existing records.</p>\`);}
async function mcp(){const a=await all('servers');page('mcp',\`<div class="wm-head"><div><div class="eyebrow">MODEL CONTEXT PROTOCOL</div><h1>MCP Connections</h1><p>Store an HTTP endpoint and run a limited tools/list discovery probe. This is not a complete MCP client: it does not implement initialize/session handling, pagination, tools/call, OAuth or STDIO.</p></div><button class="primary-button" id="wm-add-mcp">＋ Add server</button></div><div class="wm-grid">\${a.map(x=>\`<article class="wm-card"><h3>\${esc(x.name)}</h3><p>\${esc(x.url)}</p><button data-discover-mcp="\${x.id}">Discover tools</button> <button data-delete-mcp="\${x.id}">Remove</button><pre id="wm-tools-\${x.id}"></pre></article>\`).join('')||'<p>No MCP servers configured.</p>'}</div><p class="wm-note">Discovery only: no external tools are executed. The server must permit browser CORS. Use only trusted endpoints; do not paste credentials or secrets here.</p>\`);}
function threadKey(item){return String(item.threadId||item.id||'');}
async function groupedThreads(){
 const records=await all('memory');
 const groups=new Map();
 for(const item of records){
  const key=threadKey(item); if(!key)continue;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(item);
 }
 return [...groups.entries()].map(([key,items])=>{
  items.sort((a,b)=>String(a.time||'').localeCompare(String(b.time||'')));
  const latest=items[items.length-1]||{};
  return {key,items,title:String(items[0]?.user||'Saved conversation'),updated:String(latest.time||''),starred:items.some(x=>Boolean(x.starred)),turns:items.length};
 }).sort((a,b)=>b.updated.localeCompare(a.updated));
}
function sessionCards(threads){
 if(!threads.length)return '<div class="wm-card"><h3>Nothing saved yet</h3><p>New conversations are saved locally when browser memory is enabled.</p></div>';
 return threads.map(x=>'<article class="wm-card"><div class="wm-session-meta">'+esc(x.updated?new Date(x.updated).toLocaleString():'Saved conversation')+' · '+x.turns+' turn(s)</div><h3>'+esc(x.title.slice(0,110))+'</h3><div class="wm-session-actions"><button data-open-thread="'+esc(x.key)+'">Open conversation</button><button data-star-thread="'+esc(x.key)+'">'+(x.starred?'★ Unstar':'☆ Star')+'</button></div></article>').join('');
}
async function sessions(){
 const threads=await groupedThreads();
 page('sessions','<div class="wm-head"><div><div class="eyebrow">YOUR SPACE</div><h1>Recent sessions</h1><p>Saved conversations stored in this browser profile.</p></div></div><div class="wm-grid">'+sessionCards(threads)+'</div><p class="wm-note">Session history is stored locally in this browser. It does not sync between devices.</p>');
}
async function starred(){
 const threads=(await groupedThreads()).filter(x=>x.starred);
 page('starred','<div class="wm-head"><div><div class="eyebrow">YOUR SPACE</div><h1>Starred sessions</h1><p>Conversations you marked for quick access.</p></div></div><div class="wm-grid">'+sessionCards(threads)+'</div><p class="wm-note">Starred status is stored in this browser profile.</p>');
}
async function toggleThreadStar(key){
 const records=await all('memory');
 const items=records.filter(x=>threadKey(x)===String(key));
 if(!items.length)return;
 const next=!items.some(x=>Boolean(x.starred));
 for(const item of items)await put('memory',{...item,starred:next});
}
async function getThreadMessages(key){
 const records=await all('memory');
 return records.filter(x=>threadKey(x)===String(key)).sort((a,b)=>String(a.time||'').localeCompare(String(b.time||'')));
}
async function runAgent(id){const a=(await all('agents')).find(x=>x.id===id);if(!a)return;const task=prompt('Task for '+a.name+':');if(!task)return;const out=$('#wm-agent-output');out.textContent='Connecting to CORE-LM…';try{if(!window.CoreRuntime?.generate)throw Error('Shared CORE-LM runtime bridge is unavailable. Refresh the page and try again.');const generated=await window.CoreRuntime.generate({prompt:'<|user|>\\n'+a.instructions+'\\n\\nTask: '+task+'\\n<|end|>\\n<|assistant|>\\n',max_new_tokens:180,temperature:0.65,top_k:20});out.textContent=generated;}catch(e){out.textContent='Agent run failed: '+e.message;}}
async function context(msg){const p=(await all('plugins')).filter(x=>x.enabled).map(x=>'PLUGIN '+x.name+': '+x.instructions);let m=[];if(localStorage.getItem('coreai.memory.enabled')!=='0'){const terms=[...new Set((String(msg||'').toLowerCase().match(/[a-z0-9]{3,}/g)||[]))].slice(0,24);if(terms.length){const records=await all('memory');m=records.map(x=>{const corpus=(String(x.user||'')+' '+String(x.assistant||'')).toLowerCase();const score=terms.reduce((n,t)=>n+(corpus.includes(t)?1:0),0);return {x,score};}).filter(y=>y.score>0).sort((a,b)=>b.score-a.score).slice(0,3).map(y=>'PAST USER: '+String(y.x.user||'')+'\\nPAST ASSISTANT: '+String(y.x.assistant||''));}}return [...p,...m].join('\\n\\n').slice(0,2200);}
async function saveConversation(x){if(localStorage.getItem('coreai.memory.enabled')==='0')return;await put('memory',{id:x.threadId+'-'+Date.now(),threadId:x.threadId,title:'Assistant conversation',user:x.user,assistant:x.assistant,time:new Date().toISOString(),starred:false});}
async function onPageChange(p){if(p==='agents')await agents();if(p==='plugins')await plugins();if(p==='memory')await memory();if(p==='mcp')await mcp();if(p==='sessions')await sessions();if(p==='starred')await starred();}
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;try{
if(t.id==='wm-add-agent'){const name=prompt('Agent name:');if(!name)return;const role=prompt('Specialty:')||'Custom assistant';const instructions=prompt('Agent instructions:');if(!instructions)return;await put('agents',{id:crypto.randomUUID(),name,role,instructions,builtin:false});await agents();}
if(t.dataset.openThread)await window.CoreChat?.openThread?.(t.dataset.openThread);
if(t.dataset.starThread){await toggleThreadStar(t.dataset.starThread);const active=$('#page-starred')?.classList.contains('active')?'starred':'sessions';if(active==='starred')await starred();else await sessions();}
if(t.dataset.runAgent)await runAgent(t.dataset.runAgent);
if(t.dataset.editAgent){const a=(await all('agents')).find(x=>x.id===t.dataset.editAgent);const name=prompt('Name:',a.name);if(name===null)return;const instructions=prompt('Instructions:',a.instructions);if(instructions===null)return;await put('agents',{...a,name,instructions});await agents();}
if(t.dataset.deleteAgent){await del('agents',t.dataset.deleteAgent);await agents();}
if(t.id==='wm-add-plugin'){const name=prompt('Plugin name:');if(!name)return;const instructions=prompt('Prompt instructions:');if(!instructions)return;await put('plugins',{id:crypto.randomUUID(),name,instructions,enabled:false,builtin:false});await plugins();}
if(t.dataset.deletePlugin){await del('plugins',t.dataset.deletePlugin);await plugins();}
if(t.id==='wm-add-mcp'){const name=prompt('MCP server name:');if(!name)return;const url=prompt('Streamable HTTP endpoint URL (https://...):');if(!url)return;const u=new URL(url);if(!['https:','http:'].includes(u.protocol))throw Error('Only HTTP(S) URLs are allowed.');await put('servers',{id:crypto.randomUUID(),name,url:u.href});await mcp();}
if(t.dataset.deleteMcp){await del('servers',t.dataset.deleteMcp);await mcp();}
if(t.dataset.discoverMcp){const s=(await all('servers')).find(x=>x.id===t.dataset.discoverMcp);const r=await fetch(s.url,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json, text/event-stream','MCP-Protocol-Version':'2025-11-25'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list',params:{}})});const data=await r.json();$('#wm-tools-'+s.id).textContent=JSON.stringify(data.result?.tools||data,null,2);}
if(t.id==='wm-toggle-memory'){const enabled=localStorage.getItem('coreai.memory.enabled')!=='0';localStorage.setItem('coreai.memory.enabled',enabled?'0':'1');await memory();toast(enabled?'Local memory disabled. Existing records are retained.':'Local memory enabled.');}\nif(t.id==='wm-export-memory'){const blob=new Blob([JSON.stringify(await all('memory'),null,2)],{type:'application/json'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download='core-ai-memory.json';a.click();URL.revokeObjectURL(u);}
if(t.id==='wm-clear-memory'&&confirm('Delete all local conversation memory?')){await clear('memory');await memory();}
}catch(err){toast(err.message||String(err));}});
document.addEventListener('change',async e=>{const id=e.target.dataset.togglePlugin;if(id){const p=(await all('plugins')).find(x=>x.id===id);await put('plugins',{...p,enabled:e.target.checked});}});
document.addEventListener('input',async e=>{if(e.target.id==='wm-memory-search'){const q=e.target.value.toLowerCase();const a=(await all('memory')).filter(x=>(x.user+' '+x.assistant).toLowerCase().includes(q));const box=$('#wm-memory-list');if(box)box.innerHTML=a.map(x=>'<article class="wm-card"><b>'+esc(x.title)+'</b><p>'+esc(x.user)+'</p><p>'+esc(x.assistant)+'</p></article>').join('')||'<p>No matches.</p>'; }});
window.CoreWorkspace={onPageChange,buildPromptContext:context,saveConversation,getThreadMessages,getCapabilities:()=>({agents:'local profiles',plugins:'prompt extensions',memory:'IndexedDB',mcp:'HTTP tools/list probe only',sessions:'IndexedDB thread history',starred:'local session flags'})};
db().then(seed).catch(e=>console.warn('Workspace storage unavailable',e));
})();