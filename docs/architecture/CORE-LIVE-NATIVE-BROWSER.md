# Native CORE Live browser adapter (draft)

No extension. This optional module is for the separate Windows overlay. It never runs in GitHub Pages and does not introduce a second model or remote service.

`BrowserSession.arm(external_cancel)` opens a native consent dialog, then the user focuses one ordinary installed Chrome or Edge window within five seconds. It checks secure desktop, standard (non-elevated) process token, installed path, top-level HWND, process creation time, UI Automation root and bounds. The browser-native tab strip must expose a stable selection and every visible TabItem, no web document or text value is inspected.

`prepare(task)` supports open new tab, next tab, previous tab, close tab. It captures the tab identity and selection; `confirm(token, external_cancel)` asks for explicit native consent then requires refocus on the same window and identical state. One fixed browser shortcut is sent and tab creation, selection or closure must be verified. Last tab cannot be closed, unknown/failing layouts remain manual. `run_task(task,flag)` combines prepare and native confirmation. `reset()` cancels pending actions. Session 5 minutes, max 12 actions, proposal 30 seconds. No arbitrary shortcuts, URL/credential input, page click/type, shell/clipboard, background screen observation, private/elevated browsing or external send. A browser's UIA support may differ across versions. No guarantee on user's device until actual verification.

The Windows runner test creates and removes an ephemeral standard (not administrator) local CI user and starts installed Chrome/Edge on a harmless local fixture; it does not weaken production elevation or desktop guards. If actual browser evidence fails, this adapter stays draft; mocked contracts alone are not sufficient.
