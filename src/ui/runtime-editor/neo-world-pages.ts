import type {UIContext} from '../runtime/context';
import type {AuthorFileView} from '../workspace/author-file-versions';
import type {WorldBrowseInstance} from './world-browser-provider';
import {neoLine,neoValue,neoSelectControl,neoTextControl,neoAction} from '../components/shared/neo-controls';
import {neoIdentityOverview,neoDocumentSource} from '../components/shared/neo-document-identity';
import {renderEditorEntityIcon} from '../components/shared/editor-entity-icon';
import {renderNavi,type NaviProvider,type NaviItem} from '../components/shared/navi';
import {renderAuthorSemanticReference} from '../workspace/author-semantic-reference';
import {renderNeoAuthorRelations} from '../workspace/neo-author-relations';
import {neoWorldAmountRows} from '../workspace/neo-world-service-rows';
import {renderNeoWorldDefaults} from './neo-world-defaults';
import {neoAreaReferenceChoices,renderNeoAreaTopology} from './neo-world-area';
import {neoSpotAreaChoices} from './neo-world-spot';
import {renderWorkingRevealList} from './working-world-reveal';
import {renderAreaInformation} from './working-area';
import {renderWorkingSpotFunctions,renderWorkingSpotFunctionDetail,renderWorkingSpotPools} from './working-spot-functions';
import {renderWorkingSpotPayments} from './working-spot-payments';
import {renderConditionField} from '../components/shared/conditions/dialog';
import {renderTagList} from './collections';
import {worldFieldValue,worldTagInputs,worldWorkingLists,type WorldFields} from './world-edit-model';
import {renderWorldRules} from './neo-world-rules';
export type WorldPage='basic'|'start'|'defaults'|'triggers'|'navigation'|'enter'|'purchase'|'functions'|'reveal';
const pages={
 inits:[{id:'basic',label:'基本信息'},{id:'start',label:'开局设置'},{id:'defaults',label:'默认区域'},{id:'triggers',label:'触发与揭示'}],
 areas:[{id:'basic',label:'基本信息'},{id:'defaults',label:'默认地点'},{id:'navigation',label:'导航与相邻'},{id:'enter',label:'进入与揭示'}],
 spots:[{id:'basic',label:'基本信息'},{id:'purchase',label:'购买与升级'},{id:'functions',label:'功能'},{id:'reveal',label:'揭示与条件'}],
} as const;
export const worldNeoPages=(table:WorldFields['table']):readonly {id:WorldPage;label:string}[]=>pages[table];
export function worldPage(session:WorldBrowseInstance,table:WorldFields['table']):WorldPage {
 const page=session.state.neoPage;return page&&pages[table].some(x=>x.id===page)?page:'basic';
}
export function selectWorldPage(session:WorldBrowseInstance,page:WorldPage){session.state.neoPage=page;}
const kindName={inits:'世界线',areas:'区域',spots:'地点'} as const;
export function referenceChoices(ctx:UIContext,w:WorldFields,view:AuthorFileView|undefined,field:string,tables:readonly string[]){
 const index=ctx.authoringProjectIndex,owner=w.copy?.recordId;if(!index||!owner)return [];
 if(w.table==='areas'&&(field==='initId'||field==='navigationMapId'))return neoAreaReferenceChoices(index,owner,w.value,field).map(x=>({id:x.value,label:x.label,disabled:x.disabled}));
 if(w.table==='spots'&&field==='areaId')return neoSpotAreaChoices(index,owner,w.value).map(x=>({id:x.value,label:x.label,disabled:x.disabled}));
 const ids=new Set(tables.flatMap(t=>index.candidates(t).map(row=>row.declaration.key)).filter((id):id is string=>!!id));
 return [...ids].flatMap(id=>{const r=view?.semanticReference?.resolve(tables,id);return r?.kind==='one'?[{id,label:r.label||id,disabled:false}]:[]});
}
const fieldRef:Record<string,readonly string[]>={themeId:['themes'],coverPicId:['pics'],iconPicId:['pics'],colorGroupId:['colorGroups'],initId:['inits'],areaId:['areas'],navigationMapId:['areaMaps'],startStoryId:['stories','activeStories']};
const naviKind:Record<string,string>={themeId:'theme',coverPicId:'image',iconPicId:'image',colorGroupId:'colorGroup',initId:'init',areaId:'area',navigationMapId:'areaMap',startStoryId:'story'};
export const worldNeoReferenceTables=(field:string)=>fieldRef[field];
const required=new Set(['initId','areaId']);
export function worldNeoReferenceRows(ctx:UIContext,w:WorldFields,view:AuthorFileView|undefined,field:string){
 const tables=fieldRef[field];return tables?referenceChoices(ctx,w,view,field,tables):[];
}
function section(title:string,body:string){return '<section class="neo-document-section"><h3>'+title+'</h3><div class="neo-fields">'+body+'</div></section>';}
export function renderNeoWorldPage(ctx:UIContext,w:WorldFields,page:WorldPage,view:AuthorFileView|undefined,readOnly:boolean,selected?:{index:number;id:string},navi?:NaviProvider<NaviItem>,visual?:{art?:string;theme?:string;presentation?:string;play?:string}){
 const e=ctx.escapeHtml,v=w.value,table=w.table,reason='当前来源只读。';
 const raw=(key:string)=>w.hasPending(key)?.raw??String(v[key]??'');
 const attrs=(key:string)=>'data-ias-working-field="'+e(key)+'" data-editor-key="ias:'+e(key)+'"'+(readOnly?' disabled':'');
 const error=(key:string)=>w.hasPending(key)?'<small role="status">待修正原文已保留。</small>':'';
 const text=(key:string,label:string,multiline=false)=>neoLine(ctx,key,label,readOnly?'locked':'edit',neoTextControl(ctx,attrs(key),raw(key),{multiline})+error(key),readOnly?reason:undefined);
 const bool=(key:string,label:string)=>neoLine(ctx,key,label,readOnly?'locked':'edit',neoSelectControl(ctx,attrs(key),raw(key),[{id:'',label:'默认'},{id:'true',label:'是'},{id:'false',label:'否'}]),readOnly?reason:undefined);
 const reference=(key:string,label:string)=>{
  const value=raw(key),tables=fieldRef[key];
  const jump=value?renderAuthorSemanticReference(ctx,view,tables,value,true):'';
  if(readOnly)return neoLine(ctx,key,label,'locked',value?'<span>'+e(value)+'</span>'+jump:'未设置',reason,true);
  if(navi&&w.copy)return renderNavi(navi,{key,kind:naviKind[key]??key,label,values:value?[value]:[],scope:w.copy.recordId,owner:String(v.id),required:required.has(key),preview:true,recent:false})+error(key);
  return neoLine(ctx,key,label,'locked',e(value||'未设置'),'作者引用服务尚未就绪。');
 };
 const tags=worldTagInputs(w);
 const tagsMarkup=readOnly?neoValue(ctx,'tags','标签',tags?.join('、')??'待修正','locked'):tags?renderTagList(ctx,tags):'<p role="status">标签原文待修正。</p>';
 const hist=readOnly?(tables:readonly string[],id:string)=>renderAuthorSemanticReference(ctx,view,tables,id):undefined;
 const nav=!readOnly?(tables:readonly string[],id:string)=>renderAuthorSemanticReference(ctx,view,tables,id,true):undefined;
 const scope=w.copy?{index:ctx.authoringProjectIndex,owner:w.copy.recordId}:undefined;
 const retained=(key:string,label:string)=>v[key]===undefined?'':neoValue(ctx,key,label,Array.isArray(v[key])?`${(v[key] as unknown[]).length} 项 · 保留原声明`:'已有声明 · 保留原内容','reference','','此复合数据暂未接入专用编辑器，当前仅提示其存在。');
 switch(page){
 case 'basic':
  return neoIdentityOverview(ctx,{title:String(v.name??v.id??''),id:String(v.id??''),art:visual?.art??renderEditorEntityIcon(table==='inits'?'init':table==='areas'?'area':'spot')})+'<p class="editor-author-hint">'+kindName[table]+'</p>'
   +section('基本信息',text('name','名称')+text('description','说明',true)+reference('themeId','主题')+
   (table==='inits'?'<div class="neo-world-grid">'+text('worldTilt','世界倾斜值')+text('worldTiltAlias','倾斜值别名')+'</div>':
    table==='areas'?reference('coverPicId','封面图片')+reference('initId','所属世界线'):
   reference('iconPicId','图标图片')+reference('colorGroupId','默认色组')+reference('areaId','所属区域')+bool('global','跨世界线共享'))+tagsMarkup+retained('extra','附加数据'))+(visual?.theme??retained('theme','内联主题'))+(visual?.presentation??retained('presentation','表现声明'))+(visual?.play??'');
 case 'start':return section('开局剧情',reference('startStoryId','起始剧情'))+section('开启费用',worldWorkingLists(w).filter(x=>x.kind==='resource-amount').map(x=>neoWorldAmountRows(ctx,x.value,'resource-amount',x.label,readOnly?undefined:{label:'编辑',attrs:'data-working-list="'+e(JSON.stringify(x.path))+'"'})).join(''));
 case 'defaults':return renderNeoWorldDefaults(ctx,w,view,readOnly,false);
 case 'triggers':return section('揭示规则',renderWorkingRevealList(ctx,worldFieldValue(w,'revealTriggers'),!!w.hasPending('revealTriggers'),'world.reveal',readOnly))+renderWorldRules(ctx,w,'enterEffects',readOnly)+renderWorldRules(ctx,w,'triggers',readOnly);
 case 'navigation':return section('导航',reference('navigationMapId','导航图')+bool('quickPassage','允许快速路线通过'))+renderNeoAreaTopology(ctx,w,view,readOnly);
 case 'enter':return section('进入条件',renderConditionField(ctx,'enterCondition','进入条件',v.enterCondition,{purpose:'area.enter',optional:true,readOnly,pending:!!w.hasPending('enterCondition')}))+section('信息揭示',renderAreaInformation(ctx,worldFieldValue(w,'reveal'),worldFieldValue(w,'onVisitReveal'),!!w.hasPending('reveal'),readOnly))+renderWorldRules(ctx,w,'enterEffects',readOnly);
 case 'purchase':return section('升级设置',text('maxLevel','等级上限'))+renderWorkingSpotPayments(ctx,worldFieldValue(w,'purchaseOptions'),worldFieldValue(w,'levelUpgrades'),worldFieldValue(w,'maxLevel'),!!(w.hasPending('purchaseOptions')||w.hasPending('levelUpgrades')),readOnly,true);
 case 'functions':return selected?renderWorkingSpotFunctionDetail(ctx,worldFieldValue(w,'functionalities'),selected,!!w.hasPending('functionalities'),hist,nav,scope):
  renderWorkingSpotFunctions(ctx,worldFieldValue(w,'functionalities'),worldFieldValue(w,'gachaPools'),!!w.hasPending('functionalities'),hist,nav,true,scope)+renderWorkingSpotPools(ctx,worldFieldValue(w,'gachaPools'),hist,nav,scope);
 case 'reveal':return section('条件说明',text('conditionText','条件提示',true))+section('信息揭示',renderWorkingRevealList(ctx,worldFieldValue(w,'revealTriggers'),!!w.hasPending('revealTriggers'),'spot.reveal',readOnly));
 }
}
export function renderNeoWorldInfo(ctx:UIContext,w:WorldFields,view:AuthorFileView|undefined,source:string,version:string){
 const v=w.value,id=String(v.id??'');
 return '<h3>基本身份</h3><div class="neo-fields">'+neoValue(ctx,'name','名称',String(v.name??id),'reference')+
 neoValue(ctx,'kind','类型',kindName[w.table],'reference')+neoValue(ctx,'id','ID',id,'reference')+neoValue(ctx,'mod','所属 Mod ID',id.split(':')[0],'fixed')+
 neoDocumentSource(ctx,{source,version,path:w.path})+'</div>'+renderNeoAuthorRelations(ctx,view);
}
