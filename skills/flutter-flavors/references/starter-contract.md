# Starter projects: the add-on contract

Shared by the skills that have a starter path. A starter project declares where add-ons attach in its own
`docs/agents/addon-contract.md`. **That file is the source of truth**: read it whole before the first edit, and
where it differs from this reference or from the skill, the project's file wins.

## Detection

The starter path applies when `docs/agents/addon-contract.md` exists under the target root with
`contract-version: 1` in its front matter.

- File absent: take the skill's generic path and say nothing about starters.
- File present with another version, or none: stop, report what you found, and ask whether to take the generic
  path or wait for a skill that knows that version.

## Before the first edit

Check all three and stop when one fails, naming it:

1. `git status --porcelain` is empty.
2. The branch is `feature/*`.
3. `dart run tool/check.dart` exits 0.

Then read `.claude/addons.json`:

- An entry with this add-on's name: it is installed. Run the skill's audit checks instead of installing.
- Another add-on owns a seam you need (`seams`): ask the user which one keeps it. A provider is overridden once.

## Changes

Only what the contract lists under "Allowed changes" goes in without asking. For anything else, name the file and
the reason, and wait for a yes.

## When done

1. The new code has tests and `dart run tool/check.dart` exits 0.
2. Append to `addons` in `.claude/addons.json`:

   ```json
   {
     "name": "<add-on>",
     "toolkitVersion": "v<x.y.z>",
     "date": "<YYYY-MM-DD>",
     "seams": ["<provider overridden>"],
     "filesCreated": ["<path>"],
     "filesModified": ["<path>"]
   }
   ```

   `toolkitVersion` is `version` in the toolkit's `.claude-plugin/plugin.json`, two directories above the skill
   directory. When it cannot be read (a skill installed alone), write `"unknown"`.
3. `README.md` has one line for the add-on under `## Add-ons`: add the heading when it is missing, and remove a
   `None yet.` placeholder.
4. No secret is committed: secrets go only in `dart_defines.json`.
5. Tell the user how to remove it: delete `filesCreated`, revert the changes to `filesModified`, remove the
   manifest entry and the README line, run `dart run tool/check.dart`.
