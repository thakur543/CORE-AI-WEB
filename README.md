# CORE AI browser workspace

Open the [CORE AI workspace](https://thakur543.github.io/CORE-AI-WEB/). The site serves the browser application. The computer running CORE AI supplies the actual model. No model checkpoint or training data belongs in the public website.

## Local learning in 0.9.7

1. Open **Knowledge & Memory → Create profile** before saving details you want to keep. Use a unique name and a strong passphrase of at least 12 characters. Open **Unlock** on later visits. Temporary mode clears its facts when you reload or leave the page.
2. Say **Remember that my project is CORE AI**. Choose **New thread** and ask **What am I building?**. Try **What do you remember about me?** or **Forget my project**. Explicit requests save a fact. Ordinary statements like “My editor is VS Code” offer a preview. Turn on **Learn simple facts** to skip approval for recognized statements. Avoid sensitive messages.
3. Use **Teach answer** under a reply, correct the answer and optionally add alternative questions. You can even teach from a connection error. Use **Answers → Edit** to correct a lesson, choose an expiry or delete it. These saved replies and facts work in a loaded page when the model server is offline.
4. **Save chats** is off initially. It saves regular model turns with no attachments in an unlocked profile. Memory commands, saved answers, errors and sensitive matches are excluded. Ask **Search my chats for Python** to see up to three matches, or review **Chat history → Teach from chat**. Recalled answers can contain mistakes. History alone never becomes training data.
5. To contribute one general answer, select **Answers → Export**, inspect the contents, remove private information, confirm you have permission and download the readable JSON file. Send it yourself to the recipient. They choose **Review lesson file**, inspect it and decide whether to approve it. Files are untrusted text. No owner upload, central training service or automatic import is involved. A permission field cannot verify ownership or accuracy.

### What learning means here

The browser stores facts by label. It matches approved questions exactly and ranks very close wordings using word and word-pair TF-IDF vectors, with checks for content words and ambiguity. It can still miss a paraphrase or match the wrong question. Add explicit alternatives when precision matters. These records increase the number of things CORE can recall. The browser does not rewrite model weights. For unsupported prompts the checked local assistant is still needed.

### Privacy and backups

Private profiles use a per-profile salt, PBKDF2-SHA256 with 600,000 iterations and AES-256-GCM. Profile contents are encrypted in IndexedDB. Names are looked up by hash and can be guessed. The browser holds the key while unlocked. There is no passphrase reset. Lock after use. An idle profile locks after 15 minutes. Locking clears the visible chat and unsent drafts. Profiles do not isolate project editors, plugins, agent definitions or legacy settings. Use separate OS and browser accounts on shared machines. Prefer the local launcher for personal work. Other pages and scripts on the same origin are part of your trust boundary.

Use **Back up** before clearing storage or changing devices. Browser data can be evicted. **Restore** needs the original name, passphrase, backup under 64 MiB and a browser with no profile of that name. The local and hosted addresses have separate data. Expired entries stop matching and are pruned on the next profile write. Erasing a fact does not erase older messages, files, backups or disk remnants. **Copy earlier chats** is optional and for your own old history only. It leaves the older, unencrypted database intact. Secret and personal-text filters are limited heuristics. Check exported content yourself.

The app handles memory queries locally and excludes those turns and reopened history from model prompts. Ordinary chat still sends your current message, recent ordinary turns and any enabled attachments, project context or extensions to the selected runtime. Check your runtime and permissions first. The hosted site cannot run the Python model by itself.

## Connect version 0.9.7

1. Extract the matching CORE AI 0.9.7 Windows bundle. Run INSTALL.bat once.
2. For local use, run START-CORE-AI.bat. Open http://127.0.0.1:39326/ and keep the terminal open.
3. For GitHub Pages, close the 39326 local window first and use CONNECT-GITHUB.bat instead. Allow loopback access for the site. That option grants the entire thakur543.github.io origin access to health and generation. Use the local path for private material.
4. In Runtime settings, check both 0.9.5 run names. The first successful reply changes the badge to INFERENCE OK. If you still see the older footer, reload the page without the browser cache.

The active assistant uses the checked small answer and coding pair. The 515,956,224-parameter model is an experiment. Training is explicit and local. Runtime settings shows saved steps. Raw research output is available only from the same local origin, never on the hosted page. It cannot replace the chat model. Browser memory is isolated by origin. There is no automatic transfer of sessions from the hosted site to the local address.

The 39325 private chat launcher rejects this site's requests. The integrated service uses 39326. The default never starts the old WSL helper or falls back to an unrelated checkpoint. Select **Legacy WSL service** explicitly in Runtime settings to use the previous 39321 setup. Phone pairing and its tunnel are separate legacy features.

## Legacy WSL installation and historical notes

The sections below document earlier packages. Their launch instructions and controller behavior apply to those versions only.

CORE-LM runs on your Windows computer at `127.0.0.1:39321`. The website uses a Windows loopback controller at `127.0.0.1:39322`, which delegates Start / Stop / Status to a Linux `core-lm.service` inside Ubuntu WSL 2. Windows does not import PyTorch; Linux CPU PyTorch remains inside WSL. Smart App Control stays enabled.

### One-time setup from the complete Windows bundle
1. Extract the complete `CORE-AI-FINAL-COMPLETE` bundle to a permanent folder. Keep `core-ai-desktop`, `core-lm-training`, `chrome-extension`, and the `wsl-runtime` folder together.
2. Apply `CORE-AI-WSL-PERSISTENT-RUNTIME-0.1.zip` to that bundle, then run `INSTALL-CORE-AI-WSL-RUNTIME.bat` from the bundle root. The installer uses your existing Ubuntu WSL 2 distribution and the Linux `~/.venvs/corelm` environment.
3. It enables systemd, installs `core-lm.service`, and registers Windows sign-in tasks to start WSL and keep the local runtime available. The service reads `core-lm-training/runs/active-checkpoint.json`; you do not need to retrain or choose a checkpoint if that pointer already names a valid checkpoint.
4. Refresh https://thakur543.github.io/CORE-AI-WEB/ and allow Loopback Network access for this site if Chrome asks.

After the one-time setup, CORE-LM starts automatically at Windows sign-in. You do not need to open Ubuntu or activate the venv each time. The WSL keepalive task uses some background memory while you are signed in. The Start / Stop buttons remain available in both the website and Electron desktop app.

### Security
- The model server and controller bind only to loopback addresses `127.0.0.1:39321` and `127.0.0.1:39322`.
- Browser controller requests require the exact `https://thakur543.github.io` Origin and expected local Host header.
- Local controls are fixed status/start/stop/restart actions, not arbitrary shell commands or filesystem paths.
- Remote Device Mode, when explicitly started, uses a separate token-protected gateway with a narrow health/generation/memory allowlist.
- The Windows controller uses only Python standard-library modules. Windows PyTorch is not loaded.

## CORE-LM 0.2 limitations

The browser sends explicit `<|user|>`, `<|assistant|>` and `<|end|>` markers. The tokenizer and checkpoint from each v0.2 run must remain paired. The included starter dataset is original synthetic demonstration material (about 16,000 prepared BPE tokens) and is not large enough for a capable assistant. A 1,500-step CPU baseline reduced validation loss, but its fixed-prompt samples were still mostly fragments; that checkpoint was not included as active. Add a substantially larger, accurate, rights-cleared corpus before expecting useful conversational output.

This earlier browser version lacked persistent profiles and active plugin execution.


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

## CORE AI Web 0.8.4 — assistant conversation and composer

- Assistant replies render in a centered conversation view with safe basic Markdown formatting (headings, lists, links, inline code and fenced code blocks).
- **General assistant**, **Code assistant**, **Writing assistant**, and **Research & analysis** are response-style prompt presets. They all use the selected CORE-LM checkpoint; they are not separate models or autonomous agents.
- The model dropdown was removed because the browser currently exposes one CORE-LM generation endpoint and no user-selectable model list. Runtime connection/status remains visible in the sidebar and top bar.
- Attachments are read in the browser and included as text excerpts in the next CORE-LM prompt. Supported types are plain text, Markdown, CSV, JSON and common source/config files; up to five files, 256 KiB each. The combined excerpt is capped at 1,800 characters. PDF, DOCX, images and audio are not parsed by this text-only browser integration. Attachments are not uploaded to GitHub Pages; in Remote Device Mode, the prompt is sent to the explicitly paired CORE-LM laptop.
- The Research & analysis preset helps structure questions from model knowledge but does **not** perform live internet search. A search-provider backend is not connected in this browser build; it must not present answers as freshly searched or sourced from live web results.

This web build remains an experimental interface to the local CORE-LM model. Formatting and controls do not change the model's generation quality or provide ChatGPT-scale capabilities.

## CORE AI Web 0.8.5 — automatic WSL runtime and workspace repairs

- The sidebar uses a collection query for its click handlers; a previous single-element selector was throwing during initialization and preventing later listeners from being attached.
- Recent Sessions and Starred are now separate views backed by the browser's local IndexedDB conversation records. Sessions can be reopened and starred or unstarred.
- The web UI no longer exposes manual Start / Stop / Check buttons. When the page opens, it asks the one-time Windows loopback helper to start the existing Ubuntu WSL 2 `core-lm.service`, then waits for the local model health endpoint.
- The web page cannot launch a local Windows/WSL process on its own. Install the **CORE AI Web Auto-Start** helper once from the complete Windows bundle. The helper uses Windows Python standard-library modules only, runs as a per-user Scheduled Task at sign-in, binds only to `127.0.0.1:39322`, and only starts the fixed `core-lm.service` in `Ubuntu-24.04`. It does not use Windows PyTorch and exposes no arbitrary command or path API.
- Chrome must be allowed to access Local Network for `https://thakur543.github.io`. The browser initiates auto-start on every page open; the local helper forwards the fixed systemd start action to WSL.
- This change does not alter model weights, tokenizer, datasets or the active checkpoint pointer.

### One-time local helper installation

Use the **CORE AI Web 0.8.5 Auto-Start and Navigation Fix** patch ZIP. Run `APPLY-CORE-AI-PATCH.bat` and press Enter to use the saved bundle location (`%USERPROFILE%\\Downloads\\CORE-AI-CORE-LM-0.2-FINAL\\CORE-AI-FINAL-COMPLETE`), or enter the complete `CORE-AI-FINAL-COMPLETE` folder path. Allow the installer to register the Windows Scheduled Task **CORE AI Local Runtime Controller**. The patch backs up the previous controller script before replacing it. After installation, reload the hosted page and allow Chrome Local Network access when prompted.

The local bridge log is `%LOCALAPPDATA%\\CORE-AI\\wsl-controller.log`. The browser still requires the PC to be on, signed in and connected to the internet. If the local helper is not installed, browser security prevents the GitHub Pages website from starting WSL directly.
