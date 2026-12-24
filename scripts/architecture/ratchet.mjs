import { edgeFingerprint, cycleThrough } from './atlas.mjs';

const isProduct = file => file?.startsWith('src/');
const inside = (file, directory) => file === directory || file?.startsWith(directory + '/');
const contract = file => /\/contracts\//.test(file);
const contractImplementation = file => /\/(?:services|runtime|controller|registry|validation|def-factory|workspace|components|state)\//.test(file)
  || /^src\/engine\/(?:expression|effect|extra|visibility|stats|system)\//.test(file);
const roots = ['src/ui', 'src/data', 'src/save', 'src/arona-clicker', 'src/data-services', 'src/app'];
const workspaceTools = new Set(['browse-instance-manager', 'editor-workbench', 'editor-datapack-management', 'datapack-actions']
  .map(name => 'src/ui/workspace/' + name + '.ts'));
const boot = 'src/ui/main.ts';
const demo = 'src/ui/development/area-map-demo.ts';
const controller = 'src/ui/controller/controller.ts';
const forbiddenUi = new Set(['src/arona-clicker/state/state-mutation-service.ts',
  ...['runtime', 'runtime-game-instance', 'runtime-game-surface', 'runtime-wiring', 'runtime-development-commands']
    .map(name => 'src/arona-clicker/runtime/' + name + '.ts')]);

export function boundaryReason({ from, to }) {
  if (!isProduct(from) || !isProduct(to)) return null;
  if (inside(from, 'src/engine') && roots.some(root => inside(to, root))) return 'Engine must not depend on product/adapter';
  if (inside(from, 'src/data-services') && roots.filter(root => root !== 'src/data-services').some(root => inside(to, root))) return 'Data Services must not depend on product/adapter';
  if (contract(from) && !contract(to) && contractImplementation(to)) return 'Contract must not depend on implementation';
  if (inside(from, 'src/engine/core') && !inside(to, 'src/engine/core') && !contract(to) && !inside(to, 'src/engine/types')) return 'Foundation core must not depend on higher implementation';
  if (inside(from, 'src/arona-clicker/services/map/projection') &&
      ['src/arona-clicker/runtime','src/data-services/registry','src/ui','src/app'].some(root => inside(to, root))) return 'Map projection must use narrow input';
  if (workspaceTools.has(from) && inside(to, 'src/ui/controller')) return 'Workbench tools must use explicit capability ports';
  if (inside(from, 'src/ui') && from !== boot && from !== demo && forbiddenUi.has(to)
      && !(from === controller && to === 'src/arona-clicker/runtime/runtime.ts')) return 'UI must use read models and commands';
  if (['src/app/index.ts','src/arona-clicker/index.ts'].includes(from)
      && ['src/arona-clicker/runtime','src/arona-clicker/services','src/arona-clicker/state','src/app/runtime-bootstrap.ts']
        .some(root => inside(to, root))) return 'Public barrels must not export runtime internals';
  if (inside(from, 'src/arona-clicker') && inside(to, 'src/ui')) return 'Product must not depend on UI';
  return null;
}
export const boundaryFingerprint = (edge, reason) => JSON.stringify([reason, edgeFingerprint(edge)]);
export function boundaryEdges(atlas) {
  return atlas.edges.filter(e => e.resolution === 'internal').flatMap(edge => {
    const reason = boundaryReason(edge);
    return reason ? [{ edge, reason, fingerprint: boundaryFingerprint(edge, reason) }] : [];
  });
}
export function initialRatchet(atlas) {
  return {
    revision: atlas.revision,
    allowedBoundary: [...new Set(boundaryEdges(atlas).map(e => e.fingerprint))].sort(),
    mixedCycles: [...new Set(atlas.graphs.product.mixed.flatMap(scc => scc.fingerprints))].sort(),
  };
}
export function pruneRatchet(atlas, baseline) {
  const current = initialRatchet(atlas);
  // Intersection only: an observation never becomes a newly permitted edge automatically.
  return { ...baseline,
    allowedBoundary: baseline.allowedBoundary.filter(fingerprint => current.allowedBoundary.includes(fingerprint)),
    mixedCycles: baseline.mixedCycles.filter(fingerprint => current.mixedCycles.includes(fingerprint)),
  };
}
export function evaluateRatchet(atlas, baseline) {
  if (!Array.isArray(baseline?.allowedBoundary) || !Array.isArray(baseline?.mixedCycles)) throw new Error('Missing or malformed architecture baseline');
  const violations = [], warnings = [];
  const product = atlas.graphs.product;
  const productEdges = atlas.edges.filter(e => e.resolution === 'internal' && isProduct(e.from) && isProduct(e.to));
  for (const cycle of product.value) {
    violations.push({ reason: 'Static value cycle', edge: cycle.cycle[0], cycle: cycle.cycle });
  }
  const boundaryBaseline = new Set(baseline.allowedBoundary);
  for (const item of boundaryEdges(atlas)) {
    if (!boundaryBaseline.has(item.fingerprint)) violations.push(item);
  }
  for (const e of atlas.edges) if (e.resolution === 'unresolved-local' && isProduct(e.from)) {
    violations.push({ reason: 'Unresolved relative/configured alias import', edge: e });
  }
  const mixedBaseline = new Set(baseline.mixedCycles);
  for (const component of product.mixed) {
    const newFingerprint = component.fingerprints.find(fingerprint => !mixedBaseline.has(fingerprint));
    if (newFingerprint) {
      const edge = productEdges.find(e => edgeFingerprint(e) === newFingerprint);
      warnings.push({ reason: 'New static mixed SCC edge', edge, cycle: cycleThrough(edge, productEdges.filter(e => e.kind !== 'dynamic')) });
    }
  }
  const oversized = atlas.files.filter(f => f.category === 'product' && !f.declaration && f.lines >= 1000);
  for (const f of oversized) warnings.push({ reason: 'Oversized source (review only)', edge: { from: f.path, line: 1 }, lines: f.lines });
  return { violations, warnings };
}
export function describe(item) {
  const edge = item.edge;
  return item.reason + ': ' + edge.from + ':' + edge.line + (edge.to ? ' -> ' + edge.to : edge.specifier ? ' -> ' + edge.specifier : '')
    + (item.lines ? ' (' + item.lines + ' lines)' : '') + (item.cycle?.length ? '\n    ' + item.cycle.map(e => e.from + ':' + e.line).join(' -> ') + ' -> ' + item.cycle.at(-1).to : '');
}
