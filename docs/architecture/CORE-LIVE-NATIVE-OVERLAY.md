# CORE Live native floating Windows overlay

No browser extension, hosted bridge, additional network listener, paid API or
auto-start. A native compact window stays above normal browser tabs and
ordinary applications, subject to Windows protected/secure/exclusive display
rules. It cannot overlay the secure desktop, logon UI or every full-screen
exclusive application. This is a Windows laptop milestone, not a phone or
hosted cross-origin overlay.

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
   Start Live, choose one full display and explicitly allow the local screen
   and microphone session. The visible countdown is at most **5 minutes**.
4. Speak a task. Only a final completed offline recognition result is accepted;
   interim/repeated callbacks cannot submit twice. The overlay captures one
   current frame of the selected full display and asks the pinned local Qwen
   model. If Windows has no supported installed Microsoft desktop recognizer,
   use the Type button. No cloud recognition fallback. Optional installed
   desktop SAPI voice speaks the answer if available; no online voice fallback.
5. The compact answer and status remain visible while you switch ordinary
   tabs/apps. Details shows the exact last captured still and suggested marker.
   The model can give guidance, not click arbitrary windows or execute model-generated commands. The exact user-spoken/typed command Open Notepad prepares a fixed Windows launch, asks a separate default-No native approval and launches only after Yes. No screen frame is needed for that literal action. Stop before approval cancels it, and if a native dialog remains choose No. No arbitrary command/URL or model-generated action. The native browser action adapter is separate
   and requires independent verification/consent before integration.
6. Stop or close ends the session, clears the image, invalidates speech and
   kills the locally owned Qwen child. The automatic 5-minute limit ends
   screen/mic access; lock, disconnect, inaccessible/secure input desktop
   changed monitor or minimized/hidden overlay also fail closed. Use the native setup uninstall script
   to remove only its shortcuts, not model/source data.

The native app consent dialog selects a monitor explicitly; Windows GDI has
no browser-style OS screen picker. Capture checks the active Windows session
and default accessible input desktop immediately before and after every
single frame. No attempts to bypass protected content, UAC/lock screens or
exclusive software. No continuous screenshot recording; frames and tasks
exist only in RAM and the authenticated local Qwen child, never in chat files
or external services. Existing CORE-LM and hosted UI are unchanged.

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
