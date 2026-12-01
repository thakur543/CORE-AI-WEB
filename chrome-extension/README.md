# CORE AI Chrome Companion

The extension lets the official CORE AI website start, stop, restart and check the local CORE-LM service through Chrome Native Messaging. The model still runs on your Windows computer.

## Install once
1. Extract the updated complete Windows bundle to a permanent folder; keep `core-lm-training` and `chrome-extension` together.
2. Ensure Python and PyTorch are installed. Run `SETUP-CORE-LM-WINDOWS.bat` if needed.
3. Double-click `INSTALL-CORE-AI-CHROME-COMPANION.bat`.
4. Open `chrome://extensions`, enable Developer mode, click **Load unpacked**, and select the `chrome-extension` folder.
5. Refresh https://thakur543.github.io/CORE-AI-WEB/.
6. Click **Start CORE-LM** in the website or use the extension toolbar popup.

## Security
- Website messages are accepted only from the official GitHub Pages origin and CORE-AI-WEB path.
- The native host accepts only status/start/stop/restart; it does not accept shell commands, arbitrary paths or executables from the page.
- Native Messaging is allow-listed to this pinned extension ID.
- CORE-LM starts on 127.0.0.1:39321 only. A stop request only kills a port listener whose process command line is verified as the bundled `python -m core_lm serve ... core_lm.pt` command. Other processes are left untouched.

## Remove
Run `REMOVE-CORE-AI-CHROME-COMPANION.bat`, then remove the extension on `chrome://extensions`.
