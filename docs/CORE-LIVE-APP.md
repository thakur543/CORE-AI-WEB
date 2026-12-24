# CORE Live in the installed CORE AI web app

This public browser preview adds a real, local screen and screenshot workspace with no external brain or download: **CORE Live · preview** in the sidebar. It works in the same PWA/website, keeps the 2.55M CORE-LM, and does not send pixels to any model or service.

- Desktop supported browsers: select a window or screen from the browser prompt. No audio. Freeze creates one downscaled still in RAM and stops sharing. Stop, close, account lock, page hide, and tab background clear media and text; late permissions/results are ignored. Do not capture sensitive data.
- Phone: select an existing PNG, JPEG, or WebP screenshot under 10 MB for local preview. No other apps or phone screen control.
- Text task: copy it or use **Use text in assistant** to fill an empty active assistant draft. It never auto-sends, replaces an existing draft, or transfers screenshot pixels.
- Voice: explicit local-only SpeechRecognition only when browser reports the language already available locally; no network fallback or automatic download. Otherwise type.
- The separate Windows local companion from draft PR #8 may optionally download the verified Qwen3.5-4B GGUF plus vision projector (~3.43 GB). It passed three synthetic CPU grounding/action-proposal tests (~72–112 seconds), not native-device integration tests. Start the previously reviewed Python companion independently, then the public panel's link navigates to its separate loopback page. No cross-origin requests, bridges or screen transfers.
- Community Qwen ONNX/WebGPU conversions are multiple GB and browser/GPU capabilities vary. No browser model download or inference is enabled until a real, reproducible browser smoke and explicit opt-in are available. No external cloud AI.
- This does not perform autonomous clicks, typing, screen interpretation in the public app, or phone control. Do not bypass download/security warnings or claim a speed equivalent to Skydive.
