# CORE AI Web · CORE-LM 0.19.0 · Action planner preview

### Conversation training

CORE AI and the browser version of CORE Live share the same local CORE-LM. Version 0.19.0 adds a 26-class dialogue projection trained on 78,628 synthetic turns. It reuses the prompt embeddings and adds 214,682 weights. The previous 12 tensors are unchanged. The new projection identified the intended reply type on 2,917 of 3,251 held-out synthetic turns, including 1,085 of 1,274 with simulated typing errors. These scores measure intent classification only.

Replies combine those predictions with curated responses, spelling correction, local lessons, maths and recent conversation context. Try “What does sus mean in chat?” followed by “Use it in a sentence”, or “I have a chemistry exam” followed by “Can we make a plan for 20 minutes?” Short follow-ups can still fail after a topic change. Use an explicit subject if the meaning is ambiguous. Conversation predictions never authorize device actions.

**Thakur Rajveer founded CORE AI.**

[Open CORE AI](https://thakur543.github.io/CORE-AI-WEB/). Choose a guest tab or unlock a private account. Wait for **BROWSER · READY**. If the older release is cached, save any guest work before refreshing.

## CORE Live glass panel

**Start Live** opens the floating microphone bar directly on supported desktop browsers. Select **Return Live bar here** to dock it. To click a label in an already open Chrome tab, use the [selected-tab instructions](docs/architecture/CORE-LIVE-GUIDE.md#click-a-visible-button). An ordinary page cannot click in other sites by itself.

Open **Task** for a shop preview, an Apex class with tests, or a local photo edit. Confirm the plan, then choose **View in Core Code**. For screen guidance, choose **Screen** and use the local text reader, or try **Follow** in the Windows overlay with the optional local vision runtime. [Examples, platform coverage and limitations](docs/architecture/CORE-LIVE-CAPABILITIES.md).

Use **Start Live** in the header and try “Tap Plugins” or “Click Runtime settings”. **Ctrl+Shift+Space** opens the panel quietly with mic and screen off. See the [62-item feature comparison and voice commands](docs/architecture/CORE-LIVE-CAPABILITIES.md). The clear panel floats above the current CORE AI page. Drag the status area to move it or use the arrow keys there. Double-click or press Home to reset. The panel supports reduced motion, reduced transparency where available, and high contrast. The [Windows overlay source](docs/architecture/CORE-LIVE-NATIVE-OVERLAY.md) is a separate desktop build.

**Quick start** · Open Task → More settings → Try a plan. Review the steps and select Start plan. Try “Point to New chat” or “Open Projects then open Core Code then calculate 17 plus 8”. See [CORE Live guide](docs/architecture/CORE-LIVE-GUIDE.md) for screen tracking, browser drawing, interruption, hands-free questions and the Windows setup.

- **Task** opens the prompt. Enter sends and Shift+Enter inserts a line. Live keeps up to 16 recent exchanges for follow-ups. Try “recap this session”. Closing, hiding the tab outside a file picker, or changing accounts ends the session. An account can save voice language and guide preferences by choice.
- **Screen** opens the screenshot controls. Choose a file, or share a screen and freeze one frame where supported. The optional English reader downloads three integrity-checked Tesseract assets from jsDelivr, about 7 MB in total. The download sends no screenshot. Drag to crop, read the text and select a numbered line to highlight it. Edit out private information, then click **Use in this task**. You can also paste text without the reader. OCR can misread numbers or code. Review before using it.
- Ask about a recognized error, summarize a passage or total a row of whitespace-separated numbers. The reader finds text and line coordinates. It cannot interpret every picture or operate another app. **Remove reader** clears the device pack. The pack stores public assets only.
- **More settings** offers 19 voice locales across 18 languages, including Indian English, Hindi and Telugu. Availability depends on installed speech support. Exact commands such as “YouTube kholo” require an explicit tap to open the displayed website. The optional offline voice download is English only.
- **Public reference** sends just the topic typed there, with the existing web permission and privacy filters. It returns direct answers and source links. Selected screen text, task history and profile data are excluded. Closing the panel clears local results. A public lookup can reach an external service and cannot be recalled once sent.

The main assistant also handles two simultaneous linear equations, provides diagnostic checks for common runtime errors and can produce tested templates for rolling averages, closed interval merging and the first unique Unicode code point in Python and JavaScript. Check the generated program against your own requirements before using it.

### Verification

Run `node tests/coach.cjs` and `node tests/installable-apps-test.cjs` with Node and Python available. Browser checks use Python Playwright and Chromium in `tests/core-live-app-ui.py`, `tests/core-live-spoken-nav-ui.py` and `tests/live-workspace-ui.py`. The OCR test also requires Pillow, DejaVu Sans and `OCR_PACKS` set to a directory of unpacked npm packages, each with its package root directly inside a versioned folder. Use `tesseract.js-5.1.1`, `tesseract.js-core-5.1.1` and `tesseract.js-data-eng-1.0.0` for `@tesseract.js-data/eng`. Run `python tests/reader-ui.py`. Synthetic pixels and local fixtures exercise the real reader without using customer files.

## One shared CORE-LM

The web release and local launcher use the same `core-lm.json` (5,793,542 bytes, SHA-256 prefix `8511d78d62ed`). The worker checks the digest and loads **3,856,154 learned parameters**. The 128-wide topic layers now cover 495 subjects. The 0.17.0 label in older launcher screens may still appear. The worker checks the new checkpoint at load. The shared decoder, existing prompt table, intent weights and action weights match the action preview released before this training run. Available controls vary between the hosted site and local launcher.

### Answers for unfamiliar public questions

CORE AI first uses its existing local tools and one CORE-LM. When it cannot answer a short public question, or only has a related explanation, it can look up evidence automatically (Online sources must be enabled). A new book-facts route checks an exact title in the Open Library catalogue, for example “Who wrote The Left Hand of Darkness?” Detailed public encyclopedia questions can expand a matched article beyond its introductory extract. If the evidence is incomplete or conflicting, the app says so. This is evidence retrieval and local extractive response composition, not a second AI brain or new model training.

The answer is shown directly in chat. Source links and license attribution are collapsed under **Sources and attribution** by default; saved replies retain them in the same local encrypted profile. Copying or sharing a sourced answer includes attribution. Providers receive only a bounded public query; attachments, project data, private requests and paired remote mode remain excluded. Normal local tools remain available with Online sources off.

The zero-cost default uses public data APIs and the existing Mwmbl open web index within its free usage restrictions. It does not connect to Google Search or use a paid API key: GitHub Pages is static and Google's legacy Custom Search JSON API is being retired. Do not embed paid provider secrets in browser code or use an untrusted public proxy. The lookup layer cannot promise coverage or correctness for every unseen query.

### Look up a word or topic

Ask “What does resilient mean?” or “Dictionary: resilient” for an English definition. Try “Wikipedia: Andromeda Galaxy” for an attributed encyclopedia excerpt. With **Online sources** enabled, CORE AI sends the word to [Free Dictionary API](https://dictionaryapi.dev/) or the topic to [English Wikipedia](https://en.wikipedia.org/). If a definition is unavailable, it may try a matching Wikipedia title and label the result. An unsupported entry can remain unanswered. These are on-demand lookups. No chats, articles or dictionary entries are added to the training run.

### Try the action planner

Start a new chat, select **Action planner · preview** from the assistant mode menu, and ask “Calculate 25 plus 37”. CORE-LM selects the local calculator and presents a proposed plan; click **Run local calculator** to execute the read-only calculation. Ask “Which app is currently active on my Windows PC?” to see an observation proposal. The hosted website cannot read the desktop, launch an app, click, type or run a command. Actual foreground-app-name observation requires the separate opt-in Windows preview launcher, native consent and an interactive Windows smoke test before broader release. See [the observation preview specification](docs/architecture/CORE-LM-OBSERVATION-PREVIEW.md). All other actions are proposals only; the normal assistant modes continue to work as before.

### What changed

Ask “Who created CORE AI?” to see the project credit even offline. Try “Who founded Google?”, then “And its CEO?” or “What about Microsoft?” CORE AI shows the answer in chat and links to the supporting record. For public facts it looks for a matching subject and relationship. An unrelated award, biography or past appointment is insufficient evidence. When sources conflict, the app flags the uncertainty. A small set of leadership records last checked on 23 December 2026 provides a dated fallback.

Training used 247,947 synthetic study prompts across 495 subjects. Practice questions include “What is causal inference?”, “What is an escalation rule?” and “Explain FlashAttention”. Classification is separate from composing a long answer. The app can still make mistakes.

### Things to try

- Ask “I only have a phone. Give me ideas for earning online.” Then ask “How do I start the second one?” Repeat the original question for different options. The app ranks practical suggestions and composes a first-week plan. These are starting points. It cannot predict income.
- Ask “Create a phone store called Northwave.” Then ask “Create a logo PNG for it.” Ask for another colour, use **New version** or download the transparent PNG. “Can u generate images?” shows capabilities and a local example. Logos and supported scenes use a canvas drawing tool. Photorealistic generation is outside this checkpoint.
- Ask “Write a Python function to merge two sorted arrays.” Then ask “Now in JavaScript.” Also try “Calculate the momentum of 2 kg at 36 km/h” and “Volume of a cone with radius 6 cm and height 10 cm.”
- Ask “Recap this chat” or “What was the website called in our previous chat?” History retrieval looks at earlier turns on this device and can return excerpts and saved site metadata. Ask for a previous chat explicitly when changing threads. A fresh thread does not silently borrow the previous brand. Turn recall off in **Knowledge & Memory** to stop access to saved chats. Current open chat context still works.

This is an experimental small model. Its short completions are combined with checked answers, planning, code utilities, web lookups and drawing tools. A correct drawing or calculation measures the corresponding tool. It does not show general intelligence. A larger research checkpoint remains archived outside chat. Neither profiles nor conversations were used to train this release.

### Choose where to keep your work

**Keep me signed in on this device until I log out** is checked by default for supported account sign-ins. With a successfully remembered session, the browser can reopen your encrypted profile without a new passphrase prompt. There is no fixed idle timeout for that session. Turn it off on shared devices. Log out from the account menu before handing over the device. Clearing site data can remove the account and its local history. A private tab, denied storage, or unsupported browser may prevent persistence.

A tab-only account locks after 15 minutes without qualifying activity and on page exit or reload. Its saved encrypted records remain on that device. A guest workspace is temporary. Folder access is separate and needs an explicit selection on supported browsers. Browser storage permission does not grant general file access.

1. Choose **Use as guest** to keep chats, memory, custom agents, plugins and server definitions in this page’s memory. Closing or reloading the tab, switching to a private account, ending the session or a 15-minute idle lock clears that guest workspace. On a shared device, end your guest session before handing it to anyone. Any person using an already-open session can read the screen.
2. On the hosted site, sign in with email/password or Google, or register and verify your email. After identity verification, create or unlock your encrypted private storage with a local vault passphrase, then select **Allow device storage**. Your online account password and local vault passphrase are separate. The account password can be reset; the local vault passphrase cannot.
3. Return to the same site in the same browser profile on the same device. Refreshing the same tab can reopen its selected saved conversation when your private vault is unlocked. Chats do not automatically sync between devices. To transfer them, use **More → Knowledge & Memory → Back up** on the source device, then sign in to the same verified account on the destination and select **Restore encrypted backup** with the original vault passphrase. Restore requires a new vault; existing vaults are not overwritten. Guest sessions and unsaved/private turns are not restored.
4. Use **Log out** in the account menu to lock your vault, or **End guest session** to discard temporary work. Save edits first because project handles and unsaved editor text are cleared. The standalone build with no configured identity provider still supports its own device-only and named-profile sign-in. Different browser origins have separate storage; a standalone launcher cannot read a locked hosted vault.

### Study and calculation tools

Try `explane photosythesis in two sentences`, then `give me an example`. Ask `Why does a straw look bent in water?` to search by clues. Try `What is 7/12 - 2/9?`, `solve 5x - 4 = 2x + 8`, `convert 7.5 miles to km` or `write a Rust function named locate for binary search`. For supplied text try `Compare: Source 1: 14 parcels arrived.` with `Source 2: 18 parcels arrived.` on the next line.

Spelling correction uses a limited vocabulary. Check the **Read as** hint. The system tries to leave code, names, URLs and quoted text intact. It can still misunderstand a legitimate word. Document answers are extracts from the supplied text. Check the cited sentences. Only a subset of arithmetic, code, translation and schema tasks is supported.

### Online accounts and owner administration

CORE AI supports Firebase Authentication (email/password with verification and Google) for one online identity across devices. Firebase's Spark plan is the no-charge tier with usage limits. No SMS verification, cloud chat database, cloud file storage or Analytics SDK is used. The hosted sign-in screen offers online accounts and guest mode only. Existing encrypted records and remembered sessions are not deleted.

1. Sign in directly with email/password or Google. Register and confirm your email, then sign in, or choose Google. The account password can be reset through Firebase; the separate local vault passphrase cannot.
2. CORE AI uses the verified project user ID to locate your encrypted browser vault. On a new device, choose **Create private storage** or **Restore encrypted backup**. Chat history is not automatically synchronized.
3. Export backups in **More → Knowledge & Memory** before changing devices. A backup from a legacy email-based local account can be explicitly restored into the verified account with the same email and original vault passphrase; neither vault is silently overwritten. An older same-email local vault on this device can also be recovered after online verification using its original passphrase, without overwriting it. Older phone/name vaults remain encrypted on the original browser origin. If already unlocked, export a backup before ending the session. A different-origin standalone build cannot access those records.
4. Remembered device storage is local-only. Signing out of CORE AI locks the local vault; Firebase credentials are discarded after verification. Restricting an account prevents subsequent online authentication, but cannot remotely revoke access to already-unlocked or independently backed-up offline files, guest mode, or a locally remembered vault.
5. The project owner can use [Firebase Authentication → Users](https://console.firebase.google.com/project/core-ai-691f7/authentication/users) to list, search, disable and re-enable accounts. Only authorized Google Cloud project administrators can access that console. Admin credentials do not belong in browser JavaScript, the public repo, or client storage.

Only the public web client configuration is included in auth-config.js. The app loads the Firebase App and Auth modules after a user selects online sign-in; it does not request the local vault passphrase or upload chats. The encrypted vault and individual user isolation continue independently of Firebase. No separate AI model is involved.

### Workspace


**Find your work.** Start with New chat, Universal search, Core Code or Plugins. Hover over More, tap it or use the right arrow to open the side panel. Use the plus beside Projects to pick a local folder on supported browsers. Recents shows one row per conversation, ordered by the last message. Use Ctrl+K or ⌘K to search both sides of conversations, your open project name, tools and settings. The query stays in this tab. Search results only include the current guest session or unlocked profile.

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

### Guided answers, custom code and media

- Ask **How do I write Salesforce code?** The answer includes Lightning navigation, the Developer Console and Web Console variants, a class, the anonymous execution block, expected output and a test. Try **Create an Apex class named CartMath that adds two numbers** and then **Write a test for it**. Code blocks can be copied or downloaded individually. Use a non-production org, check local permissions and validation rules, and compile and test before deploying. The assistant cannot inspect your Salesforce org.
- Try **Write an Apex before insert trigger on Account to set Rating to Hot if blank** or **Write SOQL for the first 8 Contacts with Email**. Support is limited to selected objects, operations and field names. Suggested Apex is a starting point for review.
- Ask **Write a Python function total(price, qty, tax) that returns price * qty * (1 + tax / 100)**. Follow with **Now in JavaScript**. The local expression parser generates functions in Python, JavaScript, C++, Java and Apex. It accepts arithmetic, decimal constants, named parameters and parentheses. It calculates sample values without running generated source. Python and JavaScript also have four-operation calculators and Fibonacci examples.
- Try **Explain quasars in detail** or **Compare quasars and pulsars**. Public research happens automatically. Answers can include selected passages, comparisons and attributed code with references underneath. When only snippets or undated search results are available, the assistant labels the limitation. There is no unrestricted access to paywalled, private, authenticated or browser-blocked pages.
- Use **Attach** for one local JPEG, PNG, WebP or a browser-decodable MP4, WebM, Ogg or QuickTime video. Or type **Edit a photo** or **Trim a video** and choose the file in the reply. Try **Crop my photo to a square, increase brightness by 15% and add text "Summer"** or **Trim my video from 2 to 8 seconds, mute it and crop to 9:16**. Use the controls to adjust the preview. Prepare the PNG or render the WebM and download it before closing the thread. Rendering plays the clip in real time. Keep the tab visible. Export uses a maximum side of 4,096 pixels for photos and 1,920 for clips. Frame timing, audio support and codecs depend on the browser. The editor applies supported transformations locally. It processes pixels without recognizing subjects.
- A website brief can include multiple lists separated by semicolons or line breaks. Try **Build a developer website called Byte House with search, theme switch and contact. Projects: Atlas, Bloom; Skills: Apex, LWC; Pricing: Starter ₹1990, Pro ₹3099; FAQ: Where are you based? Jaipur**. Use **Sections in order** followed by a comma-separated list to put sections first. The builder checks the generated one-page prototype in two sandboxed viewports.


### Time, places and web answers

In **Assistant**, try these requests.

- “What is the time now?” or “What time is it in Tokyo?” The local clock and built-in time zones work after the page loads, even if you disconnect. Check your device clock if a result looks wrong.
- “Latitude and longitude of Paris, France” or “Weather in Jaipur tomorrow”. The first matching location is shown, so check the city and country. Named locations use a representative point. Weather data is a model estimate. If CORE AI asks for a city, reply with just the name. For straight-line distances, try “Distance between Jaipur and Delhi”.
- “Where am I?” Choose **Use my location once** for the browser permission prompt. CORE AI displays coordinates in this thread without saving them to your profile or using them in search requests. Location precision depends on your device and browser.
- “What is a quasar?” When a public question has no supported local answer, the assistant can search and display a source excerpt with links. “Search the web for James Webb Space Telescope” requests a search directly. Recent topics take priority over local lessons. For a news topic such as “Latest NASA news”, the app checks [GDELT](https://www.gdeltproject.org/) for English headlines indexed in the last 48 hours. Times show when the index saw the article. When current coverage is unavailable, read the dated source before relying on it.
- “Write a C++ function for binary search” followed by “Now in JS”. Local examples cover binary search, bubble sort and a primality check in Python, JavaScript and C++. “How to parse JSON in Python?” and its JavaScript equivalent also work locally. Unsupported coding questions may return a relevant Stack Overflow answer with attribution. Check code before use. Outside code never runs automatically.

**Online sources** is enabled by default. Open **Runtime settings** to turn it off. The setting belongs to this browser. Public search terms may include your full current question. Leave out sensitive data. A filter blocks common identifiers, raw code and personal requests, but cannot recognize every private detail. A follow-up may reuse the previous public subject and relationship in this thread. The fact lookup sends public names, property identifiers and record IDs. Attachments, project context, saved memory, full prior messages and remote pairing credentials are excluded. Web tools are disabled on turns with attachments, selected project context or paired remote mode. Text results and public source links can appear in chat history. They are excluded from training. A bounded cache in this tab clears on a new thread or when Web is disabled. Use a local page and disable online sources to work without external data services.

The browser contacts [Open Library](https://openlibrary.org/dev/docs/api/search), [Wikidata](https://www.wikidata.org/), [Mwmbl](https://developer.mwmbl.org/), [English Wikipedia](https://en.wikipedia.org/), [Stack Exchange](https://api.stackexchange.com/), [GDELT](https://www.gdeltproject.org/) or [Open-Meteo](https://open-meteo.com/) directly. Providers receive network metadata such as your IP. Weather uses public city coordinates from Open-Meteo and GeoNames. Availability, freshness, browser policy, free quotas and licensing conditions vary. Check provider terms before commercial use. Wikipedia, Stack Overflow and Mwmbl excerpts retain their sources and licenses under the collapsed attribution control. Mwmbl's free usage has quota and noncommercial licensing restrictions; see [its API terms](https://developer.mwmbl.org/terms/). Search excerpts can be incomplete or outdated. CORE AI cannot browse arbitrary authenticated pages or guarantee an answer.

### Create and download a website

In **Assistant**, type **can u create a website** or use the **Build a website** quick action and send the suggested brief. An open-ended request starts with a sample design studio. More specific examples include the following.

- Build a dark blue website for a coffee shop called Moon Bean with a menu, gallery and FAQ.
- Create a developer portfolio for Rajveer with projects and a contact form. Skills: HTML, CSS, Python.
- Make an online sneaker store named Dash with a cart and search. Products: Sprint ₹1999, Pace ₹2499.

Try a follow-up like **Make it light, change the colour to #117755 and remove the gallery**. You can also say **Rename it to River House**, **Set the headline to "Made in Jaipur"** or **Add pricing, a theme toggle and an FAQ**. A fresh website request starts another draft. An edit uses the latest successful version in this thread.

The builder generates a self-contained index.html with HTML, CSS, JavaScript and inline SVG artwork. Open **Preview**, **Phone**, **Expand**, **View code**, **Copy code** or **Download HTML** in the result. The downloaded file opens in a browser without CORE AI, a server or internet access. Review the sample content and prices before publishing. Download a copy before leaving a guest session or a thread with chat saving paused. Only the typed brief is supported. Attachments and project files are excluded.

The site builder is a deterministic tool with a collection of layouts, sections and editable fields. It reads common English phrases, colour names, hex colours, quoted headlines, brand names, lists of items and prices, plus an optional public contact email. It may miss details, choose a default theme or use sample text and illustrations. The builder produces responsive one-page sites. Forms prepare drafts, and any cart calculates a local subtotal. Publishing, payment processing, user accounts, remote data, email delivery and server-side features require separate development.

Each response checks the source and runs the exact same document in two temporary sandboxed frames at 360 and 1280 CSS pixels. **View checks** lists the results. The checks cover markup, section links, visible navigation, overflow and available interactions such as draft validation, search, cart actions and FAQ expansion. A failed test prevents a verified download. These checks do not establish factual accuracy, complete accessibility, support for every device or fitness for production. The sandbox has an opaque origin, no parent DOM access and a content policy that permits only the fixed action script by its digest. Prompt values are text and validated theme inputs. Editing the exported script by hand requires updating its digest in the document policy.


## Local learning

1. Choose **Create a local account**, then allow local storage. Select **Sign in** on later visits. A separate guest session can use memory until you leave.
2. Say **Remember that my project is CORE AI**. Choose **New thread** and ask **What am I building?**. Try **What do you remember about me?** or **Forget my project**. Explicit requests save a fact. Ordinary statements like “My editor is VS Code” offer a preview. Enable **Learn from chats** to save recognized statements. With a private profile and chat saving enabled, a helpful rating or two recent matching threads can supply a default theme or coding language. Explicit requests take priority. Avoid sensitive messages.
3. Open **Feedback** below an ordinary text reply. Rate it, optionally add the corrected answer, then choose **Save feedback**. Review or remove saved corrections in **Knowledge & Memory → Answers**. A rating is private to the current conversation history. A correction can be recalled in other chats in the same profile.
4. **Save chats** starts on for new profiles. Existing settings stay unchanged. You can pause it in Knowledge & Memory. Threads include ordinary text and code, tool responses, website plans, product photos and image briefs. Attachments, enabled project context, saved facts, private app requests, device location results and detected secrets are excluded. File and image downloads are separate. Keep credentials out of chat.
5. To contribute one general answer, select **Answers → Export**, inspect the contents, remove private information, confirm you have permission and download the readable JSON file. Send it yourself to the recipient. They choose **Review lesson file**, inspect it and decide whether to approve it. Files are untrusted text. No owner upload, central training service or automatic import is involved. A permission field cannot verify ownership or accuracy.

### What learning means here

The browser stores facts by label. It matches approved questions exactly and ranks very close wordings using word and word-pair TF-IDF vectors, with checks for content words and ambiguity. It can still miss a paraphrase or match the wrong question. Add explicit alternatives when precision matters. These records increase the number of things CORE can recall. The browser does not rewrite model weights. Unfamiliar questions can require clarification or an approved lesson.

### Privacy and backups

Private profiles use a per-profile salt, PBKDF2-SHA256 with 600,000 iterations and AES-256-GCM. Profile contents are encrypted in IndexedDB. Names are looked up by hash and can be guessed. Remembered sessions store a non-exportable CryptoKey and encrypted session metadata in the browser. There is no passphrase reset. Lock after use. The 15-minute idle lock applies to temporary sessions only. Locking clears the visible chat and unsent drafts. Signing out closes project handles and clears unsaved editor text. Save first. Agents, plugins and MCP server definitions now use the same encrypted profile. Unowned records in the old shared workspace database remain untouched and hidden. Some browser preferences, such as voice locale, are site-wide. Use separate OS and browser accounts on shared machines. Prefer the local launcher for personal work. Other pages and scripts on the same origin are part of your trust boundary.

Use **Back up** before clearing storage or changing devices. Browser data can be evicted. **Restore backup** needs the original identifier, passphrase, backup under 64 MiB and a browser with no profile of that name. The local and hosted addresses have separate data. Expired entries stop matching and are pruned on the next profile write. Erasing a fact does not erase older messages, files, backups or disk remnants. The earlier unencrypted 0.9.6 chat database, if present, remains on disk. The profile interface excludes it from search and import. Secret and personal-text filters are limited heuristics. Check exported content yourself.



## Verification

The previous release and this release used the same question splits. Some user-facing lesson wording was updated. Of 160 general prompts the new raw decoder matched 135 expected replies, compared with 134 before. Programming matched 96 of 96 normalized targets in both versions. Technical replies matched 49 of 56, compared with 51 before. A separate set of 40 application probes increased from 31 to 36 matches after tool changes. We used these probes during development, so they are regression checks. They cannot establish broad generalization. A smaller, single model does not automatically outperform specialist models.


## Earlier versions and legacy controllers

The following historical instructions are retained for older installations. They do not describe the current website or desktop launcher.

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


### CORE-LM 2.21B with V12 (optional)

Open **Runtime settings → Browser · CORE-LM 2.21B**. On first use, choose **Install / repair 2.21B**.
Under **Text model**, V12 is the default for this foundation. Assistant and browser CORE Live
share one runtime. Select **Original · Qwen3.5-2B** to switch back without reinstalling.
Existing compact users stay on compact.

V12 trains 65,536 rank-8 LoRA parameters at the final text feed-forward projection.
It uses 135 selected examples about defensive security, fraud prevention, financial literacy
and consent, plus 38 everyday examples. The foundation stays frozen. Prices, headlines and
private conversation history are excluded from training. Use online lookup for fresh data.
This is a small adaptation and can still give short, incomplete or incorrect answers.
V12 labels two local helpers separately. A count calculator handles a supported total
and completed subset. The account-alert guide draws on FTC advice on
[phishing](https://consumer.ftc.gov/articles/how-recognize-avoid-phishing-scams) and
[verification codes](https://consumer.ftc.gov/consumer-alerts/2024/03/whats-verification-code-why-would-someone-ask-me-it).
Neither helper accesses an account or sends the question online.
Native applications and device permissions are unchanged.

On the first V12 load, the browser retrieves `core-v12.gguf` (131,456 bytes) from this site.
It checks the file size and SHA-256 and stores the adapter alongside the base for offline use.
If verification fails, retry online or select Original. Removing the local 2.21B model also removes the cached adapter.


The web client downloads about 2.08 GB only after the user clicks Install. Current Chromium
with WebAssembly JSPI, secure private browser storage, sufficient quota, and at least 4 GB
reported memory are required; 8 GB or more is preferable. Select **Auto · local WebGPU if available** (default), **CPU only**, or
**Try full WebGPU (experimental)** under Acceleration. Auto skips known software adapters;
it tries GPU offload on suitable hardware and falls back to the same local model on CPU
if initialization or a local synthetic one-word answer smoke check fails. Runtime settings display detected/offload-confirmed backend
information, not a guaranteed GPU speed. CPU-only browsers still run the selected text model. The Assistant and read-only CORE Live answers now stream generated text rather
than wait for completion; partial text is cancelled/discarded on Stop/new chat and is not
used as an action instruction. The browser may spend time loading the model and processing
the prompt before the first token. Device GPU support/speed varies; no browser flags are
required. Existing verified installations reuse the full foundation.
The compact 0.19.0 checkpoint is retained as an explicit alternative for smaller devices;
switching terminates the previous model, and no silent model downgrade occurs. The chosen
model is stored only on this browser. Removing the original model removes its private
asset directory, not chats or other offline assets.

The source is [Qwen/Qwen3.5-2B](https://huggingface.co/Qwen/Qwen3.5-2B), Apache-2.0,
original 2,213,241,664-parameter multimodal foundation. The browser uses the pinned
[bartowski GGUF conversion](https://huggingface.co/bartowski/Qwen_Qwen3.5-2B-GGUF/tree/7d26695454df6de5fbcce2e58681e62dae06ce43)
with Q4_K_M language weights and a BF16 vision projector. Quantization changes numeric
precision and the GGUF representation; the UI labels the source model size, not a new
trained tensor count. V12 is a separate adapter trained from scratch on this foundation.
The website only exposes text generation from it; it does not gain device-control or
automatic vision action authority. Supported tool workflows remain separately reviewed.

On installation and loading, SHA-256 is checked against exact pinned assets. The
local runtime uses [wllama 4.1.0](https://github.com/ngxson/wllama) (MIT) and
[hash-wasm 4.13.0](https://github.com/Daninet/hash-wasm) (MIT), downloaded only after
explicit installation and verified before import. The original model and projector are
stored in origin-private File System storage. No prompts are sent to their download
providers. Explicit slang definitions use the existing local dictionary, not a second model. Optional public lookup remains a separate user setting.

### Verified market and fresh public questions

CORE AI checks supported public market questions before invoking either model. Ask `Bitcoin price in INR`, `ETH price now`, `USD to INR`, or `100 USD to INR`. Crypto snapshots are provided by [CoinGecko](https://www.coingecko.com/en/api) for non-commercial use: the provider timestamp must be within five minutes. Currency conversions use [Frankfurter](https://frankfurter.dev/) dated reference rates (not exchange tick prices); an observation older than seven days is rejected. Results show the observation date/time, not a generated estimate. The browser only sends the requested public asset ID or currency pair, never account data or a conversion amount. Keyless endpoints can throttle; failures do not invent prices. Public-news matching continues to use GDELT and labels its index times rather than claiming publication times. CORE Live checks market and fresh news questions before local inference when online lookup for that session is enabled. Screen-derived or private input stays local.

US/Indian stock prices are not yet available through a licensed provider. Stock requests say the provider is unavailable, not a fake price. Real-time stock feeds may require a licensed paid service for public display; this release uses no account credentials, subscriptions, proxy, trading, or training on live market values.

If GDELT has no matching headline, CORE can show dated, topic-matched excerpts from [Wikipedia current events](https://en.wikipedia.org/wiki/Portal:Current_events) (Wikipedia contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)). It checks the current and previous UTC day. “Today” also has to match the local calendar day. These are event dates. NASA questions can fall back to [NASA’s own feed](https://www.nasa.gov/feed/) and show publication times from the past 48 hours. These backup requests use fixed URLs. The browser matches the topic locally and displays only plain text and source links. Switching off online sources disables both.

### Edit profile
Open the profile menu at the bottom of the sidebar and choose your displayed profile name. Set a display name, upload or remove a local profile photo, edit your profile contact email, and choose Light, Dim, Dark, Lights out or System plus an accent colour with immediate preview. These details are saved in the same encrypted device vault (or temporary guest memory), not Firebase or cloud storage. They follow encrypted backups, not automatic device sync. Profile email is distinct from the sign-in identity. For verified email/password accounts, the sign-in email section sends a Firebase verification link after fresh password authentication and matching the active vault's UID. The sign-in address only changes after verification, and the UID and local vault stay the same. Google sign-in remains managed by Google; existing remembered profiles may need to sign out and in once to populate the sign-in email section.
