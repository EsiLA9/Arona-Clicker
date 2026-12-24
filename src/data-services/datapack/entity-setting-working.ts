import { assertAuthorJsonRewrite, parseAuthorJsonForRewrite } from '../authoring/json-source';
import { serializeArchiveJson } from '../archive/archive-writer';
import { isAuthorControl } from './author-organization';
import { configPaths, validateEntityFile } from './entity-file-layout';
import { editableWorkingFile, workingFileText, workingJsonRewriteText } from './working-source';
import { type PackWorkingCopies } from './working-copy';
import { type PackWorkingCopy } from './working-copy-contract';

export type Setting = keyof typeof configPaths;
export function readSetting(copy:PackWorkingCopy,key:Setting) {
  const found = copy.baseline.flatMap(file => {
    if (!editableWorkingFile(file.path) || isAuthorControl(file.path)
      || copy.entityFileMod && file.path !== configPaths[key]) return [];
    const doc = JSON.parse(workingFileText(copy,file));
    return doc && Object.prototype.hasOwnProperty.call(doc,key) ? [{path:file.path,doc,value:doc[key]}] : [];
  });
  if (found.length > 1) throw new Error('配置存在多个来源。');
  return found[0] ?? {path:configPaths[key],doc:{},value:undefined};
}

export function writeSetting(copies:Pick<PackWorkingCopies, 'get' | 'writeFrom'>,id:string,key:Setting,path:string,original:unknown,text:string) {
  const copy = copies.get(id);
  if (!copy) throw new Error('工作副本不可用。');
  const current = readSetting(copy,key);
  if (current.path !== path || JSON.stringify(current.value) !== JSON.stringify(original)) throw new Error('配置已经变化，请重新核对。');
  const file = copy.baseline.find(row => row.path === path);
  if (file) assertAuthorJsonRewrite(workingJsonRewriteText(copy, file), path);
  const value = parseAuthorJsonForRewrite(text, path);
  if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error('配置必须为对象。');
  const doc = {...current.doc,[key]:value};
  if (copy.entityFileMod) validateEntityFile(path,doc,copy.entityFileMod);
  if (original === undefined && (!copy.entityFileMod || copy.baseline.some(f=>f.path===path))) throw new Error('无法安全创建，请从源文件添加配置。');
  return copies.writeFrom(copy,[{path,text:serializeArchiveJson(doc),...(original===undefined?{create:true as const}:{})}]);
}
