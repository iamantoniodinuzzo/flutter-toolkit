'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const skill = path.resolve(__dirname, '../../skills/firebase-init');
const read = file => fs.readFileSync(path.join(skill, file), 'utf8');

test('firebase-init stops on a project without the add-on contract, before anything else', () => {
  const text = read('SKILL.md');
  const gate = text.indexOf('## Starter projects only');
  assert(gate > 0, 'missing the contract gate');
  assert(gate < text.indexOf('## 1. Detect'), 'the gate must come before detection');
  assert.match(text, /Without that file, stop:/);
});

test('firebase-init never names an options file a starter guard would reject', () => {
  for (const file of ['references/auth.md', 'references/firestore.md', 'SKILL.md']) {
    assert(!/firebase_options(_<env>)?\.dart/.test(read(file)), `${file}: options file must be *.g.dart`);
  }
});

// `setupFirebaseCoreMocks()` answers with its own options: the real ones then fail with duplicate-app.
test('firebase-init start-up mock echoes the options it is given', () => {
  assert.match(read('references/auth.md'), /options: initializeAppRequest/);
});

test('firebase-init ships every reference its skill names', () => {
  const named = read('SKILL.md').match(/references\/[\w-]+\.md/g);
  assert(named.length > 0, 'SKILL.md names no reference');
  for (const file of named) assert(fs.existsSync(path.join(skill, file)), `${file} is missing`);
});
