// CORE AI app shell: bump this revision whenever the static workspace changes.
const CACHE_PREFIX = 'core-ai-install:' + self.registration.scope + ':';
const CACHE = CACHE_PREFIX + '0.16.3-pwa14-android-review-copy';
const SCOPE = new URL(self.registration.scope);
const SHELL = [
  "./index.html",
  "./core-live-app.css?v=9",
  "./core-live-app.js?v=8",
  "./core-offline-voice.js?v=1",
  "./manifest.webmanifest",
  "./assets/core-ai-mark.svg",
  "./assets/core-live-mark.svg",
  "./assets/app-icon.svg",
  "./app-install.js?v=1",
  "./app-install.css?v=1",
  "./lm-worker.js?v=0.16.3-observation-preview",
  "./core-lm.json?v=9f8c495ef757",
  "./styles.css?v=0.16.2",
  "./workspace-modules.css?v=0.16.2",
  "./learning.css?v=0.16.2",
  "./site-ui.css?v=0.16.2",
  "./live-ui.css?v=0.16.2",
  "./studio.css?v=0.16.2",
  "./navigation.css?v=0.16.2-device-session1",
  "./accounts.css?v=0.16.2-device-session1",
  "./lesson-engine.js?v=0.16.2",
  "./profile.js?v=0.16.2-device-session1",
  "./auth-config.js?v=0.16.2",
  "./accounts.js?v=0.16.2-device-session1",
  "./memory-ui.js?v=0.16.2-device-session1",
  "./reason.js?v=0.16.2",
  "./study.js?v=0.16.2",
  "./workbench.js?v=0.16.2",
  "./context.js?v=0.16.2",
  "./browser-runtime.js?v=0.16.3-observation-preview",
  "./site-plan.js?v=0.16.2",
  "./site-art.js?v=0.16.2",
  "./site-styles.js?v=0.16.2",
  "./site-actions.js?v=0.16.2",
  "./site-build.js?v=0.16.2",
  "./site-ui.js?v=0.16.2",
  "./facts.js?v=0.16.2",
  "./web-lookup.js?v=0.16.2",
  "./live-tools.js?v=0.16.2",
  "./code-extras.js?v=0.16.2",
  "./salesforce.js?v=0.16.2",
  "./compose-code.js?v=0.16.2",
  "./media-editor.js?v=0.16.2",
  "./live-ui.js?v=0.16.2",
  "./connections.js?v=0.16.2",
  "./languages.js?v=0.16.2",
  "./voice.js?v=0.16.2",
  "./street.js?v=0.16.2",
  "./art-studio.js?v=0.16.2",
  "./brand-art.js?v=0.16.2",
  "./image-reply.js?v=0.16.2",
  "./core-code.js?v=0.16.2",
  "./navigation.js?v=0.16.2-device-session1",
  "./app.js?v=0.16.3-observation-preview",
  "./workspace-modules.js?v=0.16.2",
  "./account-ui.js?v=0.16.2-device-session1",
  "./decoder.js?v=0.16.3-observation-preview",
  "./programs.js?v=0.16.2",
  "./engine.js?v=0.16.3-observation-preview"
];
const assets = new Set(SHELL.map(path => new URL(path, SCOPE).href));
const index = new URL('./index.html', SCOPE).href;
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  try {
    await cache.addAll(SHELL.map(path => new Request(new URL(path, SCOPE), { cache: 'reload', credentials: 'omit' })));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
})()));
// Don't force activation while an older workspace tab is open.
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(CACHE_PREFIX) && key !== CACHE) await caches.delete(key);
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
      const response = await (await caches.open(CACHE)).match(home ? index : req);
      if (response) return response;
      throw error;
    }
  })());
});
