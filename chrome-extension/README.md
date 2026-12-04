# CORE AI Chrome Companion

The extension lets the official CORE AI website start, stop, restart and check the local CORE-LM service through Chrome Native Messaging. The model still runs on your Windows computer.

## Install once
1. Extract the updated complete Windows bundle to a permanent folder; keep `core-lm-training` and `chrome-extension` together.
2. Ensure Python and PyTorch are installed. Run `SETUP-CORE-LM-WINDOWS.bat` if needed.
3. Double-click `INSTALL-CORE-AI-CHROME-COMPANION.bat`.
4. Open `chrome://extensions`, enable Developer mode, click **Load unpacked**, and select the `chrome-extension` folder.
5. Refresh https://thakur543.github.io/CORE-AI-WEB/.
6. Click **Start CORE-LM** in the website or use the extension toolbar popup.

## Repair an existing installation
If Chrome reports **“Error when communicating with the native messaging host”**, download and run `UPDATE-CORE-AI-CHROME-COMPANION.ps1` from PowerShell. It locates the currently registered host script, verifies the registered CORE AI extension allow-list, downloads the corrected host from this repository, checks for Windows binary-mode handling and Python syntax, and backs up the existing file before replacing it. It does not change the registry or start/stop CORE-LM.

To run the updater from PowerShell after downloading it:
```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\Downloads\UPDATE-CORE-AI-CHROME-COMPANION.ps1"
```

After updating, open `chrome://extensions`, click **Reload** on CORE AI Runtime Companion, and test **Refresh status**. Detailed host diagnostics are written to `%LOCALAPPDATA%\CORE-AI\native-host-debug.log` (never to protocol stdout).

## Security
- Website messages are accepted only from the official GitHub Pages origin and CORE-AI-WEB path.
- The native host accepts only status/start/stop/restart; it does not accept shell commands, arbitrary paths or executables from the page.
- Native Messaging is allow-listed to this pinned extension ID: `kmnmjffgelnblfdkeonnbdjmdickcdea`.
- CORE-LM starts on `127.0.0.1:39321` only. A stop request only kills a port listener whose process command line is verified as the bundled `python -m core_lm serve ... core_lm.pt` command. Other processes are left untouched.
- On Windows, the host explicitly switches stdin and stdout to binary mode, as required for Chrome Native Messaging.

## Remove
Run `REMOVE-CORE-AI-CHROME-COMPANION.bat`, then remove the extension on `chrome://extensions`.
