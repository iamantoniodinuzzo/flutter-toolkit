'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '../../skills/dev-issue');
const files = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]);

const read = f => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n');

test('dev-issue 7d checks flow friction after the lessons step', () => {
  const out = read('references/close-out.md');
  const step = out.slice(out.indexOf('\n7d. '), out.indexOf('\n8. Commit'));
  assert(out.indexOf('\n7c. ') >= 0 && out.indexOf('\n7c. ') < out.indexOf('\n7d. '));
  for (const text of ['references/flow-friction.md', 'at most 2 findings per run', 'until the user confirms',
    'no friction', '## Lessons']) assert(step.includes(text), text);
  assert.match(out.slice(out.indexOf('\n9. Close')), /steps 8-9[^`]*after `git finish`/);
});

test('dev-issue commits before the local gate and finishes after it', () => {
  const out = read('references/close-out.md');
  const [commit, close] = [out.indexOf('\n8. Commit'), out.indexOf('\n9. Close')];
  assert(commit >= 0 && commit < close);
  const step = out.slice(commit, close).replace(/\s+/g, ' ');
  assert(step.indexOf('git c -m') >= 0 && step.indexOf('git c -m') < step.indexOf('tool/check.dart'));
  for (const text of ['a new `git c`', 'gate again']) assert(step.includes(text), text);
  const finish = out.slice(close);
  assert(finish.includes('git finish --json'));
  assert(!finish.includes('git c '));
});

test('dev-issue suggests a fresh session after the merge', () => {
  const out = read('references/close-out.md');
  assert.match(out.slice(out.indexOf('\n9. Close')).replace(/\s+/g, ' '), /After the merge.*fresh session/);
});

// A compaction can cut a skill at 20,000 characters.
test('dev-issue SKILL.md stays under 20,000 characters', () => {
  const { length } = read('SKILL.md');
  assert(length < 20000, String(length));
});

test('dev-issue tells each phase to read its reference file', () => {
  const skill = read('SKILL.md');
  const sections = { '## PHASE 1:': 'recon', '## PHASE 4:': 'plan', '## CLOSE-OUT': 'close-out', '## PHASE 6:': 'epic' };
  for (const [heading, name] of Object.entries(sections)) {
    const start = skill.indexOf(`\n${heading}`);
    assert(start >= 0, heading);
    const section = skill.slice(start, skill.indexOf('\n## ', start + 1)).replace(/\s+/g, ' ');
    const pointer = `Read \`references/${name}.md\` now, when this phase starts, even if you read it before a compaction.`;
    assert(section.includes(pointer), pointer);
    assert(fs.existsSync(path.join(dir, 'references', `${name}.md`)), name);
  }
});

test('dev-issue keeps the safety gates in SKILL.md', () => {
  const skill = read('SKILL.md').replace(/\s+/g, ' ');
  for (const text of ['**Plan approval is the gate**', '**Branch in the plan, not before**',
    '**Local gate before the merge**', '**Deviations go to the user, in chat**']) assert(skill.includes(text), text);
  const closeOut = skill.slice(skill.indexOf('## CLOSE-OUT'), skill.indexOf('## PHASE 6'));
  const order = ['in chat', 'git c -m', 'local gate', 'git finish --json'].map(text => closeOut.indexOf(text));
  assert(order.every((at, i) => at > (order[i - 1] ?? -1)), String(order));
});

test('dev-issue defers the issue edit when the host is in plan mode', () => {
  const skill = read('SKILL.md');
  const start = skill.indexOf('**Recon changed the cause or the scope**');
  const step = skill.slice(start, skill.indexOf('## PHASE 3', start)).replace(/\s+/g, ' ');
  for (const text of ['already in plan mode', 'no temporary file', '`## Pre-flight`', 'approved']) {
    assert(step.includes(text), text);
  }
});

test('dev-issue 7c points to retro only on session signals', () => {
  const out = read('references/close-out.md');
  const step = out.slice(out.indexOf('\n7c. '), out.indexOf('\n7d. ')).replace(/\s+/g, ' ');
  for (const text of ['timed out', 'more than twice', 'deviation from the plan reported in 7a', 'add one line',
    'never invoke it yourself', 'offer to install it', '--skill retro', "without the user's yes",
    'No signal: no line', 'never in `## Lessons`']) assert(step.includes(text), text);
});

test('flow-friction reference pins the repo and keeps the send gated', () => {
  const ref = read('references/flow-friction.md');
  const commands = ref.match(/`gh issue [^`]+`/g);
  assert.equal(commands.length, 3);
  for (const command of commands) {
    assert(command.includes('--repo iamantoniodinuzzo/flutter-toolkit'), command);
  }
  for (const text of ['--state all', 'At most 2 findings per run', 'No answer means not sent',
    'the project name', 'repository', 'issue numbers', 'paths', 'file contents', 'email',
    'not logged in', 'refuses the send', 'No permission check']) assert(ref.includes(text), text);
});

test('dev-issue carries no project-specific names', () => {
  const banned = /pollicino|tomcat|common_ui|engage-srl|pegasus|#1\d{3}\b/i;
  for (const file of files(dir)) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), banned, path.relative(dir, file));
  }
});
