# CORE AI Chrome Companion

The extension controls the local CORE-LM service through Chrome Native Messaging. The model continues to run on your Windows computer.

## Install once
1. Extract the complete Windows bundle to a permanent folder; keep `core-lm-training` and `chrome-extension` together.
2. Ensure Python and PyTorch are installed. Run `SETUP-CORE-LM-WINDOWS.bat` if needed.
3. Wait until the **Build CORE AI Windows Native Messaging Launcher** GitHub Actions run succeeds and publishes the latest release assets.
4. Double-click `INSTALL-CORE-AI-CHROME-COMPANION.bat`.
5. Open `chrome://extensions`, enable Developer mode, click **Load unpacked**, and select the `chrome-extension` folder.
6. Refresh https://thakur543.github.io/CORE-AI-WEB/ and use **Start CORE-LM**.

## Repair an existing installation
Run `UPDATE-CORE-AI-CHROME-COMPANION.ps1` from PowerShell. The updater reads the current registered manifest (or its sidecar config), downloads the launcher and SHA-256 checksum from the latest GitHub release, verifies the checksum, backs up the old manifest/launcher, and changes the Native Messaging manifest to point at the real Windows executable. Reload the extension afterward.

## Why the Windows launcher is required
Chrome's Native Messaging host manifest supports an executable path; it does not support a custom `args` array for passing a Python script to `python.exe`. The previous installation pointed Chrome directly at Python and attempted to store `native_host.py` in an unsupported manifest `args` field. Chrome therefore launched Python with the extension-origin URL as its first argument; Python treated that URL as a script filename and exited.

The Windows x64 launcher is the executable in the host manifest. It reads `host-config.txt` beside itself, starts the configured Python interpreter with the absolute `native_host.py` path, and forwards Chrome's inherited stdin/stdout/stderr pipes. The Python host retains binary-mode Native Messaging and writes diagnostics to `%LOCALAPPDATA%\CORE-AI\native-host-debug.log`.

## Security
- Website messages are accepted only from the official GitHub Pages origin and CORE-AI-WEB path.
- The Python host accepts only status/start/stop/restart; it does not accept shell commands, arbitrary paths or executables from the page.
- Native Messaging is allow-listed to `chrome-extension://kmnmjffgelnblfdkeonnbdjmdickcdea/`.
- CORE-LM binds to `127.0.0.1:39321`. Stop only targets a listener verified as the bundled CORE-LM process.

## Remove
Run `REMOVE-CORE-AI-CHROME-COMPANION.bat`, then remove the extension from `chrome://extensions`. This does not stop an already-running model.
