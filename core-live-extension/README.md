# CORE Live Browser Control — developer preview

Separate from the existing CORE AI Runtime Companion and the local Qwen Windows companion. No model or account changes. No web-store publication, no packaged installer.

1. Download the reviewed source archive from GitHub, extract it.
2. On desktop Chrome, open chrome://extensions, turn on Developer mode and choose **Load unpacked**, then select the extracted `core-live-extension` folder. This is Chrome's normal developer installation path; if policy or browser security blocks it, stop rather than override protections.
3. Pin CORE Live Browser Control. Open an ordinary test webpage. Click its toolbar icon (or Alt+Shift+L if available) to arm the current page and open the side panel. This grants temporary activeTab permission, not all sites. Click again when changing pages.
4. Speak using an available installed on-device English speech pack, or type a command. Try **open new tab**, **next tab**, **previous tab**, **open Google**, **close tab** (confirm). **See controls** lists supported visible labels. **See tab** displays one local screenshot on request. **click Details** or **type Hello into Notes** requires a unique supported visible control, current page identity, and review. Close only after saving work. Stop clears the session.

Supported page actions are deliberately narrow: visible ordinary non-form buttons with navigation/disclosure-like labels and empty explicitly labeled Notes/Draft/Scratch/Text/Description fields with autocomplete off. Exact label, no cross-frame or hidden controls, secure/restricted pages, passwords, forms, payments, sends, deletes, arbitrary coordinates, or forced permission bypass. For unknown tasks operate manually. A site's actual effects can vary; a dispatched click is not proof a task succeeded. Only a retained literal field value is reported verified. No general Qwen planning, no whole-desktop observation, no Android/iOS extension support. Screen capture is only the selected visible browser tab, user-requested and not uploaded. Speech recognition is local only where supported; no audio or screenshot is stored or transmitted by this extension. Use the separate Windows companion for approved local screen analysis.

Source test workflow uses actual Chromium extension APIs and a controlled fixture. Physical microphone and real user browser installation are not validated by simulated speech tests.

## Optional local Qwen guidance (research until validated)

This does not change or automate the direct browser control commands. Install the verified Qwen files once using the CORE Live setup; stop the regular local CORE Live Qwen companion first to avoid loading it twice. At the extracted source folder run:

```
python tools/extension_vision_bridge.py --extension-id YOUR_INSTALLED_ID
```

The exact installed ID appears in the extension's Local Qwen section. Type YES in the console, then in the extension arm a selected tab, expand Local Qwen, click Allow local connection, paste the one-time local token and Pair. Use Ask Qwen with one tab screenshot or Speak to Qwen · one tab screenshot. Each explicit gesture sends one bounded selected-tab image + task only to the fixed local service; the output is a suggested location/text, not an executed action. Never share passwords, payment pages or private material unintentionally. Stop revokes pairing and clears the frame; close the local console if cancellation is unconfirmed. Pairing expires after 15 minutes, stays in memory only, and may clear if the browser worker stops. No paid API or remote screen upload. Read [pairing architecture and limits](../docs/architecture/CORE-LIVE-EXTENSION-VISION.md).
