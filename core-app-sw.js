// CORE AI app shell: bump this revision whenever the static workspace changes.
const CACHE_PREFIX = 'core-ai-install:' + self.registration.scope + ':';
const CACHE = CACHE_PREFIX + '0.19.0-appearance2-worldstock1-v12text1-dataset2-composer2-orbit1-art1-home1-hero2-buddy2-settings1-mobile1-doom1-firebase1-personal2-accent1-background1-glass5-online2-menu1-drag1-restore1-thor1-avengers2-bot1';
const SCOPE = new URL(self.registration.scope);
const SHELL = [
  "./index.html",
  "./core-live-app.css?v=17",
  "./live-reader.js?v=4",
  "./live-answers.js?v=7",
  "./live-workspace.js?v=9",
  "./live-screen-questions.js?v=3",
  "./live-sight.js?v=7",
  "./live-ink.js?v=2",
  "./live-workflows.js?v=2",
  "./live-guide.js?v=7",
  "./live-session.js?v=5",
  "./core-live-app.js?v=25",
  "./core-offline-voice.js?v=3",
  "./manifest.webmanifest",
  "./assets/core-ai-mark.svg",
  "./assets/core-live-mark.svg?v=glint2",
  "./assets/app-icon.svg",
  "./app-install.js?v=1",
  "./app-install.css?v=1",
  "./lm-worker.js?v=0.19.0-r1",
  "./core-lm.json?v=8511d78d62ed",
  "./styles.css?v=0.17.0",
  "./workspace-modules.css?v=0.17.0",
  "./learning.css?v=0.17.0-dataset1",
  "./site-ui.css?v=0.17.0",
  "./live-ui.css?v=0.17.0-worldstock1-art1",
  "./studio.css?v=0.17.0",
  "./navigation.css?v=0.17.0-device-session1",
  "./accounts.css?v=0.17.0-device-session1",
  "./lesson-engine.js?v=0.17.0",
  "./dataset-learning.js?v=1",
  "./dataset-learning-worker.js?v=1",
  "./profile.js?v=0.17.0-appearance2-dataset2-art1-buddy3-auth1-personal1-background1-glass2-online2-drag1-thor1-avengers2",
  "./core-buddy-art.js?v=5",
  "./core-buddy.js?v=3",
  "./core-buddy.css?v=7",
  "./core-bot.css?v=1",
  "./core-bot.js?v=1",
  "./core-adaptation.js?v=1",
  "./model-training.js?v=1",
  "./dataset-learning-ui.js?v=3",
  "./appearance.js?v=6",
  "./personal-profile.js?v=1",
  "./appearance.css?v=18",
  "./auth-config.js?v=0.17.0-firebase1",
  "./accounts.js?v=0.17.0-firebase1-personal1-online2",
  "./memory-ui.js?v=0.17.0-dataset2-glass1-online2",
  "./reason.js?v=0.17.0-2",
  "./study.js?v=0.17.0-2",
  "./study.js?v=0.19.0-r1",
  "./workbench.js?v=0.17.0",
  "./workbench.js?v=0.18.0-r2",
  "./context.js?v=0.17.0",
  "./core-foundation-performance.js?v=1",
  "./core-foundation.js?v=7",
  "./core-foundation-hash-worker.js?v=1",
  "./browser-runtime.js?v=0.19.0-foundation4-art1",
  "./site-plan.js?v=0.17.0-live1",
  "./site-art.js?v=0.17.0",
  "./site-styles.js?v=0.17.0",
  "./site-actions.js?v=0.17.0",
  "./site-build.js?v=0.17.0-live1",
  "./site-ui.js?v=0.17.0",
  "./facts.js?v=0.17.0",
  "./stock-cards.js?v=2",
  "./stock-research.js?v=1",
  "./web-lookup.js?v=0.19.0-worldstock1",
  "./live-tools.js?v=0.17.0",
  "./code-extras.js?v=0.17.0",
  "./salesforce.js?v=0.17.0",
  "./compose-code.js?v=0.17.0",
  "./media-editor.js?v=0.17.0-live1",
  "./live-ui.js?v=0.19.0-worldstock1-buddy1",
  "./connections.js?v=0.17.0-composer1",
  "./languages.js?v=0.17.0",
  "./voice.js?v=0.17.0-buddy1",
  "./street.js?v=0.17.0",
  "./art-studio.js?v=0.17.0-art1",
  "./brand-art.js?v=0.17.0",
  "./image-reply.js?v=0.17.0-art1-buddy1",
  "./core-code.js?v=0.17.0-live1-buddy1",
  "./navigation.js?v=0.17.0-device-session1-personal2-bot1",
  "./app.js?v=0.19.0-foundation5-dataset2-composer1-art1-home1-buddy2-personal2-menu1-restore1-bot1",
  "./workspace-modules.js?v=0.17.0",
  "./account-ui.js?v=0.17.0-firebase1-online2",
  "./decoder.js?v=0.17.0",
  "./decoder.js?v=0.19.0",
  "./programs.js?v=0.17.0",
  "./engine.js?v=0.19.0"
];
const assets = new Set(SHELL.map(path => new URL(path, SCOPE).href));
const index = new URL('./index.html', SCOPE).href;
// Live scripts can change between model/worker releases.
const liveCache = CACHE + ':live-19';
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(liveCache);
  try {
    await cache.addAll(SHELL.map(path => new Request(new URL(path, SCOPE), { cache: 'reload', credentials: 'omit' })));
  } catch (error) {
    await caches.delete(liveCache);
    throw error;
  }
})()));
// Don't force activation while an older workspace tab is open.
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(CACHE_PREFIX) && key !== liveCache) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  // No API calls, credentials, user files, auth redirects or other-site data are cached.
  if (req.method !== 'GET' || url.origin !== SCOPE.origin) return;
  // This exact virtual model URL can only be served from the explicitly
  // installed, integrity-verified pack. No remote fallback or audio requests.
  if(url.href===new URL('./core-offline-voice-model.v1.tar.gz',SCOPE).href){
    event.respondWith((async()=> (await (await caches.open('core-ai-offline-voice:'+SCOPE.href+':v1')).match(req)) || new Response('Offline voice pack not installed',{status:404}))());
    return;
  }
  const home = req.mode === 'navigate' && !url.search && (url.href === SCOPE.href || url.href === index);
  if (!home && !assets.has(url.href)) return;
  event.respondWith((async () => {
    try { return await fetch(req); } catch (error) {
      const response = await (await caches.open(liveCache)).match(home ? index : req);
      if (response) return response;
      throw error;
    }
  })());
});
