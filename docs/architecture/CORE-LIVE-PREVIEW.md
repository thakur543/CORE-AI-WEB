# CORE Live: Skydive-inspired desktop preview

## Follow a changing window on Windows

After the optional local vision setup, start the loopback companion and choose a window with **Start Live**. Enter a question such as “Where is the active tab?” and choose **Follow screen changes**. Microphone input pauses while following. Live checks for a visual change about every 2.5 seconds between replies and keeps only one inference in flight. Processing happens on this PC. Response time depends on hardware. An unchanged screen does not require another inference. Small changes can be missed.

The first frame and subsequent changed frames are sent only to the selected loopback companion. Follow mode discards stale guidance if it detects a change during inference. It never prepares or runs a suggested action. Use **Interrupt reply**, edit the question or press **End follow** to stop following while keeping the session open. Use **Stop** or **Escape** to end sharing and clear the session. A hidden page, an ended capture track or the five-minute follow limit ends the session. Keep other private windows out of the share.


**Start without GitHub each day:** after one-time source/model setup, [register the CORE Live desktop and Start menu shortcuts](CORE-LIVE-LAUNCHER.md).
This is a **development preview** that extends the existing CORE AI workspace,
not a new intelligence model. Skydive is described in OpenAI's announcement:
https://openai.com/index/meet-skydive/ . This is an independent implementation
with a deliberately narrow, explicitly tested first milestone.

## Start on a Windows laptop
Use the branch ZIP or checkout. Run `START-CORE-LIVE-PREVIEW.bat` with Windows
Python 3.11+ (not WSL). The launcher opens http://127.0.0.1:39329/ in your default browser; use Chrome or Edge if needed, then use
the circular Open CORE Live icon beside your profile name, then Open Windows companion inside the dialog. Direct page:
http://127.0.0.1:39329/live-control.html . Ctrl+C stops the server.
Without optional Qwen, no model download or third-party LLM is needed: the main
workspace still loads its integrity-pinned
CORE-LM. Use `python tools/live_preview_server.py` without the allow flag
to disable native actions.

## Current functionality
- Share a chosen window/screen using the browser's explicit capture picker.
  Video stays in the tab. By default Qwen receives a still after a final voice task or Send. Follow mode also analyzes changed frames during an explicit session. No cloud upload or recording. Stop releases capture tracks; closing the tab stops them.
- Click **Start Live**: the browser asks which screen/window to share; declining permits voice/text-only use. Local speech starts only if the browser confirms on-device recognition. Final-only speech is routed once, without a Submit button; interim/repeated results never execute. After a task it listens again when safe, or tap Listen to retry if the browser ends recognition.
- Review the proposal and click confirm. Native Windows confirmation defaults
  to No. Calculator and Notepad launch via fixed executables resolved from
  Windows' system directory; no shell, URL, arbitrary file path or arguments.
- Inspect foreground app once: consent, three-second focus delay, executable
  basename only. No title, password, image or document text is returned.
- Stop cancels a prepared action and sends a cancellation for a pending
  native operation. If the native confirmation dialog remains open, select
  No. An action already completed cannot be undone.
- Unsupported commands do not execute. Android/iOS and public GitHub Pages
  cannot drive native apps through this interface.

## Boundaries
Loopback-only server, pinned existing checkpoint, no credentials in the page,
random RAM-only action token, exact Host and Origin, strict bounded JSON,
fixed commands, rate limit, action-level native permission, consumed IDs
prevent replay, no cross-origin or shell endpoint. Screen sharing is separate
from native permissions; it does not grant desktop control. Requests and
results are not saved in chats or sent to a model provider. Stop does not
dismiss a Windows native dialog; it prevents a still-pending execution when
the stop is received. No claim of Skydive-level speed or intelligence.

The command parser is an explicit deterministic tool entry, not a new model
or an inference-based classification of arbitrary prompts. Future model-
driven actions need labelled training and held-out action evaluation;
screen understanding, arbitrary clicks/typing/navigation and Android
Accessibility Service need separately designed/tested permission and
observation boundaries. Don't add persistent background control.

## Verification
- `python tests/live-preview-test.py`: 11 tests of mocked native actions,
  input validation, consent, replay, stop and disabled modes.
- `node tests/live-command-test.cjs`: 11 supported/unsupported parser checks.
- `python tests/live-preview-ui.py` (Playwright/Chromium): browser entry link,
  desktop and narrow mobile layout, mocked screen picker, confirmed action and
  stop. On Linux, specify CHROMIUM_PATH if not using the Playwright browser.
- Actual native Windows launch, screen permission and speech recognition
  still require Windows user-device tests. No unattended or production
  deployment is warranted until those checks pass.

## Optional Qwen3.5-4B specialist (owner-approved)
Keep CORE-LM as the main chat brain. Qwen is only used in the isolated CORE
Live view during an explicitly started CORE Live session after a final spoken task or typed Send.
It is an opt-in separate brain, not a replacement or weight merge.

1. Run `SETUP-CORE-LIVE-QWEN.bat` once on Windows. It asks before downloading
   approximately 3.43 GB of verified public model/runtime artifacts; requires
   enough free disk space and internet once. The weights are downloaded from
   [ggml-org/Qwen3.5-4B-GGUF](https://huggingface.co/ggml-org/Qwen3.5-4B-GGUF)
   at revision `8d43d974efc48399cb58957ad49c8b26bf5a109c`, source
   [Qwen/Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B) (Apache-2.0).
   Model Q4_K_M and vision projector Q8_0 hashes are verified against the
   published file hashes. CPU runtime is pinned [llama.cpp b13501](https://github.com/ggml-org/llama.cpp/releases/tag/b13501)
   (Windows x64 or ARM64) with verified archive and extracted files.
2. Run `START-CORE-LIVE-QWEN.bat` or the registered CORE Live shortcut. CORE LM runs as before, with local browser
   workspace. The Qwen process starts only on the first final speech or typed task,
   using CPU, one slot and 4096 context. No paid API key or subscription; device
   RAM, processing time, and electricity still apply. Test with a 16 GB laptop
   where possible; actual latency and available memory vary.
3. Click **Start Live**, choose a screen/window, then speak. A final utterance automatically invokes Qwen once unless it exactly matches a supported direct action; those commands instead prepare a fixed proposal. Type and press Send if local speech is unavailable. Each turn captures only the latest selected frame, never a background recording. The assistant stays compact; expand Details to see the last frame and any proposed guide marker. A
   downscaled still frame (maximum 960 px on longest side) is sent to an
   authenticated, child-process loopback inference endpoint, not the internet.
   Screenshots and tasks are not written to storage. One response is shown on
   a still image so any suggested marker is not mistaken for a live cursor.
4. Speak replies locally is enabled by default in the session; uncheck it in Details if desired. Use Read answer aloud to repeat it. Only installed local voices are used; if unavailable read the text. The previous task and answer are held in RAM for one follow-up, erased on Stop. Speech recognition requires a browser with local recognition availability; explicitly install its local language pack if offered. Otherwise type. No remote fallback.
5. Guide markers are suggestions only. The model can also propose existing
   Calculator, Notepad or foreground-observe tools; those still require
   explicit UI and native approval. Stop stops the screen, clears the frame,
   cancels the pending action or terminates the locally owned inference
   process. A later analysis can start it again. Recognition and screen sharing stop on Stop or when the tab is hidden/closed. A pending local Qwen process is cancelled; a completed inference runtime may remain loaded until the companion is closed. No desktop-coordinate
   execution, credentials, external URLs, shell or general autonomous agents.

The model's JSON is treated as untrusted, strictly validated and never executed.
The inference client refuses HTTP redirects and proxy forwarding; only the
fixed loopback child process receives a single explicit frame. The runtime's
web UI is disabled and requests use a random per-process key. This is separate
from public website inference and the Android preview. Physical-device smoke
tests and held-out grounding tasks are required before an integrated release.

## Source-first installation
Download the source ZIP from the GitHub branch or use Git to clone the branch in a terminal. Do not bypass any security block. Inspect the setup and startup scripts, use your installed Windows Python and Chrome/Edge. Run the setup once, then `START-CORE-LIVE-QWEN.bat`, which opens the local CORE Live page directly. This is not an unsigned native installer, and does not make the hosted app a native desktop controller. Use http://127.0.0.1:39329/live-control.html only while the companion is running. On a CPU expect waiting time; this is not a continuous real-time visual inference stream.
