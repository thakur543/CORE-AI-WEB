# CORE AI installable apps preview

One website, one existing 2,552,832-parameter CORE-LM. No external model, API key, app-store account, purchases or cloud profile sync are introduced.

## Test before deployment

Download the branch or clone it. From the checked-out directory run `python -m http.server 8765 --bind 127.0.0.1` and open `http://127.0.0.1:8765/` on that computer. Choose guest or unlock a profile. In the sidebar choose **Install CORE AI**, or install through the browser's menu. The app is a progressive web app (PWA), not an EXE/MSI or an APK; browser install support varies. Native device privileges remain off. 

Once approved and released to Pages, Windows Edge and Chrome users can install directly, Android Chrome can install as a home screen app, and iPhone/iPad Safari can add it to their home screen. The initial visit needs internet; the cache stores only the public app shell and the already integrity-pinned checkpoint, not private chats or arbitrary requests. The app can continue with basic local capabilities offline after static assets finish caching; online web tools will require connectivity. The browser may delete cached assets and can also store PWA data separately depending on platform. Export encrypted backups before switching browsers/devices and don't assume local profiles transfer. The service worker deliberately lets network responses take priority, caches no API calls, and does not register in the privileged 39328 observer preview. Future releases need to bump the worker cache revision and update all static URLs together. 

Native EXE, Android APK, App Store publishing and device-control permissions are future packaging work, not delivered by this PWA. Real mobile install and Windows install tests need to run on the target devices. No change to production or the training model until review and validation.
