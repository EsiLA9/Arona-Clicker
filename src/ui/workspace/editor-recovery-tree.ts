import type { EditorExplorerNode } from './editor-explorer-nodes';

export interface EditorRecoveryItem {
  readonly group: 'unloaded' | 'other';
  readonly packId?: string;
  readonly packLabel: string;
  readonly path: readonly { key: string; label: string; icon?: string }[];
  readonly nodeKey?: string;
  readonly node: Omit<EditorExplorerNode, 'parentKey' | 'placementKey'>;
}

export function editorRecoveryNodes(items: readonly EditorRecoveryItem[]): EditorExplorerNode[] {
  const positions = new Map<string, EditorExplorerNode>();
  for (const group of ['unloaded', 'other'] as const) {
    for (const item of items) {
      if (item.group !== group) continue;
      const root = group === 'unloaded' ? '未加载数据包内容' : '其他保留草稿';
      const path = [{ key: group, label: root, icon: undefined },
        { key: item.packId ?? null, label: item.packLabel, icon: undefined }, ...item.path];
      const keys: (string | null)[] = ['recovery'];
      let parentKey: string | undefined;
      for (const folder of path) {
        keys.push(folder.key);
        const placementKey = JSON.stringify(keys);
        const existing = positions.get(placementKey);
        if (!existing?.folder) positions.set(placementKey, { placementKey, parentKey,
          label: folder.label, searchableText: [folder.label], ...existing, folder: { toggleIconType: folder.icon } });
        parentKey = placementKey;
      }
      const placementKey = JSON.stringify(item.nodeKey === undefined
        ? [...keys, item.node.sourceKey ?? null, item.node.resource?.resourceKey ?? null]
        : [...keys, item.nodeKey]);
      positions.set(placementKey, { folder: positions.get(placementKey)?.folder, ...item.node, placementKey, parentKey,
        searchableText: [...item.node.searchableText, item.packLabel, item.packId ?? '', ...path.map(folder => folder.label)] });
    }
  }
  return [...positions.values()];
}
