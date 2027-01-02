# dev-issue project profile

Read by the `dev-issue` skill. Facts are a cache: the repo wins. Update through an issue plan.

## Conventions

- layout: toolkit repo (no Flutter app): skills/<name>/, agents/, ai_docs/, docs/adr/, scripts/, tests/
- local gate: node scripts/validate-skills.js && node --test tests/**/*.test.js && node scripts/smoke-plugins.js
- analyze: none (Markdown + Node scripts); Flutter probes in %TEMP% use dart analyze
- format: none
- test: node --test tests/**/*.test.js; tests live in tests/<skill>/*.test.js, catalog checks in tests/skills/
- codegen: none
- i18n: none
- shared package: none; shared texts = byte-identical copies listed in scripts/validate-skills.js
- backend: scripts/*.js (node), scripts/bump-version.sh
- changelog: CHANGELOG.md, `## [Unreleased]` on feature branches; release adds `## [X.Y.Z]`
- pubspec.lock: none
- doc gates: AGENTS.md (validate + tests, no version bump in branch); ai_docs/CONTRIBUTING.md (source header on copied rule docs, README/ARCHITECTURE tables for new skills, shared references); ai_docs/GIT_WORKFLOW.md (commit scopes)
- sentry org: none
- starter trials: from `../flutter-repo-starter`, `dart run tool/e2e/derive.dart <dir>` with the `.fvmrc` Flutter on PATH (`~/fvm/versions/<v>/bin`); it runs the full check (over 10 min here); this machine has no Android SDK and no macOS

## Lessons

<!-- one line each: what went wrong or nearly did, what to do instead, and this project's issue number -->

- Compile every shared code snippet against the pinned package version before shipping it. (#111 in this project: the `AsyncErrorLogger` shipped by #52 did not analyze on Riverpod 3.5.0; `ProviderObserver` is a base class and `ProviderException` lives in `misc.dart`.)
- Run each acceptance-criterion command on the baseline before planning. (#111 in this project: AC2's grep matched the correct `WidgetRef ref` and could never go green.)
- Test a skill's wording change with a headless run, `claude -p --plugin-dir <checkout>`, in a throwaway project; structure tests only prove the text exists. (#136 in this project: this run is what showed the declared destination being followed.)
- When a headless run shows a skipped step, run the `develop` copy of the skill the same way before blaming the change. (#142 in this project: the missing close-out report happened with the old skill too.)
- From Git Bash on Windows, `flutter pub add 'x:^1.0'` loses the `^` and pins the version: write the constraint into `pubspec.yaml`. (#113 in this project)
- A "skip this section" gate in a skill needs a heading right after it, or it swallows the next steps. (#113 in this project)
- Headless trial on a derived project: allow `fvm`, `dart` and `flutter` for Bash and PowerShell, or every command can be refused and the run proves nothing. (#114 in this project)
- `flutter test <dir> <file>` ran only the directory here: run a single test file in its own command. (#114 in this project)
- Shipped tests run as a debug build, so check anything behind `kDebugMode` with a temporary probe of the wired provider. (#115 in this project)
- A headless prompt saying 'do not ask' can skip a skill's preconditions: test the stop with a neutral prompt. (#115 in this project)
