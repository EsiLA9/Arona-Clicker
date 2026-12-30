import type { PackCatalogReadModel } from '../../arona-clicker/contracts';
import { getContentPolicy } from '../../data-services/authoring/content-policy';
import type { UIContext } from '../runtime/context';
import type { EditorRecoveryItem } from '../workspace/editor-recovery-tree';
import { editorPackSources, runtimePackId, runtimeWorldPack } from '../workspace/runtime-pack-source';
import { runtimeEditorInitialValues } from './form';
import { createRuntimeDatapackEditorState, getSelectedRuntimeEditorDefinition, getSelectedRuntimeEditorSpot,
  hydrateRuntimeEditor, runtimeEditorDefinitionSuspensions, type RuntimeDatapackEditorState } from './state';

export const iasDraftKinds = { inits: 'init', areas: 'area', spots: 'spot' } as const;
type IASDraftKind = keyof typeof iasDraftKinds;
export const iasKinds: IASDraftKind[] = ['inits', 'areas', 'spots'];

export function projectRuntimeEditorRecovery(ctx: UIContext, drafts: readonly RuntimeDatapackEditorState[],
  isWorkingCopy: (packId: string) => boolean = () => false): EditorRecoveryItem[] {
  const host = ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>;
  const allowed = new Set(editorPackSources(host).map(row=>row.packRecordId));
  const sessions = drafts.filter(editor => (!editor.packRecordId || allowed.has(editor.packRecordId)) && ((editor.pendingContent ?? editor.applied === false) || editor.formDraft)
    && (!editor.packRecordId || isWorkingCopy(editor.packRecordId) || runtimePackId(host, editor.modName) !== editor.packRecordId));
  if (!sessions.length) return [];
  const catalog = editorPackSources(host);
  return sessions.flatMap(editor => {
    const packId = editor.packRecordId ?? undefined;
    const sourceKey = `runtime-draft:${editor.draftSourceId}`;
    const entry = catalog.find(record => record.packRecordId === packId);
    const packLabel = `${entry?.name || editor.displayName || packId || '来源不明'} · ${entry?.version || editor.version || '?'}${entry ? ' · 编辑态' : ''}`;
    const group = packId ? 'unloaded' : 'other';
    const ias = { key: 'ias', label: 'IAS' };
    const source = { group, packId, packLabel } as const;
    const makeItem = (kind: IASDraftKind | undefined, id: string, label: string,
      path: EditorRecoveryItem['path'] = [ias]): EditorRecoveryItem => ({
      ...source, path, nodeKey: kind ? `${iasDraftKinds[kind]}:${id}` : undefined, node: { sourceKey, label, searchableText: [label, id],
        resource: { providerKey: 'runtime-draft', ownerModName: editor.modName, kind: kind ? iasDraftKinds[kind] : 'ias-session', id,
          resourceKey: JSON.stringify([sourceKey, kind ?? null, id]) },
        filterValues: kind ? undefined : { kind: ['init', 'area', 'spot'] },
        presentation: { auxiliaryLabel: '草稿' } },
    });
    const formKind = editor.selectedContentKind;
    const policy = getContentPolicy(formKind);
    const selected = formKind === 'spots' ? getSelectedRuntimeEditorSpot(editor) : getSelectedRuntimeEditorDefinition(editor);
    const formDefaults = policy && editor.formDraft ? { ...runtimeEditorInitialValues(ctx, policy,
      { preferredRefValue: editor.selectedAreaId }), ...selected } as Record<string, unknown> : undefined;
    const form = Boolean(editor.formDraft && Object.entries(editor.formDraft).some(([key, value]) => {
      const expected = formDefaults?.[key];
      return !(value === false && expected === undefined) && JSON.stringify(value ?? '') !== JSON.stringify(expected ?? '');
    }));
    const orig = packId && editor.applied === false && editor.pendingContent !== false ? host.getEditingPackDraft?.(packId) : undefined;
    const baseline = orig ? createRuntimeDatapackEditorState(null, editor.draftSourceId, packId) : undefined;
    if (baseline && orig) hydrateRuntimeEditor(baseline, orig);
    const items: EditorRecoveryItem[] = [];
    const parent = (kind: 'init' | 'area', id: string) => {
      const table = kind === 'init' ? editor.inits : editor.areas;
      const own = table.find(row => row.idName === id || `${editor.modName}:${kind}:${row.idName}` === id);
      const live = kind === 'init' ? ctx.game.registry.inits.get(id) : ctx.game.registry.areas.get(id);
      return { key: `${kind}:${own?.idName ?? id}`, label: own?.name
        || (runtimeWorldPack(ctx, { kind, id }) === packId ? live?.name : undefined) || id, icon: kind };
    };
    for (const kind of iasKinds) {
      const original = new Map(baseline?.[kind].map(row => [row.idName, row]));
      const formId = form && formKind === kind ? (kind === 'spots' ? editor.selectedSpotId : editor.selectedDefinitionId) : null;
      for (const row of editor[kind]) {
        if (row.idName !== formId && (!baseline || JSON.stringify(row) === JSON.stringify(original.get(row.idName)))) continue;
        const path: EditorRecoveryItem['path'][number][] = [ias];
        if ('initId' in row && row.initId) path.push(parent('init', row.initId));
        if ('areaId' in row && row.areaId) {
          const area = editor.areas.find(item => item.idName === row.areaId || `${editor.modName}:area:${item.idName}` === row.areaId);
          if (area?.initId) path.push(parent('init', area.initId));
          path.push(parent('area', row.areaId));
        }
        items.push(makeItem(kind, row.idName, row.name || row.idName, path));
      }
    }
    const pending = baseline && (iasKinds.some(kind => JSON.stringify(editor[kind]) !== JSON.stringify(baseline[kind])
      || JSON.stringify(runtimeEditorDefinitionSuspensions(editor, kind)) !== JSON.stringify(runtimeEditorDefinitionSuspensions(baseline, kind))));
    const formInTree = form && selected && items.some(item => item.node.resource?.kind === iasDraftKinds[formKind as IASDraftKind]
      && item.node.resource.id === selected.idName);
    if (form && !formInTree || !items.length && (pending || editor.pendingContent && !baseline)) {
      items.push(makeItem(undefined, packId ?? editor.draftSourceId, '恢复旧编辑会话'));
    }
    return items;
  });
}

