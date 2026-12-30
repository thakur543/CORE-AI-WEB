# CORE Live Browser Control — developer preview

Separate from the existing CORE AI Runtime Companion and the local Qwen Windows companion. No model or account changes. No web-store publication, no packaged installer.

1. Download the [CORE AI source archive](https://github.com/thakur543/CORE-AI-WEB/archive/refs/heads/main.zip) and extract it.
2. On desktop Chrome or Edge, open chrome://extensions or edge://extensions, turn on Developer mode and choose **Load unpacked**, then select the extracted `core-live-extension` folder. This is Chrome's normal developer installation path; if policy or browser security blocks it, stop rather than override protections.
3. Pin CORE Live Browser Control and refresh [CORE AI](https://thakur543.github.io/CORE-AI-WEB/). Choose **Start Live** on a desktop browser that supports the floating bar. Leave the original tab open.
4. Switch to an ordinary website you trust in the same window. Select the extension or press **Alt+Shift+L** on that page. ON means that you allow voice navigation and guided display changes on this tab for up to five minutes. No other website receives this grant. Switch tabs, navigate, return the bar to CORE, press the toolbar button again or use Stop to revoke. Do not grant access on a sensitive page.
5. Say “Click Details” or “Tap Show more”. Look for a mint arrow moving toward a single visible, exact match. Moving your pointer, pressing a key or scrolling during the animation cancels it. After a click the bar reports whether it detected a change. A changed page cannot establish that the requested task succeeded.

## Find a display switch in version 0.6

Ask **Where do I turn on dark mode?** on the selected tab. CORE highlights one visible control and reads the state it reports. Check the highlight. If you want to change it, say **Turn it on** or **Turn it off** as your next voice turn within 15 seconds. Asking where it is cannot change it. An already correct setting needs no click. If the site changes the control, ask again. CORE verifies the state reported by the same button. It cannot prove that the page looks different or that another visit will keep that setting.

The supported English labels are Dark mode, Night mode, High contrast, Large text, Reduce motion, Compact view, Line numbers, Word wrap and Gridlines. Try **Line numbers कहाँ है** followed by **इसे ऑफ करो**, **Word wrap kahan hai** then **Ise on karo**, or **Gridlines ఎక్కడ ఉంది** then **దాన్ని ఆన్ చేయి**. Recognition depends on the selected language and installed voice pack.

The page needs a visible button outside a form or dialog with matching text and an explicit two-state [switch](https://www.w3.org/WAI/ARIA/apg/patterns/switch/) or [toggle button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) state. A generic “click that” cannot activate a display suggestion. CORE cannot change browser, operating system, account or security settings through this feature. Use trusted sites only. Website code can give a button a misleading label or attach an unexpected effect.

## A tab inside a named panel in version 0.5

Say **Show me the Yearly tab in the Chart options panel** or **In Chart options panel, select Yearly tab**. With English control labels you can also say **Chart options panel mein Yearly tab kholo**, **Chart options पैनल में Yearly टैब दिखाओ** or **Chart options ప్యానెల్ లో Yearly ట్యాబ్ తెరువు**. This requires an active grant on the selected site. Recognition quality depends on your browser and voice language.

CORE opens the exact named disclosure only if needed, then looks for a unique visible tab and its linked content inside that same panel. It ignores a matching tab elsewhere. A replaced parent, duplicate, missing control or link to another panel stops the task. A section already opened may stay open. Refresh CORE after updating the extension. The browser permissions are unchanged.

## Other voice commands

- Say **Expand Chart options then select the Yearly tab then verify Yearly is selected**. Up to four steps can target visible, named disclosures and tabs. A step can reveal the next control. Use **Collapse Chart options** to close it.
- Ask **Is Chart options expanded?** to check without clicking. Supported checks include **Verify Chart options is collapsed** and **Check that Yearly is selected**.
- When a control already has the requested state, CORE skips the click. Otherwise it checks the same control and panel for a stable result. A missing, ambiguous or unverified step ends the sequence. Check the page and give a fresh command to continue.
- When listening for corrections is enabled and local speech is available, say **Wait** during a sequence. To replace the remaining steps, try **Actually, collapse Chart options instead**. Only a final correction naming another supported state change or check on the same selected tab can continue the task. Moving the pointer, pressing a key, scrolling or switching tabs also interrupts the sequence. Stopping cannot undo a click already delivered.
- With an older unpacked copy, replace the extension folder with this version, reload it in the browser’s extensions page, then refresh CORE AI. The permission list is unchanged.

- Say **Show numbers** to label up to 20 supported visible controls. Say **Click number two** within 15 seconds. This also works for duplicate labels.
- Say **Point to Details** to highlight one exact match without clicking. Say **Click that** while the highlight is visible. Use **Clear highlights** to dismiss it.
- Say **Scroll down**, **Scroll up**, **Scroll to top** or **Scroll to bottom** to move the selected page.
- Say **Click Travel dates** for an accessible disclosure button linked to a local panel. Common button, icon, link and tab suffixes are optional.
- Changing tabs, navigating or stopping ends control. Moving, replacing or disabling a marked element prevents activation. Refresh CORE AI after reloading an older unpacked extension.

The helper script loads only on the hosted CORE project. The extension accepts up to four explicit navigation instructions from the top-level CORE workspace with a floating session. The browser grants activeTab on the chosen target where the action is checked. It never forwards page text, fields, screenshots or a URL to the bar. Direct clicks support common navigation buttons, selected same-origin links and named sections. For example, say “Click Dimensions” on an expandable HTML summary or “Click Game rules tab” on a tab linked to its own content panel. Use the exact visible name. There are no global host permissions. Excluded targets include forms, sensitive actions, hidden and obscured controls, other frames and ambiguous labels. A website can assign unexpected behavior to a supported control.

With no floating session, select the extension on the target to open its side panel. Reviewed clicks, tab navigation, explicitly requested captures, and reviewed literal entry into an empty Notes, Draft, Scratch, Text or Description field with autocomplete off are available there. No page data is uploaded. Physical microphone reliability and user installation require separate device tests.
