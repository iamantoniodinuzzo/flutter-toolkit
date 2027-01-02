'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, 'skills', file), 'utf8');

// A starter project must leave the generic flow before it loads anything or classifies the project:
// the generic detection misreads a correct starter.
const skills = {
  'sentry-init': ['Before coding anything, load the bundled references', '## Phase 0'],
  'flutter-flavors': ['## Rule and reference sources', '## Phase 0'],
  'force-update-init': ['Before coding anything, load the bundled references', '## Phase 0'],
};

for (const [name, later] of Object.entries(skills)) {
  test(`${name}: the starter gate comes first and leads to the starter path`, () => {
    const text = read(`${name}/SKILL.md`);
    const gate = text.indexOf('## Starter projects');
    assert(gate > 0, 'missing "## Starter projects" gate');
    // "Without that file, skip this section": the generic steps must not sit inside it.
    const sectionEnd = text.indexOf('\n## ', gate + 1);
    for (const marker of later) {
      assert(text.indexOf(marker) > gate, `gate must come before "${marker}"`);
      assert(sectionEnd !== -1 && sectionEnd < text.indexOf(marker), `"${marker}" must be outside the gate section`);
    }
    assert(text.includes('docs/agents/addon-contract.md'));
    assert(text.includes('`references/starter-path.md`'));
    assert(read(`${name}/references/starter-path.md`).includes('`references/starter-contract.md`'));
  });
}
