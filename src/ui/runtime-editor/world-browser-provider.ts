import type { ContentCatalogQueryPort } from '../../arona-clicker/contracts/runtime/content-catalog';
import type { BrowseInstance, BrowseInstanceSeed } from '../workspace/browse-instance-manager';
import type { EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import type { EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import type { EditorRecoveryItem } from '../workspace/editor-recovery-tree';
import { renderEditorEntityIcon } from '../components/shared/editor-entity-icon';
import type { WorldAuthoringSource } from './world-authoring-source';
import type { AuthorLocalInput } from '../workspace/author-local-input';

export type WorldEntityRef = { kind: 'init' | 'area' | 'spot'; id: string };
export type WorldCatalog = Pick<ContentCatalogQueryPort, 'inits' | 'areas' | 'spots'>;
export interface WorldProviderState {
  target?: WorldEntityRef;
  packRecordId?: string;
  sourceKey?: string;
  digest?: string;
  runtimeRevision?: number;
  workingRevision?: number;
  recovery?: EditorResourceOpenRequest;
}
export interface WorldBrowseInstanceState {
  localInput?: AuthorLocalInput;
  neoPage?: 'basic'|'start'|'defaults'|'triggers'|'navigation'|'enter'|'purchase'|'functions'|'reveal';
  provider: WorldProviderState;
  neoFunction?: {index:number;id:string};
}
export type WorldBrowseInstance = BrowseInstance<WorldBrowseInstanceState>;
export interface WorldSummary {
  ref: WorldEntityRef;
  title: string;
  kindLabel: string;
  description: string;
  parent?: { ref: WorldEntityRef; label: string };
  children: { ref: WorldEntityRef; label: string }[];
}

export const worldBrowseProviderKey = 'world';
export const worldRuntimeSourceKey = 'runtime';

const labels: Record<WorldEntityRef['kind'], string> = { init: 'Init', area: 'Area', spot: 'Spot' };

export const worldEntityKey = (ref: WorldEntityRef): string => `${ref.kind}:${ref.id}`;
export function resolveWorldResourceRequest(request: EditorResourceOpenRequest): WorldEntityRef | undefined {
  const { providerKey, resourceKey, kind, id } = request.resource;
  if (providerKey !== worldBrowseProviderKey || !id || (kind !== 'init' && kind !== 'area' && kind !== 'spot')) return undefined;
  const ref = { kind, id } as WorldEntityRef;
  return worldEntityKey(ref) === resourceKey ? ref : undefined;
}
export function worldExplorerNodes(catalog: WorldCatalog, sourceOf?: (ref: WorldEntityRef) => string | undefined,
  authoringSources: readonly WorldAuthoringSource[] = []): EditorExplorerNode[] {
  const authoringKeys = new Set(authoringSources.map(source => source.sourceKey));
  const runtimeCatalog: WorldCatalog = {
    inits: new Map([...catalog.inits].filter(([id]) => !authoringKeys.has(sourceOf?.({ kind: 'init', id }) ?? ''))),
    areas: new Map([...catalog.areas].filter(([id]) => !authoringKeys.has(sourceOf?.({ kind: 'area', id }) ?? ''))),
    spots: new Map([...catalog.spots].filter(([id]) => !authoringKeys.has(sourceOf?.({ kind: 'spot', id }) ?? ''))),
  };
  const runtimeNodes = worldRuntimeExplorerNodes(runtimeCatalog, sourceOf);
  return [...runtimeNodes, ...authoringSources.flatMap(worldAuthoringExplorerNodes)];
}

function worldRuntimeExplorerNodes(catalog: WorldCatalog, sourceOf?: (ref: WorldEntityRef) => string | undefined): EditorExplorerNode[] {
  const missingParent = 'missing-parent';
  const placement = (ref: WorldEntityRef) => {
    const source = sourceOf?.(ref);
    const resource = worldEntityKey(ref);
    return source ? JSON.stringify([source, resource]) : resource;
  };
  const position = (kind: WorldEntityRef['kind'], entity: { id: string; name: string },
    parentKey?: string, isDefault = false): EditorExplorerNode => {
    const resourceKey = worldEntityKey({ kind, id: entity.id });
    const label = entity.name || entity.id;
    return { placementKey: placement({ kind, id: entity.id }), parentKey, sourceKey: sourceOf?.({ kind, id: entity.id }), folder: kind === 'spot' ? undefined : {},
      resource: { providerKey: worldBrowseProviderKey, resourceKey, kind, id: entity.id },
      resourceActionLabel: '查看 ' + labels[kind] + ' · ' + label,
      label, searchableText: [label, entity.id], presentation: { kind,
        auxiliaryLabel: labels[kind] + (isDefault ? ' · 默认' : ''), markers: ['strong-label'] } };
  };
  const roots = [...catalog.inits.values()].map(init => position('init', init))
    .sort((a, b) => a.label.localeCompare(b.label) || a.placementKey.localeCompare(b.placementKey));
  const areas = [...catalog.areas.values()].map(area => {
    const init = catalog.inits.get(area.initId);
    return position('area', area, init ? placement({ kind: 'init', id: init.id }) : missingParent,
      init?.defaultAreas.includes(area.id));
  });
  const spots = [...catalog.spots.values()].map(spot => {
    const area = catalog.areas.get(spot.areaId);
    return position('spot', spot, area ? placement({ kind: 'area', id: area.id }) : missingParent,
      area?.defaultSpots.includes(spot.id));
  });
  if ([...areas, ...spots].some(node => node.parentKey === missingParent)) {
    roots.push({ placementKey: missingParent, folder: {}, label: '归属缺失', searchableText: ['归属缺失'] });
  }
  return [...roots, ...areas, ...spots];
}

function worldAuthoringExplorerNodes(source: WorldAuthoringSource): EditorExplorerNode[] {
  const { catalog, sourceKey } = source;
  const packageRoot = JSON.stringify([sourceKey, 'world-root']);
  const missingParent = JSON.stringify([sourceKey, 'missing-parent']);
  const placement = (ref: WorldEntityRef) => JSON.stringify([sourceKey, worldEntityKey(ref)]);
  const position = (ref: WorldEntityRef, entity: { id: string; name: string }, parentKey: string): EditorExplorerNode => {
    const table = ref.kind === 'init' ? 'inits' : ref.kind === 'area' ? 'areas' : 'spots';
    const physical = source.project.definitions.filter(record => record.table === table
      && record.value && typeof record.value === 'object' && (record.value as { id?: unknown }).id === ref.id);
    const conflicts = source.authoringIndex?.candidates(table, ref.id).filter(item => item.declaration.state === 'duplicate').length ?? 0;
    return {
      placementKey: placement(ref), parentKey, sourceKey, folder: ref.kind === 'spot' ? undefined : {}, label: entity.name || entity.id,
      searchableText: [entity.name, entity.id, table, ...physical.map(record => `${record.source.path} ${record.source.documentPointer ?? ''}`)],
      resource: { providerKey: worldBrowseProviderKey, resourceKey: worldEntityKey(ref), kind: ref.kind, id: ref.id },
      resourceActionLabel: `查看 ${labels[ref.kind]} · ${entity.name || entity.id}`,
      presentation: { kind: ref.kind, auxiliaryLabel: `${labels[ref.kind]}${conflicts ? ' · ID 重复' : ''}`, markers: ['strong-label'] },
    };
  };
  const issueCount = source.diagnostics.length + (source.authoringDiagnostics?.length ?? 0);
  const nodes: EditorExplorerNode[] = [{ placementKey: packageRoot, folder: {}, label: source.label,
    sourceKey, searchableText: [source.label, source.packRecordId],
    presentation: { auxiliaryLabel: issueCount ? `${issueCount} 个诊断` : '工作文件' } }];
  for (const init of catalog.inits.values()) nodes.push(position({ kind: 'init', id: init.id }, init, packageRoot));
  for (const area of catalog.areas.values()) {
    const init = catalog.inits.get(area.initId);
    nodes.push(position({ kind: 'area', id: area.id }, area, init ? placement({ kind: 'init', id: init.id }) : missingParent));
  }
  for (const spot of catalog.spots.values()) {
    const area = catalog.areas.get(spot.areaId);
    nodes.push(position({ kind: 'spot', id: spot.id }, spot, area ? placement({ kind: 'area', id: area.id }) : missingParent));
  }
  if ([...nodes].some(node => node.parentKey === missingParent)) {
    nodes.push({ placementKey: missingParent, parentKey: packageRoot, sourceKey, folder: {}, label: '归属缺失', searchableText: ['归属缺失'] });
  }
  return nodes;
}

export function prepareWorldTarget(catalog: WorldCatalog, ref: WorldEntityRef): WorldEntityRef | undefined {
  const exists = ref.kind === 'init' ? catalog.inits.has(ref.id)
    : ref.kind === 'area' ? catalog.areas.has(ref.id) : catalog.spots.has(ref.id);
  return exists ? { kind: ref.kind, id: ref.id } : undefined;
}

export function initialWorldProviderState(catalog: WorldCatalog, activeInitId?: string): WorldProviderState {
  const init = (activeInitId ? catalog.inits.get(activeInitId) : undefined) ?? catalog.inits.values().next().value;
  return { target: init ? { kind: 'init', id: init.id } : undefined };
}

/** The same title, description and parent projection is used for either declaration source. */
export function summarizeWorldDeclaration(target: WorldEntityRef,
  value: { readonly name?: unknown; readonly description?: unknown; readonly initId?: unknown; readonly areaId?: unknown },
  children: WorldSummary['children'],
  parentName?: (ref: WorldEntityRef) => string | undefined): WorldSummary {
  const parentId = target.kind === 'area' ? value.initId : target.kind === 'spot' ? value.areaId : undefined;
  const parent: WorldEntityRef | undefined = typeof parentId === 'string' && parentId
    ? { kind: target.kind === 'area' ? 'init' : 'area', id: parentId } : undefined;
  return {
    ref: { kind: target.kind, id: target.id },
    title: typeof value.name === 'string' && value.name ? value.name : target.id,
    kindLabel: labels[target.kind], description: typeof value.description === 'string' ? value.description : '',
    parent: parent && { ref: parent, label: parentName?.(parent) || parent.id },
    children,
  };
}

export function resolveWorldSummary(catalog: WorldCatalog, target?: WorldEntityRef): WorldSummary | undefined {
  if (!target) return undefined;
  const init = target.kind === 'init' ? catalog.inits.get(target.id) : undefined;
  const area = target.kind === 'area' ? catalog.areas.get(target.id) : undefined;
  const spot = target.kind === 'spot' ? catalog.spots.get(target.id) : undefined;
  const entity = init ?? area ?? spot;
  if (!entity) return undefined;
  const children = init ? [...catalog.areas.values()].filter(item => item.initId === init.id).map(item => ({ ref: { kind: 'area' as const, id: item.id }, label: item.name || item.id }))
    : area ? [...catalog.spots.values()].filter(item => item.areaId === area.id).map(item => ({ ref: { kind: 'spot' as const, id: item.id }, label: item.name || item.id })) : [];
  return summarizeWorldDeclaration(target, entity, children, parent => parent.kind === 'init'
    ? catalog.inits.get(parent.id)?.name : catalog.areas.get(parent.id)?.name);
}

export function prepareWorldBrowseSeed(catalog: WorldCatalog, ref: WorldEntityRef, packRecordId?: string,
  evidence?: Pick<WorldProviderState, 'digest' | 'runtimeRevision' | 'workingRevision'>): BrowseInstanceSeed<WorldBrowseInstanceState> | undefined {
  const target = prepareWorldTarget(catalog, ref);
  const summary = target && resolveWorldSummary(catalog, target);
  if (!target || !summary) return undefined;
  const resourceKey = worldEntityKey(target);
  const sourceKey = packRecordId ? `pack:${packRecordId}` : worldRuntimeSourceKey;
  return {
    providerKey: worldBrowseProviderKey,
    resourceKey,
    reuseKey: JSON.stringify([sourceKey, resourceKey]),
    state: { provider: { target, packRecordId, sourceKey, ...evidence } },
    presentation: { title: summary.title, kind: target.kind, typeLabel: 'World', icon: renderEditorEntityIcon(target.kind) },
  };
}

export function prepareWorldRecoverySeed(item: EditorRecoveryItem, recovery: EditorResourceOpenRequest): BrowseInstanceSeed<WorldBrowseInstanceState> {
  const { kind, id, ownerModName } = recovery.resource;
  const target: WorldEntityRef | undefined = kind === 'init' || kind === 'area' || kind === 'spot'
    ? { kind, id: id.includes(':') ? id : `${ownerModName}:${kind}:${id}` } : undefined;
  const resourceKey = target ? worldEntityKey(target) : recovery.resource.resourceKey;
  const sourceKey = item.packId ? `pack:${item.packId}` : recovery.sourceKey ?? worldRuntimeSourceKey;
  return { providerKey: worldBrowseProviderKey, resourceKey, reuseKey: JSON.stringify([sourceKey, resourceKey]),
    state: { provider: { recovery, packRecordId: item.packId, sourceKey, target } },
    presentation: { title: item.node.label, kind, typeLabel: 'IAS 草稿', icon: renderEditorEntityIcon(target?.kind ?? 'init') } };
}
