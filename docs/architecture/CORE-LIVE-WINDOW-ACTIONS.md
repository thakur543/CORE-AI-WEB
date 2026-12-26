# CORE Live selected-window actions

**Start without GitHub each day:** after one-time source/model setup, [register the CORE Live desktop and Start menu shortcuts](CORE-LIVE-LAUNCHER.md).

This opt-in Windows developer preview leaves public CORE AI and its browser model unchanged.
This milestone intentionally does **not** offer arbitrary clicks, typing or unattended agents.

## Start (source checkout)
Use the reviewed GitHub source, not an unsigned installer. If a download is blocked, do not bypass the security warning.
1. Install Windows Python 3.11+ and use Chrome/Edge. Run the normal
   `SETUP-CORE-LIVE-QWEN.bat` if the optional Qwen model has not been installed.
2. Run `SETUP-CORE-LIVE-WINDOW-ACTIONS.bat` to opt into the pinned
   pywinauto UI Automation dependency from PyPI. No admin permission or subscriptions needed.
3. Run `START-CORE-LIVE-WINDOW-ACTIONS.bat`. It starts the existing loopback
   CORE Live companion, with an additional **Open selected-window actions** link.
4. Open installed Calculator in standard mode or a fresh, empty Notepad note.
   In the local window action page click **Arm selected window**, approve the
   Windows dialog, then focus your target within five seconds. Return to the
   browser. Unsupported app versions/control patterns are refused.
5. Calculator: type "Press the digit 2" and choose **Ask Qwen for next step**
   or choose the exact control from the dropdown. Review the single proposed
   action. Confirm, approve the native prompt, focus the exact selected window
   again within five seconds. Observe the new display before the next step.
   For a multi-step expression use the same task and request one next step each
   time; inspect the display and completed button labels, then explicitly approve
   each step. For reliable simple arithmetic, use **Plan simple arithmetic steps** (e.g. 2 + 3), confirm Clear, 2, +, 3, = in sequence and press **Prepare next arithmetic step** after each confirmation. Manual display changes invalidate the queued plan. The model can make errors and does not execute by itself.
6. Notepad: choose the empty editor, enter exact harmless literal text, prepare
   and confirm. Only a fresh empty editor is supported; no existing text is
   replaced, no file saved. The text is verified and the session ends.
7. Notepad also supports the **Cancel** button on its explicitly selected Find dialog, including the verified embedded/owned Find control. Open Find yourself, arm its dialog or the containing Notepad window, prepare Cancel, approve and refocus it; closure is verified. Other dialog actions are refused.
8. Stop/disarm clears the UI, cancels waiting/model processing and prevents
   further commands. An action already completed cannot be undone.

## Safety and privacy
The native path uses UI Automation InvokePattern/ValuePattern or a constrained
classic Win32 Edit control in a verified Notepad process. No raw desktop
coordinate inference, mouse movement, clipboard, arbitrary keyboard shortcuts,
shell, URLs, background monitoring, credential fields, file saves, external
communications or non-allowlisted apps. Controls are scoped to installed app
processes and the chosen top-level HWND; process ID, window geometry, UIA
runtime ID/control bounds and numeric Calculator display are rechecked
before invocation. A native Yes prompt is required per action. Foreground
must be the exact selected window at execution. Stop or switching away before
the action is checked cancels it. The UIA view is a fresh bounded control
inventory, not a continuous visual screen stream. Existing CORE Live remains
available for visual guidance; this action page never maps browser pixels
to desktop click locations.

Only known Calculator digit/arithmetic/clear/equal controls, empty Notepad
editor controls and the classic Notepad Find Cancel button are permitted. Text is literal, max 500 chars, sensitive terms
rejected. Notepad ValuePattern availability depends on Windows version; if
not exposed, the action is unavailable. Session max 24 actions, 10 minutes,
single-use proposal max 90 seconds, no automatic execution.

Local Qwen receives the user task and only allowlisted Calculator control IDs,
numeric display and previous button labels. No screenshots or note content
are sent to Qwen by this action path. No cloud model or network API.
A local session uses authenticated same-origin loopback requests and cannot
be accessed from the hosted app or phone.

## Tests and limits
Unit tests use a simulated native backend for stale state, confirmation,
cancellation, replay and text boundaries. Windows runner test attempts real
fresh Notepad through the actual browser entry and native dialog approvals
(simulated CI user clicks, not disabling production gates). The same Windows test attempts the real Find Cancel button when the classic dialog exists, and reports a skip rather than claiming success otherwise. An additional Calculator test attempts the installed Calculator and likewise reports a skip if unavailable. The Qwen test uses
actual pinned model inference with synthetic Calculator state. Physical laptop
desktop, microphone and device-specific Calculator/Notepad versions must still
be tested separately. No claim of unlimited Skydive parity.

## Verified milestone (24 Dec 2026)
- [Real Windows runner: literal write and real Find Cancel button invocation](https://github.com/thakur543/CORE-AI-WEB/actions/runs/51543723473/job/159298620609): actual installed Notepad, local browser entry, native user approvals driven by CI test, verified literal text and Find dialog closure.
- [13 contract checks](https://github.com/thakur543/CORE-AI-WEB/actions/runs/51543723473/job/159298620902): action replay, stale window/display, focus switch, refusal, stop, exact text, five-step arithmetic sequence.
- [Real Qwen control selection](https://github.com/thakur543/CORE-AI-WEB/actions/runs/51543723473/job/159298620972): correctly selected num2Button from synthetic allowed control inventory. Real installed Calculator action test explicitly skipped because the Windows runner had no supported Calculator UIA controls. **Real Calculator clicks and complete native arithmetic sequence are not verified.**
- User device: physical Windows laptop permission and interaction tests still required. Not available for mobile or arbitrary apps. Existing CORE Live screen guidance remains available across user-selected supported windows; future accessible-app adapters require separate testing and approval boundaries. Unknown/custom/elevated/secure interfaces stay guidance/manual.


## Speak a task (local action workflow)
The existing `START-CORE-LIVE-WINDOW-ACTIONS.bat` launcher remains compatible.
After opening local CORE Live and **Open selected-window actions**, arm an empty
Notepad, a Notepad Find dialog, or a supported Calculator window. Press **Speak
task locally**, review the visible transcript, then **Submit task for review**.
Local-only browser recognition must report its language pack available; if
it offers a download, explicitly install the pack or type instead. No remote
speech recognition fallback. Choose English (India/US) or Hindi; task grammar
is English, but literal note contents can be multilingual.

- Empty Notepad: say "write Hello from CORE Live". The exact literal appears in
  the proposal, then Confirm one action, approve the native Windows prompt
  and refocus the same note. Completion is reported only after the literal is
  inserted and verified. The note is not automatically saved to a file.
- Find: open Notepad Find manually, arm and say "cancel Find", review and
  confirm. Native button invocation and closure must be verified.
- Calculator: say "calculate two plus three". A simple expression is routed
  to the deterministic arithmetic sequence, each step still requires
  confirmation and fresh state. Other Calculator tasks can ask local Qwen
  to propose one next control; Qwen's opinion that a task is done is not
  treated as an independently verified result.
- Verified completion appears in text; the option to read it aloud uses
  only installed device voices marked localService. Disable Speak verified
  results if you prefer silence; use Read verified result to repeat. No
  unverified completion is spoken. Stop cancels speech, clears the transcript
  and stops pending native work. Completed actions cannot be undone.

CI drives a mock locally available speech recognizer, rejects an unsupported
spoken request, reviews an exact transcript, uses real installed Windows
Notepad and real native permission prompts, verifies literal insertion and
Find closure when available, and checks a mock local synthesis voice receives
the verified result. Actual microphone and speaker playback on your device
still require testing. No broad/all-app voice automation claim.
