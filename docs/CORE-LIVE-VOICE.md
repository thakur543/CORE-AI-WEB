# CORE Live voice and task flow

Open CORE AI, then select the circular **Open CORE Live** icon beside your Guest/profile name at the bottom of the navigation drawer. On mobile or with a collapsed sidebar, first open the navigation menu. A compact floating CORE AI session pill opens in the workspace, without starting the microphone or screen share. Press **Speak** for local dictation, or **Task** to expand the optional task panel. Tap **Try example** (fills Calculate 25 plus 37), then **Ask CORE-LM**. The local browser CORE-LM and local checked tools produce a visible answer in the panel; no cloud model or screenshot is used. Text is not saved in the preview; Stop closes and clears the session; the task panel can be collapsed while sharing, and the pill shows Sharing only when a live stream exists. Backgrounding or account changes stop and clear; closing cancels the display of a pending response and release private data. Existing assistant functionality is separate.

Speak task locally checks the selected language's installed on-device speech pack; if unavailable, type instead or explicitly download an available browser language pack. Browser permissions and capabilities vary. **Read answer aloud** selects only an installed local synthesis voice, and **Read answers aloud automatically** is opt-in for this preview session. No remote speech fallback or automatic microphone restart. Actual voice permission/audio playback requires target-device testing; automated tests use speech mocks and the real local model.

Open Task → Screen & screenshot for optional capture; Task → Windows companion & privacy for local companion setup. The camera/screen screenshot panel is separate from text inference. No vision analysis or OS control is performed by this public preview. The optional Windows-only local Qwen companion remains separate and requires explicit setup. 


## Compact voice action session
Selecting Open CORE Live in the profile row starts the browser's screen permission
picker where supported. Choose a window/screen or decline. If granted, CORE Live
attempts on-device speech recognition only when an installed local language pack
and browser permission are available. Otherwise the compact session offers a
microphone retry, language pack, or manual Task input. No big task panel opens
automatically and no remote speech is used.

Say **Open Google**. Final local utterances are processed once (interim and replayed
results are ignored). That one exact command opens the fixed public destination
https://www.google.com/ in a new browser tab. If the browser blocks the automatic
pop-up, a compact explicit Open Google link appears; no bypass and no redirection
of the current workspace. Other device actions are unsupported by the hosted
browser, with a Windows companion link for the separately limited native actions.
Task expands the optional local text questions, voice settings and screen/screenshot
preview; it is never auto-opened by dictation. Stop or backgrounding releases
screen/voice and cancels pending actions. The browser does not analyze or operate
other applications, and native app control remains separately permission-limited.

Browser regression tests use simulated local speech/capture (including interim,
replayed finals, denial and stop) and observe an actual new browser tab navigating
to the exact fixed Google destination through a controlled test route. Physical
microphone/screen permission and browser-specific popup behavior require device
testing.
