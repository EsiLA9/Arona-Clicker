import type {UIContext} from '../runtime/context';
import type {EntityDraft,EntityRow} from './entity-document';
import type {EntityWorkbenchActions} from './entity-sources';
import type {AuthorFileView} from './author-view-contracts';
import type {WorkspaceColumnSpec} from './workspace-frame-contracts';
import type {SpotFunctionSelection} from '../runtime-editor/working-spot-functions';
import {neoIdentityOverview,neoDocumentSource} from '../components/shared/neo-document-identity';
import {neoValue} from '../components/shared/neo-controls';
import {renderEditorEntityIcon} from '../components/shared/editor-entity-icon';
import {enhancementAppearance,enhancementFunctions,enhancementProperties} from './neo-enhancement-page';
import {renderUnifiedAffectorEditor} from './unified-affector-editor';
import {renderNeoAuthorRelations} from './neo-author-relations';
import {neoDocumentColumns} from './neo-document-columns';

export type EnhancementDocumentPage='basic'|'behavior'|'appearance';
export function enhancementDocumentMain(ctx:UIContext,row:EntityRow,draft:EntityDraft,editable:boolean,view:AuthorFileView|undefined,
  page:EnhancementDocumentPage,selection:SpotFunctionSelection|undefined,ctrl:EntityWorkbenchActions){
  if(page==='basic')return neoIdentityOverview(ctx,{title:String(row.value.name??row.key),id:row.key,art:renderEditorEntityIcon('enhancement')})
    +'<section class="neo-document-section"><h3>基本信息</h3>'+enhancementProperties(ctx,row,draft,editable,view,undefined,ctrl)+'</section>';
  if(page==='appearance')return enhancementAppearance(ctx,row,editable,view,ctrl,()=>undefined).html;
  if(selection)return enhancementProperties(ctx,row,draft,editable,view,selection,ctrl);
  return renderUnifiedAffectorEditor(ctx,row.table,row.value,editable,view?.historical?undefined:draft.inputs)+enhancementFunctions(ctx,row,editable);
}
export function enhancementDocumentInfo(ctx:UIContext,row:EntityRow,view?:AuthorFileView){
  return '<h3>基本身份</h3><div class="neo-fields">'+neoValue(ctx,'name','名称',String(row.value.name??row.key),'reference')+
    neoValue(ctx,'kind','类型','强化','reference')+neoValue(ctx,'id','ID',row.key,'fixed')+neoValue(ctx,'mod','所属 Mod ID',row.key.split(':')[0],'fixed')+
    neoDocumentSource(ctx,{source:row.source,version:view?.declaration?.mode==='baseline'?'上一大版本':view?.declaration?.mode==='lastRunnable'?'上次可运行':row.path?'工作文件':'当前版本',path:row.path})+'</div>'+renderNeoAuthorRelations(ctx,view);
}
/** Only composition: the existing Enhancement authoring binding and save owner remain on the center column. */
export function enhancementDocumentColumns(ctx:UIContext,columns:WorkspaceColumnSpec[],page:EnhancementDocumentPage,select:(page:EnhancementDocumentPage)=>void){
  const center=columns.find(c=>c.slot==='center')!,right=columns.find(c=>c.slot==='right')!;
  return neoDocumentColumns(ctx,{key:'neo-enhancement',tabs:{group:'enhancement-document',label:'强化内容',items:[{id:'basic',label:'基本信息'},{id:'behavior',label:'效果与功能'},{id:'appearance',label:'主题与表现'}],active:page,select},
    center:{column:center,body:center.content??'',label:'强化编辑',viewportClass:'neo-enhancement-document',bind:center.bind},
    right:{column:right,body:right.content??'',label:'强化身份与关系',viewportClass:'neo-enhancement-info'}});
}
