'use strict';
// ci-triggers.js — the "unwired CI on a direct merge" line of retro's `automated checks` (#131, ADR 0016).
//
// The trigger is a transcript event: the session pushed straight to main/master/develop or ran
// `git finish`, and opened or merged no pull request. Only then the script reads the `on:` block
// of .github/workflows/*.yml in the session cwd. That is the only file read ADR 0016 admits:
// nothing else under .github, no agent configuration (ADR 0011 invariant).
//
// Silence is fail-safe, never "CI ok": no workflow dir, an unreadable file or an `on:` form the
// parser does not know all print nothing.

const fs = require('fs');
const path = require('path');
const lens = require('./retro-lens.js');

const CI_WORKFLOW_LIST_MAX = 3; // workflows named on the line; the rest is "+k"
const INTEGRATION = new Set(['main', 'master', 'develop']);
const PUSH_RE = /^git(?:\s+-C\s+\S+)?\s+push\b/;
const FINISH_RE = /^git\s+finish\b/; // git-flow alias used by dev-issue / git-workflow: merges into develop
const PR_RE = /^gh\s+pr\s+(?:create|merge)\b/;

// Integration branch the session merged into without a pull request, or null.
function directMerge(st) {
  let branch = null;
  const uses = [...st.uses.values()].sort((a, b) => a.seq - b.seq);
  for (const u of uses) {
    if (!lens.SHELL_TOOLS.has(u.name) || !u.input || typeof u.input.command !== 'string') continue;
    const r = st.results.get(u.id);
    const ok = !(r && r.isError);
    for (const raw of lens.commandSegments(u.input.command)) {
      const seg = lens.normSegment(raw);
      if (PR_RE.test(seg)) return null;
      if (!ok) continue;
      if (FINISH_RE.test(seg)) branch = 'develop';
      else if (PUSH_RE.test(seg)) {
        // `origin develop`, `HEAD:develop`, `refs/heads/develop`: the token's last ref part.
        const hit = seg.split(/\s+/).slice(2).map((t) => t.split(':').pop().replace(/^refs\/heads\//, ''))
          .find((t) => INTEGRATION.has(t));
        if (hit) branch = hit;
      }
    }
  }
  return branch;
}

const unquote = (s) => s.trim().replace(/^["']|["']$/g, '');
const listOf = (s) => s.replace(/^\[|\]$/g, '').split(',').map(unquote).filter(Boolean);
const stripComment = (s) => s.replace(/\s+#.*$/, '');

// `on:` block → Map(event → { filter: [patterns] }), or null when the form is not understood.
// shortcut: hand-written YAML subset (scalar, [list], block map, "- item" lists; no anchors, no
// flow maps); switch to a real parser if a real workflow is misread.
function parseOn(text) {
  const lines = text.split(/\r?\n/);
  const i = lines.findIndex((l) => /^(?:on|"on"|'on')\s*:/.test(l));
  if (i < 0) return null;
  const events = new Map();
  const inline = stripComment(lines[i].replace(/^[^:]*:/, '')).trim();
  if (inline) {
    if (inline.startsWith('{')) return null;
    for (const e of inline.startsWith('[') ? listOf(inline) : [unquote(inline)]) events.set(e, {});
    return events;
  }
  let evIndent = -1;
  let ev = null;
  let key = null;
  for (const raw of lines.slice(i + 1)) {
    const line = stripComment(raw);
    if (!line.trim()) continue;
    const indent = line.length - line.trimStart().length;
    if (indent === 0) break;
    if (evIndent < 0) evIndent = indent;
    const body = line.trim();
    const item = /^-\s*(.+)$/.exec(body);
    if (indent <= evIndent) {
      if (item) { events.set(unquote(item[1]), {}); ev = null; continue; }
      const m = /^([\w-]+)\s*:/.exec(body);
      if (!m) return null;
      ev = {};
      events.set(m[1], ev);
      key = null;
      continue;
    }
    if (!ev) continue;
    if (item) { if (key) ev[key].push(unquote(item[1])); continue; }
    const m = /^([\w-]+)\s*:\s*(.*)$/.exec(body);
    if (!m) continue;
    key = m[1];
    ev[key] = m[2].trim() ? listOf(m[2].trim()) : [];
  }
  return events;
}

const globRe = (p) =>
  new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*')}$`);
const matches = (patterns, branch) => patterns.some((p) => globRe(p).test(branch));

// GitHub Actions: a push filter on tags only does not run for branch pushes, and vice versa.
// A "!" negation is not modelled: treated as "runs", so the line stays silent (fail-safe).
function runsOnPush(events, branch) {
  const push = events.get('push');
  if (!push) return false;
  const pats = push.branches || push['branches-ignore'];
  if (pats && pats.some((p) => p.startsWith('!'))) return true;
  if (push.branches) return matches(push.branches, branch);
  if (push['branches-ignore']) return !matches(push['branches-ignore'], branch);
  return !(push.tags || push['tags-ignore']);
}

// The `automated checks` line, or null. `read` lets the caller count what was read (ADR 0016 cost).
function unwiredLine(cwd, branch, read = (f) => fs.readFileSync(f, 'utf8')) {
  if (!cwd || !branch) return null;
  const dir = path.join(cwd, '.github', 'workflows');
  let files;
  try {
    files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/i.test(f)).sort();
  } catch {
    return null;
  }
  if (!files.length) return null;
  const wf = [];
  for (const f of files) {
    let events;
    try {
      events = parseOn(read(path.join(dir, f)));
    } catch {
      return null;
    }
    if (!events || runsOnPush(events, branch)) return null;
    wf.push(`${f}: ${[...events.keys()].join(', ') || '?'}`);
  }
  const shown = wf.slice(0, CI_WORKFLOW_LIST_MAX).join('; ') + (wf.length > CI_WORKFLOW_LIST_MAX ? `; +${wf.length - CI_WORKFLOW_LIST_MAX}` : '');
  return `merge diretto su ${branch} senza PR; nessun workflow CI gira a quel push (${shown})`;
}

module.exports = { directMerge, parseOn, runsOnPush, unwiredLine, CI_WORKFLOW_LIST_MAX };
