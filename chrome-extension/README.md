# CORE AI Local Runtime Controller

The current browser website no longer uses Chrome Native Messaging. On Windows, use the Python loopback controller instead:

- `INSTALL-CORE-AI-LOCAL-CONTROLLER.ps1`: installs a current-user Scheduled Task and starts the Python controller.
- `runtime_controller.py`: loopback-only HTTP controller on `127.0.0.1:39322`.
- `REMOVE-CORE-AI-LOCAL-CONTROLLER.ps1`: removes the Scheduled Task.

The older Chrome extension and Native Messaging files remain in this folder for reference, but are not required by the current website. This replacement avoids an unsigned custom EXE, which Windows Application Control may block.

The controller accepts only the exact CORE AI website Origin, the expected loopback Host, JSON requests and fixed status/start/stop/restart actions. It never accepts arbitrary shell commands or paths.
