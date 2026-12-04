# CORE AI — Browser Workspace

The public browser interface for the CORE AI project.

## Website
https://thakur543.github.io/CORE-AI-WEB/

## Start local CORE-LM from the website

CORE-LM runs on your Windows computer at `127.0.0.1:39321`. The website uses a Python Local Runtime Controller at `127.0.0.1:39322`, started by a current-user Windows Scheduled Task. It does not use Chrome Native Messaging or a custom executable.

### Setup from the complete Windows bundle
1. Extract the complete `CORE-AI-FINAL-COMPLETE` bundle to a permanent folder. Keep `core-ai-desktop`, `core-lm-training` and `chrome-extension` together.
2. Run `INSTALL-CORE-AI-LOCAL-CONTROLLER.bat` from the root of that complete bundle. Do not download the individual PowerShell script into a temporary folder; it needs the bundled Python controller and model source next to it.
3. For the browser chat, train a v0.2 checkpoint first by running `TRAIN-CORE-LM-0.2.bat`. The browser controller intentionally refuses to load the old five-step v0.1 demo checkpoint.
4. Refresh https://thakur543.github.io/CORE-AI-WEB/, allow Loopback Network access for this site if Chrome asks, and click **Start CORE-LM**.

### Security
- Controller binds only to `127.0.0.1:39322`; model service binds only to `127.0.0.1:39321`.
- Requests must carry the exact `https://thakur543.github.io` Origin and the expected local Host header.
- The browser can request only status/start/stop/restart; it cannot supply shell commands or filesystem paths.
- The Windows Scheduled Task runs under the current user with limited privileges.

## CORE-LM 0.2 limitations

The browser sends explicit `<|user|>`, `<|assistant|>` and `<|end|>` markers. The tokenizer and checkpoint from each v0.2 run must remain paired. The included starter dataset is original synthetic demonstration material (about 16,000 prepared BPE tokens) and is not large enough for a capable assistant. A 1,500-step CPU baseline reduced validation loss, but its fixed-prompt samples were still mostly fragments; that checkpoint was not included as active. Add a substantially larger, accurate, rights-cleared corpus before expecting useful conversational output.

The public browser build does not include active plugin execution, MCP transport, persistent memory or desktop automation.
