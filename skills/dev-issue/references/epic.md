# Phase 6: closing an epic

Before `gh issue close <epic>`: `gh issue view` every linked sub-issue for its state, then take the epic's **Completion Criteria** one by one. Each gets evidence (file and line, command output, issue state), read, not counted: a `grep -c` of an issue number proves nothing about a doc. A criterion with no evidence goes in the close comment as not verified, with what would settle it. The comment is in the issue's language; the user hears the same list in chat.
