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
No model download, paid resource or third-party LLM is needed: the main
workspace still loads its original, integrity-pinned 2,552,832-parameter
CORE-LM. Use `python tools/live_preview_server.py` without the allow flag
to disable native actions.

## Current functionality
- Share a chosen window/screen using the browser's explicit capture picker.
  Live video stays in the tab, with no upload, recording, pixel extraction or
  model analysis. Stop releases capture tracks; closing the tab stops them.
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
the stop is received. No claim of Skydive-level speed, intelligence or vision.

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
