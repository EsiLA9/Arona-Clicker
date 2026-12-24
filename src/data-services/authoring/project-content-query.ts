import { createAuthoringProjectIndex } from './authoring-project-index';
import { createContentQueryProjection, type ContentGap, type ContentQuery, type ContentQuerySource } from './content-query';
import type { ProjectRead } from '../datapack/project-contract';

export interface ProjectQueryInput {
  readonly recordId: string;
  readonly label: string;
  readonly project: ProjectRead;
}

async function browserDigest(bytes: Uint8Array): Promise<string> {
  const raw = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return Array.from(new Uint8Array(raw), byte => byte.toString(16).padStart(2,'0')).join('');
}

/** File/CLI inspectors get a bounded read-only scope, never writer or saved-adoption authority. */
export async function openProjectContentQuery(inputs: readonly ProjectQueryInput[], selection: 'declarations' | 'selected'): Promise<ContentQuery> {
  const gaps: ContentGap[] = selection === 'selected' ? inputs.filter(input=>input.project.manifest?.formatVersion!==2)
    .map(input=>({code:'source-incomplete',source:input.recordId,path:'datapack.json',message:'没有现行 v2 清单；只可定位，不确认有效绑定。'})) : [];
  const index = createAuthoringProjectIndex(inputs.map(input=>({...input,revision:0})), selection === 'selected' && !gaps.length ? 'link' : 'search',
    { includeShadowedMentions:true });
  const sources: ContentQuerySource[] = await Promise.all(inputs.map(async input => ({
    packageRef:input.project.packageRef, recordId:input.recordId,label:input.label,
    files:await Promise.all(input.project.files.flatMap(file => file.role === 'definition' && file.bytes
      ? [browserDigest(file.bytes).then(fileRevision=>({path:file.path,fileRevision}))] : [])),
    writable:false,
  })));
  const reportId = 'inspection:' + crypto.randomUUID();
  return createContentQueryProjection(reportId,index,sources,gaps).open({kind:'working',reportId,selectionId:selection,workVector:[]},()=>true);
}
