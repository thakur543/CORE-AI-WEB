# CORE AI — Browser Workspace

A responsive browser preview of CORE AI's neural workspace. This repository contains only the static web frontend. The original desktop application and CORE-LM source remain in the private `CORE-AI` repository.

## Deploy with GitHub Pages

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Select branch `main` and folder `/(root)`, then save.
4. After GitHub Pages finishes publishing, open:

   https://thakur543.github.io/CORE-AI-WEB/

## Connect to local CORE-LM

This static web page does not host or execute the model. To use chat:

1. Start the CORE-LM HTTP runtime on your computer.
2. Ensure it exposes `GET /health` and `POST /generate`.
3. Ensure it accepts browser-origin requests with appropriate CORS headers, including the `OPTIONS` preflight for JSON POST requests.
4. Open the connection icon in the page and enter the local runtime base URL. The default is `http://127.0.0.1:39321`.

Expected generation request:

```json
{
  "prompt": "Your prompt",
  "max_new_tokens": 256,
  "temperature": 0.8,
  "top_k": 40
}
```

The UI recognizes text output in `text`, `output`, `response`, `generated_text`, or `content`.

## Scope and limitations

- Responsive dark workspace, starter prompts, chat composer, runtime status, and configurable local endpoint.
- No cloud providers or API keys are used in this frontend.
- Browser conversation history is not persisted.
- Web Intelligence, Projects, Plugin Studio, attachments, plugin execution, computer automation, MCP, and full Electron feature parity are not implemented in this preview.
- The browser does not add CORS support to CORE-LM. If the local server does not support browser-origin requests, chat will require a CORS-enabled local bridge.
