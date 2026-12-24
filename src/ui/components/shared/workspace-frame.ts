import { uiHostSurfaceIntent } from '../../presentation/host-visual-intent';
import type { UIContext } from '../../runtime/context';
import { renderUIHost } from '../../presentation/presentation-service';

import type { WorkspaceColumnSpec, WorkspaceFrameSpec, WorkspaceLayoutMarkupSpec, WorkspaceScrollMode, WorkspaceScrollOwner } from '../../workspace/workspace-frame-contracts';

export function workspaceScope(spec: WorkspaceFrameSpec): string { return spec.instanceId ?? spec.id; }

export function columnKey(column: WorkspaceColumnSpec): string {
  return column.key ?? column.role ?? column.slot ?? column.hostId;
}

export function columnInstanceId(scope: string, column: WorkspaceColumnSpec): string {
  return `${scope}/${encodeURIComponent(columnKey(column))}`;
}

export function columnWidth(column: WorkspaceColumnSpec): string {
  const width = column.width?.trim() ?? 'minmax(0, 1fr)';
  let depth = 0;
  if (!width || /[;{}"'\[\]]|^(?:repeat|subgrid|masonry)\b/i.test(width)) throw new Error(`Expected one CSS column track: ${width}`);
  for (const char of width) {
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (/\s/.test(char) && depth === 0) throw new Error(`Expected one CSS column track: ${width}`);
    if (depth < 0) throw new Error(`Invalid CSS column track: ${width}`);
  }
  if (depth) throw new Error(`Invalid CSS column track: ${width}`);
  return width;
}

/** Compatibility stays at this boundary; new workspaces always declare an ordered list. */
export function workspaceColumns(spec: WorkspaceFrameSpec): readonly WorkspaceColumnSpec[] {
  const columns = 'columns' in spec ? spec.columns
    : spec.layout?.composition === 'left-center' ? [spec.left, spec.right]
      : spec.layout?.composition === 'center-right' ? [spec.left, spec.center]
        : spec.layout?.composition === 'all' ? [spec.left] : [spec.left, spec.center, spec.right];
  const keys = new Set<string>();
  for (const column of columns) {
    const key = columnKey(column);
    if (keys.has(key)) throw new Error(`Duplicate workspace column key: ${spec.id}/${key}`);
    keys.add(key);
  }
  return columns;
}

export function renderWorkspaceLayout(spec: WorkspaceLayoutMarkupSpec): string {
  const esc = (value: string): string => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
  const preset = spec.layout?.preset ?? 'default';
  const responsive = spec.layout?.responsive ?? 'default';
  const composition = spec.layout?.composition ?? 'columns';
  const className = ['workspace-frame', `workspace-frame--${spec.id}`, legacyWorkspaceClass(spec.id), spec.className].filter(Boolean).join(' ');
  const tracks = spec.widths ? ` data-ordered-columns style="grid-template-columns:${esc(spec.widths.join(' '))}"` : '';
  const empty = spec.widths?.length === 0 ? '<div data-workspace-empty role="status">暂无内容</div>' : '';
  return `<section class="${esc(className)}" data-workspace-frame="${esc(spec.id)}" data-workspace-instance="${esc(spec.instanceId ?? spec.id)}" data-layout="${preset}" data-responsive="${responsive}" data-composition="${composition}"${tracks}>${spec.columns.join('')}${empty}${spec.overlay ?? ''}</section>`;
}

function legacyWorkspaceClass(id: string): string {
  if (id === 'game') return 'workspace';
  if (id === 'shop') return 'shop-workspace';
  if (id === 'character') return 'character-workspace';
  if (id === 'contacts') return 'contacts-workspace';
  if (id === 'story') return 'story-workspace';
  if (id === 'area') return 'area-workspace';
  if (id === 'settings') return 'settings-workspace';
  if (id === 'inventory') return 'inventory-workspace';
  return id.startsWith('service-') ? 'service-workspace' : '';
}

function scrollOwner(mode: WorkspaceScrollMode): WorkspaceScrollOwner {
  if (mode === 'auto') return 'workspace-body';
  if (mode === 'content') return 'content-region';
  return 'delegated';
}

export function renderWorkspaceColumn(ctx: UIContext, column: WorkspaceColumnSpec, scope = 'embedded'): string {
  const visible = column.visible !== false;
  const surface = column.surface ?? 'none';
  const className = ['workspace-column', column.slot ? `workspace-column--${column.slot}` : '', surface === 'panel' ? 'panel' : '', column.className, visible ? '' : 'is-collapsed'].filter(Boolean).join(' ');
  const header = column.header ? `<header class="workspace-column__header">${column.header}</header>` : '';
  const scroll = column.scroll ?? 'auto';
  const body = `<div class="workspace-column__body" data-scroll="${scroll}" data-scroll-owner="${scrollOwner(scroll)}">${column.content}</div>`;
  const viewport = column.bodyOverlay === undefined ? body : `<div class="workspace-column__viewport">${body}${column.bodyOverlay}</div>`;
  const footer = column.footer ? `<footer class="workspace-column__footer">${column.footer}</footer>` : '';
  const role = column.role ? ` data-workspace-role="${ctx.escapeHtml(column.role)}"` : '';
  const owner = column.workspaceOwner ? ` data-workspace-owner="${ctx.escapeHtml(column.workspaceOwner)}"` : '';
  const content = `<div class="workspace-column__slot" data-workspace-column="${ctx.escapeHtml(column.slot ?? columnKey(column))}" data-workspace-surface="${surface}"${role}${owner}>${header}${viewport}${footer}</div>`;
  return renderUIHost(ctx, { hostId: column.hostId, themeScope: column.themeScope, className, content, surface, attributes: {
    'data-column-key': columnKey(column), 'data-column-instance': columnInstanceId(scope, column),
    ...(column.slot ? {'data-column-slot': column.slot} : {}),
    ...(surface === 'panel' && column.slot ? {'data-ui-host-fallback': `${column.slot}Panel`} : {}),
    'data-next-control-group': 'new',
    'data-column-definition': column.definitionId ?? column.role ?? columnKey(column),
    'data-column-binding': column.bindingKey ?? '',
    'data-column-origin': column.workspaceOwner ?? column.definitionId ?? '',
  } });
}

/** Reproject the current direct slot when its content is patched without replacing
 * the enclosing column. The workspace owns these template classes and layout keys. */
export function syncWorkspaceSlotIntent(slot: Element): HTMLElement | undefined {
  if (!slot.matches('.workspace-column__slot[data-workspace-surface]')) return;
  const content = slot.parentElement;
  const host = content?.parentElement;
  if (!content?.classList.contains('presentation-host-content') || !host?.matches('.workspace-column[data-column-instance]')) return;
  const raw = slot.getAttribute('data-workspace-surface');
  if (raw !== 'panel' && raw !== 'none') return;
  const panel = raw === 'panel';
  const intent = uiHostSurfaceIntent(raw, host.dataset.themeScope);
  if (host.dataset.uiHostIntent === intent) return host;
  host.dataset.uiHostIntent = intent;
  host.classList.toggle('panel', panel);
  host.classList.toggle('presentation-host-target', panel);
  const side = host.dataset.columnSlot;
  if (panel && side) host.dataset.uiHostFallback = side+'Panel';
  else delete host.dataset.uiHostFallback;
  if (!panel) {
    // These declarations belonged to this workspace template, not the theme writer.
    delete host.dataset.themeState;
    delete host.dataset.themeTextMode;
    delete host.dataset.themeHoverTextMode;
    host.removeAttribute('data-protect-ink');
    host.removeAttribute('data-protect-hover');
    host.querySelector(':scope > .presentation-host-background')?.remove();
    host.style.removeProperty('--presentation-corner-radius');
    host.style.removeProperty('--presentation-skew-x');
  } else if (!host.dataset.themeState) host.dataset.themeState='default';
  return host;
}

export function renderWorkspaceFrame(ctx: UIContext, spec: WorkspaceFrameSpec): string {
  const all = workspaceColumns(spec);
  const columns = 'columns' in spec ? all.filter(column => column.visible !== false) : all;
  ctx.workspaceColumns?.(spec);
  return renderWorkspaceLayout({ id: spec.id, instanceId: workspaceScope(spec), layout: spec.layout, columns: columns.map(column => renderWorkspaceColumn(ctx, column, workspaceScope(spec))), overlay: spec.overlay,
    widths: columns.map(column => 'columns' in spec ? columnWidth(column) : column.width ?? `var(--workspace-${column.slot}-width)`),
  });
}
