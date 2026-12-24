# CORE Live: Skydive-inspired desktop preview
This is a **development preview** that extends the existing CORE AI workspace,
not a new intelligence model. Skydive is described in OpenAI's announcement:
https://openai.com/index/meet-skydive/ . This is an independent implementation
with a deliberately narrow, explicitly tested first milestone.

## Start on a Windows laptop
Use the branch ZIP or checkout. Run `START-CORE-LIVE-PREVIEW.bat` with Windows
Python 3.11+ (not WSL). The launcher opens http://127.0.0.1:39329/ in your default browser; use Chrome or Edge if needed, then use
the CORE Live · preview entry in the sidebar. Direct page:
http://127.0.0.1:39329/live-control.html . Ctrl+C stops the server.
Without optional Qwen, no model download or third-party LLM is needed: the main
workspace still loads its original, integrity-pinned 2,552,832-parameter
CORE-LM. Use `python tools/live_preview_server.py` without the allow flag
to disable native actions.

## Current functionality
- Share a chosen window/screen using the browser's explicit capture picker.
  Live video stays in the tab; optional Qwen analyzes one still only after
  the user explicitly requests it. No cloud upload or recording. Stop releases capture tracks; closing the tab stops them.
- Type an explicit supported command, or optionally dictate into the draft
  (the browser may use its vendor's speech service; no speech stored by CORE).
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
Live view when the user explicitly chooses **Analyze one frame with Qwen**.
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
2. Run `START-CORE-LIVE-QWEN.bat`. CORE LM runs as before, with local browser
   workspace. The Qwen process starts only on the first explicit analysis,
   using CPU, one slot and 4096 context. No paid API key or subscription; device
   RAM, processing time, and electricity still apply. Test with a 16 GB laptop
   where possible; actual latency and available memory vary.
3. Share a chosen window. Enter a task, then press Analyze one frame. A
   downscaled still frame (maximum 960 px on longest side) is sent to an
   authenticated, child-process loopback inference endpoint, not the internet.
   Screenshots and tasks are not written to storage. One response is shown on
   a still image so any suggested marker is not mistaken for a live cursor.
4. Guide markers are suggestions only. The model can also propose existing
   Calculator, Notepad or foreground-observe tools; those still require
   explicit UI and native approval. Stop stops the screen, clears the frame,
   cancels the pending action or terminates the locally owned inference
   process. A later analysis can start it again. No desktop-coordinate
   execution, credentials, external URLs, shell or general autonomous agents.

The model's JSON is treated as untrusted, strictly validated and never executed.
The inference client refuses HTTP redirects and proxy forwarding; only the
fixed loopback child process receives a single explicit frame. The runtime's
web UI is disabled and requests use a random per-process key. This is separate
from public website inference and the Android preview. Physical-device smoke
tests and held-out grounding tasks are required before an integrated release.
