# Trusted-device local accounts

CORE AI stores chat history, facts and supported workspace data in the same
existing authenticated AES-GCM vault with PBKDF2 SHA-256 (600,000 rounds).
Backups remain encrypted and require the original passphrase. No password,
provider token, raw key, chat data or identifier is placed in localStorage.

During local-account sign-in, the storage permission dialog includes a checked
**Keep me signed in on this device until I log out** choice. Uncheck it on a
shared browser. With explicit consent, the browser stores the existing
nonextractable WebCrypto AES-GCM CryptoKey by structured clone in the local
IndexedDB session store. Its account ID, random session ID, salt and encrypted
display metadata are authenticated by AES-GCM with domain-separated AAD.
On every document restore, the metadata and selected encrypted vault must
both authenticate and their IDs/salt must agree. No raw export/import or
password is needed for a remembered session. This is deliberately a trusted
device convenience: anyone who can use this browser profile (or malicious
same-origin code or device malware) may access the local account. It is not
hardware-backed authentication, protection against a compromised device,
or server/cloud identity. Use separate browser profiles on shared computers.

Only one durable account is remembered per origin. New documents restore
that account; old tabs refresh their own session ID only, never silently switch
to another account. Logout synchronously clears in-memory state and invalidates
the generation, revokes the durable session transactionally, and notifies
other tabs over BroadcastChannel/local storage event with periodic local check
fallback. A random revoked-session marker, not a secret, fails closed if deletion
fails; logout reports storage errors. Saved vault records are not deleted.
Writes verify the active session and vault revision in the same transaction.
Repeated state changes in another tab refresh the same account; unsaved drafts
may be cleared rather than overwritten. Account switching requires logging out
first. Guest sessions still clear on close/reload/End guest or idle limit.
Legacy nickname profiles and unchecked keep-sign-in still have their existing
15-minute idle lock; their backups remain compatible.

The v1 vault database upgrades in place to v2 with an added sessions store.
Existing records retain their schema and encryption. Close older open tabs
if the browser blocks the schema upgrade. Browser storage eviction, clearing
site data, origin changes, tampering or explicit logout can require signing
in again. Browser-local/PWA data and localhost data remain separate origins.
No third-party credential or cloud service is involved.
