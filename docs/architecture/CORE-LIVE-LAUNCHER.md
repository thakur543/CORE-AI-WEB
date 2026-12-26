# Start CORE Live in one click on Windows

GitHub delivers the reviewed source **once**; it is not where your local brain
runs. The installed web/PWA app cannot itself start a Python process. Register
the Windows-only CORE Live desktop shortcut once to launch it directly.

## One-time setup

1. Get the reviewed repository source ZIP or checkout and extract it to a
   folder you intend to keep. If Windows or your browser blocks the download,
   do not bypass the warning. Windows Python 3.11+ is required (not WSL).
2. For optional local Qwen screen understanding, run
   [the Qwen setup](CORE-LIVE-PREVIEW.md) once (approx. 3.43 GB).
   For the separately permission-limited Windows actions, follow
   [selected-window actions setup](CORE-LIVE-WINDOW-ACTIONS.md).
   Missing optional components remain unavailable rather than downloading
   or installing anything secretly when the launcher runs.
3. Run **SETUP-CORE-LIVE-LAUNCHER.bat** from the extracted folder. Read and
   explicitly consent to creating two per-user shortcuts. No administrator access, policy override, service, browser
   extension, scheduled task, subscription or startup registration is needed.
4. Choose **CORE Live** from your desktop or Start menu. This opens a visible
   local server console and your browser's local CORE Live interface.
   In the installed CORE AI app, select the circular Open CORE Live icon beside your profile name, then Open Windows companion
   while the local session is already running. Browsers cannot start the process
   by themselves. No custom protocol handler is installed.

The Qwen model stays local and only starts for explicit analyses. The launcher leaves the browser’s CORE-LM unchanged. The launcher does not accept task text,
screenshots or any remote commands. The companion remains separate and
Windows action permission is still confirmed for each supported action.

## Stop, update or remove

Close the companion's visible server console with Ctrl+C to stop it. If CORE
Live is already starting/running, a second launch won't create another copy;
use your existing browser window or **Open Windows companion** in CORE AI.
If another process owns the local port 39329, launch refuses without opening
or stopping that process. Resolve the conflict yourself. If you move or update
the extracted source, rerun the reviewed launcher setup from the new complete
folder to update both shortcuts and the exact registration.

Run **UNINSTALL-CORE-LIVE-LAUNCHER.bat** and confirm to remove only its
shortcuts and their local setup record. This does not erase models, chats or source.

This is a Windows local companion; phone PWA browsers cannot run it.
It is not unrestricted cross-app automation or installed mobile control.
Physical compatibility requires testing on your laptop.
