import type { ContentId } from '../../data-services/authoring/content-id';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { ViewFormatting } from '../presentation/view-format';
import type { AuthorFileView } from './author-view-contracts';

import type { AuthorSemanticReferenceResolution } from './author-view-contracts';
export type { AuthorSemanticReferenceResolution } from './author-view-contracts';

/** Distinguish an authoritative index miss from a reference outside its coverage.
 * Only the latter may be supplied by a separately scoped runtime catalog. */
export function resolveIndexedReference(index: (Pick<AuthoringProjectIndex,'resolveReference'> & Partial<Pick<AuthoringProjectIndex,'coverage'|'candidates'>>) | undefined,
  owner:string|undefined,tables:readonly string[],id:string) {
  const resolved=owner && index?.resolveReference(owner,tables,id);
  if(resolved && resolved.kind==='unique') return resolved;
  if(resolved && resolved.kind==='ambiguous') return resolved;
  if(index && (tables.some(table=>index.candidates?.(table,id).length)
      || index.coverage?.projects.some(project=>project.modName===id.split(':',1)[0]))) return {kind:'missing' as const};
  return {kind:'unindexed' as const};
}

/** Type, ID and the selected author project identify the current navigation target, not its old file. */
export function resolveAuthorSemanticReference(index: (Pick<AuthoringProjectIndex,'resolveReference'> & Partial<Pick<AuthoringProjectIndex,'coverage'|'candidates'>>) | undefined,
  recordId: string, tables: readonly string[], id: string): AuthorSemanticReferenceResolution {
  const result = resolveIndexedReference(index,recordId,tables,id);
  if (result?.kind === 'unique' && result.row.contentId) {
    return { kind: 'one', content: result.row.contentId, owner: result.row.recordId,
      revision:result.row.revision,path:result.row.declaration.record.source.path,
      occurrence:result.row.declaration.record.occurrenceId,
      ...(result.row.declaration?.name ? {label:result.row.declaration.name}: {}) };
  }
  return { kind: result?.kind === 'ambiguous' ? 'ambiguous' : 'missing' };
}

function referenceWitness(result:Extract<AuthorSemanticReferenceResolution,{kind:'one'}>){
  return [result.owner,result.content.mod,result.content.type,result.content.id,
    result.revision??null,result.path??null,result.occurrence??null];
}

/** An existing control must not silently open a different declaration after
 * the author combination or a dependency's revision has changed. */
export function resolveSemanticReferenceOpen(view:AuthorFileView,target:unknown){
  if(!Array.isArray(target)||target.length!==4||target[0]!==view.generation||!Array.isArray(target[1])
    ||target[1].some(table=>typeof table!=='string')||typeof target[2]!=='string')return;
  const result=view.semanticReference?.resolve(target[1],target[2]);
  if(result?.kind==='one'&&JSON.stringify(referenceWitness(result))===JSON.stringify(target[3]))return result;
}

export function renderAuthorSemanticReference(ctx: Pick<ViewFormatting, 'escapeHtml'>, view: AuthorFileView | undefined,
  tables: readonly string[], id: string, label:boolean|string = false): string {
  if (!id) return '';
  const text = '<code>' + ctx.escapeHtml(id) + '</code>';
  const result = view?.semanticReference?.resolve(tables, id);
  if (!view || result?.kind !== 'one') return text + (result?.kind === 'ambiguous'
    ? ' <small>引用目标不唯一</small>' : ' <small>找不到引用目标</small>');
  const request = ctx.escapeHtml(JSON.stringify([view.generation, tables, id,referenceWitness(result)]));
  const name = typeof label==='string' ? label : label && result.label;
  const display = name && name!==id ? ctx.escapeHtml(name) : text;
  return `<button type="button" class="mini-action" data-author-semantic-reference="${request}" title="打开引用目标">${display}</button>`;
}
