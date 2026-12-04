# CORE AI Chrome Companion

The extension controls the local CORE-LM service through Chrome Native Messaging. The model continues to run on your Windows computer.

## Install
1. Extract the complete Windows bundle to a permanent folder. Keep `core-lm-training` and `chrome-extension` together.
2. Ensure Python and PyTorch are installed.
3. Wait for the **Build CORE AI Windows Native Messaging Launcher** workflow to succeed and publish its release assets.
4. Run `INSTALL-CORE-AI-CHROME-COMPANION.bat`.
5. In `chrome://extensions`, enable Developer mode and load the unpacked `chrome-extension` folder.
6. Refresh https://thakur543.github.io/CORE-AI-WEB/.

## Repair
Run `UPDATE-CORE-AI-CHROME-COMPANION.ps1` in PowerShell. It downloads the launcher and SHA-256 file from the latest GitHub release, validates the checksum, and updates the local host manifest. Reload the extension after the update.

## Architecture
Chrome's Native Messaging host manifest supports an executable path; it does not support an `args` property for passing a Python script. The launcher is a small Windows x64 executable. It reads `host-config.txt`, starts Python with `native_host.py` as the script, and forwards Chrome's stdin/stdout pipes. The launcher writes separate startup diagnostics to `%LOCALAPPDATA%\CORE-AI\native-host-launcher-debug.log`; the Python host writes to `native-host-debug.log`.

## Security
- Only the official CORE AI website origin/path can send page commands.
- The Python helper accepts only status/start/stop/restart and no arbitrary shell commands.
- The native host manifest allow-lists `chrome-extension://kmnmjffgelnblfdkeonnbdjmdickcdea/`.
- CORE-LM listens on loopback `127.0.0.1:39321`.

## Remove
Run `REMOVE-CORE-AI-CHROME-COMPANION.bat`, then remove the extension in Chrome. An already-running model process is not stopped by uninstall.
