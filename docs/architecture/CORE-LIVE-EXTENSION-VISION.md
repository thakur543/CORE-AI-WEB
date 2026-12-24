# Research: local extension-to-Qwen observation bridge

This draft integrates the existing browser extension with a separate read-only local Qwen bridge; it leaves the native CORE Live controller unchanged. Do not release until actual extension/browser/model verification and review.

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
PNG and task, random request ID), as a short asynchronous start, `/result` for bounded polling to avoid a long-lived MV3 fetch, and `/stop`. Exact host and extension origin,
one-time pairing, token, request cap, single pending operation, no replay.
No wildcard CORS, no credentials, no arbitrary URL, no native/controller route,
no cloud or persistent screenshot/chat/token. A Qwen native-action proposal is
filtered to a read-only explanation. The model's guide marker and summary are
untrusted suggestions, not executable clicks or typed text.

The extension adds optional loopback-only host permission, requests it only through an explicit **Allow local connection** button, constrains CSP to
http://127.0.0.1:39330, use no content-script-to-fetch bridge or externally
connectable messaging, hold tokens in RAM only, and fetch only through its
privileged service worker. Before sending, display explicit selected-frame
consent and downscale the selected tab screenshot to the existing bounded PNG
format; cancel on tab/session change. Send no site credentials or private
screen by default. The current fixture has test-only granted host permission;
its successful network request is not proof of the runtime permission prompt. Integration CI additionally tests the actual extension source with a test-only pre-approved optional permission to model a user grant; no host permission is required in the released manifest. An unpacked extension may have a different ID after its path
changes; re-pair explicitly. Exact extension origin is defense in depth, not
an authentication secret; the expiring random token is essential.

After arming an ordinary selected browser tab, expand Local Qwen, allow local connection, then pair the masked one-time token. Use Ask Qwen with one tab screenshot or Speak to Qwen (one screenshot). The worker caps/polls one explicit frame; tab changes invalidate pending results and revoke pending turns. Only the model summary and suggested marker on the captured still are shown. No model pointer becomes a click; use existing explicitly reviewed direct browser commands if you choose. Stop clears the displayed frame, invalidates the worker pairing token and asks bridge to revoke; if unconfirmed, stop the local console. MV3 worker idle shutdown can require re-pairing; restart the bridge. No token is saved. Actual browser/Windows inference proof must precede any user-facing release.
No remote screenshot upload, broad native actions, phone control, or general
browser automation is enabled by this isolated research.
