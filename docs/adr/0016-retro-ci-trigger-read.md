# 0016 — retro: the script reads CI triggers after a direct merge; keyword dedup and ledger rejected

## Status

Accepted (issue #131, epic #125). Amends [ADR 0011](0011-retro-v3-environment-lens.md): it states
what "configuration file" means in decision 2 and admits one read, done by the script. The
[ADR 0015](0015-retro-proposal-shape-and-agents-md-handoff.md) decision 1 (no reading exception on
instruction files) is unchanged.

## Context

A release session was audited by `flutter-toolkit:retro` and by the `retro` of `mattpocock-skills`
(#125). Only the second one found a test guard that was red on the main branch because no CI
workflow ran it at merge time: the repo merged directly, CI ran on pull requests, tests ran
nightly. It found it because it reads the repo's check commands and CI workflows first. Our
`automated checks` signal sees only the checks *run* in the transcript, and the ADR 0011 invariant
("`retro` never reads a configuration file") kept it from looking further.

Issue #131 put three reads on the table: (a) a keyword grep of each candidate over rules, skills,
`CLAUDE.md`/`AGENTS.md` and the memory index, to drop proposals already written down; (b) the CI
triggers, to find a check no workflow runs at merge; (c) an opt-in ledger of past proposals, so an
unchanged structural signal is not proposed again.

## Decision

**1. "Configuration file" in ADR 0011 means the agent's configuration.** The files `retro` never
reads stay the same list: (`CLAUDE.md`, `settings`, hook, `agents/`), plus `AGENTS.md` and the
instruction files `global agents.md` hands off to `tune-setup`. Judging them stays with `tune-setup`.

**2. One admitted read, done by the script.** `scripts/ci-triggers.js` reads only the `on:` block
of `.github/workflows/*.yml|*.yaml` in the session cwd. The model never opens these files; it
reads at most one line of the `ambiente:` block. Other CI providers are out of scope: with no
`.github/workflows` the line is silent.

**3. The evidence is still a transcript event.** The read runs only when the session merged
straight into an integration branch: a successful `git push` naming `main`, `master` or `develop`,
or `git finish` (the git-flow alias used by `dev-issue` and `git-workflow`, which merges into
`develop`), and no `gh pr create|merge` in the session. Without that event nothing is read.

**4. When it fires.** At least one workflow exists and none runs on a push to that branch (GitHub
rules: no `push` event; `branches` not matching; `branches-ignore` matching; a push filter on
`tags` only). The line is `automated checks [attrito]: merge diretto su <branch> senza PR; nessun
workflow CI gira a quel push (<file>: <events>; …)`, at most `CI_WORKFLOW_LIST_MAX` files. It is
the same signal as the edit-based `automated checks`: one count, one proposal. An unknown `on:`
form, an unreadable file or a `!` negation in a branch filter make it silent. Silence is fail-safe,
never "CI ok".

**5. (a) keyword dedup: rejected.** It is the "limited reading exception" ADR 0015 decision 1
already turned down, on more files. A keyword hit without judging the text would move true gaps to
`No action` (a rule that exists and did not fire is a pointer problem, not "already covered").
Checking a proposal against the files is `tune-setup`'s job.

**6. (c) ledger: rejected.** The repeated signal it targets is one `strutturale` line per run. A
ledger in native memory would grow the very index that lights `global agents.md`; a
`docs/retro/` file would add an artifact to every target project.

## Measured cost

Fixture of the behaviour test (`ci.yml` `on: pull_request`, `nightly.yml` `on: schedule`, transcript
with `git push origin develop`): 2 files, 84 bytes read by the script, one output line of 116
characters for the model. This repo (`release.yml`, `validate-marketplace.yml`): 2 files, 5,319
bytes, no line (the marketplace workflow runs on push to `develop`). About 1 ms per run. A session
with no direct merge reads nothing. Lines the model reads: +1 at most, against the 440 lines that
made ADR 0006 move file reading to `tune-setup`.

## Consequences

- `skills/retro/SKILL.md` names the exception in the invariant line; the detail lives in
  `references/environment-lens.md` (the 12 KB budget of #130).
- `tests/retro/skill-structure.test.js` checks that the list of unread files in `SKILL.md` is the
  one in this ADR and in `BEHAVIOR_CHECKLIST.md` row 5, and that `ci-triggers.js` names none of them.
- `BEHAVIOR_CHECKLIST.md` rows 25 and 26 cover the new line and the unchanged invariant.
- The real-session claim of #125 (the guard ran only on PR and nightly) was not re-verified by its
  author; the decision does not depend on it, the fixture does.
