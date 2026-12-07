# CORE AI Local Runtime Controller

The hosted CORE AI website talks to a Windows loopback controller at `127.0.0.1:39322`. In the current full-bundle runtime, this controller uses Python's standard library only and delegates model lifecycle operations to a Linux `core-lm.service` inside Ubuntu WSL 2. Windows PyTorch is not imported.

For the current setup, apply `CORE-AI-WSL-PERSISTENT-RUNTIME-0.1.zip` to the complete `CORE-AI-FINAL-COMPLETE` bundle, then run `INSTALL-CORE-AI-WSL-RUNTIME.bat` once from the bundle root. This creates the systemd service, starts it, and registers user-level Windows sign-in tasks for WSL and the controller.

The one-time installer requires the local training project and the Linux `~/.venvs/corelm` environment. This standalone browser repository does not include that model/training folder. The old Windows-PyTorch controller installer has been retired.

The full bundle's WSL-aware controller preserves local loopback controls and the separate token-protected Remote Device Mode gateway. The model server binds to `127.0.0.1:39321`; the controller binds to `127.0.0.1:39322`.
