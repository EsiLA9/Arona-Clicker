import { normalizeAreaMap } from '../contracts/map-node-art-migration';
import { isFrozenDocument } from '../datapack/source-snapshot';
import { projectRecord } from '../datapack/project-value';
import { type ProjectDiagnostic, type SourcePoint } from '../datapack/project-contract';
import { collectDefinitionReferences } from '../registry/runtime-content-reference-rules';
import type { ReferenceEntry, ReferenceRequest, ReferenceSubject } from '../registry/runtime-content-reference-types';
import { matchesDefinitionTable, type CatalogDeclaration, type DeclarationRef, type DefinitionCatalog } from './definition-catalog';
import { validateStoryEntryActivation } from '../validation/story-entry';

export interface ReferencePoint extends DeclarationRef {
  table: string;
  key?: string;
  source: SourcePoint;
  precision: 'field' | 'declaration';
  path?: string;
}

export interface AuthorReference {
  source: ReferencePoint;
  value: string;
  rawValue?: unknown;
  targetKinds?: readonly string[];
  relation: string;
  scope: ReferenceRequest['scope'];
  confidence: ReferenceRequest['confidence'];
  status: 'resolved' | 'ambiguous' | 'missing' | 'unverified';
  context?: ReferencePoint;
  candidates: readonly ReferencePoint[];
}

export type ReferenceDirection = 'in' | 'out' | 'both';

const indexedFields = new WeakMap<object, Map<string, RawField | undefined>>();
const sourceRequests = new WeakMap<object, { kind: string; id: string | null; requests: readonly ReferenceRequest[] }>();

export function createReferenceIndex(catalog: DefinitionCatalog, effective?: ReadonlySet<CatalogDeclaration>, includeShadowedMentions = false) {
  const outgoing = new Map<CatalogDeclaration, AuthorReference[]>();
  // Fixed decoded documents can share location-free facts. Compiled objects
  // can be supplied by callers and may be edited in place between builds.
  const frameFieldIndexes = new WeakMap<object, Map<string, RawField | undefined>>();
  const incoming = new Map<CatalogDeclaration, AuthorReference[]>();
  const analyzed = catalog.coverage.projects.filter(project => project.formatVersion === 2);
  const analyzedRefs = new Set(analyzed.map(project => project.packageRef));
  const diagnostics: ProjectDiagnostic[] = analyzed.flatMap(project => project.diagnostics);
  const byRef = new Map<ReferenceSubject, CatalogDeclaration>();
  const byKey = new Map<string, CatalogDeclaration[]>();
  const inputsByKindAndId = new Map<string, ReferenceEntry[]>();
  const inputs = catalog.declarations.filter(entry => !effective || effective.has(entry)).map(entry => {
    const { table, value, source } = entry.record;
    const ref: ReferenceSubject = { definitionKind: table, fullId: entry.key ?? null,
      declarationKey: JSON.stringify([entry.packageRef, entry.occurrenceId]) };
    if (!analyzedRefs.has(entry.packageRef) && (table === 'activeStories' || table === 'passiveStories')) {
      try {
        validateStoryEntryActivation(value, table === 'activeStories' ? 'active' : 'passive');
      } catch (error) {
        diagnostics.push({ ...source, message: error instanceof Error ? error.message : String(error) });
      }
    }
    byRef.set(ref, entry);
    if (entry.key !== undefined) addTo(byKey, entry.key, entry);
    const input = { entry, ref, value:table==='areaMaps'?normalizeAreaMap(value):value };
    if (ref.fullId !== null) addTo(inputsByKindAndId, JSON.stringify([table, ref.fullId]), input);
    return input;
  });
  const coverage = catalog.coverage;
  const partial = coverage.missingDependencies.length > 0 || coverage.projects.some(input => input.status === 'incomplete');

  function locate(entry: CatalogDeclaration, path?: string): { point: ReferencePoint; rawValue?: unknown } {
    const source = entry.record.source;
    let field: RawField | undefined;
    const value = entry.record.value;
    if (path !== undefined && value && typeof value === 'object') {
      const owner = isFrozenDocument(value) ? indexedFields : frameFieldIndexes;
      let paths = owner.get(value);
      if (!paths) {
        paths = indexRawFields(value);
        owner.set(value, paths);
      }
      field = paths.get(path);
    }
    const documentPointer = field && source.documentPointer !== undefined ? source.documentPointer + field.pointer : undefined;
    return {
      point: {
        packageRef: entry.packageRef, occurrenceId: entry.occurrenceId, table: entry.record.table, key: entry.key, path,
        precision: documentPointer === undefined ? 'declaration' : 'field',
        source: documentPointer === undefined ? source : { ...source, documentPointer },
      },
      ...(field ? { rawValue: field.value } : {}),
    };
  }

  // Collect located requests before binding. A missing target cannot erase the source field.
  const collect = ({ entry, ref, value }: typeof inputs[number], context: readonly ReferenceEntry[]) => {
    const additional = authorRequests(ref, value);
    const declared = new Set(additional.map(request => request.path));
    const requests = [
      ...definitionRequests(ref, value, (kind, id) => inputsByKindAndId.get(JSON.stringify([kind, id])) ?? [])
        .filter(request => !declared.has(request.path) && matchesAreaMapAction(entry, request, value)),
      ...additional,
    ];
    return requests.map(request => {
      const { path } = request;
      let sourcePath = value !== entry.record.value && path === '$.activation.when.storyId'
        && projectRecord(entry.record.value)?.pushAfterStory === request.value ? '$.pushAfterStory' : path;
      if(entry.record.table==='areaMaps'&&value!==entry.record.value){
        const m=/^(\$\.nodes\[(\d+)\])\.functionalities\[0\]\.(.+)$/.exec(path);
        const nodes=projectRecord(entry.record.value)?.nodes;
        const n=m&&Array.isArray(nodes)?projectRecord(nodes[Number(m[2])]):undefined;
        if(m&&n&&n.action&&!n.functionalities)sourcePath=m[1]+(m[3].startsWith('condition')?'.actionCondition'+m[3].slice('condition'.length):'.action.'+m[3]);
      }
      const { point, rawValue } = locate(entry, sourcePath);
      return { entry, request, point, rawValue };
    });
  };
  const demands = inputs.flatMap(input => collect(input, inputs));
  // A shadowed declaration can mention a key, but it cannot acquire an effective target in this selection.
  const mentions = includeShadowedMentions && effective ? [...demands, ...catalog.declarations
    .filter(entry => !effective.has(entry))
    .flatMap(entry => {
      const ref: ReferenceSubject = { definitionKind: entry.record.table, fullId: entry.key ?? null,
        declarationKey: JSON.stringify([entry.packageRef, entry.occurrenceId]) };
      const input = { entry, ref, value: entry.record.value };
      return collect(input, [...inputs, input]);
    })] : demands;

  for (const { entry, request, point, rawValue } of demands) {
    const { path, relation, confidence, scope, targetKinds } = request;
    const matches: { entry: CatalogDeclaration; path?: string }[] = [];
    if (request.locations) {
      for (const location of request.locations) {
        const declaration = byRef.get(location.ref);
        if (declaration) matches.push({ entry: declaration, path: location.path });
      }
    } else if (scope !== 'local') {
      for (const declaration of byKey.get(request.value) ?? []) {
        if (!targetKinds || targetKinds.some(kind => matchesDefinitionTable(kind, declaration.record.table))) matches.push({ entry: declaration });
      }
    }
    const owner = request.context && byRef.get(request.context);
    const ambiguousOwner = owner && owner !== entry && owner.state === 'duplicate';
    const uncertain = scope === 'candidate' || confidence === 'inferred';
    const unknownTable = targetKinds?.some(kind => kind === 'resources' || coverage.unindexedTables.includes(kind));
    const generatedDirectory = targetKinds?.includes('storyDirectories') && request.value.startsWith('@character/');
    const status = matches.length > 1 || ambiguousOwner ? 'ambiguous'
      : uncertain ? 'unverified'
        : matches.length === 1 ? 'resolved'
          : (partial || unknownTable || generatedDirectory) && !(scope === 'local' && owner === entry) ? 'unverified' : 'missing';
    const edge: AuthorReference = {
      source: { ...point, path }, rawValue, value: request.value, relation, confidence, scope, targetKinds, status,
      context: owner ? locate(owner).point : undefined,
      candidates: matches.map(match => locate(match.entry, match.path).point),
    };
    addTo(outgoing, entry, edge);
    if (!effective || status === 'resolved') {
      for (const target of new Set(matches.map(match => match.entry))) addTo(incoming, target, edge);
    }
  }
  return {
    coverage,
    diagnostics,
    demands,
    mentions,
    relations(ref: DeclarationRef, direction: ReferenceDirection = 'both'): {
      incoming?: readonly AuthorReference[];
      outgoing?: readonly AuthorReference[];
    } {
      const entry = catalog.get(ref);
      return {
        ...(direction === 'out' ? {} : { incoming: entry ? incoming.get(entry) ?? [] : [] }),
        ...(direction === 'in' ? {} : { outgoing: entry ? outgoing.get(entry) ?? [] : [] }),
      };
    },
  };
}

function definitionRequests(ref: ReferenceSubject, value: unknown, find: (kind: string, id: string) => readonly ReferenceEntry[]) {
  const key = value && typeof value === 'object' && isFrozenDocument(value) ? value : undefined;
  const cached = key && sourceRequests.get(key);
  if (cached?.kind === ref.definitionKind && cached.id === ref.fullId) return cached.requests;
  let external = false;
  const requests = collectDefinitionReferences(ref, value, (kind, id) => {
    external = true;
    return find(kind, id);
  });
  if (!key || external || requests.some(request => request.context || request.locations)) return requests;
  const templates = Object.freeze(requests.map(request => Object.freeze({
    ...request,
    targetKinds: request.targetKinds && Object.freeze([...request.targetKinds]),
  })));
  sourceRequests.set(key, { kind: ref.definitionKind, id: ref.fullId, requests: templates });
  return templates;
}

function addTo<K, V>(index: Map<K, V[]>, key: K, value: V): void {
  const entries = index.get(key);
  if (entries) entries.push(value);
  else index.set(key, [value]);
}

interface RawField {
  pointer: string;
  value: unknown;
}

function indexRawFields(raw: unknown): Map<string, RawField | undefined> {
  const fields = new Map<string, RawField | undefined>();
  function visit(value: unknown, path: string, pointer: string, precise: boolean) {
    fields.set(path, precise && !fields.has(path) ? { pointer, value } : undefined);
    if (Array.isArray(value)) {
      value.forEach((child, index) => visit(child, `${path}[${index}]`, `${pointer}/${index}`, precise));
    } else {
      for (const [key, child] of Object.entries(projectRecord(value) ?? {})) {
        const escaped = key.replace(/~/g, '~0').replace(/\//g, '~1');
        visit(child, `${path}.${key}`, `${pointer}/${escaped}`, precise && !/[.\[\]]/.test(key));
      }
    }
  }
  visit(raw, '$', '', true);
  return fields;
}

function matchesAreaMapAction(entry: CatalogDeclaration, request: ReferenceRequest,value:unknown): boolean {
  if (entry.record.table !== 'areaMaps') return true;
  const match = /^\$\.nodes\[(\d+)\]\.functionalities\[(\d+)\]\.(areaId|mapId)$/.exec(request.path);
  if (!match) return true;
  const nodes = projectRecord(value)?.nodes;
  const list=Array.isArray(nodes)?projectRecord(nodes[Number(match[1])])?.functionalities:undefined;
  const action=Array.isArray(list)?projectRecord(list[Number(match[2])]):undefined;
  return action?.kind === (match[3] === 'areaId' ? 'attemptAreaTravel' : 'openMap');
}

function authorRequests(ref: ReferenceSubject, value: unknown): ReferenceRequest[] {
  const data = projectRecord(value);
  if (!data) return [];
  const requests: ReferenceRequest[] = [];
  function add(path: string, value: unknown, relation: string, target: string) {
    if (typeof value === 'string' && value.trim()) {
      requests.push({ path, value, relation, confidence: 'declared', scope: 'global', targetKinds: [target] });
    }
  }
  if (ref.definitionKind === 'storyDirectories') {
    add('$.initId', data.initId, '所属 Init', 'inits');
    add('$.parentId', data.parentId, '父目录', 'storyDirectories');
    add('$.characterId', data.characterId, '目录角色', 'characters');
    add('$.coverPicId', data.coverPicId, '目录封面', 'pics');
    add('$.themeDesignId', data.themeDesignId, '目录主题', 'themeDesigns');
  } else if (ref.definitionKind === 'stories') {
    add('$.directoryId', data.directoryId, '所属目录', 'storyDirectories');
  } else if (ref.definitionKind === 'activeStories' || ref.definitionKind === 'passiveStories') {
    if (Array.isArray(data.directoryPlacements)) data.directoryPlacements.forEach((raw, index) => {
      const placement = projectRecord(raw);
      add(`$.directoryPlacements[${index}].initId`, placement?.initId, '归档 Init', 'inits');
      add(`$.directoryPlacements[${index}].directoryId`, placement?.directoryId, '归档目录', 'storyDirectories');
    });
  } else if (ref.definitionKind === 'areaMaps' && Array.isArray(data.edges)) {
    const nodes = new Map<string, string[]>();
    const mapNodes: unknown[] = Array.isArray(data.nodes) ? data.nodes : [];
    mapNodes.forEach((node, index) => {
      const id = projectRecord(node)?.id;
      if (typeof id === 'string') addTo(nodes, id, `$.nodes[${index}].id`);
    });
    data.edges.forEach((edge, index) => {
      for (const field of ['fromNodeId', 'toNodeId'] as const) {
        const id = projectRecord(edge)?.[field];
        if (typeof id !== 'string' || !id.trim()) continue;
        requests.push({ path: `$.edges[${index}].${field}`, value: id, relation: '地图连线端点',
          confidence: 'declared', scope: 'local', context: ref,
          locations: (nodes.get(id) ?? []).map(path => ({ ref, path })) });
      }
    });
  }
  return requests;
}
