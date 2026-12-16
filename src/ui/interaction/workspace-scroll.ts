/**
 * Scroll positions owned by one workspace column, excluding FlowScroll-managed chat streams.
 * Prefer data-scroll-key or data-map-region-key when a column can reorder or add multiple owners;
 * class-based fallback only distinguishes anonymous owners with different class sets.
 */
export function workspaceColumnScrollTargets(column: HTMLElement): Map<string, HTMLElement> {
  const result = new Map<string, HTMLElement>();
  const instance = column.dataset.columnInstance ?? column.dataset.workspaceColumn ?? 'column';
  const isOwnedByColumn = (element: HTMLElement): boolean => element.closest<HTMLElement>('[data-column-instance]') === column;
  [...column.querySelectorAll<HTMLElement>('.workspace-column__body')].filter(isOwnedByColumn).forEach((body, bodyIndex) => {
    const candidates = [body, ...[...body.querySelectorAll<HTMLElement>('[data-scroll-owner="content-region"]')].filter(isOwnedByColumn)];
    const fallbackCounts = new Map<string, number>();
    for (const element of candidates) {
      const explicit = [
        element.dataset.scrollKey,
        element.dataset.mapRegionKey,
        element.dataset.operationRightView,
        element.hasAttribute('data-area-map-detail-scroll') ? 'area-map-detail' : undefined,
        element.hasAttribute('data-operation-party') ? 'operation-party' : undefined,
        element.id,
        element.getAttribute('aria-label') ?? undefined,
      ].find(value => Boolean(value?.trim()));
      const classes = typeof element.className === 'string'
        ? element.className.split(/\s+/).filter(Boolean).sort().join('.')
        : '';
      const fallback = element === body ? 'body' : classes ? `class:${classes}` : 'content-region';
      const base = explicit ?? fallback;
      const duplicate = fallbackCounts.get(base) ?? 0;
      fallbackCounts.set(base, duplicate + 1);
      const key = `${instance}:${bodyIndex}:${base}${duplicate ? `:${duplicate}` : ''}`;
      result.set(key, element);
    }
  });
  return result;
}


export interface WorkspaceScrollPosition {
  readonly top: number;
  readonly left: number;
  readonly anchor?: { readonly key: string; readonly offset: number };
}

const anchorSelector = '[data-scroll-anchor], li[data-editor-key] > .editor-directory-heading';
const viewportSelector = '.workspace-column__body, [data-scroll-owner="content-region"]';

function scrollAnchors(viewport: HTMLElement): Map<string, HTMLElement> {
  const unique = new Map<string, HTMLElement>();
  const ambiguous = new Set<string>();
  for (const node of viewport.querySelectorAll<HTMLElement>(anchorSelector)) {
    const owner = node.closest<HTMLElement>(viewportSelector);
    if (owner && owner !== viewport && viewport.contains(owner)) continue;
    const key = node.dataset.scrollAnchor || node.parentElement?.dataset.editorKey;
    if (!key || ambiguous.has(key)) continue;
    if (unique.has(key)) {
      unique.delete(key);
      ambiguous.add(key);
    } else unique.set(key, node);
  }
  return unique;
}

/** Prefer an unambiguous row crossing or following the scrollport's top. */
export function captureWorkspaceScroll(viewport: HTMLElement): WorkspaceScrollPosition {
  const position = { top: viewport.scrollTop, left: viewport.scrollLeft };
  if (position.top <= 0 || viewport.clientHeight <= 0) return position;
  const top = viewport.getBoundingClientRect().top + viewport.clientTop;
  for (const [key, node] of scrollAnchors(viewport)) {
    const rect = node.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom > top && rect.top < top + viewport.clientHeight) {
      return { ...position, anchor: { key, offset: rect.top - top } };
    }
  }
  return position;
}

export function restoreWorkspaceScroll(viewport: HTMLElement, position: WorkspaceScrollPosition): void {
  const anchor = position.anchor && scrollAnchors(viewport).get(position.anchor.key);
  const rect = anchor?.getBoundingClientRect();
  if (rect && rect.height > 0 && viewport.clientHeight > 0 && position.anchor) {
    const top = viewport.getBoundingClientRect().top + viewport.clientTop;
    viewport.scrollTop += rect.top - top - position.anchor.offset;
  } else viewport.scrollTop = position.top;
  viewport.scrollLeft = position.left;
}

export function captureWorkspaceColumnScroll(column: HTMLElement): Map<string, WorkspaceScrollPosition> {
  return new Map([...workspaceColumnScrollTargets(column)].map(([key, node]) => [key, captureWorkspaceScroll(node)]));
}

export function restoreWorkspaceColumnScroll(column: HTMLElement, positions: ReadonlyMap<string, WorkspaceScrollPosition>): void {
  for (const [key, node] of workspaceColumnScrollTargets(column)) {
    const position = positions.get(key);
    if (position) restoreWorkspaceScroll(node, position);
  }
}
