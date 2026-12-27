import type { UIContext } from '../runtime/context';

const toolPaths = {
  preview: 'M12 4H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M15 3h6v6M21 3 10 14',
  open: 'M2.5 7V5h7l2 2h8v3M2.5 7v12h16l3-9H7l-3 9',
  new: 'M13 3H5v18h14V9l-6-6v6h6M8 14h8m-4-4v8',
  play: 'M8 4v16l13-8z',
  check: 'M14 3H5v18h14V8l-5-5v5h5M8 14l2.5 2.5L16 11',
  pack: 'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9m-5-16 9 5',
  apply: 'M12 3v12m-4-4 4 4 4-4M4 15v6h16v-6',
  layout: 'M3 4h18v16H3zM8 4v16m8-16v16',
  mode: 'M4 4h16v12H4zM8 20h8m-4-4v4',
  palette: 'M12 3a9 9 0 1 0 0 18c2 0 3-2 2-4-.6-1 .1-2 1.5-2H17a5 5 0 0 0 4-6c-1-4-5-6-9-6zM7 11h.1M10 7h.1M15 7h.1M17 11h.1',
  locate: 'M12 3v4m0 10v4M3 12h4m10 0h4M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  edit: 'm4 20 1-5L16 4l4 4L9 19l-5 1M14 6l4 4',
  exit: 'M10 20H4V4h6m-1 8h12m-5-5 5 5-5 5',
  return: 'M10 5l-7 7 7 7M3 12h18',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1',
  close: 'M6 6l12 12M6 18L18 6',
  restart: 'M4 11a8 8 0 1 1 2 7M4 5v6h6',
  stop: 'M6 6h12v12H6z',
} as const;

export function editorToolIcon(icon: keyof typeof toolPaths): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${toolPaths[icon]}"/></svg>`;
}

export type EditorRibbonCommand = {
  id: string;
  label: string;
  icon?: keyof typeof toolPaths;
  size?: 'normal' | 'prominent';
  title?: string;
  ariaLabel?: string;
  pressed?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  owner?: string;
} & (
  | { kind: 'workspace' | 'authoring'; action: string }
  | { kind: 'version'; action: 'baseline' | 'trial' | 'current' | 'use' | 'cancel'; unavailable?: boolean }
  | { kind: 'clear-version'; address: string }
  | { kind: 'popover'; target: string }
);

export type EditorRibbonItem = EditorRibbonCommand
  | { kind: 'slot'; id: 'selected-versions'; html: string };

export interface EditorRibbonGroup {
  id: string;
  label: string;
  layout?: 'versions';
  owner?: string;
  items: readonly EditorRibbonItem[];
}

export function renderEditorRibbonCommand(ctx: Pick<UIContext, 'escapeHtml'>, command: EditorRibbonCommand, groupOwner?: string): string {
  const e = ctx.escapeHtml;
  const owner = command.owner ?? groupOwner;
  const dispatch = command.kind === 'version'
    ? ' data-editor-workspace-action="author-file-version" data-author-version="' + command.action + '"'
      + (command.unavailable ? ' data-author-version-unavailable' : '')
    : command.kind === 'clear-version'
      ? ' data-editor-workspace-action="author-file-version" data-author-version-clear="' + e(command.address) + '"'
    : command.kind === 'popover' ? ' popovertarget="' + e(command.target) + '"'
    : ' data-' + (command.kind === 'workspace' ? 'editor-workspace' : 'authoring') + '-action="' + e(command.action) + '"';
  return '<button type="button" class="editor-workspace__tool" data-editor-key="' + e(command.id) + '"'
    + (command.size === 'prominent' ? ' data-ribbon-size="prominent"' : '')
    + dispatch + (owner ? ' data-workbench-ribbon-owner="' + e(owner) + '"' : '')
    + (command.title ? ' title="' + e(command.title) + '"' : '')
    + (command.ariaLabel ? ' aria-label="' + e(command.ariaLabel) + '"' : '')
    + (command.kind === 'workspace' && command.action === 'theme' ? ' aria-expanded="false"' : '')
    + (command.pressed !== undefined ? ' aria-pressed="' + command.pressed + '"' : '')
    + (command.disabled ? ' disabled' : '') + (command.hidden ? ' hidden' : '') + '>'
    + (command.icon ? editorToolIcon(command.icon) : '')
    + '<span' + (command.kind === 'version' && command.action === 'use' ? ' data-author-version-label' : '') + '>'
    + e(command.label) + '</span></button>';
}

export function renderEditorRibbonGroups(ctx: Pick<UIContext, 'escapeHtml'>, groups: readonly EditorRibbonGroup[]): string {
  const e = ctx.escapeHtml;
  return groups.map(({ id, label, layout, owner, items }) =>
    // Don’t retarget a mounted provider control: a new owner gets a new subtree.
    '<div class="editor-workspace__group" role="group" aria-label="' + e(label) + '" data-editor-key="ribbon-group:'
    + e(owner ? id + ':' + owner : id) + '"' + (layout ? ' data-ribbon-group="' + layout + '"' : '') + '>'
    + '<div class="editor-workspace__group-body">' + items.map(item =>
      item.kind === 'slot' ? item.html : renderEditorRibbonCommand(ctx, item, owner)).join('') + '</div>'
    + '<span class="editor-workspace__group-label" aria-hidden="true">' + e(label) + '</span></div>').join('');
}
