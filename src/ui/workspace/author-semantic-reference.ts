import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { UIContext } from '../runtime/context';
import type { AuthorFileView } from './author-file-versions';

export type AuthorSemanticReferenceResolution = { readonly kind: 'one'; readonly table: string }
  | { readonly kind: 'missing' | 'ambiguous' };

/** Type, ID and the selected author project identify the current navigation target, not its old file. */
export function resolveAuthorSemanticReference(index: Pick<AuthoringProjectIndex, 'resolve'> | undefined,
  recordId: string, tables: readonly string[], id: string): AuthorSemanticReferenceResolution {
  if (!index || !id) return { kind: 'missing' };
  let table: string | undefined;
  for (const candidate of new Set(tables)) {
    const result = index.resolve({ recordId, table: candidate, key: id });
    if (result.kind === 'ambiguous') return { kind: 'ambiguous' };
    if (result.kind !== 'unique') continue;
    if (table !== undefined) return { kind: 'ambiguous' };
    table = candidate;
  }
  return table === undefined ? { kind: 'missing' } : { kind: 'one', table };
}

export function renderAuthorSemanticReference(ctx: Pick<UIContext, 'escapeHtml'>, view: AuthorFileView | undefined,
  tables: readonly string[], id: string): string {
  if (!id) return '';
  const text = '<code>' + ctx.escapeHtml(id) + '</code>';
  const result = view?.semanticReference?.resolve(tables, id);
  if (!view || result?.kind !== 'one') return text + (result?.kind === 'ambiguous'
    ? ' <small>引用目标不唯一</small>' : ' <small>找不到引用目标</small>');
  const request = ctx.escapeHtml(JSON.stringify([view.generation, tables, id]));
  return `<button type="button" class="mini-action" data-author-semantic-reference="${request}" title="打开引用目标">${text}</button>`;
}
