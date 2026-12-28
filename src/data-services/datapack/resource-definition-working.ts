import { assertAuthorJsonRewrite } from '../authoring/json-source';
import {serializeArchiveJson} from '../archive/archive-writer';
import {entityFilePath,validateEntityFile} from './entity-file-layout';
import { workingDeclaredFiles, workingFileText, workingJsonRewriteText, workingScope } from './working-source';
import { type PackWorkingCopies } from './working-copy';
import { type PackWorkingCopy } from './working-copy-contract';

export function workingResourceDefinitions(copy: PackWorkingCopy, key: string) {
  return workingDeclaredFiles(copy).flatMap(file => {
    const document = JSON.parse(workingFileText(copy,file).replace(/^\uFEFF/,''));
    const rows: unknown[] = Array.isArray(document?.resourceDefinitions) ? document.resourceDefinitions : [];
    return rows.flatMap((row,i) => row && typeof row === 'object' && 'resourceId' in row && row.resourceId === key
      ? [{path:file.path,file,document,i,row:row as Record<string,unknown>}] : []);
  });
}

export function writeResourceDefinition(copies:Pick<PackWorkingCopies, 'writeFrom'>, copy:PackWorkingCopy, value:Record<string,unknown>,
  previous?:{path:string; value:Record<string,unknown>}) {
  const key = value.resourceId;
  if (typeof key !== 'string' || !key || 'id' in value) throw new Error('请使用资源 ID。');
  const matches = workingResourceDefinitions(copy,key);
  if (previous) {
    const current = matches[0];
    if (matches.length !== 1 || current.path !== previous.path || JSON.stringify(current.row) !== JSON.stringify(previous.value)) {
      throw new Error('资源定义已变化或重复。');
    }
    assertAuthorJsonRewrite(workingJsonRewriteText(copy, current.file), current.path);
    current.document.resourceDefinitions[current.i] = value;
    if (copy.entityFileMod && !workingScope(copy)) validateEntityFile(current.path,current.document,copy.entityFileMod);
    return copies.writeFrom(copy,[{path:current.path,text:serializeArchiveJson(current.document)}], undefined, undefined,
      {coveredPaths:[current.path],effects:[]});
  }
  if (!copy.entityFileMod || matches.length) throw new Error('资源定义重复或无法确定所属包。');
  const path = entityFilePath('resourceDefinitions',key,copy.entityFileMod);
  const document = {resourceDefinitions:[value]};
  validateEntityFile(path,document,copy.entityFileMod);
  return copies.writeFrom(copy,[{path,create:true,text:serializeArchiveJson(document)}], undefined, undefined,
    {coveredPaths:[path],effects:[{kind:'break',address:{path,table:'resourceDefinitions',key}}]});
}
