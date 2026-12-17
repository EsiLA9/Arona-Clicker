import type { UIContext } from '../runtime/context';

export type RuntimeEditorReferenceKind = 'resource' | 'spot' | 'area' | 'init' | 'story' | 'enhancement';

export interface RuntimeEditorReferenceOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

function authoringOptions(ctx: UIContext, table: string): RuntimeEditorReferenceOption[] {
  const index = ctx.authoringProjectIndex;
  if (!index) return [];
  const rows = index.candidates(table);
  const groups = new Map<string, typeof rows>();
  for (const row of rows) groups.set(row.declaration.key ?? row.declaration.record.occurrenceId,
    [...(groups.get(row.declaration.key ?? row.declaration.record.occurrenceId) ?? []), row]);
  return [...groups].map(([id, sources]) => {
    const first = sources[0];
    const duplicate = sources.length > 1 || sources.some(row => row.declaration.state === 'duplicate');
    const value = first.declaration.record.value as { initId?: unknown };
    const init = typeof value.initId === 'string' ? ` · ${value.initId}` : '';
    const files = [...new Set(sources.map(row => `${row.label} · ${row.declaration.record.source.path}`))].join(' / ');
    return { value: id, label: `${first.declaration.name} · ${id}${init} · ${files}${duplicate ? ' · ID 冲突' : ''}`, disabled: duplicate };
  });
}

/** RuntimeEditor 中所有实体引用候选的统一来源。 */
export function runtimeEditorReferenceOptions(
  ctx: UIContext,
  kind: RuntimeEditorReferenceKind,
): RuntimeEditorReferenceOption[] {
  switch (kind) {
    case 'resource':
      return [...ctx.game.registry.resourceDefinitions.values()].map(resource => ({ value: resource.resourceId, label: resource.label || resource.resourceId }));
    case 'spot':
      return [...ctx.game.registry.spots.values()].map(spot => ({ value: spot.id, label: spot.name || spot.id }));
    case 'area':
      return [...authoringOptions(ctx, 'areas'), ...[...ctx.game.registry.areas.values()].map(item => ({ value: item.id, label: item.name || item.id }))];
    case 'init':
      return [...ctx.game.registry.inits.values()].map(init => ({ value: init.id, label: init.name || init.id }));
    case 'story':
      return [...authoringOptions(ctx, 'stories'), ...[...ctx.game.registry.stories.values()].map(item => ({ value: item.id, label: item.name || item.id }))];
    case 'enhancement':
      return [...ctx.game.registry.enhancements.values()].map(enhancement => ({ value: enhancement.id, label: enhancement.name || enhancement.id }));
  }
}

export function mergeRuntimeEditorReferenceOptions(
  ...sources: readonly RuntimeEditorReferenceOption[][]
): RuntimeEditorReferenceOption[] {
  const merged = new Map<string, RuntimeEditorReferenceOption>();
  for (const source of sources) {
    for (const option of source) {
      if (!merged.has(option.value)) merged.set(option.value, option);
    }
  }
  return [...merged.values()];
}

export function renderRuntimeEditorReferenceOptions(
  esc: (value: string) => string,
  options: readonly RuntimeEditorReferenceOption[],
): string {
  return options
    .map(option => `<option value="${esc(option.value)}" label="${esc(option.label)}"${option.disabled ? ' disabled' : ''}>${esc(option.label)}</option>`)
    .join('');
}
