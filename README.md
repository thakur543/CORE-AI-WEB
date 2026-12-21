# CORE AI Web 0.14.0

## Changes in 0.14.0

**Find your work.** Start with New chat, Universal search, Core Code or Plugins. Hover over More, tap it or use the right arrow to open the side panel. Use the plus beside Projects to pick a local folder on supported browsers. Recents shows one row per conversation, ordered by the last message. Use Ctrl+K or ⌘K to search both sides of conversations, your open project name, tools and settings. The query stays in this tab. Search results only include the current guest session or unlocked profile.

**Save chats on your device.** Select the profile area at the bottom and create a private profile before starting your first saved chat. On a shared device, each person needs their own name and passphrase. Lock before handing over the device. Browsers with BroadcastChannel support also lock other open profiles on this origin when you switch people. Guest history exists only in this tab and clears on reload, session end, idle timeout or profile change. Guest chats never move into a private profile. Private conversations use encrypted browser storage on this device. Back up your profile before clearing site data.

**Pattern reasoning.** Try “What comes next in 1, 4, 9, 16?” and “next two”. The local solver checks proposed steps against the sequence, explains its assumption and asks for another term when no supported rule fits. Other rules could fit the same examples. The classifier now has a sequence class and more photo examples.

### Reopen a generated site

Ask for a **website for mobile phone sale, brand name Thakur, with manual products, photos and prices**. Open **Manage products → + Add product** in the preview. Enter the name and price. Add details and a product photo if you want one. **Edit product** changes an existing entry and offers a two-step delete. Search and the local cart use the current catalogue. Editing products clears the cart.

Return through **Recents** to reopen the preview, code and download. With chat saving enabled, the profile keeps the plan and catalogue, including resized product photos. Reopening a chat re-renders each saved plan and checks the result. Older entries with just a website summary are rebuilt from the original message where possible. An old summary cannot recover content that was never stored. Guest drafts last only for this tab session.

**Download HTML** includes the current catalogue and photos. In a standalone download, use **Save HTML copy** after editing to save a new file. Review images and prices before sharing. This is a static prototype with local edits, up to 60 items and a combined photo limit of 4 million encoded characters. Publishing a real shop needs authentication, a shared inventory service and checkout.

### Replies and images

Use **Copy**, **Share**, **Feedback** or **Regenerate** under a reply. Sharing sends only the selected response text through the device share sheet or lets you copy it. Regenerate sends the request again and keeps the earlier version. Repeating a request can produce the same result.

The hosted image connector was removed. The new examples teach the existing prompt classifier to separate image requests, store requests and scenes. The local illustrator can draw a smartphone, including a requested colour, background and camera count. These examples were written for CORE AI. They contain no photo training pairs or proprietary Google dataset. No third-party image service starts automatically.

### Other workspace tools

**Try the original brief.** Ask “can u generate a code to create a website for selling gold”. A gold catalogue should appear with sample prices, search and a cart. Ask “Rename it to Sona and add an FAQ”. Review the items, download the HTML and replace the example prices before publication. No payment provider, market feed or backend is connected.

**Core Code** keeps a queue across chat threads while this tab stays open. Add a website or function brief, check the result, then request an edit as the next task. Export and import briefs to resume on a later visit. Imported tasks start paused. Exported JSON contains the prompts in plain text. Reviews examine only the open file for a few static warnings. No arbitrary file code runs. Closing or refreshing the tab clears tasks and outputs.

**Voice** opens language options beside Send. Dictate fills the draft. Start voice chat submits a phrase and listens again after playback. End voice stops a session. Speech may be processed by your browser vendor. Do not dictate private information. Translation uses optional on-device browser packs when available. There are 48 selectable locales. The recognizer, installed voices, translation pairs and supported phrases vary. Some responses stay in English. On a phone use the menu at the top to switch views.

**Instant images.** Enter “generate a busy street image” to see an original illustration directly in the conversation. Try “make it rainy at night”, “remove the cars” or “make it square”. Download PNG saves the result. New version varies it. Edit opens adjustments for that result. The file picker is reserved for working on an existing upload. “Generate a random image” picks a scene and a fresh composition. Image requests and result descriptions appear in Recents. Choose **Show illustration** in a reopened chat to redraw a built-in scene from its original settings. The profile stores no PNG files. Download external image results before leaving. Reopening a chat never sends another generation request.

The built-in illustrator draws streets, cities, forests, deserts, mountains, oceans, planets, rings, phones and abstract graphics locally. The software uses perspective, shapes, colour and procedural details. It does not emulate unrestricted photorealistic generation. For short, silent motion, try “Generate a 5 second video of a city at night”. The preview offers WebM export and optional adjustments.

**Optional local image service.** If you already run an [AUTOMATIC1111-compatible image API](https://github.com/AUTOMATIC1111/stable-diffusion-webui/wiki/API) on the same device, enable Local image service under Runtime settings. It defaults to off. The service must accept requests from the exact site origin and your browser may ask for local network permission. Keep it bound to loopback. Avoid wildcard origins. The app sends the current image brief and related revision text to `http://127.0.0.1:7860/sdapi/v1/txt2img`, with image saving disabled in the request. Your service controls its own logs. No file attachments or other chat messages are included. This setting resets on reload or profile change. The built-in illustrator works without a download or account.

**Navigation.** Use the mouse wheel, trackpad, touch or arrow keys when the sidebar has focus. Its scrollbar is hidden on desktop and mobile.

### Connect Gmail or Calendar

1. In a Google Cloud project, enable Gmail API and/or Google Calendar API. Configure OAuth consent, add test users if applicable and create a Web application client. The app owner may need Google review before distributing restricted access.
2. Add the exact authorized JavaScript origin shown under Plugin Hub, such as `https://thakur543.github.io` or `http://127.0.0.1:39326`. The origin includes other sites served by the same host. Use a dedicated trusted origin for sensitive accounts.
3. Enter the web client ID in Plugin Hub. Never enter a client secret or account password in CORE AI. Continue with Google and choose an account in the separate consent window. Connection uses the [Google token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model).
4. Search in the panel, or ask “search Gmail for receipts” or “show my calendar”. Search requires a click. Gmail requests `gmail.readonly` and retrieves up to five message headers. Calendar requests `calendar.events.readonly` and displays up to five upcoming event titles and times. The granted scopes permit reading more than the fields this client requests. Nothing is sent, deleted or changed. The composer link opens Gmail.
5. Only the public client ID persists. Tokens expire in memory, and Disconnect clears the local connection. To revoke the Google grant use [Google Account connections](https://myaccount.google.com/connections). Results stay outside the model, search, saved history and training. Locking or switching a CORE profile ends active sessions.

### What changed in CORE-LM

The same browser answer checkpoint grew from 734,144 to 928,256 parameters. The intent classifier continued from its existing weights for 100 optimization steps on 9,031 authored and generated prompt variations. These include 1,820 labelled image scene prompts. The model now has 7,461 prompt feature rows beyond the original 2,399 and a 64 × 22 classification matrix. The base decoder, code and technical weights were preserved. Together the three browser components have 1,215,104 parameters. The earlier desktop 516M research experiment stays separate.

The intent classifier matched 45/45 development prompts and 17/17 additional checks. These small tests measure prompt categories. In a separate response test, the base decoder reproduced 134/160 general answers, 96/96 normalized code templates and 51/56 technical answers. The coding test covers limited patterns. The assistant can still miss requirements and give incorrect answers.

## Use CORE AI in a browser

Open [CORE AI Web](https://thakur543.github.io/CORE-AI-WEB/). The site selects **Browser** on each visit. Wait for **BROWSER · READY**. Reload with Ctrl+F5 once if the footer still shows an older release. No BAT file, sign-in task, API key or local network permission is needed. An internet connection is required to load the site and uncached model files. The loaded models run inside the page's worker. Closing that tab ends its worker.

Try these prompts in Assistant.

- “HII” or “What is an API?”
- “Solve 3x + 4 = 19”
- “Write a Python function to sum the squares of even numbers in a list.” Then ask “Now in JavaScript.”
- “What do you remember about me?”

Responses are labeled by source. CORE-LM predicts tokens from the prompt and previous output tokens. A topic or operation check compares the result with the expected lesson or normalized program. Some answers come from checked lesson text or templates. Calculation, short text extraction and compositional list operations are separate tools. The browser displays general code replies as text. The website builder runs its fixed interaction script inside isolated previews. The media editor uses local files and procedural artwork. Test generated code before using it. The browser supports sourced web lookups and a limited set of local operations. It cannot execute arbitrary tasks or guarantee correct code.

### Guided answers, custom code and media

- Ask **How do I write Salesforce code?** The answer includes Lightning navigation, the Developer Console and Web Console variants, a class, the anonymous execution block, expected output and a test. Try **Create an Apex class named CartMath that adds two numbers** and then **Write a test for it**. Code blocks can be copied or downloaded individually. Use a non-production org, check local permissions and validation rules, and compile and test before deploying. The assistant cannot inspect your Salesforce org.
- Try **Write an Apex before insert trigger on Account to set Rating to Hot if blank** or **Write SOQL for the first 8 Contacts with Email**. Support is limited to selected objects, operations and field names. Suggested Apex is a starting point for review.
- Ask **Write a Python function total(price, qty, tax) that returns price * qty * (1 + tax / 100)**. Follow with **Now in JavaScript**. The local expression parser generates functions in Python, JavaScript, C++, Java and Apex. It accepts arithmetic, decimal constants, named parameters and parentheses. It calculates sample values without running generated source. Python and JavaScript also have four-operation calculators and Fibonacci examples.
- Try **Explain quasars in detail** or **Compare quasars and pulsars**. Public research happens automatically. Answers can include selected passages, comparisons and attributed code with references underneath. When only snippets or undated search results are available, the assistant labels the limitation. There is no unrestricted access to paywalled, private, authenticated or browser-blocked pages.
- Use **Attach** for one local JPEG, PNG, WebP or a browser-decodable MP4, WebM, Ogg or QuickTime video. Or type **Edit a photo** or **Trim a video** and choose the file in the reply. Try **Crop my photo to a square, increase brightness by 15% and add text "Summer"** or **Trim my video from 2 to 8 seconds, mute it and crop to 9:16**. Use the controls to adjust the preview. Prepare the PNG or render the WebM and download it before closing the thread. Rendering plays the clip in real time. Keep the tab visible. Export uses a maximum side of 4,096 pixels for photos and 1,920 for clips. Frame timing, audio support and codecs depend on the browser. The editor applies supported transformations locally. It processes pixels without recognizing subjects.
- A website brief can include multiple lists separated by semicolons or line breaks. Try **Build a developer website called Byte House with search, theme switch and contact. Projects: Atlas, Bloom; Skills: Apex, LWC; Pricing: Starter ₹1990, Pro ₹3099; FAQ: Where are you based? Jaipur**. Use **Sections in order** followed by a comma-separated list to put sections first. The builder checks the generated one-page prototype in two sandboxed viewports.

The 0.11.0 browser worker adds an independent technical decoder with 166,272 parameters. It was trained from scratch on 869 public practice prompts across 28 topics. It reproduced 51 of 56 target answers exactly on different wordings. The more conservative local answer selection matched 37 of those targets, declined 14 and gave 5 other answers. The latter checks exercise the worker before the app’s specialist tools or public search. These are limited subject tests. The assistant cannot solve arbitrary programming, research or editing tasks.

### Time, places and web answers

In **Assistant**, try these requests.

- “What is the time now?” or “What time is it in Tokyo?” The local clock and built-in time zones work after the page loads, even if you disconnect. Check your device clock if a result looks wrong.
- “Latitude and longitude of Paris, France” or “Weather in Jaipur tomorrow”. The first matching location is shown, so check the city and country. Named locations use a representative point. Weather data is a model estimate. If CORE AI asks for a city, reply with just the name. For straight-line distances, try “Distance between Jaipur and Delhi”.
- “Where am I?” Choose **Use my location once** for the browser permission prompt. CORE AI displays coordinates in this thread without saving them to your profile or using them in search requests. Location precision depends on your device and browser.
- “What is a quasar?” When a public question has no supported local answer, the assistant can search and display a source excerpt with links. “Search the web for James Webb Space Telescope” requests a search directly. Recent topics take priority over local lessons. For a news topic such as “Latest NASA news”, the app checks [GDELT](https://www.gdeltproject.org/) for English headlines indexed in the last 48 hours. Times show when the index saw the article. When current coverage is unavailable, read the dated source before relying on it.
- “Write a C++ function for binary search” followed by “Now in JS”. Local examples cover binary search, bubble sort and a primality check in Python, JavaScript and C++. “How to parse JSON in Python?” and its JavaScript equivalent also work locally. Unsupported coding questions may return a relevant Stack Overflow answer with attribution. Check code before use. Outside code never runs automatically.

**Online sources** is enabled by default. Open **Runtime settings** to turn it off. The setting belongs to this browser. Public search terms may include your full current question. Leave out sensitive data. A filter blocks common identifiers, raw code and personal requests, but cannot recognize every private detail. Attachments, project context, saved memory, prior messages and remote pairing credentials are excluded. Web tools are disabled on turns with attachments, selected project context or paired remote mode. Text results and public source links can appear in chat history. They are excluded from training. A bounded cache in this tab clears on a new thread or when Web is disabled. Use a local page and disable online sources to work without external data services.

The browser contacts [Mwmbl](https://developer.mwmbl.org/), [English Wikipedia](https://en.wikipedia.org/), [Stack Exchange](https://api.stackexchange.com/), [GDELT](https://www.gdeltproject.org/) or [Open-Meteo](https://open-meteo.com/) directly. Providers receive network metadata such as your IP. Weather uses public city coordinates from Open-Meteo and GeoNames. Availability, freshness, browser policy, free quotas and licensing conditions vary. Check provider terms before commercial use. Wikipedia and Stack Overflow excerpts link to their sources and licenses. Search excerpts can be incomplete or outdated. A search link offered after a failure opens only on click. CORE AI cannot browse arbitrary authenticated pages or guarantee an answer.

### Create and download a website

In **Assistant**, type **can u create a website** or use the **Build a website** quick action and send the suggested brief. An open-ended request starts with a sample design studio. More specific examples include the following.

- Build a dark blue website for a coffee shop called Moon Bean with a menu, gallery and FAQ.
- Create a developer portfolio for Rajveer with projects and a contact form. Skills: HTML, CSS, Python.
- Make an online sneaker store named Dash with a cart and search. Products: Sprint ₹1999, Pace ₹2499.

Try a follow-up like **Make it light, change the colour to #117755 and remove the gallery**. You can also say **Rename it to River House**, **Set the headline to "Made in Jaipur"** or **Add pricing, a theme toggle and an FAQ**. A fresh website request starts another draft. An edit uses the latest successful version in this thread.

The builder generates a self-contained index.html with HTML, CSS, JavaScript and inline SVG artwork. Open **Preview**, **Phone**, **Expand**, **View code**, **Copy code** or **Download HTML** in the result. The downloaded file opens in a browser without CORE AI, a server or internet access. Review the sample content and prices before publishing. Download a copy before leaving a guest session or a thread with chat saving paused. Only the typed brief is supported. Attachments and project files are excluded.

The site builder is a deterministic tool with a collection of layouts, sections and editable fields. It reads common English phrases, colour names, hex colours, quoted headlines, brand names, lists of items and prices, plus an optional public contact email. It may miss details, choose a default theme or use sample text and illustrations. The builder produces responsive one-page sites. Forms prepare drafts, and any cart calculates a local subtotal. Publishing, payment processing, user accounts, remote data, email delivery and server-side features require separate development.

Each response checks the source and runs the exact same document in two temporary sandboxed frames at 360 and 1280 CSS pixels. **View checks** lists the results. The checks cover markup, section links, visible navigation, overflow and available interactions such as draft validation, search, cart actions and FAQ expansion. A failed test prevents a verified download. These checks do not establish factual accuracy, complete accessibility, support for every device or fitness for production. The sandbox has an opaque origin, no parent DOM access and a content policy that permits only the fixed action script by its digest. Prompt values are text and validated theme inputs. Editing the exported script by hand requires updating its digest in the document policy.

## How automatic startup works

A dedicated worker fetches three release files from the same website, verifies SHA-256 and tensor dimensions, expands the signed 8-bit matrices in memory and performs a short generation test with each decoder. The combined payload is 1,967,416 bytes before HTTP compression. The worker reuses the models and caches attention keys and values within each response. It keeps no cross-user inference state. A failed check leaves the engine unavailable. **Runtime settings → Retry browser** can try again. Browser mode makes no requests to the local Python service. It never silently switches to a remote model.

| Engine | How it starts | What it uses |
| --- | --- | --- |
| Browser | Automatically on the hosted site | 1,215,104 total parameters across three native CORE-LM decoders for answers, programming and technical subjects |
| Desktop | Optional local launcher | 0.9.5 answer and coding models, 535,168 parameters combined |
| Research | Explicit local preview only | Independent 515,956,224-parameter training experiment |

The published browser files contain inference weights, tokens and checks for fixed public product examples. The base models began from random weights. The answer model now includes a trained intent extension. Personal chat data, project folders, private lessons, research checkpoints, training logs and optimizer state are excluded. The public model files can be downloaded by anyone. No chat is sent to a model server in Browser mode. Text attachments stay in the browser unless you choose another engine. Photo and video files always remain on this device. Browser agents process the task text only. Desktop prompt instructions and extensions depend on what the chosen model can interpret.

Agent Studio, Plugin Hub, MCP Connections, Knowledge & Memory, Recent sessions and Starred sessions share the Projects typography and card styles. The modal dialogs for task profiles and connections use the workspace theme.

## Local learning

1. Open **More → Knowledge & Memory → Create profile** before saving details you want to keep. Use a unique name and a strong passphrase of at least 12 characters. Open **Unlock** on later visits. Temporary mode clears its facts when you reload or leave the page.
2. Say **Remember that my project is CORE AI**. Choose **New thread** and ask **What am I building?**. Try **What do you remember about me?** or **Forget my project**. Explicit requests save a fact. Ordinary statements like “My editor is VS Code” offer a preview. Enable **Learn from chats** to save recognized statements. With a private profile and chat saving enabled, a helpful rating or two recent matching threads can supply a default theme or coding language. Explicit requests take priority. Avoid sensitive messages.
3. Open **Feedback** below an ordinary text reply. Rate it, optionally add the corrected answer, then choose **Save feedback**. Review or remove saved corrections in **Knowledge & Memory → Answers**. A rating is private to the current conversation history. A correction can be recalled in other chats in the same profile.
4. **Save chats** starts on for new profiles. Existing settings stay unchanged. You can pause it in Knowledge & Memory. Threads include ordinary text and code, tool responses, website plans, product photos and image briefs. Attachments, enabled project context, saved facts, private app requests, device location results and detected secrets are excluded. File and image downloads are separate. Keep credentials out of chat.
5. To contribute one general answer, select **Answers → Export**, inspect the contents, remove private information, confirm you have permission and download the readable JSON file. Send it yourself to the recipient. They choose **Review lesson file**, inspect it and decide whether to approve it. Files are untrusted text. No owner upload, central training service or automatic import is involved. A permission field cannot verify ownership or accuracy.

### What learning means here

The browser stores facts by label. It matches approved questions exactly and ranks very close wordings using word and word-pair TF-IDF vectors, with checks for content words and ambiguity. It can still miss a paraphrase or match the wrong question. Add explicit alternatives when precision matters. These records increase the number of things CORE can recall. The browser does not rewrite model weights. Unfamiliar questions can require clarification or an approved lesson.

### Privacy and backups

Private profiles use a per-profile salt, PBKDF2-SHA256 with 600,000 iterations and AES-256-GCM. Profile contents are encrypted in IndexedDB. Names are looked up by hash and can be guessed. The browser holds the key while unlocked. There is no passphrase reset. Lock after use. An idle profile locks after 15 minutes. Locking clears the visible chat and unsent drafts. Profiles do not isolate project editors, plugins, agent definitions or legacy settings. Use separate OS and browser accounts on shared machines. Prefer the local launcher for personal work. Other pages and scripts on the same origin are part of your trust boundary.

Use **Back up** before clearing storage or changing devices. Browser data can be evicted. **Restore** needs the original name, passphrase, backup under 64 MiB and a browser with no profile of that name. The local and hosted addresses have separate data. Expired entries stop matching and are pruned on the next profile write. Erasing a fact does not erase older messages, files, backups or disk remnants. The earlier unencrypted 0.9.6 chat database, if present, remains on disk. The profile interface excludes it from search and import. Secret and personal-text filters are limited heuristics. Check exported content yourself.

The app handles memory queries locally. Reopened ordinary browser questions can provide context for follow-ups on this device. Reopening a thread does not send history to a remote engine. In Browser mode, inference runs in this browser. In Desktop or paired mode, ordinary messages, recent ordinary turns and selected excerpts can reach that endpoint. Check permissions first.

## Desktop connection

For optional desktop chat run CONNECT-GITHUB.bat on the same computer, choose Desktop in Runtime settings and allow loopback access for the trusted site. This grants the entire thakur543.github.io origin access to the health and generation routes. For a local-only installation use START-CORE-AI.bat and open http://127.0.0.1:39326/ instead. Never run both launchers at once. The local-only research preview stays separate. Use a fresh installation folder for upgrades.

## Evaluation limits

The raw browser decoder reproduced 134 of 160 practiced answer targets and 96 of 96 normalized function targets. In offline model tests the assistant matched 102 of the answer references exactly, declined 47 and gave 11 other replies. The checked coding tests covered 36 Python and 36 JavaScript cases. These are narrow project tests. They do not establish general intelligence or unrestricted programming ability.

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
- **Core Code** for browsing, opening, editing and saving supported text files inside that selected folder.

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

The Core Code includes an optional local project index, text search, a lightweight symbol outline for the active file, and a project overview. Scanning is user-triggered and limited to 2,500 supported text files; hidden folders and common dependency/build folders are skipped. Files larger than 1 MiB are not indexed for content search. Project context is off by default and is sent only to the user's local CORE-LM loopback runtime when explicitly enabled. Project files are not uploaded to GitHub Pages or a CORE AI server.

Core Code runs in the browser does not provide a terminal, code execution, language servers, debugging, Git operations, autonomous agents, plugin execution or MCP transport.


## Remote Device Mode (phone to Windows laptop)

Remote Device Mode lets Android Chrome use CORE-LM running on a Windows laptop. Install the matching **CORE AI Remote Device Mode 0.1** patch into the complete Windows bundle, then run `chrome-extension\\START-CORE-AI-REMOTE.ps1` on the laptop. It starts a Cloudflare Quick Tunnel to a second loopback-only gateway. On your phone, open Settings → Remote Device Mode and enter the temporary HTTPS URL and random pairing token printed by the laptop.

The original same-device loopback mode remains available. Remote mode sends only health, generation and conversation-memory API calls through the token-protected gateway. The gateway does not expose local start/stop control, local file access, shell commands or arbitrary proxy routes. Disconnect in the phone tab to clear its session token; stop the tunnel from the laptop when finished to invalidate the token. Keep the laptop awake and online.

Cloudflare Quick Tunnels are temporary, have no uptime guarantee, and their hostname changes when restarted. They do not require a Cloudflare account. See [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

## CORE AI Web 0.8.4 — assistant conversation and composer

- Assistant replies render in a centered conversation view with safe basic Markdown formatting (headings, lists, links, inline code and fenced code blocks).
- Assistant offers general, code and writing modes. Each keeps the selected local engine for model replies.
- The model dropdown was removed because the browser currently exposes one CORE-LM generation endpoint and no user-selectable model list. Runtime connection/status remains visible in the sidebar and top bar.
- Text attachments are read in the browser and included as text excerpts in the next CORE-LM prompt. Supported types are plain text, Markdown, CSV, JSON and common source/config files; up to five files, 256 KiB each. The combined excerpt is capped at 1,800 characters. PDF, DOCX, images and audio are not parsed by this text-only browser integration. Attachments are not uploaded to GitHub Pages; in Remote Device Mode, the prompt is sent to the explicitly paired CORE-LM laptop.
- The assistant requests public information automatically. Use Runtime settings for privacy controls.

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
