import { isStoryHierarchy } from '../../data-services/contracts/story-directory';
import { storyEntryType, type StoryEntryDef } from '../../data-services/contracts/story-entry';
import type { EditorRecoveryItem } from '../workspace/editor-recovery-tree';
import type { StoryDraft, StoryEditorTarget } from './model';
import { storyBrowseIdentity } from './workspace-session';

export function storyDraftContains(draft: StoryDraft, target: StoryEditorTarget): boolean {
  if (target.kind === 'story') return !draft.entryOnly && draft.document.id === target.id;
  const patch = draft.authoring;
  return draft.entryOnly === target.id || Boolean(patch?.activeStories.some(row => row.id === target.id)
    || patch?.passiveStories.some(row => row.id === target.id));
}

export function storyRecoveryItems(draft: StoryDraft, source: Pick<EditorRecoveryItem, 'group' | 'packId' | 'packLabel'>,
  labels: { initName(id: string): string; directoryPath(id: string, initId: string): string | undefined;
    sourceEntry(id: string): StoryEntryDef | undefined }): EditorRecoveryItem[] {
  const { document, authoring, entryOnly } = draft;
  const sourceKey = `draft:${draft.draftId}`;
  const items: EditorRecoveryItem[] = [];
  const add = (target: StoryEditorTarget, label: string, initId: string, hierarchy: unknown, entry?: StoryEntryDef) => {
    const segments = isStoryHierarchy(hierarchy) ? hierarchy.split('/').map(label => ({ key: 'path:' + label, label }))
      : [{ key: 'unfiled', label: '未归档' }];
    const type = target.kind === 'story' ? 'Story' : 'Entry';
    items.push({ ...source, path: [
      { key: target.kind, label: type },
      { key: initId, label: initId ? labels.initName(initId) : '其他', icon: initId ? 'init' : undefined },
      ...segments.map(segment => ({ ...segment, icon: 'hierarchy' })),
    ], node: { sourceKey, resource: { providerKey: 'story', resourceKey: storyBrowseIdentity(target, sourceKey).resourceKey,
      ...target }, label, searchableText: [label, target.id, type], filterValues: { init: initId || 'other' },
      presentation: { kind: target.kind, entryType: storyEntryType(entry), auxiliaryLabel: '草稿' } } });
  };
  if (!entryOnly) add({ kind: 'story', id: document.id }, document.name || document.id,
    document.initId ?? '', document.hierarchyString ?? labels.directoryPath(document.directoryId ?? '', document.initId ?? ''));
  const entries = new Map([...(authoring?.activeStories ?? []), ...(authoring?.passiveStories ?? [])].map(entry => [entry.id, entry]));
  const deleted = new Set([...(authoring?.removed?.activeStories ?? []), ...(authoring?.removed?.passiveStories ?? [])]);
  const addEntry = (id: string, entry?: StoryEntryDef) => {
    const previous = labels.sourceEntry(id);
    const placements = entry?.directoryPlacements ?? previous?.directoryPlacements ?? [];
    const before = new Map(previous?.directoryPlacements?.map(row => [row.initId, row]));
    const edited = previous && placements.filter(row => {
      const original = before.get(row.initId);
      return !original || original.directoryId !== row.directoryId || original.hierarchyString !== row.hierarchyString;
    });
    const placement = edited?.find(row => row.initId === document.initId) ?? edited?.[0]
      ?? placements.find(row => row.initId === document.initId) ?? placements[0];
    const initId = placement?.initId ?? (entry ?? previous)?.availableInits[0] ?? document.initId ?? '';
    const hierarchy = placement?.hierarchyString ?? labels.directoryPath(placement?.directoryId ?? '', initId);
    add({ kind: 'entry', id }, (entry ?? previous)?.openingTitle || id, initId, hierarchy, entry ?? previous);
  };
  for (const [id, entry] of entries) if (!deleted.has(id)) addEntry(id, entry);
  if (entryOnly && !entries.has(entryOnly) && !deleted.has(entryOnly)) addEntry(entryOnly);
  return items;
}
