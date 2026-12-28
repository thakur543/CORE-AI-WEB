# CORE Live Browser Control — developer preview

Separate from the existing CORE AI Runtime Companion and the local Qwen Windows companion. No model or account changes. No web-store publication, no packaged installer.

1. Download the reviewed source archive from GitHub, extract it.
2. On desktop Chrome, open chrome://extensions, turn on Developer mode and choose **Load unpacked**, then select the extracted `core-live-extension` folder. This is Chrome's normal developer installation path; if policy or browser security blocks it, stop rather than override protections.
3. Pin CORE Live Browser Control and refresh [CORE AI](https://thakur543.github.io/CORE-AI-WEB/). Choose **Start Live** on a desktop browser that supports the floating bar. Leave the original tab open.
4. Switch to an ordinary website you trust in the same window. Select the extension or press **Alt+Shift+L** on that page. ON means that you allow automatic navigation clicks on this tab for up to five minutes. No other website receives this grant. Switch tabs, navigate, return the bar to CORE, press the toolbar button again or use Stop to revoke. Do not grant access on a sensitive page.
5. Say “Click Details” or “Tap Show more”. Look for a mint arrow moving toward a single visible, exact match. Moving your pointer, pressing a key or scrolling during the animation cancels it. After a click the bar reports whether it detected a change. A changed page cannot establish that the requested task succeeded.

The helper script loads only on the hosted CORE project. The extension accepts a navigation label from the top-level CORE workspace with a floating session. The browser grants activeTab on the chosen target where the action is checked. It never forwards page text, fields, screenshots or a URL to the bar. Direct clicks support a short set of navigation and disclosure names on ordinary buttons, same-origin links, tabs and summaries. There are no global host permissions. Excluded targets include forms, sensitive actions, hidden and obscured controls, other frames and ambiguous labels. A website can assign unexpected behavior to a supported control.

With no floating session, select the extension on the target to open its side panel. Reviewed clicks, tab navigation, explicitly requested captures, and reviewed literal entry into an empty Notes, Draft, Scratch, Text or Description field with autocomplete off are available there. No page data is uploaded. Physical microphone reliability and user installation require separate device tests.
