// Harness for the gaps found by a retro run on a real release session (ops-heavy: deploys, CI
// dispatch, IAM, a worktree branch). Every test encodes the ACCEPTANCE CRITERION of one issue and
// is RED on master (bd6f841, 4.2.0) and marked `todo` with its issue number, so the run stays green.
// When an issue lands, its test turns green and the issue's branch removes the `todo`.
// Run: node --test tests/retro/release-session-gaps.test.js
//
// Nothing here is taken from a real project: transcripts are synthetic and built by `build()`.
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'skills', 'retro', 'scripts', 'session-evidence.js');

// ---------------------------------------------------------------- synthetic transcript builder
// steps: [{ tool, input, result: { text, isError } }]; timestamps 1 s apart; one assistant event
// (tool_use) followed by one user event (tool_result) per step. Same shape as fixtures/claude-real-shape.jsonl.
function build(steps, { cwd, gitBranch = 'develop', id = 'synthetic-session', t0 = Date.now() - 600000 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'retro-gaps-'));
  const file = path.join(dir, `${id}.jsonl`);
  const lines = [];
  let n = 0;
  const base = (type) => ({
    type,
    sessionId: id,
    session_id: id,
    cwd,
    gitBranch,
    uuid: `u-${n}`,
    parentUuid: `u-${n - 1}`,
    timestamp: new Date(t0 + n * 1000).toISOString(),
  });
  steps.forEach((s, i) => {
    const useId = `toolu_${i}`;
    lines.push(
      JSON.stringify({
        ...base('assistant'),
        message: { role: 'assistant', content: [{ type: 'tool_use', id: useId, name: s.tool || 'Bash', input: s.input }] },
      })
    );
    n++;
    const r = s.result || { text: 'ok', isError: false };
    lines.push(
      JSON.stringify({
        ...base('user'),
        message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: useId, content: r.text, is_error: !!r.isError }] },
        toolUseResult: { stdout: r.text, stderr: '' },
      })
    );
    n++;
  });
  fs.writeFileSync(file, lines.join('\n') + '\n');
  return file;
}

function evidence(file, extra = []) {
  const r = spawnSync(process.execPath, [SCRIPT, '--agent', 'claude', '--transcript', file, ...extra], {
    cwd: path.dirname(file),
    encoding: 'utf8',
  });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout;
}

const sh = (command, text, isError = false) => ({ tool: 'Bash', input: { command }, result: { text, isError } });

// ---------------------------------------------------------------- issue 1: false "comando non trovato"
test('#1 a call-operator-on-a-variable syntax slip is not an "information access [bloccante]" signal', () => {
  // PowerShell parses `& $c[0] x` as the command named by the first character of $c.
  const file = build([
    sh(
      '& $c[0] auth list',
      "&: The term 'C' is not recognized as a name of a cmdlet, function, script file, or executable program.",
      true
    ),
  ]);
  const out = evidence(file);
  assert.doesNotMatch(out, /information access \[bloccante\]/, 'a one-character "command" from a syntax slip is the agent\'s error');
  assert.doesNotMatch(out, /comando non trovato: C\b/);
});

// ---------------------------------------------------------------- issue 2: errors by class
test('#2 tool errors are split by class: agent / environment / transient', () => {
  const file = build([
    // agent: the call itself was malformed (schema / validation)
    { tool: 'Monitor', input: { query: 'select:Monitor' }, result: { text: 'InputValidationError: The required parameter `description` is missing', isError: true } },
    // environment: a permission rule stopped the call
    sh('grep -rn foo .', 'Blocked: a recursive grep walks build/ and .dart_tool', true),
    // transient: a hook rewrote the input after review
    sh('git status', 'The server-side auto mode classifier gave no verdict: a hook changed this call\'s input', true),
  ]);
  const out = evidence(file);
  assert.match(out, /tool errors: 3 \(agente 1, ambiente 1, transitorio 1\)/);
});

// ---------------------------------------------------------------- issue 3: handoff by commit, not by branch
// A repo with a bare origin and a base commit that predates the session (the script needs a
// "before the session" anchor). `at(ms)` sets the date of the next commits.
function makeRepo(t0) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'retro-wt-')));
  const origin = path.join(root, 'origin.git');
  const repo = path.join(root, 'repo');
  const wt = path.join(root, 'wt');
  let commitAt = new Date(t0 - 3600000).toISOString();
  const git = (cwd, ...a) =>
    execFileSync('git', a, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_AUTHOR_DATE: commitAt, GIT_COMMITTER_DATE: commitAt },
    }).trim();
  fs.mkdirSync(origin);
  git(origin, 'init', '--bare', '-b', 'develop');
  fs.mkdirSync(repo);
  git(repo, 'init', '-b', 'develop');
  git(repo, 'config', 'user.email', 'a@b.c');
  git(repo, 'config', 'user.name', 'T');
  fs.writeFileSync(path.join(repo, 'a.txt'), '1');
  git(repo, 'add', '.');
  git(repo, 'commit', '-m', 'base');
  git(repo, 'remote', 'add', 'origin', origin);
  git(repo, 'push', '-u', 'origin', 'develop');
  const at = (ms) => { commitAt = new Date(ms).toISOString(); };
  return { repo, wt, git, at };
}

test('#3 a branch created in a separate worktree and pushed shows up as unintegrated session work', () => {
  // The worktree commit falls inside the session window, as it would in a real run.
  const t0 = Date.now() - 600000;
  const { repo, wt, git, at } = makeRepo(t0);
  // the session's work, done in a worktree on its own branch and pushed; develop never moves
  at(t0 + 2500);
  git(repo, 'worktree', 'add', '-b', 'feature/x', wt, 'develop');
  fs.writeFileSync(path.join(wt, 'doc.md'), 'runbook');
  git(wt, 'add', '.');
  git(wt, 'commit', '-m', 'docs: add runbook');
  git(wt, 'push', '-u', 'origin', 'feature/x');
  const sha = git(wt, 'rev-parse', '--short', 'HEAD');

  const file = build(
    [
      sh('git worktree add -b feature/x ../wt develop', 'Preparing worktree'),
      sh('git -C ../wt commit -m "docs: add runbook"', `[feature/x ${sha}] docs: add runbook\n 1 file changed`),
      sh('git -C ../wt push -u origin feature/x', `* [new branch]      feature/x -> feature/x`),
    ],
    { cwd: repo, gitBranch: 'develop', t0 }
  );
  const out = evidence(file);
  assert.match(out, /feature\/x/, 'the pushed worktree branch must be reported (hash from the commit output, contained in no develop)');
  assert.match(out, /feature\/x \[PARZIALE\][^\n]*1 commit della sessione/);
});

test('#3 control: a session with no commits of its own still reports develop as NESSUNA MODIFICA', () => {
  const t0 = Date.now() - 600000;
  const { repo } = makeRepo(t0);
  const file = build([sh('git status', 'nothing to commit, working tree clean')], { cwd: repo, gitBranch: 'develop', t0 });
  const out = evidence(file);
  assert.match(out, /develop \[NESSUNA MODIFICA\]/);
  assert.doesNotMatch(out, /sconosciuti a git/);
});

test('#3 a session commit git does not know makes the diff NON RICAVABILE, never NESSUNA MODIFICA', () => {
  const t0 = Date.now() - 600000;
  const { repo } = makeRepo(t0);
  const file = build(
    [sh('git -C ../other commit -m "wip"', '[feature/y deadbee] wip\n 1 file changed')],
    { cwd: repo, gitBranch: 'develop', t0 }
  );
  const out = evidence(file);
  assert.match(out, /NON RICAVABILE[^\n]*commit della sessione sconosciuti a git: deadbee/);
  assert.doesNotMatch(out, /NESSUNA MODIFICA/);
});

// ---------------------------------------------------------------- issue 4: external actions lens
test('#4 external irreversible actions are listed with their verification status', () => {
  const file = build([
    sh('firebase deploy --only functions --project p', 'Functions deploy had errors with the following functions: fn(europe-west6)', true),
    sh('firebase deploy --only functions:fn --project p', 'Deploy complete!'),
    sh('curl -s https://example.invalid/fn', '403 Forbidden'),
    sh('gh workflow run "Android Beta" --ref v1 --field group=internal', 'https://github.com/o/r/actions/runs/1'),
    sh('gh run view 1 --json conclusion', '{"conclusion":"success"}'),
    sh('git push origin --tags', '* [new tag] v1 -> v1'),
  ]);
  const out = evidence(file);
  assert.match(out, /azioni esterne: 4 \(verificate 2\)/, 'deploy x2, workflow dispatch, push tag; verified = a later probe/read-back of the same target');
  assert.match(out, /firebase deploy --only functions --project p  esito errore  verifica: no/);
  assert.match(out, /gh workflow run [^\n]*esito ok  verifica: sì \(gh run view 1/);
});

test('#4 a session with no external action prints one quiet line', () => {
  const out = evidence(build([sh('git push -u origin feature/x', '* [new branch] feature/x -> feature/x'), sh('curl -s https://example.invalid', 'ok')]));
  assert.match(out, /^azioni esterne: nessuna$/m, 'a push to a feature branch and a read-only curl are not external actions');
});

test('#4 a push to an integration branch and a writing curl are actions; a probe after the next action does not verify', () => {
  const out = evidence(
    build([
      sh('git push origin develop', 'develop -> develop'),
      sh('curl -X POST https://example.invalid/hook -d x', '{"ok":true}'),
      sh('curl -s https://example.invalid/hook', '200'),
    ])
  );
  assert.match(out, /azioni esterne: 2 \(verificate 1\)/);
  assert.match(out, /git push origin develop  esito ok  verifica: no/);
});

// ---------------------------------------------------------------- issue 5: budget and --list
test('#5a SKILL.md stays under the 12 KB core budget (rare cases live in references/)', { todo: 'issue #130' }, () => {
  const size = fs.statSync(path.join(ROOT, 'skills', 'retro', 'SKILL.md')).size;
  assert.ok(size <= 12 * 1024, `SKILL.md is ${size} bytes; load-on-every-run budget is 12288`);
});

test('#5b --list prints only the candidate list, not the whole evidence', { todo: 'issue #130' }, () => {
  const file = build([sh('echo hi', 'hi')]);
  const out = evidence(file, ['--list']);
  assert.match(out, /candidates/);
  assert.doesNotMatch(out, /^(tool errors|ambiente:|standardizzazione:|diff:)/m);
});
