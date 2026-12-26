---
name: dev-issue
description: >
  Starts development of a GitHub issue in any Flutter/Dart project on git-flow: reads the project's own
  conventions (and records them in docs/agents/dev-issue.md the first time), parallel recon of issue, epic and
  code, mismatch detection, decision-tree Q&A in rounds with recommendations, a plan, then branch creation only
  after approval, a local gate before the merge, and a report with evidence per acceptance criterion. Use
  whenever given an issue number to implement, or asked to "start working on issue #NNN" / "pick up #NNN".
  Args: <issue_number> [epic_number]
---

# Issue Development Kickoff

## Runtime and resources

Use the current agent's native file, search, shell and question tools; plain-text questions and direct sequential reads are valid fallbacks. Invoking this skill is the user's request for the two subagents it describes, the recon agent in Phase 1 and the verifier at close-out: launch them when their conditions hold, without asking again. A host that has no subagents or denies the launch gets the inline fallback. Bundled paths below are relative to this installed skill directory (`references/`); application paths are relative to the target project. The skill holds no project facts: layout, commands and rules are **read** from the target project (`CLAUDE.md`, `AGENTS.md`, `docs/agents/`, the repo itself) and remembered in the project's own `docs/agents/dev-issue.md` (`references/project-profile.md`). Never store anything inside this skill's directory: a plugin update replaces it. Plan mode: use the host's when it has one; otherwise write the plan, show it, and wait for an explicit "go" before any edit. Required capabilities: `gh` and git-flow aliases (Phase 0). A missing optional capability (Sentry tool, `ctx7`, plan mode) is named in the report, never invented.

Starts development of one GitHub issue. Reads the issue, explores the referenced code, detects scope mismatches, asks the questions that actually need asking with reasoned recommendations, then plans. The branch is created as the **first execution action**, after the plan is approved, never before.

**Args**: `$ARGUMENTS` = `<issue_number>` or `<issue_number> <epic_number>`. Two numbers: check the second one's labels; when it is no epic, or the form is ambiguous, ask.

---

## PHASE 0: Preconditions and classification

1. **Git-flow check.** `git config --get alias.start`. Empty: **stop** and tell the user to install https://github.com/iamantoniodinuzzo/git-flow (do not install it yourself, do not fall back to hand-built branch commands). The flow this skill drives is `git start feature|bugfix <issue>_<slug> --json` → `git c -m "<message>" --json` → `git finish --json` (merges into `develop` with `Close #N`). There is no pull request.
2. `gh issue view <n> --json title,body,labels,state,comments` (the plain form and `--comments` can print nothing, exit 0).
3. Classify **bug** or **feature/task/epic**. It decides which Phase 1 checks fire. The label is a hint, not the truth: an issue whose body says "fails", "error", "crash", a stack trace or a Sentry ID is a bug whatever the label says.
4. **Redirect check, before any recon.** Read the comments for "closed by #N", "duplicate of #N", "superseded by #N", "folded into #N". Found: read #N, then ask one question: continue with #N instead (recommended when #N's body lists this issue under what it closes), or stay on this one.
5. **No repo diff.** When the issue's whole fix lives outside the repo (user-level agent config, the memory index), the plan has no Pre-flight branch and no changelog entry; one line under `## Pre-flight` says why. Close with `gh issue close <n> --comment <file>` after the work; if the permission is denied, hand the command to the user. An issue that also edits repo files has a diff and takes the normal path.

Write a body or comment with backticks to a file and pass it as `--body-file`; an inline string runs the backticks as commands. Use a Bash-compatible shell for `gh` with multi-line text: PowerShell flattens the newlines.

### Issue format

An issue with these sections (`Context and why`, `Binding decisions`, `Files to create or modify`, `Implementation steps`, `Out of scope`, `Depends on`, `Acceptance criteria`, `Definition of done`, `How to verify`) is handled this way:

- `Binding decisions` are **settled**: carry them into `## Decisions to honour`, never reopen them in the question rounds. When the design you are planning breaks one, say so first.
- `Depends on`: `gh issue view` each; an open dependency **stops the skill** (Phase 2C). Report which one and why you stopped.
- `Out of scope` becomes `## Scope guardrails` verbatim.
- Every acceptance criterion and definition-of-done item maps to evidence in the final report (Verification).
- The commands under `How to verify` run **as written**, and their output is reported.

Other formats: read the template in `.github/ISSUE_TEMPLATE/` if present and use the issue's own sections the same way.

---

## PHASE 0.5: Project profile

Read `docs/agents/dev-issue.md`.

- **Present**: load `## Conventions` and `## Lessons`. Check each convention you rely on against the repo before using it; the repo wins, and a stale fact becomes a `MODIFY` of the profile in the plan. A lesson that matches this issue shapes the plan; name which lesson shaped which step.
- **Missing**: run the discovery checklist in `references/project-profile.md`, use the results now, and put `CREATE docs/agents/dev-issue.md` in the plan with the draft content. Plan mode forbids writing it earlier.

Also read the target project's `CLAUDE.md` / `AGENTS.md` / `docs/agents/`: they outrank anything this skill assumes.

---

## PHASE 1: Parallel recon (no user interaction)

Pick the mode first, before opening any code file: count the areas the issue touches (feature, package, backend) and run one filename-only search for its keywords. Say both counts and the mode in one line. The counts alone decide: 2 areas are enough however small they are.

- **Inline** (below the threshold: one area and at most 8 relevant files): run the checks below yourself with Read, Grep, `gh` and `git`, in parallel tool calls. A subagent starts cold and re-derives context you already hold.
- **Recon agent** (at least 2 areas, or more than 8 relevant files; 8 is a starting point, not a measured value): launch one agent for the code, plus a second only for an independent area such as the backend. Each is a generic subagent (a read-only type where the host has one) on a mid-tier model named at launch, never inherited. It gets the absolute path of `references/recon-agent.md` ("cannot read it: reply `PROMPT NOT READ` and stop"), the issue text, its area and the project root. Do not open that file yourself. While it runs, do your own checks without repeating its search; afterwards re-read only the files you will change.
- **Fallback**: no subagents on this host, permission denied, or `PROMPT NOT READ`: run the same checks inline and say so in the report.

Read `references/recon.md` now, when this phase starts, even if you read it before a compaction. It holds the checks: A (issue and epic), B (referenced code), C (shared package), D (build environment), E (root-cause verification, replaces D for bugs), then the **API check** and the **doc gates**, both run for every issue type before Phase 4.

---

## PHASE 2: Mismatch detection (before any question)

Always check and report:

**A. Scope mismatch.** Does the issue body describe something different from how the user framed the task? Surface it before proceeding:
> ⚠ **Issue #NNN specifies X. The initial description suggested Y. The plan will follow X (issue text). Confirm, or redefine scope?**

**B. Partial implementation.** Does code already satisfy part of the criteria? Report it with path and assessment ("coverable with a wrapper" / "needs refactor" / "unusable").

**C. Open prerequisites.** Does the issue depend on another issue that isn't closed?
> ⚠ **Prerequisite #NNN still open. Recommendation: [proceed in parallel / unblock first / temporary mock]. Reason: …**

An open `Depends on` in the starter format **stops** here: report it, do not plan around it unless the user says so.

**D. Scope creep.** Narrow acceptance criteria but the context pushes toward more? Call it out; put the extra in the plan as OUT OF SCOPE.

**E. Unverified claim (bug).** Is the narrated root cause (Check E) confirmed by the current code, or disproven/stale? Always report the outcome, even when confirmed:
> ⚠ **Issue claims X as the cause. Verification at `<file>:<lines>` (commit `<hash>`) shows Y: [confirmed / disproven / partially true]. Plan proceeds on [issue narrative / code evidence].**

If the code disproves the narrated cause and there is no solid alternative, say so before writing the plan. Do not force a narrative the facts do not support.

**Recon changed the cause or the scope** (any of A-E): draft the corrected issue body and the changelog line to a temporary file (`issue<N>_body.md` in the OS temp dir) and show both in the Phase 3 round. `gh issue edit <N> --body-file <file>` runs only after the user accepts: the issue stays the source of truth, and the question that hangs off the new outcome is asked after it. Host already in plan mode: write no temporary file and edit no issue yet. Show the draft in the round, put the accepted body in the plan, and list the `gh issue edit` in `## Pre-flight` right after `git start`, to run once the plan is approved. The accepted draft counts as the new outcome for the questions that hang off it.

---

## PHASE 3: Q&A in rounds (decision tree)

Ask about every decision that can't be derived unambiguously from the issue text, the codebase, the profile, or a reasonable default. No artificial cap on question count; the goal is to surface real ambiguity, not hit a quota. `Binding decisions` are never asked again.

### Rule: work the decision tree in rounds

Open decisions form a tree: each decision opens the ones that hang off it. Walk it in rounds:

- **Round = frontier.** The frontier is every decision whose prerequisites are already settled. Ask only those. A question whose options depend on another question still open belongs to a *later* round.
- **One round = one set of at most 4 questions**, asked together through the host's question tool (or as one numbered plain-text list). When the frontier is wider, ask first the decisions that unblock the most branches.
- **Round 1 carries the Phase 2 scope decisions** (mismatch A, C, D): everything else hangs off them.
- **Recommended option first**, so accepting it is the default.
- After each round, recompute the frontier from the answers and ask the next. Phase 3 ends when the frontier is empty: nothing left silently assumed. Zero rounds is a valid outcome when the issue, recon and defaults decide everything (typical of a small, well-specified bug).
- **A fact an answer makes you need is yours to find**, never the user's: look it up (in the background if the host allows), ask the questions that don't depend on it now, and hold the downstream ones until it arrives.
- No closing "do we agree?" question: plan approval is the gate.

### Rule: every question carries a reasoned recommendation

No open-ended questions. Each option needs a clear description of what it implies, an explicit recommendation (marked `(Recommended)`), and the reasoning (1-2 lines: why it fits this context better).

> **Which data model should we use?**
> - `ElevationSample { distanceM, vehicleAltM, terrainEltM? }` *(Recommended)*: decouples the widget from app-specific types; each app maps its own payload without touching the widget
> - Pass the app's own waypoint list directly: less boilerplate in the app, but ties the widget to one app's type

| Category | When to ask |
|---|---|
| **Scope boundary** | The boundary is unclear ("just the widget, or also wiring in the apps?") |
| **Data model** | Neutral vs app-specific types, nullable fields, structure the issue doesn't specify |
| **Customization strategy** | Theme-agnostic vs explicit config, callback vs param, if the issue doesn't say |
| **Integration point** | Where in the UI, if the issue doesn't specify |
| **Prerequisites** | A prerequisite is open: unblock strategy or temporary mock |
| **Feature scope** | Edge behaviours the issue doesn't cover (empty state, network error) |
| **Root cause (bug)** | Check E can't confirm the cause, or needs external data before deciding the fix |
| **Fix scope (bug)** | Backend + client vs one side; optional hardening in or out |

### Don't ask about

- Anything in the issue body or acceptance criteria, or in `Binding decisions`
- Minor implementation details you can decide alone (internal naming, private helpers)
- Plan confirmation ("does this look right?"): approval of the plan is that

---

## PHASE 4: The plan

Once the questions are answered, enter plan mode (or write the plan for explicit approval) and write it to the host's plan file. The terminal state is the host's plan-approval step, never a free-text "ok?".

Read `references/plan.md` now, when this phase starts, even if you read it before a compaction. It holds what the plan must contain.

---

## PHASE 5: Self-reflection

Answer internally; the answers feed `## Unverified`, which is always written:

- What am I least confident about in this plan?
- What assumptions did I make without stating them in the plan?
- When the plan orders two or more side effects (a reject then a write, a delete then a save): in what state does each partial failure leave things, and what does the user lose if they then cancel? One `## Unverified` line per state.

Surface to the user **only** an answer that carries real signal (an actual risk, a non-obvious gap). Zero surfaced answers beats filler. A partial-failure state that loses user data or a backend result always counts. Present it as a separate note right after the plan, before the approval step, kept short:
> ⚠ **Note**: [answer]. [1-line reasoning/impact].

---

## CLOSE-OUT: report, commit, gate, merge

Read `references/close-out.md` now, when this phase starts, even if you read it before a compaction. The phase starts once the implementation is verified, before the first `git c`. The order holds whatever else happens, for a one-line bug too: the verifier (step 7; when it does not apply, the report says why); then the report of steps 7a-7d, sent in chat, with every deviation from the approved plan, and the turn ends there; after the user replies, `git c -m "<message>" --json`; then the local gate, exit 0, on that commit; only then `git finish --json`. No `git c` runs in the turn that sends that report.

---

## PHASE 6: Closing an epic (when the user asks for it)

Read `references/epic.md` now, when this phase starts, even if you read it before a compaction.

---

## Invariant behaviors

- **Preconditions first**: no git-flow aliases, no plan. Stop with the install pointer; never install them yourself.
- **Branch in the plan, not before**: the branch is the first execution action, after approval.
- **Branch type = issue label**: bug → bugfix, everything else → feature.
- **Local gate before the merge**: `git c`, then `tool/check.dart` (or the profile's gate) green on that commit, then `git finish`.
- **The repo is the truth, the profile a cache**: a stale convention is fixed through the plan, not worked around.
- **Learn on the project, never in the skill**: facts and lessons go to `docs/agents/dev-issue.md`; lessons only on the user's yes. Friction in the skill's own flow goes to the toolkit repo (7d), also only on the user's yes.
- **Scope first, then the frontier**: Phase 2 mismatches are round 1; never ask a question whose options depend on an unanswered one; never reopen a `Binding decision`.
- **Never trust a narrated root cause without verification (bug)**: read the current code and git history of the cited file before planning a fix.
- **Don't assume Dart-only**: check for backend code (`functions/`, `scripts/`) before declaring something out of the repo.
- **Every question carries a recommendation**: guide the user, don't offload the decision.
- **Report before commit**: the 7a-7d report ends the turn; the first `git c` comes after the user replies.
- **Plan approval is the gate**: no free-text "ok?".
- **No goldplating**: don't add features or refactors the issue didn't ask for.
- **Deviations go to the user, in chat**: when the code cannot meet a "Decisions to honour" line, or you notice the approved plan breaks one, stop and tell the user in that turn with the alternatives and a recommendation. The same holds for any behaviour you are about to implement that the plan states differently or not at all: raise it the moment you choose; 7a is the backstop. A code comment or a plan footnote does not count as telling them.
- **Verify APIs before planning around them**: every package symbol the plan names goes through the **API check** in Phase 1, not during implementation.
- **Null-safe Dart**: never `.catchError((_) => null)` on `Future<T?>`; use try/catch, the runtime rejects a bare `null` return from the handler.
- **Riverpod autoDispose in tests**: `container.listen(provider, cb)` without assigning gets garbage-collected immediately; always `final sub = container.listen(...); try { await ... } finally { sub.close(); }`.
- **Other skills, when installed**: `superpowers:brainstorming` and `superpowers:writing-plans` are replaced by Phase 3 and Phase 4 inside this skill; at execution, test-first and verify-before-completion habits apply. Absent: nothing to do. `retro`: step 7c.
