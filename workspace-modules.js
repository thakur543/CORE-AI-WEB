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
async function agents(){await seed();const a=await all('agents');page('agents',`<div class="wm-head"><div><div class="eyebrow">LOCAL TASK PROFILES</div><h1>Agent Studio</h1><p>Agent profiles run only when you click Run. They use the connected local CORE-LM service.</p></div><button class="primary-button" id="wm-add-agent">＋ Create agent</button></div><div class="wm-grid">${a.map(x=>`<article class="wm-card"><span class="wm-chip">${x.builtin?'BUILT IN':'CUSTOM'}</span><h3>${esc(x.name)}</h3><p>${esc(x.role)}</p><p>${esc(x.instructions)}</p><button data-run-agent="${esc(x.id)}">Run agent</button> <button data-edit-agent="${esc(x.id)}">Edit</button>${x.builtin?'':` <button data-delete-agent="${esc(x.id)}">Delete</button>`}</article>`).join('')}</div><pre id="wm-agent-output" class="wm-output">Agent output appears here.</pre>`);}
async function plugins(){await seed();const a=await all('plugins');page('plugins',`<div class="wm-head"><div><div class="eyebrow">SAFE PROMPT EXTENSIONS</div><h1>Plugin Hub</h1><p>Prompt-only extensions are stored in this browser and added to new CORE-LM prompts when enabled.</p></div><button class="primary-button" id="wm-add-plugin">＋ New prompt plugin</button></div><p class="wm-note">This hosted web build does not execute JavaScript, shell commands or arbitrary plugin packages. Desktop plugins are separate.</p><div class="wm-grid">${a.map(x=>`<article class="wm-card"><h3>${esc(x.name)}</h3><p>${esc(x.instructions)}</p><label><input type="checkbox" data-toggle-plugin="${esc(x.id)}" ${x.enabled?'checked':''}> Enable</label> ${x.builtin?'':`<button data-delete-plugin="${esc(x.id)}">Delete</button>`}</article>`).join('')}</div>`);}
function memory(){window.CoreMemoryUI.render();}
async function mcp(){const a=await all('servers');page('mcp',`<div class="wm-head"><div><div class="eyebrow">MODEL CONTEXT PROTOCOL</div><h1>MCP Connections</h1><p>Store an HTTP endpoint and run a limited tools/list discovery probe. This is not a complete MCP client: it does not implement initialize/session handling, pagination, tools/call, OAuth or STDIO.</p></div><button class="primary-button" id="wm-add-mcp">＋ Add server</button></div><div class="wm-grid">${a.map(x=>`<article class="wm-card"><h3>${esc(x.name)}</h3><p>${esc(x.url)}</p><button data-discover-mcp="${esc(x.id)}">Discover tools</button> <button data-delete-mcp="${esc(x.id)}">Remove</button><pre id="wm-tools-${esc(x.id)}"></pre></article>`).join('')||'<p>No MCP servers configured.</p>'}</div><p class="wm-note">Discovery only: no external tools are executed. The server must permit browser CORS. Use only trusted endpoints; do not paste credentials or secrets here.</p>`);}
function threadKey(item){return String(item.threadId||item.id||'');}
async function groupedThreads(){
 const records=window.CoreProfile.view().turns;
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
 if(!threads.length)return '<div class="wm-card"><h3>Nothing saved yet</h3><p>Unlock your profile and enable Save chats in Knowledge & Memory to keep new chats.</p></div>';
 return threads.map(x=>'<article class="wm-card"><div class="wm-session-meta">'+esc(x.updated?new Date(x.updated).toLocaleString():'Saved conversation')+' · '+x.turns+' turn(s)</div><h3>'+esc(x.title.slice(0,110))+'</h3><div class="wm-session-actions"><button data-open-thread="'+esc(x.key)+'">Open conversation</button><button data-star-thread="'+esc(x.key)+'">'+(x.starred?'★ Unstar':'☆ Star')+'</button></div></article>').join('');
}
async function sessions(){
 const g=window.CoreProfile.current(), threads=await groupedThreads();if(g!==window.CoreProfile.current())return;
 page('sessions','<div class="wm-head"><div><div class="eyebrow">YOUR SPACE</div><h1>Recent sessions</h1><p>Saved conversations stored in this browser profile.</p></div></div><div class="wm-grid">'+sessionCards(threads)+'</div><p class="wm-note">Session history is stored locally in this browser. It does not sync between devices.</p>');
}
async function starred(){
 const g=window.CoreProfile.current(), threads=(await groupedThreads()).filter(x=>x.starred);if(g!==window.CoreProfile.current())return;
 page('starred','<div class="wm-head"><div><div class="eyebrow">YOUR SPACE</div><h1>Starred sessions</h1><p>Conversations you marked for quick access.</p></div></div><div class="wm-grid">'+sessionCards(threads)+'</div><p class="wm-note">Starred status is stored in this browser profile.</p>');
}
async function toggleThreadStar(key){await window.CoreProfile.star(key);}
async function getThreadMessages(key){
 const records=window.CoreProfile.view().turns;
 return records.filter(x=>threadKey(x)===String(key)).sort((a,b)=>String(a.time||'').localeCompare(String(b.time||'')));
}
async function runAgent(id){const a=(await all('agents')).find(x=>x.id===id);if(!a)return;const task=prompt('Task for '+a.name+':');if(!task)return;const out=$('#wm-agent-output');out.textContent='Connecting to CORE-LM…';try{if(!window.CoreRuntime?.generate)throw Error('Shared CORE-LM runtime bridge is unavailable. Refresh the page and try again.');const generated=await window.CoreRuntime.generate({prompt:'<|user|>\\n'+a.instructions+'\\n\\nTask: '+task+'\\n<|end|>\\n<|assistant|>\\n',max_new_tokens:180,temperature:0.65,top_k:20});out.textContent=generated;}catch(e){out.textContent='Agent run failed: '+e.message;}}
async function context(){
  // Personal facts and history are resolved in the browser, never added to model prompts.
  const enabled=(await all('plugins')).filter(x=>x.enabled);
  return enabled.map(x=>'PLUGIN '+x.name+': '+x.instructions).join('\\n').slice(0,2200);
}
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
}catch(err){toast(err.message||String(err));}});
document.addEventListener('change',async e=>{const id=e.target.dataset.togglePlugin;if(id){const p=(await all('plugins')).find(x=>x.id===id);await put('plugins',{...p,enabled:e.target.checked});}});
window.CoreWorkspace={onPageChange,buildPromptContext:context,readEarlierHistory:()=>all('memory'),getThreadMessages,getCapabilities:()=>({agents:'local profiles',plugins:'prompt extensions',memory:'IndexedDB',mcp:'HTTP tools/list probe only',sessions:'IndexedDB thread history',starred:'local session flags'})};
db().then(seed).catch(e=>console.warn('Workspace storage unavailable',e));
})();
