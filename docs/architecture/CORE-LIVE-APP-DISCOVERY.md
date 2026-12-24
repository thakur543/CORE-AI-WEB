# CORE Live: selected-app accessible guide (development draft)

This is the generalization layer for CORE Live, **not all-app automation**.
The existing verified Calculator/Notepad bounded actions and ordinary CORE-LM/PWA
remain unchanged. No model weights or executable installers in this branch.

## Start
Use reviewed branch source on Windows, existing Python 3.11+ and Chrome/Edge.
Run the existing optional `SETUP-CORE-LIVE-WINDOW-ACTIONS.bat` for pywinauto
and `SETUP-CORE-LIVE-QWEN.bat` only if Qwen is not already installed.
Run `START-CORE-LIVE-APP-DISCOVERY.bat` to explicitly enable this extra mode.
In local CORE Live choose **Open selected-app accessible guide**. Public
website and phone cannot call the device or launch code. Do not bypass
download or OS warnings.

1. Open a non-elevated Windows app. Select app, approve the native prompt
   and focus the selected top-level window within five seconds.
2. Return to the browser: view a bounded inventory of visible accessible
   labels/types. This is a deliberate observation, not a screen recorder.
   Refresh only when needed.
3. Ask Qwen for read-only guidance. The local model receives the filtered
   inventory and your task, and can highlight a suggested control ID. It
   cannot execute actions or invent a clickable target. Follow manual
   guidance on unsupported controls.
4. A standard native Win32/WinForms dropdown may expose **expand** or
   **collapse**. Select the exact available target and prepare; review,
   confirm, approve a native prompt, and refocus the same app within five
   seconds. The native state is checked again and the outcome is verified.
   No selection of list items, arbitrary button click, text entry or
   settings changes. Use the existing bounded app adapters for verified
   Notepad literal text and Calculator arithmetic.
5. Stop and clear disarms and clears the RAM-only inventory and proposals,
   and cancels pending guide/model work. Completed actions cannot be undone.

## Adapter architecture
The shared selected-window identity records HWND, process ID, executable
path and creation time, UIA root runtime ID, and window bounds. The action
adapter checks the same identity, control runtime ID, bounds, label, state
and native HWND/class immediately before invocation. Explicit native approval
for the exact target and action is always required; no raw coordinates or
automatic targeting. Only genuine native standard combobox controls owned
by the selected process expose expand/collapse, and the provider state must
be compatible and observed after action.

Read-only discovery is broader but still may fail on apps with cross-process
roots, inaccessible providers, custom canvas/games, offscreen or deeply nested
controls. Only a bounded visible accessible control catalog is collected.
Text/edit/document values and password controls are excluded, sensitive labels
and system/security/elevated apps are refused, no screenshots or window titles
are collected by this path. Unknown controls, credential/payment/external-send/
deletion/security changes, secure or non-default desktops, browser content and
custom controls remain manual. Names are treated as untrusted local data by
Qwen, not instructions; no action is prepared by guidance.

Future adapters must independently define allowed semantics, sensitive-state
checks, exact action/result, and real-app tests. Generic button/text actions
are not enabled merely because they appear in UI Automation. Existing
user-selected screen sharing and Qwen visual guidance can still help across
many apps with manual input; no promise that all apps expose equivalent
accessible controls or that Skydive-level autonomy is available.

## Verification
Contract tests simulate sensitive label filtering, unsupported actions,
stale state, focus/geometry changes, decline, stop, replay/expiry, read-only
guide, and expand/collapse. Windows runner test compiles a controlled native
WinForms fixture with two accessible dropdowns, a sensitive button and password
field, and exercises the real local browser entry, actual native consent,
actual Qwen inference and non-hardcoded UI Automation state changes. If the
runner is elevated, the fixture must genuinely run with a restricted medium
integrity token; the production elevation guard is never bypassed.
This is a controlled fixture, not evidence of arbitrary installed apps.
Physical user-device, app-specific provider, microphone and OS permissions
remain separate tests. No production merge before validated results and review.

## Current evidence / blocker
The 12 simulated guard contracts passed. The initial Windows fixture run was blocked because the hosted runner reports the fixture's token as elevated, including a derived restricted token. Production strictly refuses any reported elevated token as well as high-integrity processes; no CI-only exception is enabled. Actual dynamic control invocation and generic Qwen guidance must be verified on a genuinely standard non-admin interactive desktop. This remains an unmerged developer draft.
