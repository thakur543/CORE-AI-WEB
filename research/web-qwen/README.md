# CORE Live browser-local Qwen research (not a release)
 
The existing Windows companion already provides real local Qwen in a browser
at its private same-origin loopback URL. The public CORE AI PWA cannot directly
call that privileged API or control other apps. Do not weaken CORS, CSRF, native
approval or loopback-only protections.

This isolated research folder evaluates entirely device-local image inference
inside a compatible browser. It is **not linked or deployed to the public app**.
There is no remote inference, account, subscription, or model substitution.

## Pinned inputs

- Original model: Qwen/Qwen3.5-4B, Apache-2.0.
- Hugging Face staff [WebGPU demo](https://huggingface.co/spaces/webml-community/Qwen3.5-WebGPU)
  source revision dd12886a2abdf4677cf96e1f46ecea3ee404278c uses
  Transformers.js 4.2.0, Qwen3_5ForConditionalGeneration, q4 embedding
  and decoder, fp16 vision encoder.
- [ONNX Community conversion](https://huggingface.co/onnx-community/Qwen3.5-4B-ONNX-OPT)
  pinned revision bb072268d0912bdc5cf4f41c8c6f53a03fd68624. Exact
  14-file size and SHA-256 manifest records Hub LFS hashes and direct
  hashes of metadata. Total 3,797,077,165 bytes (3.80 GB decimal, ~3.54 GiB).
  Browser weights are a separate ONNX representation; existing GGUF
  companion downloads are not compatible. No auto-download.
- Runtime package tarball SHA-512 integrity pins in prepare_runtime.py
  match official npm package metadata. No npm lifecycle scripts or
  external runtime imports. Runtime preparation copies only reviewed files
  and replaces two known bare module specifiers with bundled local paths.

## Reproduce on test hardware

From the checkout on a test computer, run
`python research/web-qwen/prepare_runtime.py` (runtime files only).
Serve this folder from localhost or HTTPS:
`python -m http.server 8765 --bind 127.0.0.1 --directory research/web-qwen`.
Open http://127.0.0.1:8765/ . The page imports the pinned library and uses
the actual browser adapter and storage estimates, with conservative
shader-f16, large buffer, non-fallback and memory gates. A passing gate is
not a guarantee of adequate GPU RAM or successful inference.

Only after you click **Download and verify local model** will the model
files download, and the worker streams SHA-256 verification and browser
OPFS storage. Files are rehashed on future sessions. Once prepared, the
inference worker refuses remote fetches and uses only verified model files
plus local vendor runtime. Only after model load may you select an image
or manually capture one frame. Capture ends immediately; the task and frame
are transferred only into this local browser worker, not uploaded. Stop
terminates the worker and clears the frame/task; verified model files remain
in browser storage. Clear site data to remove the downloads. Browser storage
may be evicted by the OS. This draft does not add voice or device-control tools.

The automated test uses a real browser and imports actual pinned runtime.
Only an actual compatible hardware adapter enables downloading or inference;
it asks Qwen about a synthetic blue square, with a network check before setup
and after model readiness. If blocked on free CI, the test explicitly says
**4B inference could not be verified**, not that Qwen passed. Cloud device
inspection found no physical GPU. Do not enable unsafe browser flags or
force software GPU on user hardware as a workaround.

## Release gate

A real successful synthetic image inference in this exact research setup,
then additional held-out grounding, local privacy and Stop tests on the
user's hardware, are required before considering an integration. Public
website stays unchanged; browser-based Windows companion remains the
verified free local route. Even genuine WebGPU inference cannot control
other apps without a separately permissioned native companion.
