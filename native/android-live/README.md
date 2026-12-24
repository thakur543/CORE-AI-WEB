# CORE Live Android research — not a phone release

This independent experimental Android 14+ project is a native accessibility execution milestone, not a PWA or Skydive-equivalent. It does not include or run Qwen yet. It accepts only two predefined harmless test actions against a separate same-signer fixture: opening a local demo and replacing its note with a fixed non-sensitive example. No arbitrary apps, gestures, permissions changes, payments, credentials, external communications, or shell commands are available.

## Build/test safely

Use a supported Android SDK/Gradle 8.9 and JDK 17. From repository root:
```
gradle -p native/android-live :app:assembleDebug :fixture:assembleDebug
```
Use a development emulator. Install each debug APK through Android Studio or standard development tooling. Never disable Android protections or restricted settings to install. Physical handset release and sign-off are pending. Enable the CORE Live research service through Android accessibility settings only after reading its capability disclosure. Open CORE Live research, choose Start fixture session, choose Capture + tap demo, inspect the local selected-window thumbnail and proposal, Approve exact action or Reject. The fixture changes only after approval. Capture + fill note is a second bounded native accessibility action. Stop clears the preview and disarms. The session expires after 5 minutes. Switching away terminates it; no screen data is saved or sent. App has no INTERNET permission. No action is possible against a different package/signature.

The test checks actual Android UI, consent screens, screenshot, rejection, tap, set text, result state and stop in a separate fixture app. Verify the CI result and logs before calling it passed.

## Qwen feasibility (separate, unverified)

The existing desktop implementation uses Qwen3.5-4B Q4_K_M + vision projector from ggml-org/Qwen3.5-4B-GGUF at revision `8d43d974efc48399cb58957ad49c8b26bf5a109c` with 3.43 GB total model files. Pinned hashes:
- Qwen3.5-4B-Q4_K_M.gguf: 217002fa8008ef4fc6d548353a3aebef055a96e6ff8e0e2c0953ef8254a89c14
- mmproj-Qwen3.5-4B-Q8_0.gguf: 5a5ba634d46f9888599963bfc52194eadf099e1efdbee46d71957d911cf62654

Android ARM64 NDK cross-build is supported by [llama.cpp Android docs](https://github.com/ggml-org/llama.cpp/blob/master/docs/android.md). That alone is not evidence that this large vision model loads or meets useful latency on a phone. Need actual Android arm64 inference with the pinned llama.cpp b13501 source, supported device RAM/ABI, no cloud requests, model checksum and bounded JSON output validation. Runtime RAM may be substantially larger than the file size; 8 GB RAM may still be marginal on some devices. Do not advertise local Qwen or arbitrary app control until the real inference and guarded execution are connected and tested. The UI explicitly says no Qwen installed. No user screens will be sent to cloud or LAN. A future optional paired PC process would require informed approval for local-network transfer and authentication.

Android 14 is required because [AccessibilityService.takeScreenshotOfWindow](https://developer.android.com/reference/android/accessibilityservice/AccessibilityService#takeScreenshotOfWindow(int,%20java.util.concurrent.Executor,%20android.accessibilityservice.AccessibilityService.TakeScreenshotCallback)) captures the specific selected application window without grabbing other displays. Secure windows fail through the OS; do not circumvent. Broadening to arbitrary other apps requires an explicit per-app permission model, visible and interruptible sessions, review of each next action, and target verification. Native phone automation is separate from hosted GitHub Pages and the normal CORE-LM checkpoint.
