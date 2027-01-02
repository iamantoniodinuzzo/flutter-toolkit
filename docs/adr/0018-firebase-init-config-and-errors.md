# 0018 — firebase-init: Firebase config is committed, backend errors have one exception

## Status

Accepted (issue #116).

## Context

`firebase-init` installs Firebase into a flutter-repo-starter project behind the existing `AuthRepository`. The
starter conflicts with the issue's first design in two places:

- Its `.gitignore` excludes `lib/firebase_options.dart` and `google-services.json`, and its CI builds from a fresh
  checkout. FlutterFire also writes an `ignore_for_file` comment that a starter guard rejects outside `*.g.dart`.
- `AuthException` is sealed with two cases, and an add-on may not change `domain/`.

## Decision

**1. The Firebase config is committed.** It holds client identifiers, not secrets. On the user's yes the skill
removes the ignore lines for the native files. The options go to `lib/src/core/firebase/firebase_options.g.dart`,
which the analyzer and the guards skip. The emulator-only placeholder is `firebase_options_demo.dart`: the skill
writes it by hand, and the starter's hook blocks an agent from editing `*.g.dart`.

**2. Wrong credentials and a disabled account map to the feature's two exceptions. Everything else is one
`BackendException` with a core error key.** It lives in `core/firebase/`, because the items repository needs it too
and one feature cannot import another.

**3. Starter contract only.** Without `addon-contract.md` the skill stops.

## Rejected

- Keeping the config ignored and restoring it in CI from secrets: every project must set up secrets and let the
  skill edit its workflow.
- New cases under `AuthException`: changes `domain/`, which the add-on contract forbids.
- A generic path for any Flutter app: a second, larger skill with its own trial; its own issue if wanted.
