# CORE AI — Browser Workspace

The public browser interface for the CORE AI project.

## Website
https://thakur543.github.io/CORE-AI-WEB/

## Start local CORE-LM from the website

CORE-LM runs on your Windows computer at `127.0.0.1:39321`. The website uses a Python Local Runtime Controller at `127.0.0.1:39322`, started by a current-user Windows Scheduled Task. It does not use Chrome Native Messaging or a custom executable.

### Setup from the complete Windows bundle
1. Extract the complete `CORE-AI-FINAL-COMPLETE` bundle to a permanent folder. Keep `core-ai-desktop`, `core-lm-training` and `chrome-extension` together.
2. Run `INSTALL-CORE-AI-LOCAL-CONTROLLER.bat` from the root of that complete bundle. Do not download the individual PowerShell script into a temporary folder; it needs the bundled Python controller and model source next to it.
3. For the browser chat, train a v0.2 checkpoint first by running `TRAIN-CORE-LM-0.2.bat`. The browser controller intentionally refuses to load the old five-step v0.1 demo checkpoint.
4. Refresh https://thakur543.github.io/CORE-AI-WEB/, allow Loopback Network access for this site if Chrome asks, and click **Start CORE-LM**.

### Security
- Controller binds only to `127.0.0.1:39322`; model service binds only to `127.0.0.1:39321`.
- Requests must carry the exact `https://thakur543.github.io` Origin and the expected local Host header.
- The browser can request only status/start/stop/restart; it cannot supply shell commands or filesystem paths.
- The Windows Scheduled Task runs under the current user with limited privileges.

## CORE-LM 0.2 limitations

The browser sends explicit `<|user|>`, `<|assistant|>` and `<|end|>` markers. The tokenizer and checkpoint from each v0.2 run must remain paired. The included starter dataset is original synthetic demonstration material (about 16,000 prepared BPE tokens) and is not large enough for a capable assistant. A 1,500-step CPU baseline reduced validation loss, but its fixed-prompt samples were still mostly fragments; that checkpoint was not included as active. Add a substantially larger, accurate, rights-cleared corpus before expecting useful conversational output.

The public browser build does not include active plugin execution, MCP transport, persistent memory or desktop automation.


## Unified workspaces — development branch

This branch adds a shared navigation model with three connected areas:
- **Assistant** for local CORE-LM conversations.
- **Projects** for opening a folder explicitly selected by the user.
- **Code Workspace** for browsing, opening, editing and saving supported text files inside that selected folder.

### Browser file access and safety
- Requires a recent desktop version of Chrome on the HTTPS GitHub Pages origin.
- Uses the browser File System Access API; the user must choose the project folder.
- Project handles are held in the current page session and are not uploaded to GitHub or a CORE AI server.
- The editor opens an allowlist of text-oriented extensions and refuses files over 1 MiB or files containing NUL bytes.
- Save is an explicit user action and writes only to the selected file handle.
- No shell, terminal, code execution, Git commands, background file scan or automatic sync is provided by this browser workspace.
- Browser support or organization policy may disable local folder access; in that case the feature displays a clear message.

This is an early code-workspace foundation, not a complete IDE. Language servers, debugging, integrated terminal, Git operations and plugin/MCP execution are separate future milestones.


## Browser project intelligence

The Code Workspace includes an optional local project index, text search, a lightweight symbol outline for the active file, and a project overview. Scanning is user-triggered and limited to 2,500 supported text files; hidden folders and common dependency/build folders are skipped. Files larger than 1 MiB are not indexed for content search. Project context is off by default and is sent only to the user's local CORE-LM loopback runtime when explicitly enabled. Project files are not uploaded to GitHub Pages or a CORE AI server.

This remains a browser-based code workspace: it does not provide a terminal, code execution, language servers, debugging, Git operations, autonomous agents, plugin execution or MCP transport.


## Remote Device Mode (phone to Windows laptop)

Remote Device Mode lets Android Chrome use CORE-LM running on a Windows laptop. Install the matching **CORE AI Remote Device Mode 0.1** patch into the complete Windows bundle, then run `chrome-extension\\START-CORE-AI-REMOTE.ps1` on the laptop. It starts a Cloudflare Quick Tunnel to a second loopback-only gateway. On your phone, open Settings → Remote Device Mode and enter the temporary HTTPS URL and random pairing token printed by the laptop.

The original same-device loopback mode remains available. Remote mode sends only health, generation and conversation-memory API calls through the token-protected gateway. The gateway does not expose local start/stop control, local file access, shell commands or arbitrary proxy routes. Disconnect in the phone tab to clear its session token; stop the tunnel from the laptop when finished to invalidate the token. Keep the laptop awake and online.

Cloudflare Quick Tunnels are temporary, have no uptime guarantee, and their hostname changes when restarted. They do not require a Cloudflare account. See [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).
