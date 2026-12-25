import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export const isTypeScript = file => /\.(?:tsx?|mts|cts)$/.test(file);
const declaration = file => /\.d\.(?:ts|mts|cts)$/.test(file);
const excluded = new Set(['.git', '.test-artifacts', 'node_modules', 'dist', 'web-dist', 'coverage']);
const posix = file => file.split(path.sep).join('/');
const uniq = values => [...new Set(values)].sort();
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function filesUnder(root) {
  const files = [];
  function visit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() && !excluded.has(entry.name)) visit(full);
      else if (entry.isFile() && isTypeScript(entry.name)) files.push(full);
    }
  }
  visit(root);
  return files.sort();
}
function category(file) {
  if (file.startsWith('src/')) return 'product';
  if (file.startsWith('prototypes/')) return 'prototype';
  if (file.startsWith('tests/')) return 'test';
  return 'tool';
}
function moduleKind(file) {
  if (file.startsWith('src/ui/')) return 'UI';
  if (file.startsWith('src/engine/')) return 'Engine';
  if (file.startsWith('src/data-services/')) return 'Data Services';
  if (file.startsWith('src/arona-clicker/')) return 'Product';
  if (file.startsWith('src/app/')) return 'App';
  return category(file);
}
function span(source, node) {
  const start = source.getLineAndCharacterOfPosition(node.getStart(source));
  const end = source.getLineAndCharacterOfPosition(node.end);
  return { line: start.line + 1, lines: end.line - start.line + 1 };
}
function nodeName(source, node) {
  return node.name?.getText(source)
    ?? (ts.isVariableDeclaration(node.parent) || ts.isPropertyAssignment(node.parent) ? node.parent.name.getText(source) : '(anonymous)');
}
function specifierKind(clause) {
  if (!clause) return 'value';
  if (clause.isTypeOnly) return 'type';
  const bindings = clause.namedBindings ?? clause;
  if (!ts.isNamedImports(bindings) && !ts.isNamedExports(bindings)) return 'value';
  const n = bindings.elements.length;
  const types = bindings.elements.filter(e => e.isTypeOnly).length;
  if (types === n && n && !clause.name) return 'type';
  return types ? 'mixed' : 'value';
}

function analyzeSource(source) {
  const dependencies = [], functions = [], classes = [], objectTransfers = [];
  const add = (node, literal, syntax, kind) => {
    const specifier = literal && ts.isStringLiteralLike(literal) ? literal.text : null;
    const clause = ts.isImportDeclaration(node) ? node.importClause : ts.isExportDeclaration(node) ? node.exportClause : null;
    const named = clause?.namedBindings ?? clause;
    const bindings = [];
    if (clause?.name) bindings.push({ name: 'default', local: clause.name.text, typeOnly: Boolean(clause.isTypeOnly) });
    if (named && (ts.isNamedImports(named) || ts.isNamedExports(named))) {
      for (const member of named.elements) bindings.push({ name: (member.propertyName ?? member.name).text, local: member.name.text,
        typeOnly: Boolean(clause?.isTypeOnly || node.isTypeOnly || member.isTypeOnly) });
    } else if (named && ts.isNamespaceImport(named)) {
      bindings.push({ name: '*', local: named.name.text, typeOnly: Boolean(clause?.isTypeOnly) });
    }
    dependencies.push({ line: span(source, node).line, syntax, kind: source.isDeclarationFile ? 'type' : kind, specifier,
      ...(bindings.length ? { bindings } : {}),
      ...(specifier === null ? { expression: literal?.getText(source) ?? '' } : {}) });
  };
  const wholeObjects = /^(?:controller|uiController|editorController|runtime|game|gameInstance|context|ctx|services|state|panelState|registry)$/i;
  function visit(node) {
    if (ts.isImportDeclaration(node)) {
      add(node, node.moduleSpecifier, 'import', specifierKind(node.importClause));
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      add(node, node.moduleSpecifier, 're-export', node.isTypeOnly ? 'type' : specifierKind(node.exportClause));
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      add(node, node.moduleReference.expression, 'import=', node.isTypeOnly ? 'type' : 'value');
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      add(node, node.argument.literal, 'import-type', 'type');
    } else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node, node.arguments[0], 'dynamic', 'dynamic');
      else if (ts.isIdentifier(node.expression) && node.expression.text === 'require') add(node, node.arguments[0], 'require', 'value');
      for (const arg of node.arguments) {
        if ((ts.isIdentifier(arg) && wholeObjects.test(arg.text)) || arg.kind === ts.SyntaxKind.ThisKeyword) {
          objectTransfers.push({ line: span(source, arg).line, argument: arg.getText(source),
            callee: node.expression.getText(source).slice(0, 120) });
        }
      }
    }
    if (ts.isFunctionLike(node) && node.body) functions.push({ name: nodeName(source, node), ...span(source, node) });
    if (ts.isClassLike(node)) classes.push({ name: nodeName(source, node), ...span(source, node),
      methods: node.members.filter(member => ts.isMethodDeclaration(member) || ts.isConstructorDeclaration(member)
        || ts.isAccessor(member)).length });
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { dependencies, functions, classes, objectTransfers };
}

function readConfig(root, file) {
  const config = ts.findConfigFile(path.dirname(file), ts.sys.fileExists, 'tsconfig.json') ?? path.join(root, 'tsconfig.json');
  // TS returns config paths with '/' on Windows; compare using the host path rules.
  const relative = path.relative(root, config);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative)
    && fs.existsSync(config) ? path.resolve(config) : null;
}

/** SCCs are calculated on real, normalized module paths; parallel statements remain available as evidence. */
export function stronglyConnectedComponents(nodes, edges) {
  const adjacency = new Map(nodes.map(n => [n, []]));
  for (const { from, to } of edges) if (adjacency.has(from) && adjacency.has(to)) adjacency.get(from).push(to);
  for (const [node, targets] of adjacency) adjacency.set(node, uniq(targets));
  let sequence = 0;
  const index = new Map(), low = new Map(), stack = [], stacked = new Set(), result = [];
  function visit(node) {
    index.set(node, sequence); low.set(node, sequence++);
    stack.push(node); stacked.add(node);
    for (const target of adjacency.get(node)) {
      if (!index.has(target)) { visit(target); low.set(node, Math.min(low.get(node), low.get(target))); }
      else if (stacked.has(target)) low.set(node, Math.min(low.get(node), index.get(target)));
    }
    if (low.get(node) !== index.get(node)) return;
    const members = [];
    let member;
    do { member = stack.pop(); stacked.delete(member); members.push(member); } while (member !== node);
    if (members.length > 1 || adjacency.get(node).includes(node)) result.push(members.sort());
  }
  for (const node of nodes.slice().sort()) if (!index.has(node)) visit(node);
  return result.sort((a, b) => b.length - a.length || compare(a[0], b[0]));
}

/** Shortest return path (within an SCC); each edge includes the exact source statement. */
export function cycleThrough(edge, edges) {
  if (edge.from === edge.to) return [edge];
  const adjacency = new Map();
  for (const e of edges) {
    if (!adjacency.has(e.from)) adjacency.set(e.from, []);
    adjacency.get(e.from).push(e);
  }
  const queue = [edge.to], parent = new Map([[edge.to, null]]);
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    for (const next of adjacency.get(node) ?? []) {
      if (parent.has(next.to)) continue;
      parent.set(next.to, next);
      if (next.to === edge.from) {
        const returnPath = [];
        for (let p = next; p; p = parent.get(p.from)) returnPath.push(p);
        return [edge, ...returnPath.reverse()];
      }
      queue.push(next.to);
    }
  }
  return [];
}
export const edgeFingerprint = edge => JSON.stringify([edge.from, edge.to, edge.kind, edge.syntax]);
const staticEdge = edge => edge.kind !== 'dynamic';
export const valueEdge = edge => edge.kind === 'value' || edge.kind === 'mixed';
function graphSummary(files, allEdges) {
  const nodes = files.map(f => f.path);
  function cycles(edges) {
    return stronglyConnectedComponents(nodes, edges).map(members => {
      const set = new Set(members);
      const internal = edges.filter(e => set.has(e.from) && set.has(e.to));
      return { members, modules: uniq(members.map(moduleKind)), fingerprints: uniq(internal.map(edgeFingerprint)),
        cycle: cycleThrough(internal[0], internal) };
    });
  }
  const nodeSet = new Set(nodes);
  const edges = allEdges.filter(e => e.resolution === 'internal' && nodeSet.has(e.from) && nodeSet.has(e.to));
  return { files: files.length, edges: edges.length,
    value: cycles(edges.filter(valueEdge)), mixed: cycles(edges.filter(staticEdge)),
    withDynamic: cycles(edges) };
}

/** TS resolves actual module imports using nearest repository tsconfig, including paths, index and extensions. */
export function buildAtlas(root, revision = 'working-tree') {
  root = path.resolve(root);
  const files = filesUnder(root);
  const known = new Set(files.map(file => path.resolve(file)));
  const relative = file => posix(path.relative(root, file));
  const configs = new Map(), configByDirectory = new Map();
  function configFor(file) {
    const dir = path.dirname(file);
    if (!configByDirectory.has(dir)) configByDirectory.set(dir, readConfig(root, file));
    const config = configByDirectory.get(dir);
    if (!configs.has(config)) {
      const options = config ? ts.getParsedCommandLineOfConfigFile(config, {}, {
        ...ts.sys, onUnRecoverableConfigFileDiagnostic: d => { throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n')); }
      }) : null;
      const compilerOptions = options?.options ?? { moduleResolution: ts.ModuleResolutionKind.Bundler, module: ts.ModuleKind.ESNext };
      configs.set(config, { compilerOptions, cache: ts.createModuleResolutionCache(root, f => ts.sys.useCaseSensitiveFileNames ? f : f.toLowerCase(), compilerOptions) });
    }
    return { config, ...configs.get(config) };
  }
  const entries = [], edges = [];
  for (const file of files) {
    const name = relative(file), content = fs.readFileSync(file, 'utf8');
    const { config, compilerOptions, cache } = configFor(file);
    const source = ts.createSourceFile(file, content, compilerOptions.target ?? ts.ScriptTarget.Latest, true);
    const { dependencies, ...metrics } = analyzeSource(source);
    for (const edge of dependencies) {
      const resolved = edge.specifier === null ? undefined : ts.resolveModuleName(edge.specifier, file, compilerOptions, ts.sys, cache).resolvedModule;
      const resolvedPath = resolved && path.resolve(resolved.resolvedFileName);
      const isInternal = resolvedPath && known.has(resolvedPath);
      const alias = edge.specifier && Object.keys(compilerOptions.paths ?? {}).some(pattern => {
        const star = pattern.indexOf('*');
        return star < 0 ? edge.specifier === pattern : edge.specifier.startsWith(pattern.slice(0, star)) && edge.specifier.endsWith(pattern.slice(star + 1));
      });
      const local = edge.specifier && (edge.specifier.startsWith('.') || alias);
      const assetPath = edge.specifier?.startsWith('.') ? path.resolve(path.dirname(file), edge.specifier.split(/[?#]/)[0]) : null;
      const existingAsset = assetPath && /\.(?:css|svg|png|jpe?g|webp|gif|woff2?|json|html|txt|glsl)$/.test(assetPath) && fs.existsSync(assetPath);
      // Never silently count unresolved relative or configured-alias URLs as external packages.
      const resolution = isInternal ? 'internal' : ((resolvedPath && !resolved.isExternalLibraryImport) || existingAsset) ? 'non-ts'
        : resolvedPath || edge.specifier?.startsWith('node:') ? 'external' : local ? 'unresolved-local'
          : edge.specifier === null ? 'nonliteral' : 'unresolved-external';
      edges.push({ from: name, ...edge, resolution,
        to: isInternal || resolution === 'non-ts' ? relative(resolvedPath ?? assetPath) : null });
    }
    entries.push({ path: name, category: category(name), module: moduleKind(name), declaration: declaration(name),
      config: config ? relative(config) : null, lines: content === '' ? 0 : content.replace(/\r?\n$/, '').split(/\r?\n/).length,
      ...metrics });
  }
  const out = new Map(), incoming = new Map(), valueOut = new Map(), valueIn = new Map();
  function add(map, key, value) { if (!map.has(key)) map.set(key, new Set()); map.get(key).add(value); }
  for (const e of edges) if (e.resolution === 'internal') {
    add(out, e.from, e.to); add(incoming, e.to, e.from);
    if (valueEdge(e)) { add(valueOut, e.from, e.to); add(valueIn, e.to, e.from); }
  }
  for (const f of entries) Object.assign(f, { fanIn: incoming.get(f.path)?.size ?? 0,
    fanOut: out.get(f.path)?.size ?? 0, valueFanIn: valueIn.get(f.path)?.size ?? 0, valueFanOut: valueOut.get(f.path)?.size ?? 0 });
  const graphs = {};
  for (const kind of ['product', 'test', 'prototype', 'tool']) graphs[kind] = graphSummary(entries.filter(f => f.category === kind && !f.declaration), edges.filter(e => category(e.from) === kind && category(e.to ?? '') === kind));
  const compatibility = entries.filter(f => f.category === 'product' && !f.declaration);
  graphs.legacy917 = graphSummary(compatibility, edges.filter(e => e.resolution === 'internal' && e.specifier?.startsWith('.') && ['import','re-export'].includes(e.syntax) && category(e.from) === 'product' && category(e.to) === 'product'));
  graphs.all = graphSummary(entries, edges);
  return { schemaVersion: 1, revision, files: entries, edges, graphs };
}
