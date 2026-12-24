# CORE Live Native one-time trusted updater

This is source-first, user-local Windows setup. No browser extension,
background autorun, scheduled task, admin elevation, installer binary, raw
credential, remote screen/chat upload, or automatic model download.

## User setup (once)

Close any old CORE Live companion. Extract the exact verified release ZIP and
run **SETUP-CORE-LIVE-AUTOUPDATE.bat**. Approve the explicit trusted-repository
auto-update prompt. If needed, optionally install the free local Python voice/
app adapter dependencies. Existing verified Qwen weights remain in their
separate local model directory; run SETUP-CORE-LIVE-QWEN.bat only if not already
installed. The setup migrates the existing **CORE Live Native** Desktop and
Start menu shortcuts only if their owner/target/arguments match the existing
reviewed launcher. It refuses unrelated shortcuts.

After this one setup, use the same Desktop/Start shortcut. It checks the fixed
trusted GitHub stable branch **only when launched**, downloads a new verified
source release if the commit changed, then opens the native overlay. A current
version does not download again. Offline or invalid updates use the last good
verified local source. No update takes place if CORE Live is already active.
A failed local startup rolls back to the previous verified version and defers
that failed commit until the stable release changes. No Qwen or chat data is
moved or overwritten. Setup itself requires internet once to verify the initial
release; the extracted ZIP is no longer needed once setup succeeds.

UNINSTALL-CORE-LIVE-AUTOUPDATE.bat removes only the owned updater shortcuts,
not model files or local runtime versions. Ordinary user Windows Python 3.11+
is required; tested Windows Python 3.12. Future runtime dependencies are not
installed automatically: if a verified release requires new dependencies,
ask the user explicitly or retain the previous working version.

## Fixed release boundary

The updater trusts exactly the public repository **thakur543/CORE-AI-WEB**
and Git ref **refs/heads/core-ai/native-live-stable**, over validated HTTPS
GitHub API and codeload hosts; it follows no redirects and accepts no response
URL, custom server, command or arbitrary path. The repository owner must
advance that stable ref only after the exact release commit passes all
required native/model/security/regression checks, with explicit release approval.
Do not point it at main automatically or advance to a draft. The stable
ref is a release pointer, not the default development branch.

At launch the updater resolves the stable ref to a commit, reads the exact
commit tree, rejects truncated/nonordinary paths, downloads that exact commit
ZIP only if necessary, caps download/time/expanded sizes and verifies **every
tracked blob's Git hash and size**. Untracked, duplicate, traversal, symlink,
submodule, malformed or corrupt archives fail closed. The archive is never
extracted wholesale; only explicit UTF-8 Python source files from the
verified native-live-release.json manifest, restricted to flat tools/*.py
and required fixed native entry/dependencies, are staged in a new per-user
version folder. No ZIP binaries, executable installer, arbitrary command
or outside files are extracted. The version pointer switches atomically
only after complete verification. Before every launch the local version
source hashes and exact file list are checked again. Python bytecode writes
are disabled for immutable versions.

The one-time updater bootstrap is itself compared with exact stable-tree
blob hashes at setup and installed in the trusted local app directory.
It is not remotely replaced by runtime releases; changes to its security
protocol require a separately approved bootstrap upgrade. Its trust is the
repository owner's verified stable ref plus HTTPS/Git integrity, not a
separate code-signing service. This protects against corrupt/unexpected
downloads and nonmatching source, not a compromised repository owner or
compromised local Windows account.

## Release protocol

1. Change native source and, if necessary, its restricted manifest.
2. Run exact Windows native UI, local Qwen, updater contract/actual archive,
   actual shortcut and workspace/PWA regression tests.
3. Review and merge only approved release.
4. Verify the exact merged source and advance/create
   core-ai/native-live-stable at that verified commit; check the ref after
   update. The stable push then runs a production Windows bootstrap/shortcut
   smoke using the real public stable ref, not a fixture. Verify that smoke
   before handing the one-time setup to users. A Pages deployment alone does not promote native source.
5. Retain last-good version locally. Never advance stable to unverified
   experimental Store-app, extension, or broad native UIA drafts.
