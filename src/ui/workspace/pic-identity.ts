import { applyContentChange,planContentChange,type ContentChangePlan } from '../../data-services/authoring/content-change-plan';
import type { ContentQuery } from '../../data-services/authoring/content-query';
import { buildPicId,parsePicId } from '../../data-services/contracts/pic';
import { readWorkingProject,type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { reviewAuthorDeclarationChange,type WorkingDeclarationReview } from '../story-editor/working-declaration-dialog';
import { reviewWorkingIdentityChange,type IdentityPreview } from '../story-editor/working-identity-dialog';
import type { UIContext } from '../runtime/context';
import type { EntityRow } from './entity-document';
import type { EntityWorkbenchActions } from './entity-sources';

type Ready=Extract<ContentChangePlan,{status:'ready'}>;
type Target={path:string;copy:PackWorkingCopy;key:string};

/** Same confirmed author change and reference plan as Story; Pic owns no rename store. */
export function openPicIdentityDialog(ctx:UIContext,ctrl:EntityWorkbenchActions,row:EntityRow,copy:PackWorkingCopy,
  trigger:HTMLElement,canWrite:()=>boolean,accepted:(next:PackWorkingCopy)=>void):void{
  const runtime=ctrl.runtime,parts=parsePicId(row.key);
  if(!runtime?.openWorkingContentQuery||!parts||!row.path||!canWrite())return;
  const copies=runtime.workingCopies,openQuery=runtime.openWorkingContentQuery.bind(runtime);
  if(copies.get(row.record)!==copy||row.revision!==copy.revision)return;
  const opened:Target={path:row.path,copy,key:row.key};
  // The record remains active, but committing a rename intentionally ends its old declaration view.
  const active=ctrl.captureView(true);
  let panel:HTMLElement|undefined,query:ContentQuery|undefined,loading:Promise<ContentQuery>|undefined,closed=false;
  const prepareQuery=()=>loading??=openQuery([],undefined,row.record).then(result=>{
    if(result.kind!=='ready')throw new Error(result.reason);
    if(closed){result.query.close();throw new Error('改名窗口已关闭。');}
    return query=result.query;
  });
  const plan=(content:ContentQuery,key:string,name:string):ContentChangePlan=>{
    const declaration=content.declaration(row.record,{table:'pics',key});
    if(declaration.status!=='ok'||declaration.value.status!=='unique')return {status:'blocked',reasons:['找不到唯一可写的图片声明。']};
    return planContentChange(copies,content,{kind:'rename-pic',occurrence:declaration.value.rows[0].at,newKey:buildPicId(parts.mod,parts.type,name)});
  };
  const review:WorkingDeclarationReview<Target>=(...args)=>reviewAuthorDeclarationChange({
    modal:ctrl.files.modal,get dialog(){return panel;},set dialog(value){panel=value;},
    canWrite,current:target=>copies.get(row.record)===target.copy&&canWrite()?target:undefined,
  },...args);
  reviewWorkingIdentityChange<Ready,Target>({
    ctx,trigger,opened,reviewChange:review,getPanel:()=>panel,kind:'Pic',mod:parts.mod,name:parts.id,
    nameAttribute:'data-working-pic-id',planAttribute:'data-working-pic-plan',actionName:'confirm-working-pic-id',
    help:'保持图片类型和文件不变，只更改 ID 名称。已核对的同包引用将一起更新。',
    prepare:async({name}):Promise<IdentityPreview<Ready>>=>{
      const result=plan(await prepareQuery(),row.key,name);
      if(result.status==='blocked')return {state:'blocked',text:result.reasons.join('\n')};
      if(result.status==='noop')return {state:'noop',text:'输入新名称后，可核对引用影响。'};
      return {state:'ready',plan:result,text:row.key+' → '+buildPicId(parts.mod,parts.type,name)+'\n'
        +result.rewrites.map(rewrite=>rewrite.path+'#'+rewrite.pointer).join('\n')+'\n'+result.advisories.join('\n')};
    },
    commit:async(dialog,current,guard,previous,{name})=>{
      if(previous.intent.kind!=='rename-pic'||!query||query.scope.kind!=='working'||query.at(previous.target.at).status!=='ok')
        throw new Error('改名计划已变化，请重新核对。');
      const checked=await openQuery([],undefined,row.record);
      if(checked.kind!=='ready')throw new Error(checked.reason);
      const fresh=checked.query;
      try{
        if(!guard()||!dialog.isConnected||panel!==dialog||fresh.scope.kind!=='working'||fresh.scope.selectionId!==query.scope.selectionId)
          throw new Error('编辑包或版本已变化，请重新打开。');
        const result=plan(fresh,current.key,name);
        if(result.status!=='ready'||JSON.stringify(result.expected)!==JSON.stringify(previous.expected)
          ||JSON.stringify(result.rewrites)!==JSON.stringify(previous.rewrites))throw new Error('引用检查结果已变化，请重新打开窗口检查。');
        const next=applyContentChange(copies,result);
        accepted(next);
        try{await copies.flush(next);}catch(error){throw new Error('改名已进入工作副本，尚未确认保存：'+String(error));}
        await readWorkingProject(next);
        if(closed||!dialog.isConnected||panel!==dialog||!active()||copies.get(row.record)!==next)return;
        ctrl.files.modal.close();
        ctrl.files.refresh();
        if(!ctrl.files.openDeclaration(row.record,'pics',buildPicId(parts.mod,parts.type,name),row.path,true))
          ctrl.files.toast('图片 ID 已保存，可从图片目录打开新 ID。');
      }finally{fresh.close();}
    },
    onClosed:()=>{closed=true;query?.close();},
  });
}