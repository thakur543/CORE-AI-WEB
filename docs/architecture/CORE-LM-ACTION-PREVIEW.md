# CORE AI: CORE-LM action planner preview

This development candidate extends the 0.16.2 CORE-LM package with a **trained action-selection objective**. The decoder, existing intent and study weights, and every prior prompt embedding row are unchanged. No other AI model or provider is added.

## Contract

The explicit **Action planner · preview** mode calls the single CORE-LM browser worker before any legacy feature routing. A learned projection chooses one of 13 action categories using the same package's prompt representation. A deterministic allowlist converts the selection into a constrained `core-action/1` proposal: selected tool ID, original text request, one proposed task step and a verification step. Each proposal has `executed: false`. A user can explicitly run a proposed local calculator operation; the worker recomputes the model selection and validates the arithmetic parser before reporting a result. This is a fixed bounded plan template, not learned unrestricted multi-step planning or argument extraction.

- Low confidence, missing lexical coverage, or ambiguity yields clarification.
- Requests directly involving money, messages, deletion, installation or publication require manual review regardless of learned classification.
- Attachments, selected projects, sensitive input and remote mode are not accepted by the preview.
- No network, desktop, publishing, scheduling, memory or other external action runs. Only the opt-in read-only calculator is implemented; it cannot execute code. No private request is stored as a training record or delegated to an external model. A tool proposal is never authorization.
- General, code and writing modes are unchanged. The old feature routing remains there for this preview; it has not yet been migrated.

## Candidate parameters and verification

The candidate contains exactly one package, derived from the previously approved 2,270,272-parameter checkpoint. See `evidence/action-training.json` and `evidence/action-evaluation.json` for data provenance, exact digests and results. `action-challenge-result.json` is a second independently authored prompt set. The code's confidence is a classification score, not proof that a tool is appropriate or safe. On the two separate evaluation sets, raw model category accuracy was 72/78; after abstention and safety gates, the expected outcome was 67/78. One ambiguous prompt incorrectly received a desktop proposal, but no desktop executor exists. Keep the preview unmerged until that quality gap is addressed. The interactive browser test passed: one worker, no external requests, no page errors, and confirmed local arithmetic worked.

The original synthetic training examples are in `tools/train_actions.py`. Training uses NumPy, a pinned CORE-LM source, random initialization for only new rows and the new projection, and no network or user conversations. It does not read the separate evaluation sets.

To reproduce, point `--source` to the exact original 0.16.2 pack, not the candidate:

```sh
python tools/train_actions.py --source /path/to/base/core-lm.json --output /tmp/action-candidate.json --delta /tmp/action-delta.json --report /tmp/action-training.json
node tests/action-eval.cjs
node tests/action-eval.cjs action-challenge.json
# Optional interactive test with Python Playwright and Chromium:
CHROMIUM_PATH=/path/to/chromium python tests/action-ui.py
```

## OpenUltron integration path

Do not import Ultron's model routers, pretrained models, cloud inference, or separate Pilot reasoning. Adapt only deterministic adapters for screen observation, app opening, permitted clicks/scrolls, voice interfaces and stop controls. The first desktop proposal is deliberately non-executable. The local calculator demonstrates the model-to-tool boundary without device access. Future work must verify tool availability, arguments, permissions, confirmation, cancellation, and tool-result feedback to the same CORE-LM before enabling even bounded device operations. Train and evaluate multi-step selection independently; keep candidate weights offline or in a protected development preview until promotion is authorized.

This preview is not production-ready and does not claim the full CORE AI roadmap is complete.
