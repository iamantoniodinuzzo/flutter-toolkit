# Phase 1: recon checks

With a recon agent launched, it does checks B and C (`references/recon-agent.md` is its prompt, not yours). A, D, E, the API check and the doc gates stay in this session.

**Check A: Issue + epic**

- The issue JSON from Phase 0: title, full body, acceptance criteria, linked issues, labels.
- `<epic_number>` given: `gh issue view <epic_number> --json title,body,state,comments`. Otherwise search the body for "Part of #NNN" and read that issue.
- Prerequisites ("requires #NNN", `Depends on`): is each still open?
- Read the resolution comments of every closed decision issue the body or its comments link, plus every issue that cites this one: `gh issue list --state all --search "#<issue_number> in:body,comments"`. A decision's resolution often names the tickets it binds without being linked back. They hold the decisions the plan must honour.
- **Sentry ID or link in the body**: read `references/sentry.md` §Fetch the event, if a Sentry tool is available.

**Check B: Code referenced in the issue**

- Extract every file path mentioned in the issue body.
- Read those files plus the obvious neighbours (feature: the overlay if it is about a chart, the provider if it is about a widget; bug: every reader and writer of the field or state involved). Grep every caller of what you would touch.
- Search the repo for partial implementations using keywords from the issue title.
- **Existing dependencies before new math.** For every calculation the plan would hand-write (geometry, unit conversion, parsing, date/time), grep the `pubspec.yaml` dependencies of the touched packages for a library that offers it, then read the pinned version's source in the pub cache for the function and its edge behaviour. Hand-write what no dependency offers, and name those parts in the plan.
- **Helper warnings before bypassing it.** When the plan skips a shared helper (an animation, a loader, a guard) to do the work another way, read the helper's doc comment and its tests: every warning in them goes into `## Unverified` (or `## Decisions to honour` when the behaviour is a contract), with what would settle it.
- **Don't assume Dart-only.** The repo can hold backend code beside the app (`functions/`, `scripts/`, `server/`). If the issue talks about an external trigger, webhook or backend, check whether such a directory exists before calling it out of scope.
- Feature/task only: check whether a shared package (profile: `shared package`) already partially covers the work.

**Check C: Shared package + workspace context** *(feature/task/epic; skip or shrink for a bug isolated to one file)*

- Read the shared package's `pubspec.yaml` and entry point (from the profile).
- Check whether the needed dependencies are already present across the apps' pubspecs.
- Identify a prior architectural pattern to follow as reference.

**Check D: Build environment state** *(feature/task/epic)*

- Generated code: per the profile, or `git check-ignore -v <a .g.dart path>`. Gitignored and nothing generated yet: the regen command is **step 0** of the plan, before any implementation.
- Package APIs the plan names: run the **API check** below (it runs for bugs too).

**Check E: Root-cause verification** *(replaces check D for bugs)*

The issue narrates a cause ("trigger X doesn't do Y", "field Z is missing"). **Do not treat it as established.** Verify it against the code:

- `git log --oneline -- <file>` and `git log -L <lines>:<file>`: was the behaviour already fixed by a commit after the event or issue date?
- Read the current code at the cited location and confirm the defect line by line, not just "plausible".
- The code **contradicts** the narrative (the issue says the trigger never writes the error field, the code always writes it): that is a **mismatch for Phase 2**, not a detail to drop.
- A linked Sentry event exists: run `references/sentry.md` §Root-cause cross-checks.

**API check** *(every issue type, before Phase 4: the plan names a package symbol)*

List every package symbol the plan will call, import or read: class, method, parameter, enum, field, import path. A package already in `pubspec.yaml` counts as much as a new one. Settle three facts per symbol, at the version in the project's `pubspec.lock` (its location is in the profile):

- **Exists.** Read the source in the pub cache (`hosted/pub.dev/<package>-<version>/lib` under the pub cache directory of this OS).
- **Reachable.** Which package to import it from: grep the `export` lines of `lib/<package>.dart`; the symbol can live in a transitive package the one you depend on does not re-export. A widget can also keep what you want in a private field: read the constructor and the fields, not only the docs.
- **Meaning.** What a mode, default or parameter does and gives up. When `ctx7` (or another docs tool) is available, ask it (`npx ctx7@latest library "<Name>" "<question>"`, then `docs <libraryId> "<question>"`, at most 3 commands per question); the pub-cache source answers Exists and Reachable.

A symbol you could not open goes in `## Unverified`, with the plan line that depends on it. One that does not exist in the pinned version gets a concrete alternative in the plan.

**Doc gates** *(every issue type, before Phase 4)*

Walk each "Before X, read Y" line of the loaded `CLAUDE.md` / `AGENTS.md` files and of the profile's `doc gates`, and ask whether the plan touches its trigger (a repository layer, a logging call, generated code, a role or capability, an external call). For each trigger the plan touches, open the doc now. `## Context` then names the doc and the rule from it that shaped the plan. A doc you could not open goes in `## Unverified`. Done when every triggered doc is opened or listed there.
