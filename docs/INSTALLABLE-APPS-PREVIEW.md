# CORE AI installable apps preview

One website, one existing 2,552,832-parameter CORE-LM. No external model, API key, app-store account, purchases or cloud profile sync are introduced.

## Test before deployment

Download the branch or clone it. From the checked-out directory run `python -m http.server 8765 --bind 127.0.0.1` and open `http://127.0.0.1:8765/` on that computer. Choose guest or unlock a profile. In the sidebar choose **Install CORE AI**, or install through the browser's menu. The app is a progressive web app (PWA), not an EXE/MSI or an APK; browser install support varies. Native device privileges remain off. 

Once approved and released to Pages, Windows Edge and Chrome users can install directly, Android Chrome can install as a home screen app, and iPhone/iPad Safari can add it to their home screen. The initial visit needs internet; the cache stores only the public app shell and the already integrity-pinned checkpoint, not private chats or arbitrary requests. The app can continue with basic local capabilities offline after static assets finish caching; online web tools will require connectivity. The browser may delete cached assets and can also store PWA data separately depending on platform. Export encrypted backups before switching browsers/devices and don't assume local profiles transfer. The service worker deliberately lets network responses take priority, caches no API calls, and does not register in the privileged 39328 observer preview. Future releases need to bump the worker cache revision and update all static URLs together. 

## Standalone native preview builds
The branch also contains a Windows x64 WinForms/WebView2 wrapper and an Android 8+ WebView wrapper. Each bundles the exact approved checkpoint and static workspace, in a separate device-local storage origin. Neither grants native click/type/screen access nor adds a model. Browser profiles don't transfer automatically. External links hand off to the device's browser; microphone, camera and embedded-provider login are not enabled. Native downloads/advanced features may have platform-specific limitations.

The public GitHub Actions **Build native CORE AI previews** workflow compiles a Windows unsigned installer (current-user install; Edge WebView2 runtime required) and a debug-signed Android APK, verifies the embedded checkpoint hash and exposes them as workflow artifacts for testing, not public releases. An unsigned EXE or debug APK may require operating-system warnings; only install trusted builds you requested. Stable Android release signing, Windows code signing, device smoke tests and app-store publishing are not included. No production update until review and validation.
