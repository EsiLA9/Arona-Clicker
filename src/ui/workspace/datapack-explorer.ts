import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { UIContext } from '../runtime/context';
import { runtimeWorldPack } from './runtime-pack-source';
import { worldEntityKey, type WorldEntityRef } from '../runtime-editor/world-browser-provider';
import { storyBrowseIdentity } from '../story-editor/workspace-session';
import { chooseEditorExplorerPosition, indexEditorExplorer, type EditorExplorerNode } from './editor-explorer-nodes';
import type { EditorExplorerStateSnapshot } from './editor-explorer-service';
import { editorExplorerKindFilter, type EditorExplorerDescription } from './editor-explorer-column';
import type { EditorEntryIconType } from '../components/shared/editor-entity-icon';

interface PackExplorerItem {
  kind: 'story' | 'entry' | 'init' | 'area' | 'spot';
  id: string;
  label: string;
  entryType?: EditorEntryIconType;
}

export class DatapackExplorer {
  nodes(ctx: UIContext, recovery: readonly EditorExplorerNode[] = []): EditorExplorerNode[] {
    const query = ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>;
    const registry = ctx.game.registry;
    const sources = query.getRunningPackSources?.() ?? [];
    const worldItems = new Map<string, PackExplorerItem[]>();
    const addWorldItems = (kind: WorldEntityRef['kind'], entities: ReadonlyMap<string, { id: string; name: string }>) => {
      for (const { id, name } of entities.values()) {
        const packId = runtimeWorldPack(ctx, { kind, id });
        if (!packId) continue;
        const items = worldItems.get(packId) ?? [];
        items.push({ kind, id, label: name || id });
        worldItems.set(packId, items);
      }
    };
    addWorldItems('init', registry.inits);
    addWorldItems('area', registry.areas);
    addWorldItems('spot', registry.spots);
    const positions = sources.flatMap(source => {
      const { packRecordId: packId, modName, name, version, temporary } = source;
      const items: PackExplorerItem[] = [
        ...source.stories.map(row => ({ kind: 'story' as const, id: row.id, label: row.label })),
        ...source.entries.map(row => ({ kind: 'entry' as const, id: row.id, label: row.label, entryType: row.type })),
        ...(worldItems.get(packId) ?? []),
      ];
      const label = `${name} · ${version}`;
      const parentKey = JSON.stringify(['pack', packId]);
      const root: EditorExplorerNode = { placementKey: parentKey, folder: {}, label,
        searchableText: [label, packId, modName], presentation: { auxiliaryLabel: temporary ? '临时载入' : undefined } };
      const children = new Map<string, EditorExplorerNode>();
      for (const { kind, id, label, entryType } of items) {
        const sourceKey = `pack:${packId}`;
        const isStory = kind === 'story' || kind === 'entry';
        const resourceKey = isStory ? storyBrowseIdentity({ kind, id }, sourceKey).resourceKey : worldEntityKey({ kind, id });
        const typeLabel = { story: 'Story', entry: 'Entry', init: 'Init', area: 'Area', spot: 'Spot' }[kind];
        const placementKey = JSON.stringify([packId, kind, id]);
        children.set(placementKey, { placementKey, parentKey, label, searchableText: [label, id, typeLabel, name, version],
          sourceKey, resource: { providerKey: isStory ? 'story' : 'world', resourceKey, kind, id, ownerModName: modName },
          presentation: { auxiliaryLabel: typeLabel, entryType } });
      }
      return [root, ...children.values()];
    });
    return [...positions, ...recovery];
  }

  describe(ctx: UIContext, state: EditorExplorerStateSnapshot, active?: { resourceKey: string; sourceKey: string }, recovery?: readonly EditorExplorerNode[]): EditorExplorerDescription {
    const positions = this.nodes(ctx, recovery);
    const reveal = state.reveal;
    const revealPlacementKey = reveal && chooseEditorExplorerPosition(indexEditorExplorer(positions).candidates(reveal.resourceKey, reveal.sourceKey),
      reveal.placementKey)?.placementKey;
    return { title: '数据包目录', leaveAction: 'data-column-back' as const, panes: [{
      key: 'datapack-directory', title: '数据包目录', scrollKey: 'datapack-tree', listKey: 'datapack-tree-list',
      search: { channel: 'default', label: '搜索数据包内容', className: 'editor-explorer-search',
        attributes: 'data-editor-key="datapack-search"' },
      filters: { id: 'datapack-explorer-filters', defaultOpen: true, facets: [editorExplorerKindFilter(['story', 'entry', 'init', 'area', 'spot'])] },
      tree: { positions, options: { activeResourceKey: active?.resourceKey, activeSourceKey: active?.sourceKey,
        selectedPlacementKey: state.selectedPlacementKey, expandedOverrides: state.expandedOverrides,
        searchExpandedOverrides: state.searchExpandedOverrides, revealPlacementKey },
      emptyMessage: '当前没有已加载的数据包。', noMatchMessage: '没有匹配的数据包内容。' },
    }] };
  }
}
