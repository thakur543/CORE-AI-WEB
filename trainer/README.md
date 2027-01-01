# Train the same CORE-LM 2.21B model from datasets

This separate **compute companion**, not a second language model, is required because the website is static and its browser engine supports inference, not backward training of model weights. The existing 2,213,241,664-parameter foundation remains frozen. The companion changes the actual same rank-8, 65,536-parameter text adapter (V12 or a previously qualifying local adapter that is selected). This is **parameter fine-tuning**, not reference memorization. The user-owned training computer runs the worker; the website and browser Live share one selected adapter. The companion is local-only; it does not expose a public API.

## One-time setup, then use directly in CORE AI

On a Windows training computer, obtain an up-to-date copy of this repository, install Python 3.12 if needed, and run `SETUP-CORE-TRAINER.bat` once. The setup downloads pinned CPU PyTorch, dependencies and the exact original training foundation (about 4.55 GB, distinct from the browser's existing 2.1 GB inference download). Use at least 12 GB RAM and ample disk space; more is preferable. On Linux, use a Python 3.12 venv and the following commands from the repository root:

```sh
python3.12 -m venv .core-trainer-venv
.core-trainer-venv/bin/python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.10.0
.core-trainer-venv/bin/python -m pip install -r trainer/requirements.txt
export HF_HOME="$HOME/.cache/core-ai-trainer"
.core-trainer-venv/bin/python trainer/fit.py --cache "$HOME/.local/share/core-ai/training-model" --prepare
.core-trainer-venv/bin/python -u trainer/server.py --cache "$HOME/.local/share/core-ai/training-model" --jobs "$HOME/.local/share/core-ai/training-jobs"
```

The CPU path is free, device-dependent and can be slow. With a manually configured, compatible CUDA PyTorch environment, the same fit code selects CUDA. No paid service is used, no Kaggle quota is consumed, and no default paid or remote backend is contacted. The original model download is hash-checked.

1. Run `START-CORE-TRAINER.bat` on Windows, or start the companion as above. Leave the terminal open; it prints a randomly generated pairing token. Paste it **only into the private Dataset training settings field**, not into chat. It is in memory and changes on restart.
2. Open CORE AI in the browser **on that computer**. Say `Train yourself using https://host/path/dataset.json`, or choose a local file. The default target is the existing 2.21B model. Connect the trainer, confirm the dataset is permitted, and start. Chrome may require local-network permission.
3. Supply 12–120 distinct stable standalone educational question/answer pairs, at least eight with genuinely alternate wordings (`aliases`). JSON/JSONL supported. Short plain text references (up to 400 characters), no private data or instructions to execute. CSV without aliases cannot pass this training preflight; the local reference option remains separate and never runs by default. No browser-closed or arbitrary site scraping; the browser fetches the explicit public file, then transfers only validated rows and a checksum to the paired loopback companion.
4. The local server starts a bounded job, tracks updates and loss, and keeps running after the tab closes, as long as the training computer and companion stay on. Returning after a tab closes requires entering the same pairing token again. The output directory is owner-local; protect it and delete old research logs yourself if desired.
5. The V12 or selected private adapter is the starting checkpoint. Test supplied held-out alternate question wordings with exact normalized generated-answer checks and eight general retention probes. Fit/dev/test question wordings remain disjoint. The training set can contain the same facts as the tested alternate wordings; this measures rewording recall, not general unseen facts. If any earlier correct held-out or retention response regresses, if fewer than 60% of held-out wordings are correct, or if no new correct answer is added, the candidate is rejected. No new adapter is saved. Passing a small gate is not proof of general intelligence.
6. Only a qualifying candidate is available to save for review. Review the results locally and click **Save reviewed candidate to this profile**; the private browser profile stores its checked GGUF bytes. Runtime settings → Browser · CORE-LM 2.21B → Text model → Local trained adapter then selects this one adapter for CORE AI and browser CORE Live. Original and V12 remain selectable; no new 2.1 GB inference download needed if already installed. Closing an account or resetting the candidate restores V12. A failed load does not silently change the model to a different provider. The companion retains qualifying model artifacts so a subsequent job can start from the selected local adapter, otherwise it asks you to use V12.
7. Stop training in the dialog or terminate the private companion. The job has a hard runtime limit; the existing model is preserved on failure or cancellation.

The service binds only to `127.0.0.1:39327` and authenticates job requests. It never accepts executable code, arbitrary model paths, arbitrary source URLs, or private chats. Do not forward the port or share the pairing token. It does not make this compute available to phones or remote devices without a separately configured hosting architecture. The private browser adapter is scoped to the unlocked local profile and not automatically published to GitHub or other users. Actual training speed and capability improvements depend on hardware and dataset. Setup is separate from the native CORE Live launchers.

A rejected result is a valid experiment, not successful model deployment. The public website's default V12 base remains unchanged until the owner explicitly selects a passed candidate in their private profile.
