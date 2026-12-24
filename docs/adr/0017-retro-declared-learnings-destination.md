# 0017 — retro: a project can declare where learnings are persisted

## Status

Accepted (issue #136). Amends [ADR 0009](0009-proposal-routing-and-caps.md) (destinations and caps) and
[ADR 0011](0011-retro-v3-environment-lens.md) (what `retro` may read).

## Context

`retro` writes learnings to the agent's native memory by default. That memory is per user and per machine.
A repository whose knowledge must travel with a clone (a template, for example) could only redirect it with
an instruction in `CLAUDE.md`, which holds only if it wins over the skill text.

## Decision

**1. The declaration is `docs/agents/retro.md` in the target project, line `- learnings: <path>`.** Same
pattern as `docs/agents/dev-issue.md`: committed, shared, untouched by plugin updates.

**2. It is not agent configuration.** It is a project file addressed to this skill. The files ADR 0011
and 0016 keep unread stay the same list.

**3. With a declaration, nothing goes to native memory.** Each learning is a proposal naming the declared
file, written only after an ok: the file is versioned and shared. Personal preferences stay in the report.

**4. A separate pool of at most 3**, so learnings and environment fixes do not push each other out.
The cap of 3 for `Proposed` and for issue drafts is unchanged.

**5. A broken declaration (empty value, path outside the project) does not fall back to native memory.**
The project asked for none.

Without the file or the line, behaviour is unchanged.

## Rejected

- A line in `CLAUDE.md` or `AGENTS.md`: `retro` would have to read agent configuration, and it is the
  dependence the issue reports.
- A fixed destination file with no path: the project cannot choose it.
- Learnings inside the cap of 3: they have the lowest severity and would be dropped to `No action`.
- No cap: every entry now needs the user's attention, which is what caps protect.
