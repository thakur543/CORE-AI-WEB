const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const HTML = fs.readFileSync('index.html','utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
assert.equal(manifest.name,'CORE AI');
assert.equal(manifest.id,'./');
assert.equal(manifest.start_url,'./');
assert.equal(manifest.scope,'./');
assert.equal(manifest.display,'standalone');
assert(HTML.includes('rel="manifest" href="./manifest.webmanifest"'));
assert(HTML.includes('id="coreInstallApp"'));
assert.equal((HTML.match(/id="startLiveNow"/g)||[]).length,1);
assert.equal((HTML.match(/aria-controls="coreLiveDialog"/g)||[]).length,1);
assert(!HTML.includes('id="coreLiveApp"'));
assert(HTML.includes('src="./app-install.js?v=1"'));
assert(manifest.icons.every(i => fs.existsSync(i.src) && i.type==='image/svg+xml'));
const handlers = {};
const scope = 'https://core.example/preview/';
let added=[], deleted=[], claimed=0, fallback=[], fetchFail=false;
const cache={addAll: async entries => {added=entries;}, match:async key => {fallback.push(key);return 'cached'}};
const context={
 URL, Request, console,
 self:{registration:{scope},clients:{claim:async()=>{claimed++}},addEventListener:(event,cb)=>handlers[event]=cb},
 caches:{open:async()=>cache,keys:async()=>['unrelated','core-ai-install:'+scope+':old'],delete:async key=>deleted.push(key)},
 fetch:async()=>{if(fetchFail)throw Error('offline');return 'network'}
};
vm.createContext(context);vm.runInContext(fs.readFileSync('core-app-sw.js','utf8'),context);
async function test(){
 let p; handlers.install({waitUntil:v=>p=v});await p;
 const urls=added.map(r=>r.url);
 for(const m of HTML.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)){
  assert(urls.includes(new URL(m[1],scope).href), 'cache lacks '+m[1]);
 }
 for(const req of added){
  assert(req.url.startsWith(scope));assert.equal(req.credentials,'omit');
  assert(fs.existsSync(path.join('.',new URL(req.url).pathname.slice('/preview/'.length))), 'missing '+req.url);
 }
 assert(urls.includes(scope+'core-lm.json?v=8511d78d62ed'));
 assert(urls.includes(scope+'assets/core-live-mark.svg?v=glint2'));
 handlers.activate({waitUntil:v=>p=v});await p;
 assert.equal(claimed,1);assert.deepEqual(deleted,['core-ai-install:'+scope+':old']);
 async function request(url,method='GET',mode='cors'){
  let result;handlers.fetch({request:{url,method,mode},respondWith:v=>result=v});return result;
 }
 assert.equal(await request(scope,'GET','navigate'),'network');
 fetchFail=true;
 assert.equal(await request(scope,'GET','navigate'),'cached');
 assert.equal(fallback.at(-1),scope+'index.html');
 assert.equal(await request(scope+'app.js?v=0.19.0-foundation5-dataset2-composer1-art1-home1-buddy2-personal2-menu1-restore1-bot1'),'cached');
 for(const file of ['core-bot.js?v=1','core-bot.css?v=1','core-buddy.js?v=3','core-buddy-art.js?v=5','core-buddy.css?v=7','core-adaptation.js?v=1','image-reply.js?v=0.17.0-art1-buddy1','art-studio.js?v=0.17.0-art1','dataset-learning.js?v=1','dataset-learning-worker.js?v=1','model-training.js?v=1','dataset-learning-ui.js?v=3','appearance.css?v=18','appearance.js?v=6','account-ui.js?v=0.17.0-firebase1-online2','accounts.js?v=0.17.0-firebase1-personal1-online2','profile.js?v=0.17.0-appearance2-dataset2-art1-buddy3-auth1-personal1-background1-glass2-online2-drag1-thor1-avengers2','memory-ui.js?v=0.17.0-dataset2-glass1-online2','personal-profile.js?v=1','stock-cards.js?v=2','stock-research.js?v=1','live-answers.js?v=7','live-session.js?v=5','core-live-app.js?v=25','live-reader.js?v=4','live-screen-questions.js?v=3','live-sight.js?v=7','live-workflows.js?v=2','live-guide.js?v=7','live-ink.js?v=2','live-workspace.js?v=9','core-live-app.css?v=17'])assert.equal(await request(scope+file),'cached');
 for(const url of [scope+'?code=auth',scope+'action/capabilities',scope+'core-lm.json?other',scope+'private/file','https://example.com/secret']){
  assert.equal(await request(url,'GET','navigate'),undefined);
 }
 assert.equal(await request(scope+'app.js?v=0.19.0-foundation5-dataset2-composer1-art1-home1-buddy2-personal2-menu1-restore1-bot1','POST'),undefined);
 console.log('PASS: manifest, install entry, all pinned shell files, offline fallback, cache scope and privacy exclusions.');
}
test().catch(e=>{console.error(e);process.exitCode=1});
