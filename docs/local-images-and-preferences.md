# Images and learning in CORE AI and browser CORE Live

Try “Draw a square mountain lake at night” in chat or Live. Then say “Make it sunset.” The built-in scene renderer runs in the browser. Use **New version** for a different composition, **Edit** to adjust the image and **Download PNG** to keep it. The floating bar shows a preview. Click it to open the controls in CORE. Live and chat keep separate image contexts. Stopping Live clears its preview and revision context.

## Optional image generator

For a custom illustration, photo or generative revision, run a compatible local generator on the same computer. With the CORE Images companion, read the license, extract the package, run Start-CORE-Images.cmd and wait for Ready. First setup downloads approximately 2.9 GB of model files plus Python dependencies. In **Runtime settings**, turn on **Local image service** for this tab. If the browser asks to connect to a local app, check the site and address first. The generator uses a separate diffusion model. The 2.21B language model continues to handle conversation.

Try “Draw a paper poster of a lighthouse over a rocky bay” or “Create a realistic photo of a red panda on a mossy log.” Follow with “Make it winter with falling snow.” The companion uses a seed and the current image brief to re-create and revise the composition. Subject identity, exact text and fine details can change. Download your preferred version before leaving. When the service is unavailable the browser identifies any fallback illustration. A phone cannot use another computer's loopback address.

Only new image requests can call the fixed endpoint `http://127.0.0.1:7860/sdapi/v1/txt2img`. Image descriptions, revisions, resolution, seeds and render settings are sent. Chat transcripts, attachments, screen captures and credentials are excluded. Only run a service you trust. Other compatible programs can log requests. A cancelled result is discarded. A running computation may finish locally. Disable the switch to stop new requests and close the generator to release its memory.

## Learn my preferences

Turn this on under **Runtime settings → Training and privacy**. It starts off. Successful requests with explicit choices teach reply length, image shape and lighting. For example, request two square night scenes, then “Draw a city skyline.” An explicit size or lighting request wins. Use **Learn this look** to reinforce supported image settings. This feature learns categorical values, not the visual content of an image.

Assistant and browser Live share the preference weights within the current profile. They can guide the shared 2.21B model's instructions, with no change to device permissions. Your normal chat history, lookup choices and reviewed dataset training remain separate. Preference learning never starts a dataset training job, rewrites the foundation weights or uses model replies as training labels.

Guest values last in memory for the current session. An unlocked local account saves them in its encrypted profile. The preference record contains bounded numeric weights, counts, a switch and one undo state. Original prompts and pictures are excluded from that record. Pause with the toggle, undo the last update, or reset to erase the preference record and turn it off. Pausing profile memory suspends its use.

## Checks

Run `node tests/adaptive-preferences.cjs` and `python tests/adaptive-image-browser.py` with Playwright and Chromium installed. Set CHROMIUM_PATH to choose a browser. The default tests require neither model downloads nor credentials. The browser test uses synthetic speech events and a test window. Set CORE_IMAGE_REAL=1 only for an explicit local test with the companion running and port 8812 available. It makes three local image requests using synthetic prompts.
