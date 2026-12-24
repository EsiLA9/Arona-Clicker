import type { ContentId } from '../../data-services/authoring/content-id';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { ViewFormatting } from '../presentation/view-format';
import type { AuthorFileView } from './author-view-contracts';

import type { AuthorSemanticReferenceResolution } from './author-view-contracts';
export type { AuthorSemanticReferenceResolution } from './author-view-contracts';

/** Type, ID and the selected author project identify the current navigation target, not its old file. */
export function resolveAuthorSemanticReference(index: Pick<AuthoringProjectIndex, 'resolveReference'> | undefined,
  recordId: string, tables: readonly string[], id: string): AuthorSemanticReferenceResolution {
  const result = index?.resolveReference(recordId, tables, id);
  if (result?.kind === 'unique' && result.row.contentId) {
    return { kind: 'one', content: result.row.contentId, owner: result.row.recordId };
  }
  return { kind: result?.kind === 'ambiguous' ? 'ambiguous' : 'missing' };
}

export function renderAuthorSemanticReference(ctx: Pick<ViewFormatting, 'escapeHtml'>, view: AuthorFileView | undefined,
  tables: readonly string[], id: string): string {
  if (!id) return '';
  const text = '<code>' + ctx.escapeHtml(id) + '</code>';
  const result = view?.semanticReference?.resolve(tables, id);
  if (!view || result?.kind !== 'one') return text + (result?.kind === 'ambiguous'
    ? ' <small>引用目标不唯一</small>' : ' <small>找不到引用目标</small>');
  const request = ctx.escapeHtml(JSON.stringify([view.generation, tables, id]));
  return `<button type="button" class="mini-action" data-author-semantic-reference="${request}" title="打开引用目标">${text}</button>`;
}
