# CORE Live Android installed-app launcher — research source

This independent native Android 8+ research project launches visible installed apps by exact display label using Android's normal launcher activity. No Qwen model, screen capture, Accessibility, arbitrary app operations, shell, deep links, or background control. This does not replace CORE AI's main PWA or the separate Android Qwen/fixture research in PR #13.

- Start a session (maximum five minutes). Type `Open <installed app name>`; if Android 12+ reports an on-device speech recognizer, you may tap Speak task locally and grant microphone permission yourself. Local microphone use is limited to 15 seconds; transcription is only text and requires a later review. No cloud-recognition fallback.
- Review the actual launcher label, package, and activity. If multiple candidates share the label, explicitly choose one. A proposal expires in 30 seconds. Approve only the exact displayed target, or reject/stop.
- CORE rechecks the currently visible launchable activity, signer/version/update identity and export status before normal explicit Intent. It ends the session when leaving the foreground; no background actions. Unknown, changed or inaccessible launchers are refused. Some installed packages have no launcher entry, so not every package can be opened.
- No INTERNET or QUERY_ALL_PACKAGES permission. The manifest requests visibility only for standard launcher activities and speech service availability; microphone permission is optional. Installed-app enumeration happens only during review. No app list, choices, transcript or screen data are uploaded or stored.

## Build and test
Use Android SDK 35, JDK 17, Gradle 8.9 and a development emulator. From repository root:
```
gradle -p native/android-launcher :app:assembleDebug :fixtureOne:assembleDebug :fixtureTwo:assembleDebug
```
Use supported Android Studio/development installation only. No published signed production APK. Never disable Android security/restricted settings or bypass a blocked APK download. CI installs two independent harmless fixture apps, derives labels from Android package metadata, verifies real visible app launches, unknown and ambiguous labels, rejection, Stop, and a stale-target refusal after a disposable fixture is disabled/re-enabled by the test harness only. The production app has no package mutation or shell code. Physical device and microphone performance need verification; no claim of actual audio recognition until tested.

Opening apps is distinct from doing tasks in them. This feature does not read or interact with another app after it opens. Permission-bound selected-app actions must be separately tested; accessibility restrictions, secure screens and non-accessible controls make universal app automation impossible.
