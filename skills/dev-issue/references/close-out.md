# Close-out: steps 7-9

7. Verifier. Features, and bugs whose diff touches 2 or more source files (tests, changelog and docs not
   counted); otherwise skip it and say why in the 7a-7d message. Launch a generic subagent (a read-only type
   where the host has one) on the same model tier as this session, named at launch. It gets the absolute path
   of `references/verifier-agent.md` ("cannot read it: reply `PROMPT NOT READ` and stop"), the issue text, the
   decisions from the Q&A rounds, the approved plan, the project root and the paths of the project rules. It
   reads the uncommitted diff itself and edits nothing. Check each finding against the code: fix it and re-run
   the affected tests, or tell the user in the 7a-7d message; a dismissed one gets one line why. No subagents,
   permission denied or `PROMPT NOT READ`: read `references/verifier-agent.md`, do the same checks yourself,
   and the report says they were not independent.

7a. Close-out, before `git c`: re-read the plan's `## Decisions to honour` lines against the diff and report each to the user as the test
    that now covers it (file and name) or `manual, not run`; a test the plan promised and the diff lacks is
    written first, or reported as undelivered in that message. Then re-read `## Implementation strategy`,
    `## Scope guardrails` and the test levels in `## Files` against the diff. Every choice the diff made that
    the plan did not state (a rule applied more strictly or loosely, another source or algorithm, a test at
    another level) goes in that same message as a deviation: the choice, the alternative, a recommendation.
    A deviation already raised in chat during the work is listed again with the answer.
    A numbered verification step that the plan kept and you did not run (an emulator or device check, a FAT)
    goes in that same message as `not run`, with what would settle it: the user hears it before `git c`, not
    after `git finish`.
7b. Every acceptance criterion and definition-of-done item maps to evidence (file and line, command output,
    test name) in that same message. A criterion with no evidence is listed as not verified.
7c. Lessons (`references/project-profile.md` §Lessons): in the same message, propose at most 2 lines for
    `## Lessons`, or none. They are written only if the user says yes, and go into the same commit.
    Session audit: only when the session had a foreground command that timed out, a file edited more than
    twice, or a deviation from the plan reported in 7a, add one line to that message naming the signal.
    `retro` in the host's skill list: suggest running it after `git finish`; never invoke it yourself. Not in
    the list: offer to install it (`npx skills add iamantoniodinuzzo/flutter-toolkit --skill retro --agent
    <agent>`); install nothing without the user's yes. No signal: no line. Audit findings stay in `retro`,
    never in `## Lessons`.
7d. Flow friction: in the same message, say whether the session showed friction in this skill's own flow (two
    steps whose order contradicts, a step the project had to work around, an instruction you had to deviate
    from). Project or code friction stays in `## Lessons`. None: one line, `no friction in the skill's flow`.
    Otherwise follow `references/flow-friction.md`, at most 2 findings per run: it drafts an issue or comment
    for the toolkit repo, and nothing is sent until the user confirms the title and body.
8. Commit, then local gate. The 7a-7d message ends your turn: no `git c` runs in the turn that sends it. After
   the user replies, with its questions answered:
   `git add` the files of the change (`git c` commits only what is staged), then `git c -m "<message>" --json`, then the gate on that commit, exit 0. The project has `tool/check.dart` →
   `dart run tool/check.dart`; other local gate in the profile: run that instead. In projects derived from the
   starter a hook refuses `git finish` otherwise.
   A red gate or any later change: fix, `git add`, a new `git c`, and the gate again on the new commit. When the change
   makes something in the 7a-7d message untrue, tell the user before step 9.
9. Close: `git finish --json` (merge into `develop`, `Close #N`), only with the gate green on the last commit.
   Friction that first appears in steps 8-9 goes through 7d after `git finish`.
    After the merge, end the report with one line: suggest a fresh session for follow-up work. `retro`,
    when 7c suggested it, still runs in this one.
