# CORE AI installable web app

The same CORE AI website can be installed straight from a supported browser, with the same [on-device CORE-LM](../evidence/active-model.json). No installer file, external model, new cloud profile, app-store account or purchase is required.

Open https://thakur543.github.io/CORE-AI-WEB/ and choose **Install CORE AI** in the sidebar. If your browser doesn't offer an install prompt:

- Windows Edge: menu → Apps → Install this site as an app. Chrome: install icon/address bar or menu → Cast, save, and share → Install page as app (wording varies).
- Android Chrome: menu → Add to Home screen or Install app.
- iPhone/iPad Safari: Share → Add to Home Screen.

The first visit needs network access to cache the public shell and integrity-pinned checkpoint. Local capabilities can continue offline after caching; web lookups need a connection. Apps may have a separate local profile by platform; save encrypted backups before changing browser/device. The PWA is not an EXE or APK and has no access to other apps or device controls. Browser installs require platform support. Never bypass a browser or operating system download warning to use CORE AI.

Developers can serve this checkout using `python -m http.server 8765 --bind 127.0.0.1` and open the local URL. The app uses a network-first, static-only cache and never caches API requests, external websites, auth callbacks, or private user files. The service worker is disabled for the privileged native observation preview at port 39328. Future releases must update the worker cache revision together with changed asset URLs.

A separate native preview branch does not ship with this browser release. Desktop and Android viewport smoke tests verify the approved model and offline calculation; real physical-device installation and iOS behavior remain device-dependent.
