import type { PackWorkingCopy } from './working-copy-contract';
import { changeWorkingDefinitions,validateWorkingDefinitionCreation,type WorkingDefinition } from './working-definitions';
import { entityFilePath } from './entity-file-layout';
import { validatePlayPresentation } from '../validation/play-view';
import type { PlayPresentation } from '../contracts/play-view';
type Copies=Parameters<typeof changeWorkingDefinitions>[0];
type Resource='views'|'themes'|'colorGroups';
const types:Record<Resource,string>={views:'view',themes:'theme',colorGroups:'colorgroup'};
/** Both resource and owner field are one exact-copy edit. No orphan on conflict. */
export function createAndAttachPlayResource(copies:Copies,copy:PackWorkingCopy,owner:{table:'areas'|'inits';id:string;path:string;pointer?:string;original:PlayPresentation|undefined},
 table:Resource,suffix:string,fields:Record<string,unknown>,next:(id:string)=>PlayPresentation):PackWorkingCopy{
 if(!copy.entityFileMod||!/^[-a-z0-9_]+$/.test(suffix))throw Error('需要当前可写且有明确所属包的实体文件和有效 ID 后缀。');
 const id=copy.entityFileMod+':'+types[table]+':'+suffix;
 const row:WorkingDefinition={...fields,id};
 validateWorkingDefinitionCreation(copy,table,row);
 const presentation=next(id);validatePlayPresentation(presentation,owner.id);
 if(table==='views')validatePlayPresentation(row,id,true);
 return changeWorkingDefinitions(copies,copy.recordId,copy.revision,[
  {kind:'add',table,path:entityFilePath(table,id,copy.entityFileMod),id,value:row},
  {kind:'field',table:owner.table,path:owner.path,pointer:owner.pointer,id:owner.id,field:'playPresentation',raw:JSON.stringify(presentation),expected:{original:JSON.stringify(owner.original)}}
 ],undefined,copy);
}
