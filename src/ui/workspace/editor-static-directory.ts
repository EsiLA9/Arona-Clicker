import { editorDirectoryClick, projectEditorExplorerTree, renderEditorExplorerTree, setEditorDirectoryExpanded } from './editor-directory';
import type { EditorExplorerNode } from './editor-explorer-nodes';

export interface StaticDirectoryItem {
  key: string;
  label: string;
  kind?: string;
  note?: string;
  children?: readonly StaticDirectoryItem[];
}

/** Static, local choices without a resource opener or game runtime. */
export function mountStaticDirectory(root: HTMLElement, items: readonly StaticDirectoryItem[],
  onSelect: (key: string) => void, initial?: string) {
  const positions = new Map<string, EditorExplorerNode>();
  function add(item: StaticDirectoryItem, parentKey?: string) {
    if (positions.has(item.key)) throw new Error('Duplicate directory key: ' + item.key);
    positions.set(item.key, {
      placementKey: item.key, parentKey, label: item.label, searchableText: [item.label],
      folder: item.children ? {} : undefined,
      presentation: { kind: item.kind, auxiliaryLabel: item.note },
      select: () => { highlight(item.key); onSelect(item.key); }
    });
    item.children?.forEach(child => add(child, item.key));
  }
  items.forEach(item => add(item));
  const projection = projectEditorExplorerTree([...positions.values()], {
    query: '', selectedPlacementKey: initial, defaultExpanded: () => true
  });
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';');
  root.innerHTML = renderEditorExplorerTree({ escapeHtml }, projection);
  const controls = new Map(Array.from(root.querySelectorAll<HTMLElement>('[data-editor-placement-select]'),
    el => [el.dataset.editorPlacementKey!, el] as const));
  let current = initial;
  function highlight(key: string) {
    if (current !== undefined) controls.get(current)?.setAttribute('aria-pressed', 'false');
    current = key;
    controls.get(key)?.setAttribute('aria-pressed', 'true');
  }
  function reveal(key: string) {
    const control = controls.get(key);
    if (!control) return;
    highlight(key);
    for (let parent = positions.get(key)?.parentKey; parent !== undefined; parent = positions.get(parent)?.parentKey) {
      const toggle = controls.get(parent)?.parentElement?.querySelector<HTMLElement>('[data-editor-expand]');
      if (toggle) setEditorDirectoryExpanded(toggle, true);
    }
    control.scrollIntoView?.({ block: 'nearest' });
  }
  root.onclick = event => editorDirectoryClick(root, event, row => positions.get(row.dataset.editorPlacementKey!), {
    select: () => {}, // A fold alone does not change the selected item.
    expand: (_, toggle, open) => setEditorDirectoryExpanded(toggle, open),
    open: () => false
  });
  return { reveal };
}
