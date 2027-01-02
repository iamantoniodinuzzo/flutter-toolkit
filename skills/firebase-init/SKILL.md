---
name: firebase-init
description: "Install Firebase as the backend of a flutter-repo-starter project (add-on contract) — replaces the in-memory AuthRepository with Firebase Auth behind the same interface, initialises Firebase in the bootstrap block with emulator support, adds keepAlive SDK providers, optional Firestore (error mapping plus a worked items repository), Storage, Remote Config and Messaging, and tests with SDK fakes. Use when the user says \"add firebase\", \"aggiungi firebase\", \"set up Firebase Auth\", \"use Firebase as the backend\", \"configura Firebase\", or asks to replace the starter's in-memory authentication with Firebase. It does not support projects without docs/agents/addon-contract.md."
user-invocable: true
---

# firebase-init

## Runtime and resources

Use the current agent's native file, search, shell, and question tools; plain-text questions and direct sequential scans are valid fallbacks. Subagents are optional and require host permission. Bundled paths below are relative to this installed skill directory; application paths are relative to the target Flutter project. Resolve sibling skills through the installed skill registry (or sibling directories), never by assuming a `skills/` folder in the application. If a required dependency is absent, name it and report the affected step as unavailable; never invent its rules or claim complete coverage.

## Starter projects only

Check this first. The skill needs `docs/agents/addon-contract.md` with `contract-version: 1` in its front matter.

**Without that file, stop:** say that only projects with the add-on contract are supported for now, and change
nothing. There is no generic path, whatever `references/starter-contract.md` says about one.

With it, read `references/starter-contract.md`, then the project's `docs/agents/addon-contract.md`. Add-on name:
`firebase`. Seam: `authRepositoryProvider`.

The app's `domain/`, `application/` and `presentation/` folders and `core/routing` do not change. No Firebase type
leaves `data/` and `core/firebase/`.

## 1. Detect

Run the preconditions of the contract, then note:

| Look at | Then |
|---|---|
| `.claude/addons.json` has a `firebase` entry | do not install: go to [Already installed](#already-installed) |
| another entry owns `authRepositoryProvider`, or `pubspec.yaml` has another backend SDK | ask which one keeps it; if not Firebase, stop |
| `flavorizr:` in `pubspec.yaml`, or `flavors/*.json` | one Firebase project and one options file per environment |
| `android/`, `ios/`, `web/` | configure only these |
| `lib/src/features/items/` | the worked Firestore repository is possible |

## 2. Intake

Ask in one message, then wait for the answers:

1. **Products.** Auth always. Optional: Firestore, Storage, Remote Config, Messaging (dependency and provider only;
   push notifications are not set up).
2. **Firebase project.** The id of each project, which the user has already created in the Firebase console with
   the Email/Password sign-in method on, or **emulator only** (a `demo-*` placeholder, no account).
3. **A yes for each change outside the contract that applies:**
   - `.gitignore`: stop ignoring the native Firebase config files, so CI can build (real project only);
   - iOS minimum version 15.0 (`ios/` present): older devices stop getting updates;
   - a Firebase mock in `test/src/core/bootstrap/bootstrap_test.dart`, which runs the real start-up;
   - wiring the example items repository to Firestore (Firestore chosen and `features/items` present).

Without iOS 15.0 an iOS build fails, and without the mock the check is red: on a no to either, say so and stop.

Never create a Firebase project and never invent a project id, an app id or a key.

## 3. Install

Follow `references/auth.md` in order: dependencies, options file, native projects, environment, core files,
bootstrap, repository, tests. **Nothing under `lib/` is written until the options file exists.** With a real project
the user runs `flutterfire configure`: give the command, stop, and continue when they say it finished. It also adds
the Google services Gradle plugin and writes the native config files: keep both.

With Firestore, then follow `references/firestore.md`. Wire the items repository only on the yes.

Storage, Remote Config and Messaging get their dependency and provider (Storage also its emulator line) and nothing
else.

## 4. Verify

1. `dart run tool/check.dart`.
2. `git diff --stat` shows nothing under `lib/src/features/authentication/{domain,application,presentation}` or
   `lib/src/core/routing`.
3. `git status --porcelain` lists the new files: none of them ignored, no secret among them.
4. `flutter build web` when `web/` exists.
5. `flutter build apk --debug` when an Android SDK is installed; otherwise say it was not run. An iOS build needs a
   Mac: say it was not run.

## 5. Finish

The "When done" steps of `references/starter-contract.md`. The manifest's `seams` is `authRepositoryProvider`, plus
`itemsRepositoryProvider` when wired (a seam of this install, not of the contract). Then tell the user:

- How to run against the emulators: `firebase emulators:start --project <project-id of the options file>`, and
  `FIREBASE_EMULATOR_HOST` in `dart_defines.json`, passed with `--dart-define-from-file=dart_defines.json`. Leave it
  empty for release builds.
- With Storage and a real project id, the emulator suite does not start without a Storage rules file in
  `firebase.json`: they write it, or run the emulators with `--only` and leave Storage out. A `demo-*` id needs none.
- There is no sign-up screen: create users in the Firebase console or the emulator UI.
- With Firestore: a new project's default rules deny everything, which shows as "not allowed". Rules are theirs to
  write; this skill writes none. A write made offline completes only when the connection returns.
- What was not run (for example Android, iOS, `flutterfire configure`).

## Already installed

Check and report instead of installing. Fix only what the user picks.

| Check | Why |
|---|---|
| `authRepository` returns `FirebaseAuthRepository` | the in-memory one would still run |
| `startFirebase()` is inside the add-on block of `runMainApp` | Firebase is read before it starts |
| The imported options file exists and is tracked; one FlutterFire wrote ends in `.g.dart` | CI cannot build, or a guard rejects it |
| With a real project: `git check-ignore` matches no Firebase config file | CI cannot build |
| `FIREBASE_EMULATOR_HOST` is empty where release builds are made (read only that key) | a release would talk to a local emulator |
| No `usesCleartextTraffic` in the main Android manifest | release traffic could be unencrypted |
| The repository tests exist and pass | the error mapping drifts |
| `.claude/addons.json` has the `firebase` entry | the next add-on cannot see who owns the seam |
