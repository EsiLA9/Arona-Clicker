import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildAtlas } from './architecture/atlas.mjs';
import { initialRatchet, pruneRatchet, evaluateRatchet, describe } from './architecture/ratchet.mjs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const arg = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] ?? fallback : fallback;
const root = path.resolve(arg('--root', project));
const out = path.resolve(arg('--out', path.join(project, '.test-artifacts/architecture')));
const atlas = buildAtlas(root, arg('--revision', 'working-tree'));
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'atlas.json'), JSON.stringify(atlas));
const report = ['# TypeScript architecture atlas', '', 'Revision: ' + atlas.revision, '', '| Scope | Files | Internal edge statements | Static value SCC | Static mixed SCC | With dynamic SCC |', '|---|---:|---:|---:|---:|---:|'];
for (const [scope, g] of Object.entries(atlas.graphs)) report.push('| ' + [scope, g.files, g.edges, g.value.length, g.mixed.length, g.withDynamic.length].join(' | ') + ' |');
report.push('', '## Legacy comparable graph (relative static import/export, src non-declarations)', '');
for (const type of ['value', 'mixed']) {
  report.push('### ' + type);
  for (const group of atlas.graphs.legacy917[type]) report.push('- ' + group.members.length + ' files [' + group.modules.join(', ') + ']: ' +
    group.cycle.map(e => e.from + ':' + e.line).join(' → ') + ' → ' + group.cycle.at(-1).to);
}
report.push('', '## Ten largest product files', '', '| File | Lines | Functions | Classes | In | Out |', '|---|---:|---:|---:|---:|---:|');
for (const f of atlas.files.filter(f => f.category === 'product' && !f.declaration).sort((a,b) => b.lines-a.lines).slice(0,10)) report.push('| ' + [f.path, f.lines, f.functions.length, f.classes.length, f.fanIn, f.fanOut].join(' | ') + ' |');
report.push('', '## Resolution and boundaries', '');
const counts = {};
for (const e of atlas.edges) {
  counts[e.resolution] = (counts[e.resolution] ?? 0) + 1;
}
for (const [status, count] of Object.entries(counts).sort()) report.push('- ' + status + ': ' + count);
report.push('', '## Cross-module internal edge statements (from → to)', '');
const groups = new Map(atlas.files.map(f => [f.path, f.module]));
const cross = {};
for (const e of atlas.edges) {
  if (e.resolution !== 'internal' || groups.get(e.from) === groups.get(e.to)) continue;
  const key = groups.get(e.from) + ' → ' + groups.get(e.to); cross[key] = (cross[key] ?? 0) + 1;
}
for (const [edge, count] of Object.entries(cross).sort()) report.push('- ' + edge + ': ' + count);
const comparePath = arg('--compare', null);
if (comparePath) {
  const bytes = fs.readFileSync(path.resolve(comparePath));
  const before = JSON.parse(comparePath.endsWith('.gz') ? gunzipSync(bytes) : bytes);
  report.push('', '## Comparison to ' + before.revision, '', '| Scope | Files Δ | Value SCC Δ | Mixed SCC Δ | Largest mixed SCC before → after |', '|---|---:|---:|---:|---|');
  for (const [scope, current] of Object.entries(atlas.graphs)) {
    const old = before.graphs[scope];
    if (!old) continue;
    report.push('| ' + [scope, current.files - old.files, current.value.length - old.value.length,
      current.mixed.length - old.mixed.length, (old.mixed[0]?.members.length ?? 0) + ' → ' + (current.mixed[0]?.members.length ?? 0)].join(' | ') + ' |');
  }
}
fs.writeFileSync(path.join(out, 'report.md'), report.join('\n') + '\n');
if (args.includes('--initial-ratchet')) fs.writeFileSync(path.join(out, 'ratchet.json'), JSON.stringify(initialRatchet(atlas), null, 2) + '\n');
if (args.includes('--prune-ratchet')) {
  if (root !== project) throw new Error('Ratchet may only be pruned against the project working tree');
  const baselinePath = path.join(project, 'scripts/architecture/ratchet-baseline.json');
  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  const result = evaluateRatchet(atlas, baseline);
  if (result.violations.length) throw new Error(result.violations.map(describe).join('\n'));
  fs.writeFileSync(baselinePath, JSON.stringify(pruneRatchet(atlas, baseline), null, 2) + '\n');
}
console.log(report.join('\n'));
