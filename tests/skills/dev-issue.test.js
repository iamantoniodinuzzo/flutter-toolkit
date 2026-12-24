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
  const skill = read('SKILL.md');
  const step = skill.slice(skill.indexOf('\n7d. '), skill.indexOf('\n8. Commit'));
  assert(skill.indexOf('\n7c. ') < skill.indexOf('\n7d. '));
  for (const text of ['references/flow-friction.md', 'at most 2 findings per run', 'until the user confirms',
    'no friction', '## Lessons']) assert(step.includes(text), text);
  assert.match(skill.slice(skill.indexOf('\n9. Close')), /steps 8-9[^`]*after `git finish`/);
});

test('dev-issue commits before the local gate and finishes after it', () => {
  const skill = read('SKILL.md');
  const [commit, close] = [skill.indexOf('\n8. Commit'), skill.indexOf('\n9. Close')];
  const step = skill.slice(commit, close).replace(/\s+/g, ' ');
  assert(step.indexOf('git c -m') >= 0 && step.indexOf('git c -m') < step.indexOf('tool/check.dart'));
  for (const text of ['a new `git c`', 'gate again']) assert(step.includes(text), text);
  const finish = skill.slice(close, skill.indexOf('```', close));
  assert(finish.includes('git finish --json'));
  assert(!finish.includes('git c '));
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
  const skill = read('SKILL.md');
  const step = skill.slice(skill.indexOf('\n7c. '), skill.indexOf('\n7d. ')).replace(/\s+/g, ' ');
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
