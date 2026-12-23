# CORE AI — Single-Model Architecture Baseline (Updated)

**Date:** 23 December 2026  
**Development branch:** `core-ai/unified-model-architecture`  
**Public app repository:** `thakur543/CORE-AI-WEB`  
**Private training repository:** `thakur543/CORE-AI`  
**Baseline:** public `main` at `26cf61cdc83e7d9480c3b13baaa96921e2499544`; private `main` at `292a63cad7082dcefe92e1a879634f43d5d9082f`.

## 1. Product identity and one-model rule

The product is **CORE AI**. Its only trained intelligence model is **CORE-LM**.

All learned intelligence—conversation, reasoning, coding, research, agent decisions, tool selection, planning and interpreting computer-control results—must be carried out by the same CORE-LM weights and model identity. There are no agent-specific LLMs, secondary models, model routers, model ensembles, hidden fallbacks or provider-based reasoning substitutions.

CORE AI can contain deterministic application code, tool executors, APIs, retrieval indexes, voice interfaces and services. These are capabilities around the single model, not alternate intelligence models.

Hard constraints:
- Train CORE-LM from random initialization. No pretrained weights, pretrained model adapters, Ollama or pretrained-model fallback.
- One canonical checkpoint, tokenizer, architecture and immutable model identity for all CORE AI clients.
- Only one active inference model/checkpoint per runtime host. Candidate checkpoints may be trained and tested offline, but they do not become additional live brains.
- Agents are CORE AI task profiles: instructions, context, tools, permissions, state and output schemas. All use the same CORE-LM model.
- Private conversations, profiles, memories and files are not silently used for training. Training contributions require clear provenance, suitable rights, explicit permission and review.
- External services may return data or execute user-approved actions. They must not become another reasoning model.
- Do not change production checkpoint, UI behaviour, ports or deployments until runtime parity and rollback tests pass.

## 2. Newly confirmed repository topology

The project has two GitHub repositories:
- `thakur543/CORE-AI-WEB`: public UI, browser bundle and local/remote client integration.
- `thakur543/CORE-AI`: private training, model research, evaluation and runtime source, plus the pinned workspace snapshot used by the training/integration project.

This architecture baseline lives in the public app repo. The private training repo is the source to audit for model changes.

## 3. Audit of the private training repository

### 3.1 Existing 0.9.5 production-compatible training path

`CORE-LM-0.9.5/model.py` and `trainer.py` implement a small NumPy prompt-conditioned causal Transformer. The model uses width 64, 4 attention heads and one causal self-attention block. It predicts short answer tokens and EOS. The tokenizer/vocab is fitted from training pairs. The trainer records fresh random initialization, source hashes, run metadata, checkpoint hashes, validation history and test-case reports.

An important design issue is that this pipeline trains two components: an answer decoder and a coding decoder. `pipeline.py` loads those as separate parameter sets and the assistant routes to the coding component for code generation. That does not meet the intended final architecture of exactly one unified model.

The implementation uses explicit deterministic helpers for arithmetic, glossary, narrow logic, lookup and structured code checks. Those may remain as tools, but learned decisions and generation must converge on the one shared CORE-LM model.

### 3.2 Unified decoder work

`unify.py` is a key prior attempt: it combines QA, code and technical examples into one shared decoder and exports a `core-unified/1` package. It builds task-prefixed prompt features and shares one output vocabulary/decoder for the combined task set. `fit_shared.py` extends this with intent and course layers.

This is valuable lineage to understand, but it is not the active 0.16.2 release pipeline. The active browser package was produced through `unify.py`, `fit_shared.py`, `train_intents.py` and `course/train.py`: one shared decoder with intent/study heads packaged alongside it. Its exact checkpoint and training lineage have now been verified against `evidence/course-result.json` and `evidence/joint-result.json` in the private training repository. The old 0.9.5 two-component pipeline remains historical compatibility code and is not the default unified browser runtime.

### 3.3 Large research architecture

`core500/network.py` defines a from-scratch dense decoder with:
- width 1,536;
- 12 attention heads;
- 18 Transformer layers;
- hidden width 4,096;
- 128-token context;
- learned token embeddings and output head;
- RMS normalization, rotary position embedding, causal attention and SwiGLU-style feed-forward layers;
- random initialization using the configured seed.

The model uses NumPy float32 arrays and a custom optimizer. `core500/fit.py` checks that the parameter count is at least 500 million, begins from random weights and records a research checkpoint. `core500/state.py` verifies checkpoint format, tensor shapes, finite values and SHA-256 before loading. The training script states that this research run never replaces the chat checkpoint.

The 515,956,224-parameter pilot/corpus model is a separate research architecture and remains offline-only. Its former live-workspace preview endpoint has been disabled on the development branch: the route now returns HTTP 410, the UI controls have been removed, and the live chat cannot load or query this candidate. Training and evaluation scripts remain available for isolated research, but they are not part of the live CORE AI inference path. The old 0.9.5 two-component compatibility server must not be reactivated as a fallback.

### 3.4 Data lineage and limitations

The local 516M research corpus is assembled from the 0.9.5 lessons and coding exercises. Optional external streaming accepts only a locally supplied archive whose SHA-256 matches the pinned 0.9.3 training data digest. The project does not silently download it. The 0.9.5 README says the identified dataset is Smol-SmolTalk and declares Apache-2.0; preserve the original archive provenance and verify the complete licence/attribution chain before redistributing data or weights.

The research evaluation uses a small fixed set of probes and loss tracking. This is not enough on its own to promote a general assistant checkpoint. The private roadmap correctly calls for broader independent tests of unknown questions, multi-turn references, abstentions, coding, tool use, memory boundaries, safety and regressions.

The 516M model currently has only 128-token context, and the training pipeline is still a bounded pilot. The code itself requires sufficient available memory/disk and refuses to substitute a smaller model when the budget fails. This must be treated as a research candidate, not as a ready replacement for the existing 2.27M browser model.

## 4. Audit of the public browser repository

At the baseline commit:
- `core-lm.json` is 3,590,053 bytes and uses the `core-unified/1` format.
- `engine.js` pins and verifies SHA-256 `38c0821a0e75df3f0329f3f1c66cb06c1947cfddcea3bc6fd26f043edaf7fc96`.
- The browser decoder reports 2,270,272 parameters.
- `lm-worker.js` starts one browser worker and loads the decoder plus deterministic application modules.
- `app.js` still has Browser, legacy, integrated and remote runtime choices. Its general/code/writing modes are explicitly response-style presets, not separate models.
- The integrated service expects `core-workspace/1` and a different release/version contract, while the browser worker reports `core-browser/1`.

The public UI and private training repository both use the same 0.16.2 browser checkpoint. Its SHA-256 is `38c0821a0e75df3f0329f3f1c66cb06c1947cfddcea3bc6fd26f043edaf7fc96`, and its Git blob ID is identical in the public repository and the private `workspace/` mirror. `engine.js` pins that SHA, `decoder.js` builds one `CoreDecoder.Model`, and `lm-worker.js` starts one shared engine. A machine-readable lineage record and CI verifier now protect this identity. Research candidates and the 0.9.5 compatibility code remain separate historical/offline material and are not loaded by the normal web release.

## 5. Target architecture

### CORE-LM: single intelligence
One shared model performs:
- request understanding, reasoning and planning;
- conversation and memory interpretation;
- coding and technical explanation;
- research synthesis and tool selection;
- agent-task decisions and structured tool calls;
- interpretation of results from deterministic tools.

### CORE AI runtime: deterministic orchestration
One runtime contract controls model loading, inference, streaming, request context, tool validation, cancellation, action permissions, audit events, checkpoint verification and health self-tests.

The proposed contract identifier is `core-ai-runtime/1`. It must expose immutable `model_id`, checkpoint SHA-256, tokenizer ID/version, architecture version, training run/step, artifact format, runtime build, device/backend and generation self-test status.

### Tool/action layer
The sequence is:
1. CORE-LM receives user request, relevant memory/context and currently allowed tool schemas.
2. CORE-LM returns a response, clarification request or structured tool request.
3. CORE AI validates schema, allowlist, permission and risk level.
4. CORE AI requests confirmation for consequential actions.
5. A deterministic executor carries out the action.
6. Its result is returned to the same CORE-LM model for interpretation and the next decision.

Tool executors must not delegate to an external LLM. Retrieved files, tool output and webpages are untrusted data.

### Agents
Research, Developer, Knowledge Curator and Computer Automation are task profiles, not model instances. Each profile defines task instructions, tool allowlist, permissions, task state, execution limits and output format. All profiles share the same loaded CORE-LM checkpoint.

### Memory and retrieval
Memory is stored data. Start with deterministic indexing/search; do not add an independent embedding model. Private chats and files stay outside training unless separately contributed with explicit permission, source provenance, rights and review.

### Voice
Voice remains an interface to the same CORE AI request path. Do not introduce a separate speech/translation AI model under the one-model rule. Browser/OS speech facilities may be optional with clear disclosure of possible provider processing. Do not claim that a speech path is local unless verified.

## 6. Migration plan

### Phase 1 — Canonical training lineage and model manifest (audit completed on development branches)
- Confirmed the public `core-lm.json` and private `workspace/core-lm.json` are byte-identical.
- Confirmed the active SHA-256 against `evidence/course-result.json` and the `engine.js` integrity pin.
- Recorded the joint decoder lineage, the subsequent intent/study extensions, parameter counts, run metadata and mirror hashes in `evidence/single-model-lineage.json` in the private repository.
- Added `tools/verify_unified_model.py` and a GitHub Actions gate. The gate passed on the development branch.
- Disabled the 516M research-model inference endpoint and removed its live workspace controls. No checkpoint was replaced or promoted.

### Phase 2 — Extend the existing unified CORE-LM
- Preserve the existing single shared decoder package as the only production model. Do not rebuild QA and code as separate active models.
- Expand the same model's training objectives to improve reasoning, multi-turn context, planning, tool calls, agent decisions and structured action outputs.
- Keep deterministic code validation, calculations, retrieval and execution as tools around CORE-LM; do not introduce additional learned models for these tasks.
- Continue CORE AI's own from-scratch model lineage. No third-party pretrained weights, adapters, Ollama or external model fallbacks.
- Maintain source-group-aware train/dev/test splits and ensure no question, group or evaluation label leaks into training.
- Record dataset fingerprints, rights/provenance, tokenizer, architecture, seed, optimization schedule, checkpoint digests and evaluation outputs for every candidate.

### Phase 3 — Candidate evaluation and promotion
- Keep candidates offline and inactive while training.
- Test unseen wording, multi-turn continuity, factuality, unknown-answer abstention, code execution in a sandbox, tool-call validity, permission handling, prompt injection resistance, safety, memory boundaries, latency and RAM/disk use.
- Compare candidates against the current approved checkpoint on a fixed independent suite, with per-domain results and regression thresholds.
- Promote one candidate atomically only after passing the promotion gate. Retain rollback artifacts offline and inactive. Never run the research candidate as a second live brain.

### Phase 4 — One inference service and client parity
- Standardize browser, desktop, local launcher and paired phone on `core-ai-runtime/1`.
- Ensure each runtime host loads a single checkpoint; clients report identical model ID and digest.
- Keep a compatibility adapter only during migration and only if it delegates to the exact same canonical checkpoint.
- Remove legacy/alternate inference paths only after functional parity, cancellation, privacy and rollback tests pass.

### Phase 5 — Unified CORE AI capabilities
- Make all agent profiles call the same model and shared tool registry.
- Add permissioned browser/desktop/file automation and MCP execution.
- Integrate connected services as deterministic tools/data providers.
- Keep voice as an interface, not a second reasoning model.
- Feed selected project/memory context to the same model with privacy and size limits.

### Phase 6 — Release
- Publish the exact approved model ID, checkpoint SHA, tokenizer, training data manifest, benchmark report, runtime version and limitations.
- Preserve the existing CORE AI UX and encrypted user data through migration.
- Do not merge or deploy a candidate before all gates pass.

## 7. Acceptance criteria

The one-model architecture is complete only when:
1. Each CORE AI runtime host has one active CORE-LM model instance.
2. Every client and task profile reports the same model ID and checkpoint digest.
3. Chat, code, research, agents and computer automation all call the same learned weights.
4. No active secondary model, pretrained weights, model router, ensemble or hidden provider fallback exists.
5. Every tool result is interpreted by the same CORE-LM model.
6. Runtime health includes a real generation self-test and artifact verification.
7. Candidate promotion is independent, auditable, atomic and reversible.
8. Tests cover identity parity, tool permissions, checkpoint mismatch, data leakage, privacy, performance and rollback.
9. Existing production behavior remains stable until a candidate is proven better.

## 8. Immediate next coding milestone

Phase 1 has established the currently shipped single-model release and disabled the secondary research inference path on development branches. The next implementation is to formalize the `core-ai-runtime/1` request/health contract around the existing CORE-LM checkpoint, then expand the training data and evaluation suite for reasoning, planning and tool use. Keep all changes on development branches; do not replace or deploy the checkpoint until the successor passes independent benchmarks and runtime parity checks.
