# CORE AI: improved action selection and local desktop observation

**Development preview only.** The sole intelligence model remains CORE-LM.
The refined candidate warm-starts the previous action objective, adds a
foreground-app observation class, and preserves all original 0.16.2 tensors
and original prompt rows. It uses no pretrained or external model.

## Evaluation

- Candidate: 2,552,832 learned parameters; one integrity-pinned package.
- Previously published 78-prompt regression set: 77/78 guarded outcomes
  (previously 67/78); raw labels 76/78.
- New independent 42-prompt set: 42/42 raw action categories, 39/42 guarded
  outcomes (three conservative clarifications instead of proposals). The
  regression prompts were not supplied to the trainer.
- Numerical calculation, general answer regression, exact original tensor
  preservation, and explicit vague-request/permission gates were tested.
- These focused tests do not establish general intelligence or safe autonomous
  device control.

See `evidence/action-training-v2.json`, `evidence/action-v2-heldout-regression.json`,
`evidence/action-v2-challenge-regression.json`, and `evidence/action-v2-unseen-result.json`.

## First OpenUltron-inspired capability: observe the foreground app

OpenUltron's `src/ultron/server/desktop_control.py` at commit
[0c8f905](https://github.com/codeWithNitish01/OpenUltron/blob/0c8f90519aee8a6ea77cd10dbff88c2fad370f8f/src/ultron/server/desktop_control.py)
separates foreground-window/process observation from model-driven Pilot action.
The project is Apache-2.0, credited to Nitish and upstream OpenJarvis.
CORE AI implements its own deliberately narrower Win32 adapter; no upstream
code, models, routers, Ollama, cloud brain, screenshot service or UI Automation
dependency was copied.

CORE-LM must first select `desktop_observe`. The runtime requires high
confidence and an explicit request for active/foreground app identity,
then exposes a one-time observation button **only** in an opt-in loopback
preview. On the click, native Windows consent is shown, default No. If
accepted, the user has three seconds to focus the intended app. The adapter
queries only the foreground process's executable basename. It does not read
titles, screenshots, text, passwords, process memory, files, or other apps;
it never clicks, types, opens or closes anything. A declined request returns
no data. Native access is off by default and absent on the public hosted site.

The local server binds 127.0.0.1:39328 only. It validates Host, exact Origin,
one session token, exact checkpoint and method/body, single allowlisted tool,
rate limits and native consent. Tokens stay in RAM. No action result is logged,
stored as memory or sent to a model provider. Only displayed local result data
is returned; app names are untrusted labels, not instructions.

**Validation:** ten mocked HTTP/consent tests and a real Chromium UI test using
a mocked native observer passed. The cloud test system cannot access an
interactive Windows desktop. Actual Win32 observation and the real consent
dialog require a Windows-device smoke test before release. Some Windows apps
may report a generic host executable rather than the app's human-readable name.

## Test locally (Windows, separate development checkout)

Clone or download the public `core-ai/action-planner-preview` branch, and double-click `START-ACTION-OBSERVATION-PREVIEW.bat` or run the command below from the checkout using native Windows Python 3.11+ (not WSL). No model/dataset downloads,
provider keys or OpenUltron installation needed; the candidate is in the branch.
```powershell
python tools/action_preview_server.py --allow-desktop-observe
```
Open http://127.0.0.1:39328, choose guest, then **Action planner · preview**.
Ask “Which app is currently active on my Windows PC?” The model proposes
`desktop.observe`; click **Inspect foreground app once** and approve the
native dialog only if desired. Switch to Calculator or Notepad. Verify that
only the executable basename appears. Ctrl+C stops the local preview.
Leave off `--allow-desktop-observe` to keep all device observation disabled.

```sh
python tests/desktop-observer-test.py
node tests/action-eval-v2.cjs
node tests/action-eval-v2.cjs action-challenge.json
node tests/action-eval-v2.cjs action-v2-unseen.json
CHROMIUM_PATH=/path/to/chromium python tests/desktop-observer-ui.py
```

To reproduce the candidate, obtain the exact prior approved and preview
checkpoint files and run the private training script `tools/train_actions_v2.py`
with `--source`, `--warm`, `--output`, `--delta`, and `--report` paths.
No production files or weights are replaced by training.

Next: after native observation validation, implement scoped UI observation
from accessibility metadata with per-session permissions, result validation,
and a stop mechanism. Clicks, typing, launching apps, vision, voice and Android
control remain disabled until trained and individually evaluated.
