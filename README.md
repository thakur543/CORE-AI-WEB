# CORE AI — Browser Workspace

The public Chrome interface for CORE AI. The Electron app and model-training project remain separate.

## Website
https://thakur543.github.io/CORE-AI-WEB/

## Start and stop local CORE-LM from the website

The website is static and does not host your model. CORE-LM runs on your Windows computer at `http://127.0.0.1:39321`.

The website's Start, Stop and Check Status controls use a local Python controller at `http://127.0.0.1:39322`. The controller runs as a current-user Windows Scheduled Task and starts the already-installed Python interpreter directly. This avoids Chrome Native Messaging and avoids a custom unsigned launcher executable.

### One-time setup
1. Keep your extracted `CORE-AI-FINAL-COMPLETE` folder in its current location, including `core-lm-training` and `chrome-extension`.
2. Open PowerShell and run the installer from the latest GitHub version:
   ```powershell
   $u=Join-Path $env:TEMP 'INSTALL-CORE-AI-LOCAL-CONTROLLER.ps1'; Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/thakur543/CORE-AI-WEB/main/chrome-extension/INSTALL-CORE-AI-LOCAL-CONTROLLER.ps1' -OutFile $u; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $u
   ```
3. Refresh the CORE AI website and click **Check status** or **Start CORE-LM**.
4. On first connection, Chrome may ask to allow Loopback Network access. Allow it only for the CORE AI website.

To remove the local controller, run `chrome-extension/REMOVE-CORE-AI-LOCAL-CONTROLLER.ps1` from the extracted bundle.

### Security boundaries
- The controller binds only to `127.0.0.1`, not the LAN.
- It accepts browser requests only with the exact `https://thakur543.github.io` Origin and `127.0.0.1:39322` Host.
- It accepts only status/start/stop/restart actions; the browser cannot pass a command, executable or filesystem path.
- CORE-LM binds to `127.0.0.1:39321`.
- The controller resolves `core-lm-training/runs/active-checkpoint.json` after a v0.2 training run, and falls back to the original demo checkpoint only if no v0.2 checkpoint is selected.
- Stop only targets a process whose command line is verified as the configured CORE-LM server/checkpoint. Other listeners are left untouched.
- The controller runs under the current Windows user with limited privileges; no administrator rights or security-policy changes are required.

## CORE-LM 0.2 chat format

The browser sends the same explicit turn markers used by the v0.2 training pipeline: `<|user|>`, `<|assistant|>`, and `<|end|>`. Train and evaluate with that same tokenizer and chat format. The model and tokenizer saved in each run must stay paired.

The v0.2 starter corpus is synthetic demonstration material and is not large enough for a capable general-purpose assistant. Add more accurate, varied, rights-cleared text and conversations to the Windows training bundle, run its preparation/training commands, then Stop and Start CORE-LM from this website to load the new active checkpoint.

## Scope
- Command Center layout and styling.
- Local chat routed to the experimental CORE-LM `/generate` endpoint.
- Runtime health check, checkpoint status and explicit local connection.
- Web search, agents, plugin execution, persistent memory, MCP execution and computer automation are preview surfaces in this browser build.

CORE-LM remains an experimental, small from-scratch model. Output quality is limited.
