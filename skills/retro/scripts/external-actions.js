'use strict';
// external-actions.js — the `azioni esterne:` block of retro's Passo 0 (#129).
//
// Lists the irreversible actions the session ran outside the repo (deploy, workflow dispatch, push
// of tags or of an integration branch, IAM, writing curl, release, publish) and whether a later
// read-only probe checked each one. Evidence comes from shell commands in the transcript only:
// no configuration file is read (ADR 0011 invariant).
//
// Pairing rule (decided in #129): an action is verified by the first later shell segment that is a
// probe compatible with its kind, before the next external action. The action's own exit code is
// not a verification.
// shortcut: the target (function name, run id) is not compared, so an unrelated read-only curl
// after a deploy counts as its probe; compare targets if a real session shows a false verification.

const lens = require('./retro-lens.js');

const EXTERNAL_LINE_CAP = 8;
const CMD_CHARS = 60;

const WRITE_CURL_RE = /\s(?:-X|--request)\s*['"]?(?:POST|PUT|PATCH|DELETE)\b/i;
const readCurl = (s) => /^curl\b/.test(s) && !WRITE_CURL_RE.test(s);
const head = (s) => s.split(/\s+/)[0];
// Same CLI as the action, read-only verb.
const sameCliRead = (s, a) => head(s) === head(a) && /\b(?:list|describe|get|status|logs|show)\b/.test(s);
const ghRun = (s) => /^gh\s+run\s+(?:view|watch|list)\b/.test(s);

const ACTIONS = [
  { kind: 'iam', re: /^gcloud\b.*\badd-iam-policy-binding\b/, probe: (s) => /\bget-iam-policy\b/.test(s) || readCurl(s) },
  {
    kind: 'deploy',
    re: /^(?:(?:firebase|gcloud)\b.*\bdeploy\b|vercel\b.*(?:\bdeploy\b|--prod\b)|(?:fly|flyctl)\s+deploy\b|kubectl\s+apply\b|terraform\s+apply\b)/,
    probe: (s, a) => readCurl(s) || sameCliRead(s, a),
  },
  { kind: 'workflow', re: /^gh\s+workflow\s+run\b/, probe: ghRun },
  {
    kind: 'push',
    re: /^git(?:\s+-C\s+\S+)?\s+push\b(?=.*(?:--tags|--follow-tags|\b(?:main|master|develop)\b))/,
    probe: (s) => /^git(?:\s+-C\s+\S+)?\s+ls-remote\b/.test(s) || ghRun(s),
  },
  { kind: 'curl', re: /^curl\b(?=.*\s(?:-X|--request)\s*['"]?(?:POST|PUT|PATCH|DELETE)\b)/i, probe: readCurl },
  { kind: 'release', re: /^gh\s+release\s+create\b/, probe: (s) => /^gh\s+release\s+(?:view|list)\b/.test(s) },
  { kind: 'publish', re: /^npm\s+publish\b/, probe: (s) => /^npm\s+(?:view|info)\b/.test(s) },
];

const actionOf = (seg) => ACTIONS.find((a) => a.re.test(seg)) || null;
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const firstLine = (t) => String(t || '').split('\n').map((l) => l.trim()).find(Boolean) || '';

// st: retro-lens state. Returns the block's lines.
function evaluate(st) {
  const segs = [];
  const uses = [...st.uses.values()].sort((a, b) => a.seq - b.seq);
  for (const u of uses) {
    if (!lens.SHELL_TOOLS.has(u.name) || !u.input || typeof u.input.command !== 'string') continue;
    const r = st.results.get(u.id);
    for (const raw of lens.commandSegments(u.input.command)) {
      const seg = lens.normSegment(raw);
      segs.push({ seg, failed: !!(r && r.isError), out: r ? r.text : '' });
    }
  }
  const actions = [];
  segs.forEach((s, i) => {
    const kind = actionOf(s.seg);
    if (!kind) return;
    let probe = null;
    for (let j = i + 1; j < segs.length && !actionOf(segs[j].seg); j++) {
      if (kind.probe(segs[j].seg, s.seg)) { probe = segs[j]; break; }
    }
    actions.push({ ...s, probe });
  });
  if (!actions.length) return ['azioni esterne: nessuna'];
  const verified = actions.filter((a) => a.probe).length;
  const lines = [`azioni esterne: ${actions.length} (verificate ${verified})`];
  for (const a of actions) {
    const check = a.probe ? `sì (${clip(a.probe.seg, 40)} → ${clip(firstLine(a.probe.out), 30)})` : 'no';
    lines.push(`  ${clip(a.seg, CMD_CHARS)}  esito ${a.failed ? 'errore' : 'ok'}  verifica: ${check}`);
  }
  if (lines.length <= EXTERNAL_LINE_CAP) return lines;
  return lines.slice(0, EXTERNAL_LINE_CAP - 1).concat(`  ... ${lines.length - EXTERNAL_LINE_CAP + 1} azioni omesse (tetto ${EXTERNAL_LINE_CAP})`);
}

module.exports = { evaluate, ACTIONS, EXTERNAL_LINE_CAP };
