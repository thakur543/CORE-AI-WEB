# CORE AI Local Runtime Controller

The current CORE AI website uses a local Python controller on Windows instead of Chrome Native Messaging.

For a working install, use the matching `chrome-extension` folder inside the **complete Windows bundle**, with the neighbouring `core-lm-training` folder present. Run `INSTALL-CORE-AI-LOCAL-CONTROLLER.bat` from the bundle root. The PowerShell installer validates Python/PyTorch/NumPy, safely updates an existing controller Scheduled Task, and starts the controller on `127.0.0.1:39322`.

- `runtime_controller.py`: loopback-only HTTP controller.
- `INSTALL-CORE-AI-LOCAL-CONTROLLER.ps1`: full-bundle installer.
- `REMOVE-CORE-AI-LOCAL-CONTROLLER.ps1`: removes the Scheduled Task.
- `INSTALL-CORE-AI-CHROME-COMPANION.bat` at the bundle root is a compatibility alias to the local-controller installer.

The current controller requires a v0.2 checkpoint selected in `core-lm-training/runs/active-checkpoint.json`; it does not silently use the tiny v0.1 demo. The browser website and training pipeline use the same role markers and checkpoint tokenizer format.

The older files `manifest.json`, `background.js`, `native_host.py` and related popup/Native Messaging scripts are retained only as historical files and are not required by the current hosted website. Do not register them.
