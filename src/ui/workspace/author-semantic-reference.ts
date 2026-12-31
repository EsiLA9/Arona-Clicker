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

 /** The same scoped resolver supplies choices and links. A same-ID declaration
 * in another version is not a second choice and an ambiguous reference is not pickable. */
export function authorReferenceCandidates(index:AuthoringProjectIndex|undefined,owner:string,tables:readonly string[]){
  if(!index||!owner)return [];
  const ids=new Set(tables.flatMap(table=>index.candidates(table)).map(row=>row.declaration.key).filter((id):id is string=>!!id));
  return [...ids].flatMap(id=>{
    const result=index.resolveReference(owner,tables,id);
    if(result.kind!=='unique'||!result.row.contentId)return [];
    const {row}=result,decl=row.declaration;
    return [{value:id,label:decl.name||id,source:row.recordId,path:decl.record.source.path,occurrence:decl.record.occurrenceId,revision:row.revision}];
  });
}

function referenceWitness(result:Extract<AuthorSemanticReferenceResolution,{kind:'one'}>){
  return [result.owner,result.content.mod,result.content.type,result.content.id,
    result.revision??null,result.path??null,result.occurrence??null];
}

export function hasHistoricalAuthorReference(view:AuthorFileView|undefined):boolean {
  return !!view && (!!view.historical || !!view.declaration && view.declaration.mode!=='current');
}

export function authorDocumentReadContext(ctx: import('../runtime/context').UIContext, view: AuthorFileView | undefined): import('../runtime/context').UIContext {
  // Current read-only dependencies are still current. History has no full
  // version-matched index yet; do not use either current author or game facts.
  return hasHistoricalAuthorReference(view) ? {...ctx, historicalAuthorFile:view, authoringProjectIndex:undefined, nameOf:(_kind,id)=>id} : ctx;
}

/** An existing control must not silently open a different declaration after
 * the author combination or a dependency's revision has changed. */
export function resolveSemanticReferenceOpen(view:AuthorFileView,target:unknown){
  if(hasHistoricalAuthorReference(view)||view.declaration?.blocked||view.declaration?.unavailable)return;
  if(!Array.isArray(target)||target.length!==4||target[0]!==view.generation||!Array.isArray(target[1])
    ||target[1].some(table=>typeof table!=='string')||typeof target[2]!=='string')return;
  const result=view.semanticReference?.resolve(target[1],target[2]);
  if(result?.kind==='one'&&JSON.stringify(referenceWitness(result))===JSON.stringify(target[3]))return result;
}

export function renderAuthorSemanticReference(ctx: Pick<ViewFormatting, 'escapeHtml'>, view: AuthorFileView | undefined,
  tables: readonly string[], id: string, label:boolean|string = false): string {
  if (!id) return '';
  const text = '<code>' + ctx.escapeHtml(id) + '</code>';
  if(hasHistoricalAuthorReference(view))return text + ' <small>历史引用：未建立同版索引</small>';
  const result = view?.semanticReference?.resolve(tables, id);
  if (!view || result?.kind !== 'one') return text + (result?.kind === 'ambiguous'
    ? ' <small>引用目标不唯一</small>' : ' <small>找不到引用目标</small>');
  const request = ctx.escapeHtml(JSON.stringify([view.generation, tables, id,referenceWitness(result)]));
  const name = typeof label==='string' ? label : label && result.label;
  const display = name && name!==id ? ctx.escapeHtml(name) : text;
  return `<button type="button" class="mini-action" data-author-semantic-reference="${request}" title="打开引用目标">${display}</button>`;
}
