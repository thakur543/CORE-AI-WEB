# CORE AI — Unified Single-Model Architecture

**Status:** Architecture baseline for review  
**Date:** 23 December 2026  
**Repository baseline:** `main` at `26cf61cdc83e7d9480c3b13baaa96921e2499544`  
**Development branch:** `core-ai/unified-model-architecture`

## 1. Product and model decision

CORE AI is the product. CORE-LM is its one and only trained AI model.

The architecture has one intelligence source: one canonical CORE-LM model identity, one authoritative set of learned weights, one tokenizer/configuration lineage, and one active inference model per CORE AI runtime host. The web, desktop, phone, code workspace, agents, voice interface, memory, plugins, MCP connections and computer-control features are surfaces or capabilities of CORE AI; none of them owns a second model.

This is a hard architectural constraint, not a default preference.

### Non-negotiable rules

1. **One model:** every learned or model-based decision in CORE AI is made by CORE-LM. There is no second LLM, agent-specific model, model ensemble, model router, provider fallback, or hidden model.
2. **From scratch:** CORE-LM continues to be initialized and trained from random weights. No pretrained base model, adapter trained on a pretrained base, Ollama runtime, or pretrained-weight fallback is allowed.
3. **One active checkpoint:** only one approved CORE-LM checkpoint is active in a running CORE AI inference service. Research candidates may be trained and evaluated offline; they are not additional live brains.
4. **One product identity:** user-facing product, documentation, runtime labels, integrations and feature names use CORE AI. CORE-LM is the model name.
5. **Tools are not models:** APIs, deterministic programs, local file access, browser control, operating-system automation, databases, MCP transports and connectors may execute work. They do not independently reason or replace CORE-LM.
6. **No silent cloud intelligence:** external services may provide explicitly requested data or deterministic capabilities. They may not become a hidden reasoning model or fallback brain.
7. **No automatic learning from private chats:** conversations, profiles, files and tool traces are not silently added to training. Training sources require clear provenance, permission, privacy filtering, deduplication and evaluation.

## 2. Target architecture

### 2.1 CORE-LM — the single intelligence

CORE-LM owns all learned intelligence:

- Understanding the request and conversation context.
- Reasoning, planning and step selection.
- Selecting tools and deciding when clarification is required.
- Producing code, explanations, writing and structured outputs.
- Choosing agent role and task strategy.
- Deciding which memory or project context is relevant.
- Interpreting tool results and producing the final answer.
- Producing bounded computer-control actions through approved tool schemas.

The same model weights are used for general chat, coding, research, agents and computer-control decisions. A task mode may supply a different instruction, context window, output schema or tool allowlist; it must not select another model.

### 2.2 CORE AI Runtime — deterministic orchestration

The runtime is the application layer around CORE-LM. It is responsible for:

- Loading and verifying the approved checkpoint.
- Tokenization, inference, streaming and cancellation.
- Building conversation, memory and project context.
- Validating structured model outputs.
- Enforcing permissions, tool schemas, limits and confirmation steps.
- Recording model/checkpoint identity and execution outcomes.
- Returning a consistent health and inference contract to every client.

The runtime may contain ordinary software logic. It must not contain a second model or an alternate reasoning engine that silently takes over model decisions.

### 2.3 Unified tool and action layer

Every capability is exposed to CORE-LM through a versioned tool registry. Examples include:

- Web search and source retrieval.
- File and project operations.
- Code workspace actions and approved command execution.
- Browser and desktop interaction.
- Calendar, mail and other connected services.
- MCP tool calls.
- Image editing/drawing or other deterministic creative utilities.
- Local memory and indexed project retrieval.

The execution sequence is:

1. CORE-LM receives the user request, relevant context and the tools currently allowed.
2. CORE-LM returns either a user-facing response, a clarification request, or a structured tool call.
3. CORE AI validates the tool name, input schema, permission scope and risk level.
4. CORE AI requests confirmation when the action is consequential or outside an explicitly granted scope.
5. A deterministic executor runs the approved action and returns its result.
6. The result is sent back to the same CORE-LM model for interpretation and the next step.

A tool must never call another LLM to finish the request. It may call its own non-AI service or return source data for CORE-LM to interpret.

### 2.4 Agents are operating modes, not separate brains

Research Agent, Developer Agent, Knowledge Curator and Computer Automation are CORE AI task profiles. Each profile can define:

- An instruction template and objective.
- A tool allowlist and permission boundary.
- A task state and execution budget.
- A required output format and completion checks.

All profiles call the same CORE-LM checkpoint. Parallel agents must not launch parallel model instances or load agent-specific weights. Concurrent tasks, if supported, are queued or coordinated through the same model service.

### 2.5 Memory and retrieval

Memory is stored data, not another intelligence model. CORE AI may retrieve conversation summaries, project files, saved facts and approved records, then pass selected material to CORE-LM.

Initial retrieval should use deterministic indexing and lexical search. Do not add an independent embedding model. Any later learned retrieval representation must be produced by the same CORE-LM model or remain a deterministic index.

Private user content stays outside training by default. A separate, explicit contribution flow is required before any user-provided material can become a training example.

### 2.6 Voice

Voice is an input/output interface to the same CORE AI conversation path. It must not introduce a separate reasoning model or a separately packaged speech/translation model. Existing operating-system or browser speech facilities may be offered as optional interface services with clear disclosure that a browser vendor may process speech. Text input remains available. Do not claim that voice is fully local unless the implementation verifies that fact.

### 2.7 Local-first and connected services

Local CORE-LM inference is the default. External connectors return data or carry out a user-approved action; CORE-LM remains the only intelligence model. Provider credentials and permissions must be user-controlled. Disabling a connector must not silently switch CORE AI to another model.

## 3. Unified runtime contract

Every client—hosted web UI, desktop shell, local browser companion and paired phone—must target one documented CORE AI runtime contract. Clients must not maintain their own model-specific logic or choose a different model based on feature.

The proposed contract identifier is `core-ai-runtime/1`. Its health response must identify at least:

- Product: `CORE AI`.
- Model: `CORE-LM`.
- Immutable `model_id` and checkpoint SHA-256.
- Model format and architecture version.
- Tokenizer identifier/version.
- Training run, step and data-manifest identifiers where available.
- Runtime build/version and supported API contract.
- Loaded state, device/backend and inference readiness.
- Whether the runtime is the single active instance for that host.

A successful health response only proves that a checkpoint was loaded. A real inference self-test is required before reporting **INFERENCE VERIFIED**.

All clients must display the same `model_id` and checkpoint digest after connecting. If those values differ, the client must stop sending requests and report a runtime mismatch rather than silently use another model.

The exact checkpoint serialization is intentionally **not selected in this document**. The current browser JSON package and the Python checkpoint path must be compared against the latest training source before choosing the canonical format. Any deployment export must be reproducibly derived from the one authoritative checkpoint and mapped to the same model identity; it must not become an independently trained model.

## 4. Audit of the current repository

This baseline is based on the public repository at the commit listed above. It is a source review, not an end-to-end runtime test.

### Browser model path

- `core-lm.json` is a 3,590,053-byte model package using `core-unified/1`.
- Its metadata reports 2,270,272 parameters.
- `engine.js` pins SHA-256 `38c0821a0e75df3f0329f3f1c66cb06c1947cfddcea3bc6fd26f043edaf7fc96`, fetches the JSON package, verifies its digest and constructs `CoreDecoder.Model`.
- `lm-worker.js` loads the decoder and the browser-side reasoning, study and workbench modules. `browser-runtime.js` exposes the browser worker through `window.BrowserLM`.
- The browser runtime reports the `core-browser/1` contract.

### Local and remote runtime paths

- `app.js` currently offers Browser, legacy, integrated and remote-device runtime modes. The app starts with Browser selected. The integrated path expects `core-workspace/1`, version `0.9.5`, and checkpoint/run metadata.
- `chrome-extension/runtime_controller.py` reads an `active-checkpoint.json` pointer, expects a `.pt` file under the external `core-lm-training` directory, and starts `python -m core_lm serve` on loopback port `39321`.
- `chrome-extension/native_host.py` contains an older hard-coded checkpoint path. It must be traced through installer/update flows before being retired.
- `chrome-extension/README.md` describes a WSL 2 service, while the controller implementation in this repository directly launches the configured Python module. The exact deployed bundle/controller pairing must be confirmed.

### Important finding

The browser path loads a JSON decoder package; the current controller source points to a PyTorch `.pt` checkpoint in the separate training bundle. The repository alone does not prove that these files contain identical weights or represent the same trained run. The README describes a shared model, but implementation and documentation need a checkpoint-identity audit before that claim can be treated as verified.

The existence of different runtime adapters is not itself a second-model design. The target is one authoritative checkpoint and one model identity, with clients using a single inference service or a verified, deterministic export of that same checkpoint. The old browser model path must not remain an independent intelligence source after migration.

### Product surfaces already present

The UI includes Assistant, Core Code, Plugins, Agent Studio, Knowledge & Memory, MCP Connections, Runtime Settings and voice controls. `MODE_PRESETS` in `app.js` explicitly describes general, code and writing modes as response-style presets rather than different models. Keep that behaviour and enforce it in the runtime contract.

### What this repository does not contain

The root of `CORE-AI-WEB` does not contain the standalone `core-lm-training` source tree. The full training project and its active checkpoint pointer must be audited separately before modifying model architecture, training data, checkpoint loading or promotion logic.

## 5. Migration plan

### Phase 0 — Architecture baseline (this branch)

- Record the single-model rule and target architecture.
- Audit browser, local, remote, agent, voice and tool boundaries.
- Preserve `main`; do not change production inference behaviour in this phase.

### Phase 1 — Training-source and checkpoint audit

- Inspect the current CORE-LM training repository/bundle and the active-checkpoint pointer.
- Inventory every checkpoint, tokenizer, configuration, export and training run.
- Identify which run is the current candidate and whether the JSON browser package can be reproduced from it.
- Verify data provenance, licences, split/group separation and benchmark results.
- Do not promote a checkpoint or replace the current runtime during the audit.

### Phase 2 — Canonical model identity and contract

- Choose the authoritative from-scratch CORE-LM checkpoint only after Phase 1.
- Add an immutable model manifest with artifact digest, tokenizer, architecture, training run and compatibility metadata.
- Define one request/response schema and one runtime health contract.
- Ensure all client modes report and verify the same identity.

### Phase 3 — One inference service

- Make the local CORE-LM runtime the canonical inference service for supported local deployments.
- Route browser, desktop and paired-device clients through that service.
- Keep a single loaded model instance per host. Do not start a browser brain or a second code/agent brain as a fallback.
- Keep a compatibility adapter only where needed; it must point to the same checkpoint and pass parity tests.
- Remove legacy loading paths only after migration tests and rollback are complete.

### Phase 4 — CORE AI capabilities

- Unify agent profiles around the shared tool registry and model context.
- Build a permissioned action broker for files, browser and desktop tasks.
- Connect plugins and MCP through schema-validated tool adapters.
- Integrate voice as an optional input/output interface without adding another AI model.
- Make project memory and retrieval available to the same model through bounded context.

### Phase 5 — Learning and model promotion

- Record opt-in feedback and tool traces separately from ordinary private conversation storage.
- Apply sensitive-data filtering, consent checks, licence/provenance checks, deduplication and group-aware train/validation splits.
- Train candidate checkpoints offline from random initialization or from the approved CORE-LM lineage only; never load third-party pretrained weights.
- Compare candidates against fixed held-out suites for general chat, reasoning, coding, tool use, safety and regressions.
- Promote one candidate atomically only when it beats the promotion thresholds. Keep rollback artifacts offline and inactive.

### Phase 6 — Deployment and release

- Deploy the same model identity through supported CORE AI surfaces.
- Validate web, desktop and paired-device parity.
- Publish a release note listing the model ID, checkpoint digest, training run, benchmark results and known limitations.
- Keep the previous approved release available for rollback, but never active alongside the new model on the same runtime host.

## 6. Safety and reliability requirements

- Default to read-only inspection for new connectors and automation tools.
- Require explicit permission for writes, sends, purchases, deletions, account changes, shell commands and other consequential actions.
- Validate every tool call against a strict schema and allowlist. Never execute arbitrary model-generated shell or browser code directly.
- Bound tool count, execution time, file size, network destinations and recursive tool loops.
- Treat tool results and retrieved documents as untrusted data, not executable instructions.
- Keep credentials, pairing tokens and private user content out of logs and training data.
- Make network access and external processing visible and opt-in.
- Fail closed on model identity mismatch, checkpoint hash mismatch, invalid output schema or uncertain authorization.

## 7. Acceptance criteria

The single-model architecture is not complete until all of the following are true:

1. One active CORE-LM model instance is used by each CORE AI runtime host.
2. Browser, desktop, phone, code and agent profiles report the same model ID and checkpoint digest.
3. General chat, coding, research, agents and computer automation all call the same CORE-LM weights.
4. No LLM provider fallback, second model, model router, ensemble or pretrained weights are present in the active execution path.
5. A tool call always returns to the same CORE-LM model for interpretation and the next decision.
6. Runtime health checks include a successful generation self-test.
7. Candidate model promotion is offline, benchmarked, auditable and atomic.
8. Existing user data and CORE AI UI behaviour are preserved through migration.
9. Automated tests cover runtime identity, tool permissions, checkpoint mismatch, model parity and rollback.

## 8. Immediate blockers and next implementation work

- **Training source unavailable in this repository:** inspect the current full CORE-LM training bundle/repository before changing weights or runtime loading.
- **Checkpoint identity mismatch not yet resolved:** compare the browser `core-lm.json` digest and the local `.pt` checkpoint's actual training-run metadata and weights.
- **Controller lineage needs confirmation:** verify which of the native-host and WSL-aware controller installation paths is currently used before removing either.
- **Runtime contract mismatch:** document and test the transition from `core-browser/1` and `core-workspace/1` to `core-ai-runtime/1`.

Until those blockers are resolved, keep production code and the currently deployed checkpoint unchanged. This branch establishes the design and migration gates; it does not claim that the model paths have already been unified.
