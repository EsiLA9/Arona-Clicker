/** Directory rows are projections: listing and sorting them does not write a declaration. */
import type { StoryDirectoryNode } from '../../arona-clicker/contracts/story/story-directory-view';
import type { StoryDirectoryDef } from '../../data-services/contracts/story-directory';
import { storyEntryType } from '../../data-services/contracts/story-entry';
import type { EditorEntryIconType } from '../components/shared/editor-entity-icon';
import type { EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import { storyBrowseIdentity } from './workspace-session';
import { storyDirectoryBrowseProviderKey, storyDirectoryResourceKey, storyDirectoryResourceRefId } from './directory-instance';
import type { DirectoryManagementOptions } from './directory-catalog-session';

export function reorderedDirectories(order: readonly string[] | undefined, current: readonly StoryDirectoryNode[], nodes: ReadonlyMap<string, StoryDirectoryNode>) {
    if (!order || order.length !== current.length
      || new Set(order).size !== current.length || current.some(child => !order!.includes(child.id))
      || current.every((child, index) => child.id === order![index])) return [];
    const slots = current.map(child => child.order ?? Number.MAX_SAFE_INTEGER);
    for (let index = slots.length - 2; index >= 0; index--) {
      const next = slots[index + 1];
      if (slots[index] >= next) slots[index] = next - Math.max(1, Math.abs(next) * Number.EPSILON);
    }
    const finite = slots.every(Number.isFinite);
    return order.map((id, index) => ({ ...nodes.get(id)!.definition!, order: finite ? slots[index] : index * 100 }));

}

export function possibleParents(node: StoryDirectoryNode, nodes: ReadonlyMap<string, StoryDirectoryNode>, owns: (item: StoryDirectoryNode) => boolean) {
    const excluded = new Set<string>();
    const exclude = (item: StoryDirectoryNode) => { excluded.add(item.id); item.children.forEach(exclude); };
    exclude(node);
    return new Set([...nodes.values()].filter(item => item.source !== 'Path' && owns(item) && !excluded.has(item.id)).map(item => item.id));

}

export function directoryContentRows(
  current: StoryDirectoryNode | undefined, directories: readonly StoryDirectoryNode[], orderedChanges: readonly StoryDirectoryDef[],
  options: Pick<DirectoryManagementOptions, 'entries'|'stories'|'contentOwner'>,
  sourceKey: string, initId: string, sorting: readonly string[] | undefined,
  getRunningPack: (modName: string) => string | undefined, action: (name: string, root: HTMLElement) => boolean,
): EditorExplorerNode[] {
    const positions: EditorExplorerNode[] = [];
    const leaf = (kind: 'story' | 'entry', id: string, label: string, parentKey?: string, entryType?: EditorEntryIconType) => {
      const target = { kind, id };
      const owner = options.contentOwner(id, kind) ?? id.split(':')[0];
      const resourceKey = storyBrowseIdentity(target, sourceKey, !sourceKey ? getRunningPack(owner) : undefined).resourceKey;
      positions.push({ placementKey: JSON.stringify([parentKey, kind, id]), parentKey, sourceKey,
        label, searchableText: [label, id], resource: { providerKey: 'story', kind, id, resourceKey },
        presentation: { entryType, auxiliaryLabel: kind === 'story' ? '正文' : '入口' } });
    };
    const leaves = (folder?: StoryDirectoryNode, parentKey?: string) => {
      for (const story of folder?.stories ?? []) leaf('story', story.id, story.name, parentKey);
      for (const { id } of folder?.entries ?? []) {
        const entry = options.entries.get(id);
        leaf('entry', id, entry?.openingTitle || options.stories.get(entry?.storyId ?? '')?.name || id, parentKey, storyEntryType(entry));
      }
    };
    const branch = (child: StoryDirectoryNode, parentKey?: string) => {
      const userResource = { initId, logicalDirectoryKey: child.id, sourceKey };
      const ref = storyDirectoryResourceRefId(userResource);
      const resource = { ...ref, providerKey: storyDirectoryBrowseProviderKey,
        resourceKey: storyDirectoryResourceKey(userResource), ownerModName: child.modName };

      const index = !parentKey ? sorting?.indexOf(child.id) ?? -1 : -1;
      const actions = sorting && index >= 0 ? [
        { id: 'up', label: '上移', disabledReason: index === 0 ? '已在第一项' : undefined,
          run: (root: HTMLElement) => action('up:' + child.id, root) },
        { id: 'down', label: '下移', disabledReason: index === sorting.length - 1 ? '已在最后一项' : undefined,
          run: (root: HTMLElement) => action('down:' + child.id, root) },
      ] : undefined;
      positions.push({ placementKey: child.id, parentKey, folder: {}, sourceKey, resource,
        label: child.title, searchableText: [child.title, child.id], actions, resourceActionLabel: '管理目录 · ' + child.title,
        selectDisabledReason: sorting ? '正在调整同级顺序' : undefined,
        openDisabledReason: sorting ? '正在调整同级顺序' : undefined,
        presentation: { auxiliaryLabel: (child.children.length + child.stories.length + child.entries.length) + ' 项' } });
      if (!sorting) {
        child.children.forEach(item => branch(item, child.id));
        leaves(child, child.id);
      }
    };
    const order = new Map(orderedChanges.map(row => [row.id, row.order]));

    const ordered = order.size ? [...directories].sort((a, b) => (order.get(a.id) ?? a.order ?? Number.MAX_SAFE_INTEGER)
      - (order.get(b.id) ?? b.order ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id)) : directories;
    ordered.forEach(child => branch(child));
    leaves(current);
    return positions;
}

export function directoryParentRows(roots: readonly StoryDirectoryNode[], allowed: ReadonlySet<string>, initTitle: string,
  path: (id: string) => string, action: (name: string, root: HTMLElement) => boolean): EditorExplorerNode[] {
    const positions: EditorExplorerNode[] = [];
    const collect = (items: readonly StoryDirectoryNode[], parentKey?: string) => {
      for (const item of items) {
        positions.push({ placementKey: item.id, parentKey, folder: {}, label: item.title, searchableText: [path(item.id), item.id],
          selectDisabledReason: allowed.has(item.id) ? undefined : '此目录不能作为上级',
          select: root => action('parent:' + item.id, root) });
        collect(item.children, item.id);
      }
    };
    positions.push({ placementKey: '', label: 'Init 根目录', searchableText: ['Init 根目录', initTitle],
      select: root => action('parent:', root) });
    collect(roots);
    return positions;
}
