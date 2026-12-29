# CORE Live native floating Windows overlay

The idle Tk window is translucent on supported desktops and fades toward full contrast on hover. F8 toggles an opaque background. Active capture and permission dialogs use full opacity. These controls apply to the native source build. The web panel has its own backdrop blur and can only show the page beneath it.

No browser extension, hosted bridge, additional network listener, paid API or
auto-start. A native compact window stays above normal browser tabs and
ordinary applications, subject to Windows protected/secure/exclusive display
rules. It cannot overlay the secure desktop, logon UI or every full-screen
exclusive application. This is a Windows laptop milestone, not a phone or
hosted cross-origin overlay.

## Voice answers and the microphone bar

Say “What time is it in Tokyo?”, “What is 18 percent of 250?” or “Explain evaporation”. Arithmetic and common clock requests use the device directly. General questions go to the installed local Qwen model without a screenshot, even in a microphone-only session. “Repeat that” repeats the last text answer. **Details** shows a longer reply. The local model uses up to six recent text turns. Visual questions can reference up to four earlier screen summaries separately. Long turns consume more of the context budget. Say **Clear Live memory** to clear this conversation and the last view. Stop also clears both histories. It has no web search and cannot run model-generated actions.

With the microphone on, say **Wait** to cancel an answer while the local model is thinking. Say **Actually, what is sixteen plus twenty-nine?** to replace a pending answer with a text question. This correction route cannot click, launch a program or capture another frame. Say **Stop** to end the session.

**Local model CPU** applies when starting a session. **Auto** uses the runtime default. **Light** allocates one or two threads. **Performance** permits up to twelve available logical processors. These settings apply to local prompt processing and generation. Speed depends on the machine. Pointer timing and Follow sampling are independent.

The main microphone bar stays on top while you change ordinary Windows applications. No second view or special voice command is needed. Stop, minimizing or closing the bar, locking the computer and the five-minute deadline end access.

After allowing screen and microphone, say “Follow my screen” to begin watching the selected display directly. Use **Follow** to choose a custom prompt or pace. Say “Pause” to leave this read-only mode before giving new app commands.

## Click in the active Windows application

1. In the Windows companion, choose **Start Live**. Check **Voice clicks in the active window on the selected display**. Choose the intended display and **Allow selected screen + mic**. This separate opt-in resets at Stop.
2. Focus a trusted ordinary window on that display. Say **Click Details**, **Tap Next page**, **Press Back** or **Click Zoom in**. This works for a single final spoken command and requires the Windows UI Automation components from the native setup. The window must expose a unique accessible button with the requested supported name and the Invoke pattern.
3. The Windows pointer moves toward the target. The companion checks focus, identity, enabled state, bounds, coverage and user input again before invoking the button. Move the pointer or press a key to interrupt. A dispatched click is reported separately from a verified task outcome. No coordinates from an AI model are used.
4. If a website does not expose a supported Windows button, use [Browser Control](../../core-live-extension/README.md) for a selected tab in the web version. When native foreground clicks are allowed, a failed match cannot fall through and click a different page in the dedicated browser.

You can also ask **Which button makes the text bigger?** The local model receives the question and the names of eligible, visible navigation buttons. It can suggest one or abstain. The suggestion itself sends no click. If you agree, say **Click that** within 15 seconds. Any other question discards the suggestion. The app checks the original button, process, bounds, foreground window and input again before invoking it. A suggestion can be wrong, so check its name first.

The read-only Follow mode accepts visual questions. Pause it before issuing a foreground click. Reviewed chains and typed commands retain their own adapters. Browser and OS applications can give misleading names to their controls. Keep sensitive forms and private windows out of scope.

## Follow a changing display

In **Start Live**, select **Screen + typing only** for silent visual guidance or allow the screen and mic together. The two options without display access support typed or spoken app and dedicated browser commands. Each device session has a five-minute deadline. Say **Follow my screen** or press **Follow**. Check the display and microphone choices, then select **Allow Follow**. Use **Edit question** to type if desired. Spoken visual follow-ups stay in read-only Follow. Other phrases pause for review and cannot launch a program. Press Pause to change the question or stop reading. Stop clears the prior visual exchange.

Fast, Balanced and Quiet set minimum scan delays of 0.75, 1.6 and 3.5 seconds. Reply limits are 128, 220 and 280 tokens. Processing adds time. Follow skips unchanged views and drops stale answers when the sampled display changes during inference. It processes one request at a time. It may miss small changes. A hidden or locked display ends the session.

The native panel checks for **Ctrl+Shift+F12** and two separate **Escape** presses within 0.8 seconds while a session is active. If a shortcut is missed, press the visible **Stop** button. In the dedicated browser try **Move cursor to Explore**, **Select Blue from Theme**, **Type Hello into Scratch Notes**, **Change Scratch Notes to Welcome** and **Wait for Draft ready**. Use exact accessible labels. A correction requires the same page, original element and unchanged text. A dispatched click needs a separate expected result check before a plan can continue.

## Mark the desktop

With screen permission, choose **Type → Mark screen · take one still**, or say “Annotate screen”. No model is needed. **Details** on a visual reply also opens this editor. Opening the editor pauses Follow and mutes the microphone. Select Arrow, Box, Circle or Pen and drag on the image. For a note, type the label, choose Note, pick ink and fill colours and place it on the image. You can undo or clear marks. **Show on display · 5 s** closes the editor and projects your annotations on the selected display. They are temporary and never click the controls. Positions are based on the last still and may be out of date. Stop clears the image and marks.

## Prepare a task in Core Code

Try **Open Projects**, **Open Core Code**, **Build a shop**, **Learn Apex**, **Edit a photo**, or **Edit my video in 4K and mute the audio**. Read the prompt and approve the fixed example only if it fits. The companion opens the public CORE AI site in a separate temporary browser, selects guest mode and runs the approved steps directly. It uses a fixed template and keeps the original transcript out of the URL. The editor stays closed. Live checks the completed steps before reporting success. When the shop finishes, try **Wait, change the background to dark blue and make the logo smaller** in the native panel. Keep the same guest tab selected. New prompts cannot replace an unfinished plan or an edited draft.

The dedicated browser closes at Stop or timeout and has downloads disabled. Use the regular [CORE AI web app](https://thakur543.github.io/CORE-AI-WEB/) for files or longer work. The web microphone and screen remain off unless you enable them separately.

## Guided tasks and screen hints

Use the latest source on Windows. With the panel focused, Ctrl+Shift+Space opens Type during an idle session. Escape in the panel, plan, details or task box ends the session. The visible Stop button still works. The shortcut only applies while this app has focus.

- Try **Open Notepad then write Pack the blue samples**. Review each step before running it. The write adapter requires a newly identified, supported blank Notepad window opened by this session. A launch request by itself cannot verify an app. If the new target cannot be identified, the chain stops.
- Try **Open Wikipedia then scroll down**. This uses a temporary, separate browser. Review **Scroll up**, **Scroll down**, **Scroll to top**, **Scroll to bottom** or **Highlight [exact button or link label]** when prompted. The browser checks the selected page again after approval. The highlight fades without a click. A scroll must move in the requested direction.
- Try “neeche jao”, “ऊपर जाओ” or “పైకి వెళ్ళు” for the supported navigation vocabulary. Scroll on a loaded page with more content in that direction. Recognition depends on the installed speech engine.
- Use two to six short steps separated by “then”, “phir”, “फिर”, “తర్వాత” or an arrow. Edit the next step or cancel the remaining work. Retry only after checking the result. Finished actions cannot be undone. Keep “then” out of literal text in a chain. Use a single task for ordinary text.
- For a location suggested by the local vision model, open Details and use **Show ring**. The temporary ring marks the last captured position for three seconds. The screen may have changed. The ring never clicks or moves the cursor.
- The separate local web companion can follow a visual question as a shared window changes. See [the preview guide](CORE-LIVE-PREVIEW.md).

## One-time setup and daily use

1. Extract the reviewed complete source ZIP. Existing verified Qwen model
   weights are reused; if missing, run SETUP-CORE-LIVE-QWEN.bat once (internet
   and disk space required, no paid provider). Close the regular local Qwen
   companion before opening this overlay.
2. Run SETUP-CORE-LIVE-NATIVE.bat. It checks Windows Python/Tkinter, optionally
   asks before installing free pywin32 for installed desktop SAPI speech, and
   asks before registering per-user Desktop and Start menu **CORE Live Native**
   shortcuts. No elevation, policy bypass or unsigned binary installer.
3. Click CORE Live Native (or START-CORE-LIVE-NATIVE.bat in the source folder).
   The overlay starts in **Ready**, with screen and microphone off. Click
   Start Live and choose which inputs to allow for this session. The visible countdown is at most **5 minutes**.
4. Speak a task. Only a final completed offline recognition result is accepted;
   interim/repeated callbacks cannot submit twice. For a visual question outside Follow, the overlay captures one
   current frame of the selected full display and asks the pinned local Qwen
   model. If Windows has no supported installed Microsoft desktop recognizer,
   use the Type button. No cloud recognition fallback. Optional installed
   desktop SAPI voice speaks the answer if available; no online voice fallback.
5. The compact answer and status remain visible while you switch ordinary
   tabs/apps. Details shows the exact last captured still and suggested marker.
   The model can give guidance, not click arbitrary windows or execute model-generated commands. The exact user-spoken/typed command Open Notepad prepares a fixed Windows launch, asks a separate default-No native approval and launches only after Yes. No screen frame is needed for that literal action. Stop before approval cancels it, and if a native dialog remains choose No. No arbitrary command/URL or model-generated action. The native browser action adapter is separate
   and requires independent verification/consent before integration.
6. Stop or closing the last controller ends the session, clears the image, invalidates speech and
   kills the locally owned Qwen child. The automatic 5-minute limit ends
   screen/mic access; lock, disconnect, inaccessible/secure input desktop
   changed monitor or loss of the visible controller also end access. Use the native setup uninstall script
   to remove only its shortcuts, not model/source data.

The native app consent dialog selects a monitor explicitly; Windows GDI has
no browser-style OS screen picker. Capture checks the active Windows session
and default accessible input desktop immediately before and after every
single frame. No attempts to bypass protected content, UAC/lock screens or
exclusive software. No continuous screenshot recording; frames and tasks
exist only in RAM and the authenticated local Qwen child, never in chat files
or external services. The Windows adapter does not replace CORE-LM or connect to the hosted UI.

## Verification gate

Actual Windows runner must show the real topmost native window, native consent,
real GDI selected-display capture of a synthetic fixture, exact 300-second
deadline and Stop clearing/cancelling pending work. Lock handling is tested
with a simulated inaccessible desktop signal; no actual user lock or physical
microphone is claimed in CI. Real Qwen checkpoint integration must locate the
synthetic blue Open button from the actual native captured frame. Actual native Notepad launch, decline, late approval after Stop, and native shortcut installation/start/uninstall also must pass. No release if
these gates fail or the normal runner cannot access a safe desktop.

## Installed app launch milestone

Say/type **Open <exact Start menu app name>**. CORE Live looks only at verified current/common Start menu .lnk registrations with ordinary local executable targets in supported installation folders and no arguments/RunAs. It shows the exact app label, executable and shortcut before a separate default-No native approval. If several registrations share a label, choose one explicitly; unknown, stale, protected/security/administrative, shell/script, network, shortcut with arguments and unsupported apps remain manual. No arbitrary path, URL, command line or model-generated launch. Existing reviewed built-in Notepad fallback is separate from dynamic discovery. Microsoft Store packaged apps without a supported ordinary executable shortcut are not covered by this milestone. Opening an app does not grant general access to its contents; unsupported operations remain Qwen visual suggestions. Stop and the same five-minute session invalidate pending launches. App discovery needs the free pywin32 dependency offered by setup.

After a fresh Notepad window is opened and uniquely identified by process/window identity, say **Write <literal text>** or **Cancel Find**. Two separate native approvals select/refocus exactly that newly opened Notepad and review the supported action. Only an empty editor accepts literal text; sensitive inputs, existing content, other windows and unknown actions remain manual. Stop/timeouts revoke the adapter. No generic UIA control or arbitrary app access. This bounded adapter requires pywinauto setup.

## Dedicated browser commands (native preview)

No extension and no remote debugging port. Say **Open browser**, **Open YouTube**,
or **Open https://example.com/**. Review the one-time session prompt and optional
pinned Playwright installation (free, uses already installed Chrome/Edge, no
browser download). CORE Live opens a separate visible temporary browser profile;
your everyday browser cookies, login and tabs are untouched. Stay in that
browser for the controlled session. Say **Open new tab**, **Next tab**,
**Previous tab**, or **Close tab** (review). Say **Click <exact visible
accessible name>** or **Type <literal> into <exact visible field name>**. The
default is to review each selected control and site. The session consent option **Allow direct clicks** lets an exact, unique navigation button such as Details or Show more run directly in the focused dedicated browser. The pointer glides to the target and CORE rechecks it before clicking. For existing Chrome tabs, use the [floating browser bar](CORE-LIVE-GUIDE.md#click-a-visible-button) with the selected-tab extension. Only a safe,
unique visible native browser-accessible control, no hidden, credential, form,
payment, send, delete, CAPTCHA, privileged, ambiguous or sensitive targets.
Unknown labels are manual. Literal typing only into empty fields; no overwrite.
Clicks may vary by website: results distinguish observed change from unverified
dispatch. Direct destinations must have public DNS names and public resolved
addresses when checked; no IP literals, local hosts or non-web schemes.
Qwen can suggest a navigation control. A separate user command and deterministic checks are required to activate it.
Stop or 5-minute expiry closes the temporary dedicated browser, so save work
elsewhere first. Your existing browser and CORE Live overlay remain separate.
The verified updater can carry the added source module in its existing manifest;
no bootstrap changes or fresh ZIP required for installed updater users.
