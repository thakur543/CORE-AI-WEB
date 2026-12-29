# CORE Live guide

Open [CORE AI](https://thakur543.github.io/CORE-AI-WEB/) in a regular browser tab. Enter as a guest or unlock a local account. Choose **Start Live** in the top bar for spoken commands. Press **Ctrl+Shift+Space** to open the controller quietly, with the microphone and screen off.

[Guided examples and full capability checklist](CORE-LIVE-CAPABILITIES.md)

## Start with your voice

1. Tap **Start Live** and grant microphone access. If prompted, choose a local browser speech pack or **Enable English · 47 MB**. The optional English download uses verified speech files and no microphone. Tap Start Live again after setup.
2. Say **Open Projects**, **Calculate 25 plus 37** or **Build a mobile shop**. Wait for Listening before the next command. Try **Change the background to dark blue and make the logo smaller** after building a shop. Only a final command can act. Results appear in the controller or Core Code. The editor stays closed.
3. On desktop, select **Follow screen**, choose a window and approve the 7 MB English reader if prompted. On a phone choose **Screenshot**. Ask **What do you see?**, **Where is Developer Console?** or **What changed on my screen?** Changes require two readings of a shared window. OCR reads text. It can miss or misread controls.
4. On a supported desktop browser, **Start Live** opens the same microphone bar in an always-on-top window. Drag the window by its title area. Use the return icon to dock it, or **Float across apps** to detach it again. Keep the original tab open. If the browser declines the window, use the bar inside CORE. The microphone and shared view remain active only while the controller is visible, for up to five minutes. Go to CORE to run workspace commands. Closing the floating window stops the session.
5. **Mute** interrupts listening or a spoken reply. **Stop** clears Live. A site or generated example already created in Core Code stays in the workspace.

The microphone icon handles one turn or pauses listening. Tap **CORE Live** in the middle to start a hands-free session. Drag the name to reposition the bar. The display icon selects a screen or screenshot. The logo opens options. Tap the keyboard icon only to type or edit a plan. Enable **Confirm each step** under personal rules to review each command. Drafts and interactive tours require confirmation. Live never sends or publishes your work.

## Asking for an answer

Try “What time is it in Tokyo?” followed by “And in Sydney?”, “What is the capital of Canada?” followed by “What about Portugal?”, or “What is 18 percent of 250?”. Answers appear as plain text below the microphone bar. Tap or say “Show more” for longer replies, including source links. Say “Repeat that” for the same answer.

When web sources are enabled in Settings, say “Look up define resilient” to send a public topic. Under **More settings → Public reference**, you can allow eligible questions to be checked online when needed for the current session. This is off by default. Keep private details out of public requests. Live keeps screen text and audio local and suspends voice lookups during screen sharing or while a screenshot is attached.

On Windows, the separate native app can answer from local Qwen with the screen off. The same topmost bar stays visible as you change applications. Closing it or minimizing it ends the session. On Android, the [security-review launcher source](../../native/android-launcher/README.md) includes an optional five-minute foreground screen reader. It remains separate from the phone website and has no general tap service.

## Click a visible button

In CORE say “Tap Plugins”, “Click Runtime settings” or “Recents pe click karo”. The drawer and More menu open automatically where required. A moving pointer shows the target. Selecting another application never gives CORE permission to operate it.

For an existing desktop Chrome tab, enable [CORE Live Browser Control](../../core-live-extension/README.md) once. Refresh CORE after updating the extension, press **Start Live**, then switch to the website in the same window. Select the extension on the website or press **Alt+Shift+L**. Its ON badge marks the selected tab. Say “Click Details”, “Tap the Help link” or “Press Show more”. Use the exact label. Do not enable direct clicks on untrusted pages. A site determines the effect of its controls.

Browser Control 0.3 supports “Point to Details” followed by “Click that”. For duplicate labels, say “Show numbers”, then “Click number two” within 15 seconds. “Clear highlights” removes the labels. You can also say “Scroll down” or “Scroll to the top”.

Unnumbered navigation controls need a single visible match. A moving target, a duplicate label, manual input or a changed page stops the click. Move the mouse, press Escape or use Stop to interrupt. Tab switches, navigation, closing the bar or expiry end the grant. Refresh the grant with the toolbar button. Personal review or blocking rules leave external clicks manual. Use the side panel with the floating bar closed for reviewed text entry.

## Manual plans and drawing

1. Choose **Keyboard → More settings → Try a plan**. Read the three steps and select **Start plan**. Live opens Projects, opens Core Code and calculates 17 plus 8. It checks the active workspace after each move.
2. Choose **Pause** before the next step or start using the workspace yourself. **Edit remaining** puts the unfinished instructions back in the task box. Send the revision to review a new plan. **Cancel** drops remaining work. Completed actions remain in place.
3. Try **Point to New chat** with the sidebar visible. A mint outline appears for five seconds. Try **Draw on this page** for a temporary pen, arrows, boxes or circles. Undo removes the last mark. Done, resize or closing Live discards the drawing.
4. Select **Screen → Choose screenshot** to mark up an image or use a colour sampler. Save PNG is an explicit local download that can contain private details. Check the preview first.

## What works where

| Capability | Browser workspace | Windows local companion | Windows native floating panel |
| --- | --- | --- | --- |
| Questions | On-device CORE-LM, local tools, separate public references | Optional Qwen vision and voice | Optional Qwen and installed Microsoft speech |
| Seeing the screen | Selected image, frozen frame or local English text readings from a shared window | Selected still or changed frames during Follow | One frame per task, or opt into Follow for changed views |
| Acting | CORE workspace pages, visible scrolling, an empty draft, approved website opening | Reviewed Calculator, Notepad and foreground-app operations | Reviewed app launches, new Notepad, dedicated browser with verified actions |
| Pointing | Highlight recognized text or a known control. Draw on the page or preview | Marker on the last analyzed image | Temporary display ring or a dedicated browser control outline |
| Stop | Stop, Escape, no visible controller or account change | Stop, Escape, hidden page or share ended | Stop, Escape in the panel, hidden overlay, lock or five-minute expiry |

A browser tab cannot drive unrelated desktop or phone apps. Phone web mode uses a screenshot. There is no new Android accessibility service, macOS native controller, remote desktop connection or automatic launch. The Windows build requires setup on the PC.

## Screen tracking

On a supported desktop browser, open **Screen** and choose **Share screen**. Select just the relevant window. Capture requests no system audio. Choose **Get English reader** once if needed, then **Watch locally**. The screen picker alone starts only the preview. The optional [Tesseract.js](https://github.com/naptha/tesseract.js) pack uses approximately 7 MB. Only public pack files are fetched. A verified worker processes the shared pixels in this tab. No screen recording is saved. Do not share passwords, private messages or payment details.

The reader compares low-resolution frames, runs one recognition job at a time and displays the last processed image. Under Screen checks, Fast, Balanced and Quiet set a minimum delay of 0.7, 1.6 and 3.5 seconds between scans. Device processing takes extra time. A slow refresh rechecks unchanged views. Small text, animation and low contrast can cause mistakes. The reader can miss changes and private text. Manually check the result. Markup clears on a changed view.

| Try saying or typing | Expected behaviour |
| --- | --- |
| Read my screen | Display the detected text. Review lines before reusing them. |
| What changed? | Compare the two most recent different text readings. |
| Highlight Save | Highlight a unique matching line. Multiple matches need a clearer label. |
| Wait for Draft ready then open Projects | Wait up to 45 seconds for a stable, unique, complete line. Stop for review if the check fails. |
| Explain the error on screen | Look for a recognized diagnostic and suggest a check. Unknown errors require a closer crop or more context. |
| Open Assistant then draft in assistant Review these notes | Ask for approval before filling a blank composer. Live never sends the draft. |
| Open Projects then scroll down | Verify the selected workspace and actual movement. A page too short to scroll stops the plan. |

**Stop watching** ends OCR and returns to screen preview. **Freeze one frame** ends the stream and keeps a still. **Stop** ends the whole session and clears temporary work. Watching has a five-minute limit. A still can be cropped, read, annotated and saved. Screen text and model replies never act as commands. Online reference lookup requires a separate public query.

The change timeline holds the four latest text changes with counts and elapsed time. Try “Describe the screen layout” for the rough positions of recognized labels. **Redact area** paints an opaque box on the exported preview only. Readings and source pixels remain in the session until cleared. Screen sharing expires after five minutes even without OCR.

## Voice, control and memory

**Start Live** enables correction listening for supported multi-step plans. Manual plans have an optional **Listen for corrections during plans** setting. With a supported local speech engine, say “wait, open Core Code” during a plan. A partial correction can pause work. A supported final correction can continue from completed work. Manual plans return to review. **Pause** and **Stop** always work as buttons. The browser never treats screen text, recognition guesses or a model answer as approval.

Select a preferred workspace and try “Open my preferred app”. Action speed and screen checks are independent. Change note colours under personal rules. Saving settings excludes microphone permission, sharing permission and hands-free mode.

Use **Speak** for one turn. Partial text is a preview. In **Start Live**, explicitly named built-in public websites can open directly. A blocked popup, other URL, one-shot website request or confirmation rule requires a tap. Local questions can get an automatic answer. Read aloud uses installed local voices. The microphone restarts between replies, up to five minutes after activation. A command, silence, interruption or microphone error can require a fresh tap. This is turn-taking speech. During playback use the mic button to interrupt, or press Stop. Saying “stop” works only while the microphone is listening.

- The locale picker includes English (India and US), Hindi, Telugu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam, Spanish, French, German, Portuguese, Italian, Japanese, Chinese, Korean and Arabic. Recognition and playback depend on installed device support. Deeper intent handling still varies by language. English has the broadest coverage. Compatible phone browsers can optionally install the 47 MB [Vosk](https://alphacephei.com/vosk/) English pack.
- **Ctrl+Shift+Space** works in this page. It opens the panel, pauses a running plan or interrupts active voice or an answer. In **More settings → Speed, shortcuts & personal rules** select Ctrl+Shift+L or Off. Browser and OS shortcuts may take precedence. Moving the mouse across the workspace, clicking or starting to type there pauses a running plan. Resume explicitly after checking.
- Combine up to eight supported steps with “then” or an arrow. Plans accept workspace navigation, a draft, scroll, local questions and the screen checks above. Use **Confirm each step** for manual advancement. Unknown instructions are never run as code. Try “Always confirm”, “Keep it short” and “Never open Plugins” as separate lines. These are local guide preferences. They do not restrict manual actions in CORE AI or Windows.
- **Recap this session** lists up to eight recent questions. Live keeps up to 16 exchanges in memory. The guest session stores no personal guide settings. An unlocked local account can opt into saving the speed, shortcut, reply length, focus, review rules and voice language. **Reset Live memory** clears the session and saved Live preferences. It leaves the main chat history and installed language packs alone.
- The web UI uses the current CORE-LM checkpoint. This release adds tools and checks around the model. It does not train a new general model or guarantee correct answers. Review actions before approving them.

## Desktop setup and cost

The browser path requires no paid key, subscription or remote AI server. Optional downloads use bandwidth and local disk. The desktop model uses local CPU or GPU and can take over a minute per reply.

- [Native Windows setup and examples](CORE-LIVE-NATIVE-OVERLAY.md) covers the always-on-top panel, approved task steps and dedicated browser. Chrome or Edge and a separately approved free Playwright dependency are needed for its browser commands.
- [Windows screen guidance](CORE-LIVE-PREVIEW.md) covers the separate loopback preview and Follow screen changes. It reuses the verified local Qwen installation if available. A first setup can require around 3.43 GB of model files. Run one Windows companion at a time.
- [Optional launch-time updates](CORE-LIVE-NATIVE-AUTOUPDATE.md) explains what the native shortcut installs and how it verifies releases. A hosted page cannot install or update Windows software on its own.

## Verification

Use the existing installable shell, workspace, browser navigation, native overlay, local preview and speech tests. Run `python tests/live-guide-ui.py` for plan and microphone checks with Playwright Chromium. Set `OCR_PACKS` to the same extracted, pinned packages used by `tests/reader-ui.py` to include actual changing-frame recognition. Run `python tests/native-live-guide.py` for the dedicated browser tests with a synthetic offline page. Windows-only checks exercise a synthetic display, the actual desktop overlay, installed browser and local vision runtime. A physical microphone and the user's device still require their own permissions.
