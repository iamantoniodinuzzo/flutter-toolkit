# Friction in the skill's own flow

Step 7d reads this file when it has a finding. The report goes to the toolkit repo,
`iamantoniodinuzzo/flutter-toolkit`, which is **public**: what is sent stays cached even if deleted.

## What counts

A problem in this skill's own text: two steps whose order contradicts, a step the project had to work around, an
instruction you had to deviate from. Friction about the project or its code is not a skill issue and never goes to
the toolkit repo: it stays in `## Lessons`.

At most 2 findings per run, counting the ones raised after `git finish`.

## For each finding

1. **Search** open and closed issues: `gh issue list --repo iamantoniodinuzzo/flutter-toolkit --state all --search "<keywords>"`.
   The query leaves the machine too: take the keywords from this skill's step text, never from the project.
   Read a candidate before calling it a match.
2. **Draft** in the language of this skill (English): the step, the observed behaviour, the expected one, the evidence
   (tool output or the step text). A match gets the same content as a comment instead of a new issue.
3. **Privacy check** on title and body. Neither contains the project name, its repository, its issue numbers, paths,
   file contents or the user's email. Branch names, commit messages and pasted output are the usual carriers: cut
   them, or describe the evidence in words.
4. **Confirm.** Show the destination (new issue, or comment on #N), the title and the full body in chat, and wait.
   No answer means not sent. An ok given for the plan or for another action does not cover this.
5. **Send** the confirmed text, unchanged, from a temporary file outside the project:
   - `gh issue create --repo iamantoniodinuzzo/flutter-toolkit --title "<title>" --body-file <file>`
   - `gh issue comment <N> --repo iamantoniodinuzzo/flutter-toolkit --body-file <file>`

   `--repo` is always explicit: the local `git remote` points at the project.

## When it cannot be sent

`gh` is missing or not logged in, or GitHub refuses the send: leave the draft in the report and do nothing else.
Do not install `gh`, log in or retry. No permission check beforehand: the repo is public, so any account can
report. After a timeout the send may have landed: search again before saying it did not.
