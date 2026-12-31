# CORE Live capabilities and voice controls

**31 December 2026** · [Open CORE AI](https://thakur543.github.io/CORE-AI-WEB/) · [Browser Control](../../core-live-extension/README.md) · [Windows companion](CORE-LIVE-NATIVE-OVERLAY.md) · [Android review status](../../native/android-launcher/README.md)

## Start here

Use **Start Live** in the CORE AI header. Allow the microphone if prompted. Wait for **Listening**, speak, then pause. If recognition is unavailable, check on-device language support or enable the optional offline English pack. The keyboard shortcut **Ctrl+Shift+Space** opens quietly for users who want to type. Screen sharing and control have separate permissions.

| Where | Try | What to expect |
| --- | --- | --- |
| Inside CORE AI, phone or desktop | “Tap Plugins”, “Click the button that says Runtime settings”, “Recents pe click karo” | Live reveals the drawer or More menu when needed, points to a supported control and verifies the destination. |
| Another desktop Chrome or Edge tab | After enabling Browser Control 0.6, keep Live floating. Switch to the target tab in the same window and press **Alt+Shift+L**. Say “Show numbers”, then “Click number two”. | Only supported controls receive labels. Numbers expire after 15 seconds. Switching tabs or navigating revokes access. |
| The selected website | “Point to Details”, then “Click that”, “Scroll down”, or “Clear highlights” | A highlighted control must remain unchanged. Pointing alone never clicks. |
| Windows companion | At Start Live choose **Voice clicks in the active window** and **Allow selected screen + mic**. Focus the window. Say “Click Details” or “Click Next page”. | The system pointer moves to one supported, exposed navigation button on the selected display. User input interrupts. No fallback to an unrelated window. |
| CORE’s separate Windows browser | Say “Open browser”, then name a site and a visible control. | An isolated browser uses its own permissions. Its reviewed text entry and other commands stay separate from your everyday browser. |
| Android | In the web app, say “Click Projects”. For other applications, the standard launcher has no tap permission. | The separate unsigned Android review target adds a per-app navigation grant. It is not an installation release. |

**If nothing happens**, check the final text the microphone heard, the active tab, and whether **Confirm each step** is on. A shared screenshot gives no click authority. Say a visible label, move the bar if it covers the target, and wait for the result before repeating a request. A click event alone cannot prove that the website completed an operation. Use **Stop** to end a session.

## Voice requests that depend on what is visible

| Request | Requirement and result |
| --- | --- |
| “Which button makes small text bigger?” then “Click that” | Windows with active-window voice clicks and local Qwen. Review the suggestion before confirming within 15 seconds. A moved, hidden or replaced button fails validation. |
| “Show me the Yearly tab in the Chart options panel” | Browser Control 0.5. CORE can open the named disclosure before selecting a linked tab within it. A same-named tab elsewhere cannot satisfy this request. |
| “Where do I turn on dark mode?” then “Turn it on” | Browser Control 0.6. A question highlights one visible display switch on the selected site. A separate final voice instruction within 15 seconds can change it. CORE checks the same switch and skips clicks when it already reports the requested state. |
| “Expand Chart options then select the Yearly tab then verify Yearly is selected” | Browser Control 0.4 on the selected tab. Supported disclosures and linked tabs use their actual state. Each next target must be visible when needed. Unverified results stop the sequence. While listening, say “Actually, collapse Chart options instead” to replace the unfinished steps on this tab. |
| “What is the total of North and South on screen?” | Local text reading on web or Android review source. For example, two clear rows reading “North 48” and “South 27” give 75. Labels must be unique with one number per line and compatible units. Read the source before relying on OCR. |
| “How much did North change?” | A second stable reading of “North 62” reports an increase of 14. Use **Follow screen**. A screenshot alone has no timeline. |
| “What’s directly below Today?” | Web text reader, including mobile screenshots. Uses the nearest unambiguous aligned text box. This is read-only. |
| “Actually, what is 16 plus 29?” | With the Windows mic on while the local model is thinking, the old answer is discarded. An action request in this correction channel cannot operate your PC. |

## Local calculations

Try “A class starts at 23:45 and lasts 50 minutes. When does it end?” Then ask “What if it starts at 18:15 instead?” CORE uses a 24-hour clock or an explicit AM or PM. It assumes one fixed time zone. A time calculation cannot set an alarm or change a calendar.

For two different groups, try “I have 8 red pens and 5 blue pens. Add 3 blue pens and remove 2 red pens. How many in total?” Use digits for counts. Say “Now add 2 red pens” for a follow-up, or “Why?” for the arithmetic. This uses local calculation in the browser, separate from model evaluation.

## Talking through a changing screen

With **Follow screen** already running, **Balanced** can start rereading the shared view during a partial screen question. **Fast** checks for changed pixels as new video frames arrive and can consume more CPU. **Quiet** retains timed scanning. Browsers without video frame callbacks keep the timed fallback. One local OCR job runs at a time. Interim speech cannot start capture, click, open a page, or produce a spoken answer.

### Local reader speed and selected errors

The **Get English reader** download is about 7 MB. New installations use the accelerated version on browsers with WebAssembly SIMD support. Other browsers use the standard reader. If you already installed the standard reader, you can continue using it offline. On supported devices, open the screen preview or a screenshot and choose **Get faster reader · 4 MB** to add the accelerated version. For a shared window, do this before selecting **Watch locally**. The upgrade keeps your original files. **Remove reader** on a screenshot or frozen frame removes both versions. No screen pixels are sent with a download.

If several supported errors are visible, CORE asks you to select one. On a moving screen, choose **Freeze one frame** first. Choose the relevant line, review it, then select **Use in this task**. Ask **How do I fix this error?** and then **Why?** or **Next step**. Select a different line and use it to change the subject. **Remove text** clears that choice. CORE offers diagnostic guidance without executing anything in the selected text.

For small numeric rows, Live checks the same pixels at two larger sizes locally. It can check up to 12 small rows per frame. Both readings must agree on the value, label, sign and units at sufficient confidence. The original reading must agree on the layout of digits, punctuation, sign and units. A disagreement or an unreadable row can trigger a request to zoom in and clear the comparison history. Enlarge the source window or crop closer and ask again. Extra checks can slow reading. Both passes use the same OCR engine, so visually check important numbers.

In a web session, share a non-sensitive window and choose **Follow screen**. Use two named rows such as “Orchid 34 kg” and “Cedar 28 kg”. Ask “Compare Orchid and Cedar”, then “Which one is lower?”, “What is their average?” or “Which one changed more?”. Each answer checks the current rows. A changed pair of numbers can change the answer. Missing, unclear, duplicated or incompatible rows require a new comparison. The pair expires after 45 seconds without a matching follow-up. The shortcuts “kaunsa kam hai”, “कौन सा कम है” and “ఏది తక్కువ” also work when the device recognizes them. The local text reader still expects English labels.

For a trend, let at least three different readings settle and ask “Show the trend for Orchid”. The web reader uses up to six recent numeric table snapshots. The arrow sequence covers observed values in order. It cannot see changes between samples. Stop or change the source to discard the history. A still image has no trend.

During a slow hands-free reply, say “Actually, what is 47 plus 28?” to replace the pending answer, “Pause” to cancel, or “Stop” to end Live. This requires local browser recognition and correction listening. A partial correction can cancel work. Only a final question can produce a replacement answer. Give a separate command for any action. Correction listening ends before speech playback.

## Four tasks to try

1. Tap **Start Live** and say **Build a shop**. The result opens in Core Code. The builder runs its own source, layout and interaction checks at 360 and 1280 px. Inspect both previews. A shop with a catalogue offers HTML and a local store server. Download the server only if you want a standalone demo. Run `node store.cjs` and open the loopback address it prints. The server offers a snapshot of the site, a product list and a quote calculator. The in-page cart works locally. Real orders, checkout, hosting and publication remain separate.
2. **Change the background to dark blue and make the logo smaller** revises the most recent site made through Live in this session. The original version remains in Core Code. Use **Edit remaining** to amend a partially finished plan. For approval before each step, enable Always confirm.
3. **Learn Apex** prepares a class, a test and navigation help. Use **Highlight Developer Console** on a clear screenshot or shared view with the text reader running. Review the example and compile it in a Salesforce sandbox. Live cannot attest to org-specific results or deploy to Salesforce.
4. **Edit a photo** or say **Edit my video in 4K and mute the audio**. In Core Code choose a local file and check the crop. Background removal uses the top-left colour as a key across the entire frame. Similar colours inside the subject can disappear. Use a plain backdrop, adjust tolerance and inspect the result. Choose **Prepare PNG** or **Render WebM**, then download before stopping Live. The 3840 × 2160 option can crop or scale the original and requires sufficient device memory and encoder support.

## Comparison with Skydive

The numbered rows expand the requested comparison into individual behaviors. OpenAI describes a desktop product for Mac and Windows. The numbering comes from the requested checklist. The sources are [Using Skydive](https://help.openai.com/en/articles/20001745-using-skydive-on-mac-and-windows), [ChatGPT Learn](https://learn.chatgpt.com/docs/features/skydive) and [Meet Skydive](https://openai.com/index/meet-skydive/). No model, response-time or reliability equivalence is implied.

**Available** means a working path in the named CORE surface. **Limited** identifies a narrower implementation. **Gap** means CORE has no equivalent. **Review** describes source under evaluation, unavailable in the standard app.

### Screen understanding

| # | Behavior | CORE Live coverage |
| --- | --- | --- |
| 1 | Observe the screen during a session | Limited — user-shared window and local text tracking on supported browsers. Windows Follow samples the selected display. |
| 2 | Interpret an app visually | Limited — optional local Windows vision can describe a frame. Browser reading is mainly text and layout. |
| 3 | Identify controls | Limited — CORE navigation, qualified web controls and Windows UI Automation buttons. No clicks from guessed pixel positions. |
| 4 | Read screen text | Available — opt-in English OCR and selected screenshots. Small or protected text may be missing. |
| 5 | Detect visual changes | Available — sampled changes, with stale readings discarded. |
| 6 | Use the current screen as context | Limited — recent Windows visual summaries, aligned OCR text, named values and comparisons on a shared view. Screen data cannot authorize actions. |
| 7 | Track changes over time | Limited — adjacent readings, recent numeric trends on web and wait conditions. No full video timeline. |

### Voice and conversation

| # | Behavior | CORE Live coverage |
| --- | --- | --- |
| 8 | Conversational requests | Limited — local dialogue, questions, supported tools and explicit command vocabulary. |
| 9 | Process live speech | Limited — on-device speech turns or optional offline English. Device and language support varies. |
| 10 | Begin work during speech | Limited — provisional text, local screen reads and plan previews. Clicks require a final user command. |
| 11 | Interrupt by voice | Limited — replace slow web answers and pause supported web plans or selected-tab sequences. Windows supports cancelling a pending answer and replacing it with a text question. Stop remains available outside recognition. |
| 12 | Continue with follow-ups | Available — recent session context and supported plan revisions. |
| 13 | Switch between speech and text | Available — keyboard and microphone controls in the same Live session. |
| 14 | Mute and unmute | Available — microphone controls and listening indicator. |
| 15 | Work hands-free | Limited — bounded sessions and explicit grants. Some operations still require review. |

### Computer control

| # | Behavior | CORE Live coverage |
| --- | --- | --- |
| 16 | Move a pointer | Available — animated page arrow, dedicated browser cursor and opted-in Windows system pointer. |
| 17 | Click controls | Limited — exact named targets, numbered eligible website controls and scoped Windows navigation. Review only for Android cross-app clicks. |
| 18 | Type text | Limited — reviewed input into supported fields, drafts and bounded Notepad operations. |
| 19 | Scroll | Available — CORE, selected tab and dedicated Windows browser. |
| 20 | Navigate applications | Limited — verified launchers and selected foreground controls. |
| 21 | Coordinate multiple apps | Limited — reviewed Windows chains and narrow adapters. No general desktop agent. |
| 22 | Navigate websites | Limited — public URLs, checked links, permitted tabs. |
| 23 | Edit visible content | Limited — drafts, supported fields, CORE previews and selected text corrections. |
| 24 | Run multi-step requests | Limited — up to eight compiled CORE steps, four selected-tab state checks or changes, or six supported Windows steps. |
| 25 | Change app settings | Limited — can open supported settings panels. Browser Control 0.6 can guide a change to nine display options on compatible sites. Security and arbitrary changes remain manual. |
| 26 | Continue after a correction | Limited — revise supported plans and preserve completed steps. |
| 27 | Change action speed | Available — web plan pacing and arrow animation, plus Windows pointer timing. |

### Interface and visual instruction

| # | Behavior | CORE Live coverage |
| --- | --- | --- |
| 28 | Floating assistant | Available — compact web bar, desktop picture-in-picture where supported and native Windows overlay. |
| 29 | Move the interface | Available — drag the bar or move the floating window. |
| 30 | Display replies | Available — plain text under the microphone and expandable answers. |
| 31 | Draw over an app | Limited — page drawing, captured-frame markup and temporary desktop marks. |
| 32 | Highlight a control | Available — selected tab, CORE guides and supported Windows browser controls. |
| 33 | Circle an item | Available — frame annotation and temporary marks. |
| 34 | Point to a target | Available — local guide, transient website marker and desktop cue. |
| 35 | Add notes | Available — text notes on supported canvases. |
| 36 | Change annotation colors | Available — note foreground and background choices. |
| 37 | Remove annotations | Available — undo, clear and expiring page highlights. |
| 38 | Minimize and reopen | Limited — collapse, dock or reopen. Hiding the native overlay ends its session. |
| 39 | Keyboard shortcuts | Limited — configurable in-page launch shortcut and Windows emergency keys. No universal Mac launcher. |

### Planning, tutoring and preferences

| # | Behavior | CORE Live coverage |
| --- | --- | --- |
| 40 | Understand natural-language tasks | Limited — supported intents, workflow templates, local model answers and Windows navigation suggestions based on the goal and available controls. |
| 41 | Decide using app context | Limited — active workspace and validated control state. |
| 42 | Plan multiple steps | Limited — explicit supported plans and previews. No arbitrary visual planning loop. |
| 43 | Teach software interactively | Limited — CORE tours, screen text assistance, Apex guidance and optional Windows vision. |
| 44 | Change instructions during work | Limited — supported pause and revise paths. |
| 45 | Set custom instructions | Limited — supported rules such as “Always confirm” and “Never open Plugins”. |
| 46 | Prefer an app | Limited — workspace preferences, separate from the operating system defaults. |
| 47 | Clear memory | Available — Reset Live memory clears Live preferences and session state. Other chats have separate controls. |
| 48 | Manage keyboard focus | Limited — focus handling in CORE and foreground checks. No free switching of desktop keyboard destinations. |
| 49 | Select model processing speed | Limited — Windows local inference has independent Auto, Light and Performance CPU budgets. There is no latency guarantee or change of model. |
| 50 | Work alongside the user | Limited — visible results, takeover and step review. No unrestricted simultaneous input. |

### Permissions, review and stopping

| # | Behavior | CORE Live coverage |
| --- | --- | --- |
| 51 | Authorize screen access | Available — choose a capture surface or display. Android capture has separate OS consent. |
| 52 | Authorize microphone use | Available — independent microphone permission and typed input. |
| 53 | Authorize control | Available — a selected browser tab or an explicit Windows session option. Android control requires separate review. |
| 54 | Monitor risk during work | Limited — state, focus, expiry, identity and sensitive-action checks. No equivalent general safety model. |
| 55 | Block unsafe actions | Limited — narrow commands and exclusions. Website behavior can still be unexpected. |
| 56 | Review sensitive steps | Limited — some actions require explicit review. Others are declined and left to the user. |
| 57 | Take over with the mouse | Available — moving the pointer during an active click interrupts supported automation. |
| 58 | Take over with the keyboard | Available — key input pauses supported plans or interrupts pointing. |
| 59 | Emergency stop | Available — visible Stop, plus Ctrl+Shift+F12 on the Windows companion. |
| 60 | Double Escape | Available — two presses within 0.8 seconds in Windows native. Escape closes the in-page bar. |
| 61 | Monitor usage | Limited — five-minute session timer and near-expiry reminders. No OpenAI plan or credit accounting. |
| 62 | Pause and resume | Limited — resumable supported plans. An interrupted or unverified click is never automatically retried. |

## Testing boundaries

The web parser suite crosses 15 phrasings with six labels. This measures label extraction, separate from recognizing audio and finding a target in a real app. The browser tests inject final and partial transcripts into real application code on desktop and phone-sized layouts. Recorded audio separately exercises the offline English recognizer. Chrome tests use a real selected-tab permission and a local test page. Windows tests use actual native controls with simulated speech input. The ordinary Android app and unsigned navigation review target have separate test scopes. These checks alone cannot demonstrate physical microphone accuracy, store approval, every website, or a particular phone’s background behavior.

## Measuring progress

[OpenAI’s published comparison](https://openai.com/index/meet-skydive/) measures completion and time on [OSWorld 2.1](https://osworld-v2.xlang.ai/). CORE has no equivalent score. The checks below exercise narrower tasks on synthetic screens. A pass measures that specific behavior. It does not measure general desktop intelligence or speed against another product.

- **Navigation reasoning** checks the real local Windows model against shuffled labels and an impossible request. A separate Windows fixture checks button identity, explicit confirmation, duplicate voice events and input takeover.
- **Screen reasoning** uses generated amounts and units, privacy cases, neighboring labels, and two changing video frames through Tesseract. Android unit tests use redacted text. The emulator checks session and capture behavior separately.
- **Selected-tab navigation** checks the final state of a linked panel and tab, an already-open section, a delayed update, an unrelated mutation, an unsafe instruction, a spoken interruption and retries initiated by the user.

## Release checks

- Run `python tests/live-workflows-ui.py` with Playwright Chromium and Node for the shop server, corrections, Apex source, 4K image, permissions and voice fixtures. Set `CORE_LIVE_TEST_VIDEO=1` to record and decode a short 4K WebM too.
- Run `python tests/live-guide-ui.py` with the pinned reader assets in `OCR_PACKS` for changing video, layout, timeline, markup, label matching, stale-view checks, reader upgrades, offline reuse, multiple errors, and the selected-line follow-up.
- Run `python tests/native-live-follow.py` and `python tests/native-live-guide.py` for change detection, cancellation, review, correction and browser behaviour. Windows integration checks use a synthetic desktop, installed browser, a real Notepad instance and the optional local vision runtime. Speech fixtures do not establish microphone quality on a personal device.
- Android source is for security review. Keep Play Protect enabled. An emulator result or a signed test package is not distribution approval. There is no unrestricted Android app control or native macOS companion in this release.
