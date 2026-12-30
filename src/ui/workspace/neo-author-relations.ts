import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { AuthorDeclarationView, AuthorFileView, AuthorRelationOpen, AuthorRelationRow, AuthorRelationsView } from './author-view-contracts';
import type { ViewFormatting } from '../presentation/view-format';
import { neoRelationCard, neoRelationRow } from '../components/shared/neo-relation-card';

const scope = '仅检查当前已索引的作者副本；未加载、未索引的包或被替代的声明不在覆盖范围内。';
const empty = (status: AuthorRelationsView['status'], coverage: string): AuthorRelationsView =>
  ({ status, coverage, incoming: [], outgoing: [] });

/** Never use current declarations to reconstruct another version's reverse links. */
export function readAuthorRelations(index: AuthoringProjectIndex | undefined, declaration: AuthorDeclarationView | undefined,
  owner: string | undefined, historical = false): AuthorRelationsView {
  if (historical || declaration && declaration.mode !== 'current')
    return empty('historical', '该历史来源没有完整的同版本关系索引；不能判断谁引用它。');
  if (!owner || !declaration)
    return empty('unavailable', '此来源没有对应的作者关系索引，不能判断谁引用它。');
  if (!index || declaration.blocked || declaration.unavailable)
    return empty('unavailable', '作者关系索引尚未就绪。');
  const result = index.resolve({ recordId: owner, table: declaration.key.type, key: declaration.key.id });
  if (result.kind === 'ambiguous') return empty('ambiguous', '当前声明身份不唯一，无法准确展示关系。');
  if (result.kind !== 'unique' || declaration.source && (declaration.source.recordId !== owner
      || declaration.source.revision !== undefined && declaration.source.revision !== result.row.revision))
    return empty('unavailable', '当前作者版本尚未建立对应关系索引。');
  if (index.link && !index.link.effective.has(result.row.declaration))
    return empty('unavailable', '该声明未进入当前作者组合关系索引；不能判断谁引用它。');
  const relations = index.references(result.row.declaration);
  type Relation=(typeof relations.incoming)[number];
  // The search index deliberately includes every imported revision for audit.
  // A current author document instead resolves from its exact source and dependency set.
  // Do not use this narrowing to weaken the global author-file deletion/diagnostic index.
  const scoped=(reference:Relation,sourceOwner:string):Relation=>{
    if(index.link||reference.scope!=='global'||reference.confidence!=='declared'||!reference.targetKinds?.length)return reference;
    const tables=reference.targetKinds.map(kind=>kind==='resources'?'resourceDefinitions':kind);
    const resolved=index.resolveReference(sourceOwner,tables,reference.value);
    if(resolved.kind==='unique'){
      const target=reference.candidates.find(c=>c.declaration===resolved.row.declaration);
      // A missing occurrence/path is not proof and must not manufacture a jump.
      return target?{...reference,status:'resolved',candidates:[target]}:reference;
    }
    if(resolved.kind==='ambiguous'){
      const candidates=reference.candidates.filter(c=>resolved.rows.some(r=>r.declaration===c.declaration));
      return {...reference,status:'ambiguous',candidates};
    }
    return {...reference,status:reference.status==='unverified'?'unverified':'missing',candidates:[]};
  };
  const outgoing=relations.outgoing.map(reference=>scoped(reference,owner));
  const incoming=relations.incoming.flatMap(reference=>{
    const source=reference.sourceDeclaration&&index.address(reference.sourceDeclaration);
    if(!source)return [reference];
    const exact=scoped(reference,source.recordId);
    if(index.link||reference.scope!=='global'||reference.confidence!=='declared'||!reference.targetKinds?.length)return [exact];
    return exact.candidates.some(c=>c.declaration===result.row.declaration)?[exact]:[];
  });
  const row = (reference: Relation, direction: 'in' | 'out'): AuthorRelationRow => {
    // An ambiguous or unverified relation may still be listed, but cannot open an arbitrary candidate.
    const target = direction === 'in' ? reference.sourceDeclaration : reference.candidates.length === 1 ? reference.candidates[0].declaration : undefined;
    const point = direction === 'in' ? reference.source : reference.candidates[0]?.point;
    const addressed = target && index.address(target);
    const unique = addressed?.contentId && index.resolve({recordId: addressed.recordId, table: addressed.contentId.type, key: addressed.contentId.id});
    const peer = reference.status === 'resolved' && addressed?.contentId && unique && unique.kind === 'unique'
      && unique.row.declaration === target && point ? {
        content: addressed.contentId, owner: addressed.recordId, revision: addressed.revision,
        path: point.source.path, packageRef: point.packageRef, occurrenceId: point.occurrenceId, fieldPath: point.path,
      } : undefined;
    return { reference, peer, revision: result.row.revision, label: target?.name || (direction === 'in' ? reference.source.key : reference.value) || reference.source.source.path };
  };
  return { status: 'ready', coverage: scope,
    incoming: incoming.map(reference => row(reference,'in')),
    outgoing: outgoing.map(reference => row(reference,'out')) };
}

export function encodedTarget(generation: number, direction: 'in' | 'out', row: AuthorRelationRow): string | undefined {
  return row.peer && JSON.stringify([generation,'relation',direction,row.reference.source.packageRef,row.reference.source.occurrenceId,
    row.reference.source.path,row.reference.value,row.revision,row.peer]);
}

/** Re-read the index at click time. A new revision or changed occurrence invalidates the old control. */
export function resolveAuthorRelationOpen(index: AuthoringProjectIndex | undefined, declaration: AuthorDeclarationView | undefined,
  owner: string | undefined, historical: boolean, generation: number, encoded: string): AuthorRelationOpen | undefined {
  const view = readAuthorRelations(index,declaration,owner,historical);
  for(const [direction,rows] of [['in',view.incoming],['out',view.outgoing]] as const)
    for(const row of rows) if(encodedTarget(generation,direction,row)===encoded) return row.peer;
  return undefined;
}

const statuses = { resolved:'已解析', ambiguous:'目标不唯一', missing:'目标缺失', unverified:'覆盖不足，未验证' } as const;

export function renderNeoAuthorRelations(ctx: Pick<ViewFormatting,'escapeHtml'>, fileView?: AuthorFileView): string {
  const view = fileView?.relations?.() ?? empty('unavailable','作者关系索引尚未就绪。');
  const e = (value:string) => ctx.escapeHtml(value);
  const renderRows = (direction: 'in' | 'out', rows: readonly AuthorRelationRow[]) => rows.map(row=>{
    const relation=row.reference;
    const target=encodedTarget(fileView?.generation??-1,direction,row);
    const details=[relation.relation,relation.source.source.path,relation.source.path, statuses[relation.status]].filter(Boolean).join(' · ');
    const peerId=row.peer?.content.id??(direction==='in'?relation.source.key:relation.value);
    const content='<span>'+e(row.label)+'</span>'
      +(peerId&&peerId!==row.label?'<small>'+e(peerId)+'</small>':'');
    return neoRelationRow(neoRelationCard(ctx,target?'data-author-semantic-reference="'+e(target)+'" title="'+e('打开声明；若无法定位字段，原字段路径：'+(row.peer?.fieldPath??relation.source.path??''))+'"'
      :'disabled aria-disabled="true"', content,details,Boolean(target)));
  }).join('')||'<p class="story-editor-empty">当前已索引范围内没有这类关系。</p>';
  return '<section class="neo-relations" data-neo-author-relations><p class="editor-author-hint">'+e(view.coverage)+'</p>'
    +(view.status==='ready'?'<h3>引用了谁</h3>'+renderRows('out',view.outgoing)+'<h3>谁引用了我</h3>'+renderRows('in',view.incoming):'')+'</section>';
}
