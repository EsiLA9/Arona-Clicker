/** Reconcile an owned region. Keys preserve tree rows, author nodes and live controls. */
function key(node: Node): string | null {
  if (!(node instanceof HTMLElement)) return null;
  // Theme projection may insert a background before the content wrapper. Both
  // are DIVs: positional/tag matching must never replace the live content with it.
  for (const role of ['presentation-host-background', 'presentation-host-content', 'workspace-column__slot', 'workspace-column__viewport', 'workspace-column__body']) {
    if (node.classList.contains(role)) return role;
  }
  if (node.dataset.nextImagePart) return 'image:'+node.dataset.nextImagePart;
  if (node.dataset.columnInstance) return `column:${node.dataset.columnInstance}`;
  return node.dataset.uiKey ?? node.dataset.editorKey ?? (node.dataset.directoryField ? `directory-field:${node.dataset.directoryField}`
    : node.dataset.editorAction ? `action:${node.dataset.editorAction}` : null);
}
function compatible(current: Node, next: Node): boolean {
  return current.nodeType === next.nodeType && (!(current instanceof Element) || current.tagName === (next as Element).tagName);
}
// Only explicitly identified author fields own active composition. A null
// structural key is not an identity: a different anonymous control can occupy
// the same position during a pane replacement.
const composingFieldKey=(node:HTMLElement):string|null=>{
  const structural=key(node);if(structural)return structural;
  const names=['data-trip-field','data-special-text','data-special-tip','data-special-tip-new','data-special-rate','data-special-rate-new','data-special-bonus','data-special-bonus-amount','data-special-bonus-new','data-world-rule-property','data-neo-entity-field','data-neo-field','data-neo-settings-field','data-neo-price-resource','data-neo-price-amount','data-neo-list','data-neo-list-index','data-neo-list-part','data-neo-calc-value','data-trigger-member','data-neo-gacha-weight','data-author-markdown'];
  const values=names.filter(n=>node.hasAttribute(n)).map(n=>[n,node.getAttribute(n)]);
  if(!values.length)return null;
  for(const n of ['data-world-rule-field','data-world-rule-id','data-world-rule-index','data-index'])if(node.hasAttribute(n))values.push([n,node.getAttribute(n)]);
  return JSON.stringify(values);
};
const editorDisclosure = 'details.neo-flag-row, details.story-editor-flag-item, details.story-editor-entry-pool, details.story-preview-record, details.story-editor-advanced, details.story-editor-sidebar-ops, details.story-editor-document-tools, details.story-editor-story-pack, details[data-editor-key="source-diagnostics"]';
export function patchEditorDOM(current: HTMLElement, next: HTMLElement, beforeRemove: (root: HTMLElement) => void, consumeDirectoryTemplate = false): void {
  // Inside the same owned binding, never replace the browser's live IME text.
  // Source/permission changes still install a different binding or readonly control.
  if(current.hasAttribute('data-author-composing')&&
    (current instanceof HTMLInputElement||current instanceof HTMLTextAreaElement)&&
    !next.matches('[disabled],[readonly]')&&composingFieldKey(current)!==null&&composingFieldKey(current)===composingFieldKey(next))return;
  // Preserve a pending field only while its accepted value and edit permission still match.
  if (current.hasAttribute('data-editor-pending')) {
    const live = current.querySelector<HTMLElement>('[data-accepted]');
    const incoming = next.querySelector<HTMLElement>('[data-accepted]:not([disabled], [readonly])');
    if (live && incoming && live.dataset.accepted === incoming.dataset.accepted) return;
  }
  // Preserve loaded art for the same source revision in the keyed list.
  if(current.dataset.editorPicturePreview && current.dataset.editorPicturePreview===next.dataset.editorPicturePreview
    &&(current.querySelector('.editor-picture-art')||current.hasAttribute('data-picture-unavailable')))return;
  // An async inspector projects this region itself, keeping live inputs out of the shell diff.
  if(current.dataset.editorOwnedContent && current.dataset.editorOwnedContent===next.dataset.editorOwnedContent) return;
  // A managed image is owned by the mounted visual session, not the template.
  if(current.hasAttribute('data-next-image-part')&&current.dataset.nextImagePart===next.dataset.nextImagePart
    &&current.dataset.nextImageEntity===next.dataset.nextImageEntity&&current.dataset.nextImageFallback===next.dataset.nextImageFallback)return;
  const sameVisualOwner=current.dataset.nextVisualOwnerId!==undefined
    &&current.dataset.nextVisualOwnerId===next.dataset.nextVisualOwnerId
    &&current.dataset.nextVisualOwnerKind===next.dataset.nextVisualOwnerKind
    &&current.dataset.nextVisualOwnerHost===next.dataset.nextVisualOwnerHost;
  const themeToggle = current.matches('[data-editor-workspace-action="theme"]') && next.matches('[data-editor-workspace-action="theme"]');
  for (const attribute of [...current.attributes]) {
    if (themeToggle && attribute.name === 'aria-expanded') continue;
    // Disclosure state belongs to the mounted item.
    if (attribute.name === 'open' && current.matches(editorDisclosure) && next.matches(editorDisclosure)) continue;
    if (sameVisualOwner&&attribute.name==='style'&&!next.hasAttribute('style'))continue;
    // Scrollbar geometry/hover belong to the mounted scroll owner, not the template.
    if (current.matches('[data-overlay-scrollbar]') && next.matches('[data-overlay-scrollbar]') && ['data-overlay-scrollbar-bound','data-overlay-scrollbar-overflow','data-overlay-scrollbar-visible'].includes(attribute.name)) continue;
    if (attribute.name==='style' && current.matches('.overlay-scrollbar__thumb') && next.matches('.overlay-scrollbar__thumb')) continue;
    if (!next.hasAttribute(attribute.name)) current.removeAttribute(attribute.name);
  }
  for (const attribute of [...next.attributes]) if (!(themeToggle && attribute.name === 'aria-expanded') && current.getAttribute(attribute.name) !== attribute.value) current.setAttribute(attribute.name, attribute.value);
  if (current.hasAttribute('data-story-flag-rename-slot') && next.hasAttribute('data-story-flag-rename-slot') && current.querySelector('form')) return;
  // The browser owns the active text subtree, including its selection and IME composition.
  if (current.hasAttribute('data-story-inline-active') && next.hasAttribute('data-story-inline-active')
    && current.dataset.storyInlineKey === next.dataset.storyInlineKey) return;
  if (current instanceof HTMLTextAreaElement && next instanceof HTMLTextAreaElement) {
    if(current.defaultValue!==next.defaultValue)current.defaultValue=next.defaultValue;
    if (current.value !== next.value) current.value = next.value;
    return;
  }
  if (current instanceof HTMLInputElement && next instanceof HTMLInputElement && current.value !== next.value) current.value = next.value;
  const ownedTree = consumeDirectoryTemplate && current.matches('ul.editor-directory-tree')
    && next.matches('ul.editor-directory-tree') && !next.isConnected;
  // Reuse detached template rows only for non-growing lists; retain the
  // original cloning policy during large additions.
  const directory = ownedTree && next.childNodes.length <= current.childNodes.length;
  const children = [...current.childNodes];
  const expectedChildren = [...next.childNodes];
  const used = new Set<Node>();
  // Wide groups such as a flat Datapack have hundreds of keyed siblings.
  const keyed = children.length > 16 && current.matches('ul.editor-directory-tree, [data-achievement-groups], [data-achievement-group]') ? new Map<string, Node[]>() : undefined;
  if (keyed) for (const child of children) {
    const childKey = key(child);
    if (childKey === null) continue;
    const bucket = keyed.get(childKey);
    if (bucket) bucket.push(child);
    else keyed.set(childKey, [child]);
  }
  // Folder search commonly removes preceding siblings while keeping a focused
  // row. Drop disappearing keyed rows first so retained runs do not move.
  const removed = directory ? new Set<Node>() : undefined;
  if (removed) {
    const expectedKeys = new Set(expectedChildren.map(key));
    for (const child of children) {
      const childKey = key(child);
      if (!(child instanceof HTMLElement) || childKey === null || expectedKeys.has(childKey)) continue;
      beforeRemove(child); child.remove(); removed.add(child);
    }
  }
  let cursor = ownedTree ? current.firstChild : null;
  for (const [index, expected] of expectedChildren.entries()) {
    const expectedKey = key(expected);
    const candidates = keyed && expectedKey !== null ? keyed.get(expectedKey) ?? [] : children;
    const actual = candidates.find(node => !used.has(node) && !removed?.has(node) && compatible(node, expected) && key(node) === expectedKey);
    const isDirectoryRow = directory && expected instanceof HTMLLIElement && expected.hasAttribute('data-editor-placement-key');
    // Explorer owns a fresh parsed template, so newly inserted tree rows do
    // not need a second deep allocation. Other callers keep copy semantics.
    const child = actual ?? (isDirectoryRow ? expected : expected.cloneNode(true));
    // Avoid resolving a live child collection by index after each tree mutation.
    const anchor = ownedTree ? cursor : current.childNodes[index] ?? null;
    if (anchor !== child) current.insertBefore(child, anchor);
    if (ownedTree) cursor = child.nextSibling;
    if (actual) {
      used.add(actual);
      if (actual instanceof HTMLElement && expected instanceof HTMLElement) {
        // Directory rows are rendered controls, not editable forms. Preserve
        // their identity, focus and listener ownership when the subtree is equal.
        if (!isDirectoryRow || !actual.isEqualNode(expected)
          || actual.querySelector('input, textarea, select, [contenteditable]')) {
          patchEditorDOM(actual, expected, beforeRemove, consumeDirectoryTemplate);
        }
      }
      else if (actual instanceof SVGElement && expected instanceof SVGElement && !actual.isEqualNode(expected)) actual.replaceWith(expected.cloneNode(true));
      else if (actual.nodeValue !== expected.nodeValue) actual.nodeValue = expected.nodeValue;
    }
  }
  for (const child of children) {
    if (used.has(child) || removed?.has(child)) continue;
    if (child instanceof HTMLElement) beforeRemove(child);
    child.remove();
  }
  if (current instanceof HTMLSelectElement && next instanceof HTMLSelectElement) {
    const value = next.querySelector<HTMLOptionElement>('option[selected]')?.value ?? next.value;
    if (current.value !== value) current.value = value;
  }
}
