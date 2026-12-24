// Structural checks for skills/retro/SKILL.md and its references (ticket "Come verificare che la
// skill retro si comporti come descritta", #93). No LLM judge: only properties that can drift
// silently — section order, reference wiring, and constants/labels cited by name that must exist
// in the scripts. Behaviour of the written report is covered by BEHAVIOR_CHECKLIST.md.
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const SKILL_DIR = path.resolve(__dirname, '..', '..', 'skills', 'retro');
const read = (...p) => fs.readFileSync(path.join(SKILL_DIR, ...p), 'utf8');
const skill = read('SKILL.md');
// Rare cases and persistence detail live in references loaded on demand (#130).
const scope = read('references', 'session-scope.md');
const persistence = read('references', 'persistence.md');
const scriptsSrc = fs
  .readdirSync(path.join(SKILL_DIR, 'scripts'))
  .filter((f) => f.endsWith('.js'))
  .map((f) => read('scripts', f))
  .join('\n');

const idx = (text, needle) => {
  const i = text.indexOf(needle);
  assert(i >= 0, `missing in SKILL.md: ${needle}`);
  return i;
};

test('SKILL.md sections appear in the decided order', () => {
  const order = [
    '## Runtime and resources',
    '## Quando lanciarla',
    '## Passo 0',
    '## Le sei domande',
    '## Ambiente',
    '## Ship handoff',
    '## Persistenza',
    '## Report finale',
    '## Anti-patterns',
  ];
  const positions = order.map((h) => idx(skill, h));
  assert.deepStrictEqual([...positions].sort((a, b) => a - b), positions, 'sections out of order');
});

test('Passo 0 documents diff:, ambiente: and the attribution line; questions stay six', () => {
  const passo0 = skill.slice(idx(skill, '## Passo 0'), idx(skill, '## Le sei domande'));
  for (const label of ['`diff:`', '`ambiente:`', '`attribuiti ad ambiente: N`', '`rifiuti:`']) {
    assert(passo0.includes(label), `Passo 0 does not mention ${label}`);
  }
  const questions = skill.slice(idx(skill, '## Le sei domande'), idx(skill, '## Ambiente'));
  assert.strictEqual((questions.match(/^\d\. \*\*/gm) || []).length, 6);
});

test('Ambiente block points to the lens reference, states the invariant and the four levels', () => {
  const block = skill.slice(idx(skill, '## Ambiente'), idx(skill, '## Ship handoff'));
  assert(block.includes('references/environment-lens.md'));
  assert(/non legge mai un file di configurazione/.test(block));
  assert(block.includes('bloccante · costoso · attrito · strutturale'), 'severity order missing from Ambiente');
  assert(block.includes('references/persistence.md'), 'Ambiente does not point to the severity table');
  for (const level of ['bloccante', 'costoso', 'attrito', 'strutturale']) {
    assert(new RegExp(`\\| ${level} \\|`).test(persistence), `severity level missing: ${level}`);
  }
});

test('writing reference is pointed to between Persistenza and Report finale', () => {
  const pointer = idx(skill, 'references/writing-for-agents.md');
  assert(pointer > idx(skill, '## Persistenza') && pointer < idx(skill, '## Report finale'));
});

test('every file in references/ exists and is called from SKILL.md', () => {
  const files = fs.readdirSync(path.join(SKILL_DIR, 'references'));
  assert(files.length >= 2);
  for (const f of files) assert(skill.includes(`references/${f}`), `references/${f} is not called from SKILL.md`);
});

test('every constant cited by name in environment-lens.md exists in the scripts, and no value is repeated', () => {
  const lens = read('references', 'environment-lens.md');
  const names = [...lens.matchAll(/`([A-Z][A-Z0-9_]{3,})`/g)].map((m) => m[1]);
  assert(names.length >= 5, 'expected the lens to cite its constants by name');
  for (const n of new Set(names)) {
    assert(new RegExp(`\\bconst ${n}\\b`).test(scriptsSrc), `constant ${n} not defined in scripts/`);
  }
  assert(!/\b(?:20000|25000)\b/.test(lens), 'threshold values must not be duplicated in the lens');
});

test('labels and states cited in SKILL.md are emitted by the scripts', () => {
  for (const state of ['ATTRIBUITO', 'PARZIALE', 'NON ATTRIBUIBILE', 'NESSUNA MODIFICA', 'NON RICAVABILE']) {
    assert(skill.includes(state), `SKILL.md does not describe ${state}`);
    assert(scriptsSrc.includes(state), `scripts do not emit ${state}`);
  }
  for (const label of ['attribuiti ad ambiente', 'ambiente: nessun segnale', 'non valutato su Codex', 'rifiuti:']) {
    assert(scriptsSrc.includes(label), `scripts do not emit "${label}"`);
  }
  // tool error classes (#127): the script's ERROR_CLASSES are the ones Passo 0 and Q5 name.
  const { ERROR_CLASSES } = require(path.join(SKILL_DIR, 'scripts', 'retro-lens.js'));
  assert.deepStrictEqual(ERROR_CLASSES, ['agente', 'ambiente', 'transitorio']);
  const passo0 = skill.slice(idx(skill, '## Passo 0'), idx(skill, '## Le sei domande'));
  assert(passo0.includes('tool errors: N (agente a, ambiente e, transitorio t)'), 'Passo 0 does not show the classed tool errors line');
  const questions = skill.slice(idx(skill, '## Le sei domande'), idx(skill, '## Ambiente'));
  assert(/Q5 si ancora agli errori `agente`/.test(questions), 'Q5 is not anchored to the agente class');
});

test('external actions evidence is wired to Passo 0, Q1 and Q3 and reads no config (#129)', () => {
  const passo0 = skill.slice(idx(skill, '## Passo 0'), idx(skill, '## Le sei domande'));
  assert(passo0.includes('`azioni esterne: N (verificate M)`'), 'Passo 0 does not document azioni esterne');
  assert(/azioni esterne:[^\n]*mai un file di configurazione/.test(passo0), 'azioni esterne must state it reads no config file');
  const questions = skill.slice(idx(skill, '## Le sei domande'), idx(skill, '## Ambiente'));
  const q1 = questions.slice(questions.indexOf('1. **Least confident**'), questions.indexOf('2. **'));
  const q3 = questions.slice(questions.indexOf('3. **'), questions.indexOf('**Azione (Q2, Q3)**'));
  assert(q1.includes('`verifica: no`'), 'Q1 does not anchor to unverified external actions');
  assert(q3.includes('azioni esterne:'), 'Q3 does not cite relaunched external actions');
  assert(scriptsSrc.includes('azioni esterne: nessuna') && /\bconst EXTERNAL_LINE_CAP\b/.test(scriptsSrc));
});

test('Q6-to-proposal rule and the automation routing map are wired to evidence the scripts emit (ADR 0012)', () => {
  const passo0 = skill.slice(idx(skill, '## Passo 0'), idx(skill, '## Le sei domande'));
  for (const label of ['`standardizzazione:`', '`repeated user instructions:`', '`ripetute in sessione:`']) {
    assert(passo0.includes(label), `Passo 0 does not mention ${label}`);
  }
  const questions = skill.slice(idx(skill, '## Le sei domande'), idx(skill, '## Ambiente'));
  assert(questions.includes('**Da Q6 a proposta**') && questions.includes('(da Q6)'), 'Q6 proposal rule missing');
  const categories = persistence.slice(idx(persistence, 'Categorie:'), idx(persistence, 'Cap unico'));
  for (const route of ['slash command', 'skill', 'subagent', '`[knowledge]`']) {
    assert(categories.includes(route), `automation routing map misses ${route}`);
  }
  for (const name of ['USER_REPEAT_MIN_SESSIONS', 'SKILL_ARGS_REPEAT_MIN']) {
    assert(skill.includes(name), `SKILL.md does not cite ${name}`);
    assert(new RegExp(`\\bconst ${name}\\b`).test(scriptsSrc), `constant ${name} not defined in scripts/`);
  }
  for (const label of ['standardizzazione:', 'repeated user instructions:', 'ripetute in sessione', 'args identici']) {
    assert(scriptsSrc.includes(label), `scripts do not emit "${label}"`);
  }
});

test('Q2/Q3 actions, closing question and project-issue destination are wired (ADR 0013)', () => {
  const questions = skill.slice(idx(skill, '## Le sei domande'), idx(skill, '## Ambiente'));
  assert(questions.includes('**Azione (Q2, Q3)**'), 'Azione paragraph missing');
  for (const value of ['`issue`', '`test`', '`doc`', '`memoria`', '`nessuna (<motivo>)`']) {
    assert(questions.includes(value), `Azione value missing: ${value}`);
  }

  // the closing question lives inside Q2 (#130)
  const closing = questions.slice(questions.indexOf('2. **'), questions.indexOf('3. **'));
  assert(
    closing.includes('Is there anything else substantial that is worth saving for later from the context of this session?'),
    'closing question is not verbatim',
  );
  assert(closing.includes('reddit.com/r/ClaudeCode/comments/1xjfize'), 'source link missing');
  assert(closing.includes('attribuzione non verificata'), 'unverified-attribution note missing');
  assert(closing.includes('Persistenza'), 'closing step does not point to Persistenza');

  const persist = persistence;
  assert(/\| Issue nel repo del progetto \|.*\| Proposta — aspetta l'ok \|/.test(persist), 'project-issue row missing');
  assert(persist.includes('non esegue `gh issue create`'), 'project-issue rule must forbid gh issue create');

  const report = skill.slice(idx(skill, '## Report finale'), idx(skill, '## Anti-patterns'));
  assert(report.includes('Issue da aprire') && report.includes('Azione:'), 'report format misses the new lines');
  assert(report.includes('max 3'), 'issue pool cap missing');

  const anti = skill.slice(idx(skill, '## Anti-patterns'));
  assert(anti.includes('nel repo del progetto') && anti.includes('nessuna (<motivo>)'), 'anti-patterns not extended');
});

test('proposal shape rules and the agents-md handoff are wired (ADR 0015)', () => {
  const persist = persistence;
  const shape = persist.slice(persist.indexOf('## Forma della proposta'));
  assert(persist.includes('## Forma della proposta'), 'Forma della proposta missing from references/persistence.md');
  const pointer = skill.slice(idx(skill, '## Persistenza'), idx(skill, '## Report finale'));
  assert(pointer.includes('references/persistence.md'), 'Persistenza does not point to references/persistence.md');
  for (const needle of ['meccanic', 'hook', 'Puntatore prima del contenuto', '`prova:`', '`ripristino:`', 'references/writing-for-agents.md']) {
    assert(shape.includes(needle), `Forma della proposta misses: ${needle}`);
  }
  assert(/\bconst AGENTS_MD_LIST_MAX\b/.test(scriptsSrc), 'AGENTS_MD_LIST_MAX not defined in scripts/');
  const lens = read('references', 'environment-lens.md');
  assert(lens.includes('--surface memory-index') && lens.includes('--surface istruzioni'), 'lens misses the handoff commands');
  assert(scriptsSrc.includes('handoff: tune-setup --surface'), 'script does not emit the handoff line');
  const anti = skill.slice(idx(skill, '## Anti-patterns'));
  assert(anti.includes('vincolo meccanico') && anti.includes('handoff a `tune-setup`'), 'anti-patterns not extended');
});

test('a project can declare where learnings go (#136, ADR 0017)', () => {
  const pointer = skill.slice(idx(skill, '## Persistenza'), idx(skill, '## Report finale'));
  assert(pointer.includes('docs/agents/retro.md'), 'Persistenza does not name the declaration file');
  const report = skill.slice(idx(skill, '## Report finale'), idx(skill, '## Anti-patterns'));
  assert(report.includes('Learnings da scrivere') && report.includes('max 3, pool separato'), 'report misses the block');

  const section = persistence.slice(
    idx(persistence, '## Destinazione dichiarata dal progetto'),
    idx(persistence, '## Destinazioni'),
  );
  for (const needle of ['docs/agents/retro.md', '- learnings: ', 'Nessuna scrittura nella memoria nativa',
    'Learnings da scrivere', 'max 3', 'dopo l\'ok', 'il resto di questo file vale invariato']) {
    assert(section.includes(needle), `declared destination misses: ${needle}`);
  }

  const adr = (n) => {
    const dir = path.resolve(SKILL_DIR, '..', '..', 'docs', 'adr');
    return fs.readFileSync(path.join(dir, fs.readdirSync(dir).find((f) => f.startsWith(n))), 'utf8');
  };
  assert(adr('0017').includes('docs/agents/retro.md'));
  for (const n of ['0009', '0011']) assert(adr(n).includes('ADR 0017'), `ADR ${n} does not point to 0017`);
});

test('ambiente proposal shape: guard / pointer (#105)', () => {
  const lens = read('references', 'environment-lens.md');
  const section = lens.slice(idx(lens, '## Forma della proposta ambiente'), idx(lens, '## Falsi positivi'));
  for (const needle of ['Forma di comando', 'Fatto mancante', 'PreToolUse', '`guard`', '`pointer`', 'mattpocock/skills', 'Forma della proposta']) {
    assert(section.includes(needle), `lens section misses: ${needle}`);
  }
  const report = skill.slice(idx(skill, '## Report finale'), idx(skill, '## Anti-patterns'));
  assert(report.includes('· guard]') && report.includes('· pointer]'), 'report template misses the guard/pointer tag');
  assert(report.includes('`· guard` o `· pointer`') && report.includes('references/environment-lens.md'), 'categories do not point to the lens');
});

test('Q1-Q4 and Q6 are not applicable for any non-current transcript, whatever flag selects it (#99)', () => {
  const when = scope.slice(idx(scope, '## Sessione compattata o non corrente'), idx(scope, '## Compatibilita della sessione'));
  for (const needle of ['--transcript', '--session', 'memoria del lavoro', 'non applicabile', 'Q1', 'Q2', 'Q3', 'Q4', 'Q6', 'identità con la conversazione corrente']) {
    assert(when.includes(needle), `session-scope.md misses: ${needle}`);
  }
  const pointer = skill.slice(idx(skill, '## Quando lanciarla'), idx(skill, '## Passo 0'));
  assert(pointer.includes('references/session-scope.md') && pointer.includes('non applicabile'), 'Quando lanciarla does not point to session-scope.md');
});

test('Passo 0 shows the --session/--transcript forms and where diff: reads its cwd (#98)', () => {
  const passo0 = skill.slice(idx(skill, '## Passo 0'), idx(skill, '## Le sei domande'));
  for (const needle of ['--transcript <path>', '--session <id>', 'cwd della sessione assente', 'registrato nel transcript']) {
    assert(passo0.includes(needle), `Passo 0 misses: ${needle}`);
  }
  assert(scriptsSrc.includes('cwd della sessione assente'), 'scripts do not emit "cwd della sessione assente"');
});

test('the writing reference carries attribution, a 40-60 line body and the MIT text', () => {
  const ref = read('references', 'writing-for-agents.md');
  assert(/^> Adapted from /m.test(ref.split('\n').slice(0, 4).join('\n')));
  assert(ref.includes('Copyright (c) 2026 Matt Pocock'));
  assert(ref.includes('THE SOFTWARE IS PROVIDED "AS IS"'));
  const body = ref.slice(0, ref.indexOf('## License (MIT)')).trimEnd().split('\n');
  assert(body.length >= 40 && body.length <= 60, `condensed body is ${body.length} lines`);
});

test('tune-setup carries the boundary and the transient-denial rule', () => {
  const tune = fs.readFileSync(path.resolve(SKILL_DIR, '..', 'tune-setup', 'SKILL.md'), 'utf8');
  assert(tune.includes('evento contro file'));
  assert(tune.includes('automode-unavailable'));
});

test('retro description and Codex short_description mention the environment lens', () => {
  assert(/environment signals/.test(skill.split('\n')[2]));
  const meta = read('agents', 'openai.yaml');
  assert(/short_description: ".*environment.*"/.test(meta));
  assert(meta.includes('default_prompt: "Use $retro to handle the requested retro task."'));
});

test('the unread-file list stays the one of ADR 0011/0016; the CI read is the script\'s only exception (#131)', () => {
  const LIST = '(`CLAUDE.md`, `settings`, hook, `agents/`)';
  const block = skill.slice(idx(skill, '## Ambiente'), idx(skill, '## Ship handoff'));
  const invariant = block.slice(block.indexOf('**Invariante'), block.indexOf('\n', block.indexOf('**Invariante')));
  assert(invariant.includes(`non legge mai un file di configurazione** ${LIST}`), 'SKILL.md invariant list changed');
  assert(invariant.includes('ADR 0016') && invariant.includes('trigger `on:`'), 'SKILL.md does not name the CI exception');

  const repo = path.resolve(SKILL_DIR, '..', '..');
  const adr16 = fs.readFileSync(path.join(repo, 'docs', 'adr', '0016-retro-ci-trigger-read.md'), 'utf8');
  assert(adr16.includes(LIST.replace(/^\(|\)$/g, '')), 'ADR 0016 does not carry the same list');
  assert(/rejected/.test(adr16) && adr16.includes('## Measured cost'), 'ADR 0016 misses the rejections or the cost');
  assert(fs.readFileSync(path.join(repo, 'docs', 'adr', '0011-retro-v3-environment-lens.md'), 'utf8').includes('Amended by [ADR 0016]'));
  const checklist = fs.readFileSync(path.join(__dirname, 'BEHAVIOR_CHECKLIST.md'), 'utf8');
  assert(/\| 5 \| Nessuna lettura di file di configurazione \|.*`CLAUDE\.md`, `settings`, hook, `agents\/`/.test(checklist), 'checklist row 5 list changed');
  assert(/\| 25 \| \(ADR 0016\)/.test(checklist) && /\| 26 \| La riga 5 resta vera/.test(checklist), 'checklist rows 25-26 missing');

  const lens = read('references', 'environment-lens.md');
  assert(lens.includes('ADR 0016') && lens.includes('.github/workflows'), 'lens does not describe the CI read');
  const ciSrc = read('scripts', 'ci-triggers.js');
  for (const name of ['CLAUDE.md', 'AGENTS.md', 'settings', 'agents/', 'hook']) {
    assert(!ciSrc.includes(name), `ci-triggers.js mentions ${name}`);
  }
  assert(!/require\('\.\/ci-triggers/.test(read('scripts', 'retro-lens.js')), 'retro-lens.js must stay file-free');
});
