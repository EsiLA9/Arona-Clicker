import type { UIContext } from '../runtime/context';

export type NeoRowAction = 'copy' | 'up' | 'down' | 'delete';
const paths = {
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4', up: 'M6 14l6-6 6 6', down: 'M6 10l6 6 6-6',
  drag: 'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1',
  delete: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7', add: 'M12 5v14M5 12h14',
} as const;
const labels: Record<NeoRowAction, string> = { copy: '复制', up: '上移', down: '下移', delete: '删除' };
const icon = (action: keyof typeof paths) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[action]}"/></svg>`;

export function neoInsertionPoint(ctx: Pick<UIContext, 'escapeHtml'>, before: string | null, empty = false, selected?: boolean) {
  if (selected !== undefined) {
    const key = ctx.escapeHtml(before ?? '');
    return `<button type="button" class="neo-insertion neo-story-gap" data-editor-key="neo-gap:${key}" data-neo-gap="${key}" data-neo-cursor aria-pressed="${selected}" aria-label="${before ? '在此处发送' : '在末尾发送'}"></button>`;
  }
  return `<button type="button" class="neo-insertion${empty ? ' is-empty' : ''}" data-editor-key="neo-gap:${ctx.escapeHtml(before ?? '')}" data-neo-gap="${ctx.escapeHtml(before ?? '')}" aria-label="${before === null ? '末尾插入' : '在此之前插入'}" title="插入">${icon('add')}${empty ? '<span>添加内容</span>' : ''}</button>`;
}
export function neoRowActions(first: boolean, last: boolean, canDelete = true) {
  return `<div class="neo-row-actions" role="group" aria-label="行操作"><button type="button" data-neo-row-drag title="拖动排序" aria-label="拖动排序">${icon('drag')}</button>${(['copy', 'up', 'down', 'delete'] as const).map(action =>
    `<button type="button" data-neo-row-action="${action}" title="${labels[action]}" aria-label="${labels[action]}"${action === 'up' && first || action === 'down' && last || action === 'delete' && !canDelete ? ' disabled' : ''}>${icon(action)}</button>`).join('')}</div>`;
}
interface CollectionActions {
  placeCursor?(before: string | null): void;
  insert?(before: string | null, anchor: HTMLElement): void;
  rowAction(id: string, action: NeoRowAction): void;
  move(id: string, before: string | null): void;
}

/** Collection controls borrow the current document's write commands. Dragging never writes until a valid drop. */
export function bindNeoCollection(root: HTMLElement, actions: CollectionActions): () => void {
  const abort = new AbortController(), options = { signal: abort.signal };
  const mime = 'application/x-arona-neo-row';
  let dragging: HTMLElement | undefined;
  let pointer: { handle: HTMLElement; id: number; x: number; y: number; startY: number; moved: boolean } | undefined;
  let frame = 0;
  function clear() {
    const capture = pointer; pointer = undefined;
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    if (capture?.handle.hasPointerCapture?.(capture.id)) capture.handle.releasePointerCapture(capture.id);
    dragging?.classList.remove('is-dragging'); dragging = undefined;
    for (const gap of root.querySelectorAll('.neo-insertion.is-drop-target')) gap.classList.remove('is-drop-target');
  }
  const gapFor = (target: EventTarget | null, y: number): HTMLElement | undefined => {
    if (!(target instanceof Element) || !dragging?.isConnected) return;
    const group = dragging.closest('[data-neo-collection]');
    if (!group || target.closest('[data-neo-collection]') !== group) return;
    const direct = target.closest<HTMLElement>('[data-neo-gap]');
    if (direct) return direct;
    const row = target.closest<HTMLElement>('[data-neo-collection-row]');
    if (!row) return;
    const rect = row.getBoundingClientRect();
    const near = y < rect.top + rect.height / 2 ? row.previousElementSibling : row.nextElementSibling;
    return near instanceof HTMLElement && near.hasAttribute('data-neo-gap') ? near : undefined;
  };
  const valid = (gap: HTMLElement | undefined) => !!gap && gap.dataset.neoGap !== dragging?.dataset.neoCollectionRow && dragging?.nextElementSibling !== gap;
  function mark(gap: HTMLElement | undefined) {
    for (const marked of root.querySelectorAll('.neo-insertion.is-drop-target')) if (marked !== gap || !valid(gap)) marked.classList.remove('is-drop-target');
    if (valid(gap)) gap!.classList.add('is-drop-target');
  }
  // A grip is useful even where a browser's HTML drag gesture is intercepted by text/selection.
  function pointerFrame() {
    frame = 0;
    if (!pointer?.moved || !dragging?.isConnected) { clear(); return; }
    const viewport = dragging.closest<HTMLElement>('.overlay-scrollbar__viewport');
    if (viewport) {
      const rect = viewport.getBoundingClientRect();
      if (pointer.x >= rect.left && pointer.x <= rect.right) {
        if (pointer.y < rect.top + 28 && pointer.y >= rect.top - 28) viewport.scrollTop -= 9;
        else if (pointer.y > rect.bottom - 28 && pointer.y <= rect.bottom + 28) viewport.scrollTop += 9;
      }
    }
    mark(gapFor(document.elementFromPoint(pointer.x, pointer.y), pointer.y));
    frame = requestAnimationFrame(pointerFrame);
  }
  root.addEventListener('pointerdown', event => {
    const handle = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-neo-row-drag]') : null;
    const row = handle?.closest<HTMLElement>('[data-neo-collection-row]');
    if (!handle || !row || event.button !== 0 || !root.contains(row)) return;
    clear(); dragging = row; pointer = { handle, id: event.pointerId, x: event.clientX, y: event.clientY, startY: event.clientY, moved: false };
    handle.setPointerCapture?.(event.pointerId); event.preventDefault(); event.stopImmediatePropagation();
  }, options);
  root.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    pointer.x = event.clientX; pointer.y = event.clientY;
    if (!pointer.moved && Math.abs(pointer.y - pointer.startY) >= 4) { pointer.moved = true; dragging?.classList.add('is-dragging'); }
    if (pointer.moved && !frame) pointerFrame();
  }, options);
  root.addEventListener('pointerup', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const id = dragging?.dataset.neoCollectionRow;
    const gap = pointer.moved ? gapFor(document.elementFromPoint(event.clientX, event.clientY), event.clientY) : undefined;
    const accepted = !!id && valid(gap);
    clear(); event.preventDefault(); event.stopImmediatePropagation();
    if (accepted) actions.move(id!, gap!.dataset.neoGap || null);
  }, options);
  root.addEventListener('pointercancel', clear, options);
  root.addEventListener('lostpointercapture', event => { if (pointer?.id === event.pointerId) clear(); }, options);
  root.addEventListener('keydown', event => { if (event.key === 'Escape' && dragging) clear(); }, options);
  root.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('[data-neo-row-drag]')) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    const button = event.target.closest<HTMLButtonElement>('button[data-neo-gap], button[data-neo-row-action]');
    if (!button || button.disabled || !root.contains(button)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (button.hasAttribute('data-neo-cursor')) actions.placeCursor?.(button.dataset.neoGap || null);
    else if (button.hasAttribute('data-neo-gap')) actions.insert?.(button.dataset.neoGap || null, button);
    else {
      const id = button.closest<HTMLElement>('[data-neo-collection-row]')?.dataset.neoCollectionRow;
      if (id) actions.rowAction(id, button.dataset.neoRowAction as NeoRowAction);
    }
  }, options);
  root.addEventListener('dragstart', event => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-neo-collection-row][draggable="true"]') : null;
    if (!target || !root.contains(target) || !event.dataTransfer || event.target instanceof Element && event.target.closest('button,input,textarea,select')) return;
    clear(); dragging = target; target.classList.add('is-dragging');
    event.dataTransfer.setData(mime, target.dataset.neoCollectionRow ?? ''); event.dataTransfer.effectAllowed = 'move';
  }, options);
  root.addEventListener('dragover', event => {
    if (!dragging || !event.dataTransfer?.types.includes(mime)) return;
    const gap = gapFor(event.target, event.clientY);
    mark(gap);
    if (!valid(gap)) return;
    event.preventDefault(); event.dataTransfer.dropEffect = 'move';
    const viewport = gap!.closest<HTMLElement>('.overlay-scrollbar__viewport');
    if (viewport) {
      const rect = viewport.getBoundingClientRect();
      if (event.clientY < rect.top + 26) viewport.scrollTop -= 16;
      else if (event.clientY > rect.bottom - 26) viewport.scrollTop += 16;
    }
  }, options);
  root.addEventListener('dragleave', event => {
    const group = dragging?.closest('[data-neo-collection]');
    if (group && !(event.relatedTarget instanceof Node && group.contains(event.relatedTarget)))
      for (const gap of group.querySelectorAll('.neo-insertion.is-drop-target')) gap.classList.remove('is-drop-target');
  }, options);
  root.addEventListener('drop', event => {
    const gap = gapFor(event.target, event.clientY), id = dragging?.dataset.neoCollectionRow;
    if (id && event.dataTransfer?.getData(mime) === id && valid(gap)) {
      event.preventDefault(); event.stopImmediatePropagation(); clear(); actions.move(id, gap!.dataset.neoGap || null);
    } else clear();
  }, options);
  root.addEventListener('dragend', clear, options);
  return () => { abort.abort(); clear(); };
}
