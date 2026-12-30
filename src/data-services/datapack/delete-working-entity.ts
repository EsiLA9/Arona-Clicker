import type { AuthoringProjectIndex } from '../authoring/authoring-project-index';
import type { PackWorkingCopy, PackWorkingCopies } from './working-copy';
import { cachedWorkingProject } from './working-copy';
import type { changeWorkingDefinitions, WorkingDefinitionChange } from './working-definitions';

type Copies = Pick<PackWorkingCopies, 'get' | 'write' | 'writeFrom'>;
type LoadedSource = { readonly packRecordId: string; readonly editingMode: 'normal' | 'editing'; readonly contentDigest?: string };
type Scope = { readonly revision?: number; readonly sources: readonly (LoadedSource & {readonly copy?: PackWorkingCopy})[] };
type Address = Pick<WorkingDefinitionChange, 'path' | 'table' | 'id' | 'pointer'>;
const incomplete = '当前已加载范围的作者引用索引未完整就绪，暂不允许删除。';

/** Capture immutable owners at confirmation, without reading unselected library records. */
export function captureEntityDeletionScope(copies: Pick<Copies,'get'>, sources: readonly LoadedSource[], revision?:number): Scope {
  return { revision, sources: sources.map(source=>({...source,copy:source.editingMode==='editing'?copies.get(source.packRecordId):undefined})) };
}
function sameScope(a: Scope, b: Scope) {
  return a.revision === b.revision && a.sources.length === b.sources.length &&
    a.sources.every((source,i)=> {
      const current=b.sources[i];
      return source.packRecordId===current.packRecordId && source.editingMode===current.editingMode
        && source.contentDigest===current.contentDigest && source.copy===current.copy;
    });
}

/** Shared completeness fence for entity and qualified map-node reference checks. */
export function assertLoadedReferenceIndex(captured:Scope,currentScope:()=>Scope,currentIndex:()=>AuthoringProjectIndex|undefined):AuthoringProjectIndex {
  if(!sameScope(captured,currentScope()))throw new Error('已加载来源或工作修订已变化，请重新确认删除。');
  const index=currentIndex();
  if(!index || !captured.sources.length || index.coverage.projects.length!==captured.sources.length
    || index.coverage.missingDependencies.length || index.coverage.unindexedTables.length
    || index.coverage.projects.some(source=>source.status!=='complete'))throw new Error(incomplete);
  for(const source of captured.sources) {
    if(source.editingMode==='editing'){
      const sourceCopy=source.copy, snapshot=sourceCopy&&cachedWorkingProject(sourceCopy);
      if(!sourceCopy||!snapshot||!index.coversSource(source.packRecordId,sourceCopy.revision,snapshot))throw new Error(incomplete);
    } else if(!index.coversSource(source.packRecordId,0))throw new Error(incomplete);
  }
  if(!sameScope(captured,currentScope()))throw new Error('已加载来源或工作修订已变化，请重新确认删除。');
  return index;
}

/** All user entity deletions require exact loaded-range evidence. Low-level
 * file edits and atomic identity moves are not this command. */
export function deleteWorkingEntity(copies:Copies, edit:typeof changeWorkingDefinitions, copy:PackWorkingCopy,
  target:Address, captured:Scope, currentScope:()=>Scope, currentIndex:()=>AuthoringProjectIndex|undefined):PackWorkingCopy {
  if(!sameScope(captured,currentScope()) || copies.get(copy.recordId)!==copy) throw new Error('已加载来源或工作修订已变化，请重新确认删除。');
  const index=assertLoadedReferenceIndex(captured,currentScope,currentIndex);
  const project=cachedWorkingProject(copy);
  const selected=index?.resolve({recordId:copy.recordId,table:target.table,key:target.id});
  if(!project || !captured.sources.some(source=>source.packRecordId===copy.recordId && source.copy===copy)
    || !index.coversSource(copy.recordId,copy.revision,project)
    || selected?.kind!=='unique' || selected.row.revision!==copy.revision
    || selected.row.declaration.record.source.path!==target.path
    || selected.row.declaration.record.source.documentPointer!==target.pointer) throw new Error(incomplete);
  const references=index.references(selected.row.declaration,'in').incoming;
  if(references.length)throw new Error(`已加载范围内仍被引用：${references[0].source.source.path}`);
  if(!sameScope(captured,currentScope()) || copies.get(copy.recordId)!==copy)throw new Error('已加载来源或工作修订已变化，请重新确认删除。');
  return edit(copies,copy.recordId,copy.revision,[{...target,kind:'remove'}],undefined,copy);
}
