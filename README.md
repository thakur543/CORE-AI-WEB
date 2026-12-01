# CORE AI — Browser Workspace

The public Chrome interface for CORE AI, using the original **Command Center** visual system from the desktop source bundle. This repository contains only the browser-facing HTML, CSS, JavaScript and logo asset. The Electron app and model-training project remain separate.

## Website
https://thakur543.github.io/CORE-AI-WEB/

## Connect Chrome to local CORE-LM
The website is static and does not host your model. CORE-LM must run on your computer at http://127.0.0.1:39321.

The local server must expose GET /health and POST /generate, run with a valid .pt checkpoint, bind to 127.0.0.1 only, and allow CORS only from https://thakur543.github.io.

The CORE-LM server from the uploaded source bundle originally had no CORS support. Use the patched server.py and START-CORE-LM-FOR-CHROME.bat from the CORE AI browser connection fix bundle. Start the service, open the website, and click Connect CORE-LM. Chrome may prompt for Loopback Network access on first use; allow it only for this CORE AI site.

The browser uses targetAddressSpace: 'loopback' for the localhost connection and does not call the local runtime automatically on page load.

## Scope
- Restored Command Center layout and styling.
- Custom geometric CORE AI aperture mark in SVG.
- Chat routed to the experimental CORE-LM /generate endpoint, with short session history.
- Runtime health check, checkpoint status and explicit local connection.
- Web search, agents, plugin execution, persistent memory, MCP execution and computer automation are preview/roadmap surfaces, not active browser functionality.

CORE-LM remains an experimental, small from-scratch model. Output quality is limited.
