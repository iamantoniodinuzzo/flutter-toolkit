# Phase 4: plan template

The plan must contain:

```
## Context
Why this change exists: problem, motivation, expected outcome. Reference to the issue and epic.
If a bug: what check E confirmed or disproved. Names each doc gate opened and the rule it gave.

## Decisions to honour
Each decision the issue, its epic or a linked decision issue already made (including `Binding decisions`):
one line with the decision, its source (#NNN), and the Verification step that goes red if the code breaks it.
Take them from the linked issues' resolution comments, not their titles. Write "none" only after reading
every closed linked issue. When the design you are planning breaks one, say so to the user in this turn
(Phase 3 question or the plan note), before the plan is final.

## Unverified
Every causal or factual claim in Context is either observed (file:line, event, command output) or listed here:
a cause attributed by elimination, an event or stack trace you could not fetch, an API you did not open, an
assumption about behaviour on a real device, a guard, redirect or gate whose entry paths (cold load,
in-session navigation) you did not each trace to the guarded line. One line each: the claim, why it is
unobserved, what would settle it. Write "none" only after walking Context line by line.

## Scope guardrails
Explicit list of what is OUT OF SCOPE (the issue's `Out of scope` first). Each item justified in one line.

## Pre-flight (first execution action)
  git start <type> <issue_number>_<snake_case slug, 3-5 words from the title> --json
Type from the label: "bug" → bugfix; "feature"/"task"/other → feature. Never default a bug to feature.
(An epic has no branch.) git-flow aliases are mandatory (Phase 0).

## Files
### CREATE: full path, the file's responsibility
### MODIFY: full path, what changes and why
### CREATE or MODIFY: docs/agents/dev-issue.md, when the profile is missing or a fact in it is stale
### MODIFY: the changelog the profile names, per its policy

## Public API (if widget/model/service)
Constructor, params, types, typedefs, defaults, callback signatures.

## Implementation strategy
For every non-trivial file: key approach + 1-line rationale. Reference reusable existing files (with path).

## Verification
0. Generated code gitignored and not yet built: the profile's regen command once, BEFORE any implementation.
0a. After implementation, regenerate changed providers/models with the profile's regen command; `git status`
    afterwards (a build can delete committed generated files or churn line endings). i18n sources edited:
    the profile's i18n command after it.
1. Branch created (pre-flight).
2. Dependencies resolved (`flutter pub get`, or the workspace bootstrap).
3. Analyze the touched files, test files included: ZERO errors. It only sees files that exist, so run it once
   the tests are written. The repo may not be analyze-clean: a diagnostic is pre-existing when its line lies
   outside the `+` ranges of `git diff -U0`. Use the profile's analyze command; without one,
   `dart analyze --no-fatal-warnings <files>` (explicit files, never directories).
3a. Format the lines you added with the profile's format command (a skipped run ships unformatted lines).
4. Run the tests: all green.
5. Backend code touched: its build/lint on the touched files.
6. The issue's `How to verify` commands, exactly as written, with their output.
7. Changelog policy from the profile applied (entry present, linted).
7a. Every line under "Decisions to honour" has a test or a manual step that proves it; name it here.
Close-out, in this order. Read <resolved path of close-out.md> before C1; write the real path here, so the
steps can still be found after the context is cleared.
C1. Verifier (step 7), or why it does not apply.
C2. Report 7a-7d sent to the user in chat; the turn ends there.
C3. After the user replies: `git c`, then the local gate on that commit.
C4. `git finish`.
```

Before writing the plan's `## Files`, Glob the test folder for each touched lib file. Tests usually mirror `lib/`, but the folder can differ, and fakes or robots beside it (`*_fakes.dart`, `*_robot.dart`) are reusable. An existing test file is a MODIFY.
