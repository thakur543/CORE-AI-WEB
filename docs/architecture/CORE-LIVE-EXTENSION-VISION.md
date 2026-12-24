# Research: local extension-to-Qwen observation bridge

This draft does **not** change the current browser extension or native CORE Live
companion, and must not be merged without real browser and model verification.

The user must already have verified local Qwen model files (same setup as CORE
Live); stop the other Qwen companion before testing this service to avoid
duplicating CPU memory. On Windows run the research command:

```
python tools/extension_vision_bridge.py --extension-id ID
```

Use the exact installed extension ID shown on chrome://extensions or
edge://extensions. Type YES at the console when ready. A 256-bit random token
is printed only to this local console and must be entered only into the
trusted, locally installed extension. It is not saved or discoverable by GET.
The server is loopback-only, fixed port 39330; token expires in 15 minutes,
Stop or Ctrl+C revokes and cancels the active model request.

The service supports only JSON POST `/pair`, `/infer` (one explicitly selected
PNG and task, random request ID), and `/stop`. Exact host and extension origin,
one-time pairing, token, request cap, single pending operation, no replay.
No wildcard CORS, no credentials, no arbitrary URL, no native/controller route,
no cloud or persistent screenshot/chat/token. A Qwen native-action proposal is
filtered to a read-only explanation. The model's guide marker and summary are
untrusted suggestions, not executable clicks or typed text.

A production extension integration should add optional loopback-only host
permission, request it only on an explicit Pair button, constrain CSP to
http://127.0.0.1:39330, use no content-script-to-fetch bridge or externally
connectable messaging, hold tokens in RAM only, and fetch only through its
privileged service worker. Before sending, display explicit selected-frame
consent and downscale the selected tab screenshot to the existing bounded PNG
format; cancel on tab/session change. Send no site credentials or private
screen by default. The current fixture has test-only granted host permission;
its successful network request is not proof of the final extension's runtime
permission UX. An unpacked extension may have a different ID after its path
changes; re-pair explicitly. Exact extension origin is defense in depth, not
an authentication secret; the expiring random token is essential.

Actual browser/Windows inference proof must precede any user-facing release.
No remote screenshot upload, broad native actions, phone control, or general
browser automation is enabled by this isolated research.
