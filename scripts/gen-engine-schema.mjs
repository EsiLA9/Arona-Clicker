/**
 * Project the exact TypeScript author contracts into a reproducible structural schema.
 * Link/selection/order/path rules remain in the source reader and compiler.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const contentPath = 'src/data-services/contracts/datapack.ts';
const manifestPath = 'src/data-services/datapack/manifest.ts';
const target = resolve(root, 'src/data-services/authoring/schema/current.gen.json');
const alphabet = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const local = (base, filename) => relative(base, filename).replace(/\\/g, '/');

export function parseCurrentContentSchema(base = root) {
  const paths = [contentPath, manifestPath].map(path => resolve(base, path));
  const program = ts.createProgram(paths, {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    skipLibCheck: true,
    resolveJsonModule: true,
    types: [],
  });
  const checker = program.getTypeChecker();
  const nodes = [];
  const identities = new Map();
  const usedSources = new Set([contentPath, manifestPath]);

  function contract(path, name) {
    const file = program.getSourceFile(path);
    const decl = file?.statements.find(node =>
      (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && node.name.text === name);
    if (!decl) throw new Error('Missing contract: ' + name + ' at ' + local(base, path));
    return checker.getTypeAtLocation(decl);
  }

  function descriptions(property) {
    const help = ts.displayPartsToString(property.getDocumentationComment(checker)).replace(/\r\n?/g, '\n').trim();
    return help ? { help } : {};
  }

  function fieldsFor(type, address) {
    const fields = Object.create(null);
    for (const property of checker.getPropertiesOfType(type).sort((a, b) => alphabet(a.name, b.name))) {
      const decl = property.valueDeclaration ?? property.declarations?.[0];
      if (property.name.startsWith('__@')) throw new Error('Symbol-keyed authored property: ' + address + '.' + property.name);
      const filename = decl && local(base, decl.getSourceFile().fileName);
      if (filename?.startsWith('src/')) usedSources.add(filename);
      const resolvedType = checker.getTypeOfPropertyOfType(type, property.name)
        ?? (decl && checker.getTypeOfSymbolAtLocation(property, decl));
      if (!resolvedType) throw new Error('Contract field has no resolved type: ' + address + '.' + property.name);
      fields[property.name] = { node: emit(resolvedType, address + '.' + property.name),
        required: !(property.flags & ts.SymbolFlags.Optional), ...descriptions(property) };
    }
    return fields;
  }

  function discriminator(types) {
    for (const name of ['kind', 'type', 'op', 't', 'command']) {
      const acceptable = types.every(type => {
        const prop = checker.getPropertyOfType(type, name);
        const value = prop && checker.getTypeOfPropertyOfType(type, name);
        const members = value?.isUnion() ? value.types : [value];
        return Boolean(prop && !(prop.flags & ts.SymbolFlags.Optional) && members.length && members.every(member => member?.isStringLiteral()));
      });
      if (acceptable) return name;
    }
  }

  function emit(type, address) {
    const prior = identities.get(type);
    if (prior !== undefined) return prior;
    const index = nodes.push(null) - 1;
    identities.set(type, index);
    nodes[index] = shape(type, address);
    return index;
  }

  function shape(type, address) {
    const flags = type.flags;
    if (flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) {
      throw new Error('Open or unresolved authored property: ' + address + ' (' + checker.typeToString(type) + ')');
    }
    if (flags & ts.TypeFlags.Never || flags & ts.TypeFlags.Undefined) return { kind: 'reject' };
    if (flags & ts.TypeFlags.Null) return { kind: 'null' };
    if (flags & ts.TypeFlags.BooleanLiteral) return { kind: 'literal', value: type.intrinsicName === 'true' };
    if (flags & ts.TypeFlags.Boolean) return { kind: 'boolean' };
    if (type.isLiteral() && (typeof type.value === 'number' || typeof type.value === 'string')) return { kind: 'literal', value: type.value };
    if (flags & (ts.TypeFlags.String | ts.TypeFlags.TemplateLiteral)) return { kind: 'string' };
    if (flags & ts.TypeFlags.Number) return { kind: 'number' };
    if (type.isUnion()) {
      const members = type.types.filter(item => !(item.flags & ts.TypeFlags.Undefined));
      if (members.length === 1) {
        if (identities.has(members[0]) && identities.get(members[0]) !== identities.get(type)) {
          // Copy the selected node instead of emitting a semantic second union / parser branch.
          const only = emit(members[0], address);
          return { kind: 'sum', alternatives: [only] };
        }
        return shape(members[0], address);
      }
      const key = discriminator(members);
      return { kind: 'sum', alternatives: members.map((part, i) => emit(part, address + '[' + i + ']')),
        ...(key && { discriminator: key }) };
    }
    if (type.isIntersection()) {
      if (type.types.some(part => part.flags & ts.TypeFlags.StringLike)) return { kind: 'string' };
      if (type.types.some(part => part.flags & ts.TypeFlags.NumberLike)) return { kind: 'number' };
    }
    if (checker.isTupleType(type)) {
      const args = checker.getTypeArguments(type);
      const flags = type.target.elementFlags;
      const rest = flags.findIndex(flag => (flag & ts.ElementFlags.Rest) !== 0);
      if (rest >= 0 && rest !== args.length - 1) throw new Error('Authored tuple has non-final rest: ' + address);
      return { kind: 'tuple', elements: args.slice(0, rest < 0 ? args.length : rest).map((item, i) => emit(item, address + '[' + i + ']')),
        minimum: type.target.minLength, ...(rest >= 0 && { rest: emit(args[rest], address + '[...]') }) };
    }
    if (checker.isArrayType(type)) {
      return { kind: 'array', element: emit(checker.getTypeArguments(type)[0], address + '[]') };
    }
    if (flags & ts.TypeFlags.Object || type.isIntersection()) {
      const calls = type.getCallSignatures();
      if (calls.length) throw new Error('Authored callback type: ' + address);
      const dictionaries = checker.getIndexInfosOfType(type);
      const dictionary = {};
      for (const entry of dictionaries) {
        if (entry.keyType.flags & ts.TypeFlags.String) dictionary.stringIndex = emit(entry.type, address + '[string]');
        else if (entry.keyType.flags & ts.TypeFlags.Number) dictionary.numericIndex = emit(entry.type, address + '[number]');
        else throw new Error('Unsupported authored dictionary: ' + address);
      }
      return { kind: 'object', fields: fieldsFor(type, address), ...dictionary };
    }
    throw new Error('Unsupported authored shape: ' + address + ' (' + checker.typeToString(type) + ')');
  }

  const datapack = contract(paths[0], 'Datapack');
  const manifest = emit(contract(paths[1], 'PackManifest'), 'PackManifest');
  const roots = fieldsFor(datapack, 'Datapack');
  const fragment = nodes.push({ kind: 'object', fields: Object.fromEntries(Object.entries(roots)
    .map(([name, field]) => [name, { ...field, required: false }])) }) - 1;
  const currentManifest = emit(contract(paths[1], 'CurrentPackManifestSource'), 'CurrentPackManifestSource');
  if (nodes.some(node => node === null)) throw new Error('Authored shape contains an unresolved recursive node');
  return { format: 'ac-content-shape-1', sources: [...usedSources].sort(alphabet), manifest, currentManifest, fragment, roots, nodes };
}

export function renderCurrentContentSchema(programRoot = root) {
  return JSON.stringify(parseCurrentContentSchema(programRoot), null, 2) + '\n';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const flags = process.argv.slice(2);
  if (flags.length > 1 || flags.length && flags[0] !== '--write' && flags[0] !== '--check') {
    throw new Error('Usage: node scripts/gen-engine-schema.mjs [--write|--check]');
  }
  const output = renderCurrentContentSchema();
  if (flags[0] === '--write') {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, output);
  } else if (flags[0] === '--check') {
    if (readFileSync(target, 'utf8') !== output) throw new Error('作者结构协议已漂移，请运行 npm run gen:schema');
  }
  const { roots, nodes } = JSON.parse(output);
  console.log('AC current author shape: ' + Object.keys(roots).length + ' contract fields, ' + nodes.length + ' graph nodes.');
}
