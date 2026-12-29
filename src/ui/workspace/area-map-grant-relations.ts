import { collectDefinitionReferences } from '../../data-services/registry/runtime-content-reference-rules';
import { DATAPACK_LIST_FIELDS } from '../../data-services/datapack/fragment-parser';
import { entityRows, type EntityRow } from './entity-document';
import type { EntitySources } from './entity-sources';
import type { AuthorDeclarationView } from './author-view-contracts';

export interface AreaMapGrantRelation {
  readonly nodeId: string;
  readonly source: Pick<EntityRow, 'record'|'table'|'key'|'label'>;
  readonly path: string;
}

function fieldAt(value: unknown,path:string):unknown {
  for (const [,field,index] of path.matchAll(/\.([^.\[\]]+)|\[(\d+)\]/g)) {
    if (!value || typeof value !== 'object') return undefined;
    value = (value as Record<string, unknown>)[field??index];
  }
  return value;
}

/** Only schema-declared graph capabilities, never matching local IDs alone. */
export function areaMapGrantRelations(row:EntityRow,graphId:string,value:unknown=row.value):AreaMapGrantRelation[] {
  return collectDefinitionReferences({definitionKind:row.table,fullId:row.key},value,[])
    .filter(ref=>ref.confidence==='declared'&&ref.relation==='星图授权目的地'&&ref.value===graphId)
    .flatMap(ref=>{
      const path=ref.path.slice(0,-'.graphId'.length);
      const grant=fieldAt(value,path) as Record<string,unknown>|undefined;
      if (grant?.kind!=='graph'||grant.mode!=='enable'||grant.graphId!==graphId
        ||typeof grant.nodeId!=='string'||!grant.nodeId) return [];
      return [{nodeId:grant.nodeId,path,source:{record:row.record,table:row.table,key:row.key,label:row.label}}];
    });
}

/**
 * Current rows use the author index (or an immutable imported pack).
 * Historical discovery only probes known declarations of the selected record
 * in the same mode and candidate revision; missing history is not a current fallback.
 */
export async function readAreaMapGrantRelations(ctrl:EntitySources,row:EntityRow,declaration?:AuthorDeclarationView):Promise<AreaMapGrantRelation[]> {
  if (row.value.type!=='atlas') return [];
  const mode=declaration?.mode??'current';
  const rows=entityRows(ctrl,[...DATAPACK_LIST_FIELDS]);
  if (mode==='current') {
    const revision=declaration?.source?.revision??row.revision;
    return rows.filter(source=>source.record!==row.record||revision===undefined||source.revision===revision)
      .flatMap(source=>areaMapGrantRelations(source,row.key));
  }
  if (!declaration?.source) return [];
  const session=ctrl.runtime?.getAuthorContentSession?.();
  if (!session) return [];
  const candidates=rows.filter(source=>source.record===declaration.source!.recordId);
  const result=await Promise.all(candidates.map(async source=>{
    try {
      const read=await session.probe({...declaration.key,type:source.table,id:source.key},mode);
      if(read.kind!=='ready'||read.source.recordId!==declaration.source!.recordId
        ||read.source.recordEpoch!==declaration.source!.recordEpoch
        ||read.source.revision!==declaration.source!.revision
        ||read.source.preparedAt!==declaration.source!.preparedAt) return [];
      const value=read.value as Record<string,unknown>|null;
      const label=String(value?.displayName??value?.name??value?.title??value?.label??source.key);
      return areaMapGrantRelations({...source,label},row.key,read.value);
    } catch { return []; }
  }));
  return result.flat();
}
