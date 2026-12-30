import type { UIContext } from '../runtime/context';
import { neoAction,neoLine,neoSelectControl,neoTextControl,neoValue } from '../components/shared/neo-controls';
import { renderConditionField,openConditionDialog,openReadonlyCondition } from '../components/shared/conditions/dialog';
import { renderNavi,bindNavi,type NaviProvider,type NaviItem } from '../components/shared/navi';
import { neoDocumentColumns } from './neo-document-columns';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import { renderNeoAuthorRelations } from './neo-author-relations';
import type { EntityRow,EntityDraft } from './entity-document';
import type { EntityWorkbenchActions } from './entity-sources';
import type { AuthorFileView } from './author-view-contracts';
import { entityRoute } from './entity-routes';
import { bindUnifiedAffectorEditor,renderUnifiedAffectorEditor } from './unified-affector-editor';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import { changeWorkingMember,changeWorkingResourceMember,type MemberValidationContext } from '../../data-services/datapack/working-members';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { describeValueExpression } from '../../engine/effect/affector-text';
import type { ValueExpression } from '../../engine/types/expression';
import type { StoryDirectoryDef } from '../../data-services/contracts/story-directory';
import type { ConditionPurpose } from '../components/shared/conditions/policy';

type Field={key:string;label:string;kind:'text'|'long'|'number'|'boolean'|'choice'|'reference';optional?:boolean;options?:readonly [string,string][];table?:DatapackListField};
const field=(key:string,label:string,kind:Field['kind']='text',optional=false):Field=>({key,label,kind,optional});
const reference=(key:string,label:string,table:DatapackListField,optional=false):Field=>({...field(key,label,'reference',optional),table});
const choices=(key:string,label:string,options:readonly [string,string][]):Field=>({...field(key,label,'choice'),options});
const basic=[field('name','名称'),field('description','说明','long',true)];
const specs:Partial<Record<DatapackListField,readonly Field[]>>={
  items:[field('name','名称'),field('description','说明','long'),choices('type','种类',[['consumable','消耗品'],['material','材料'],['key','关键物品']]),choices('rarity','稀有度',[['common','普通'],['rare','稀有'],['epic','史诗'],['legendary','传说']]),field('maxStack','最大堆叠','number'),reference('iconPicId','图标','pics',true),field('icon','备用图标','text',true)],
  tags:[...basic,reference('parent','上级标签','tags',true)],
  npcs:[field('name','名称'),reference('avatar','头像','pics',true)],
  characters:[field('name','名称'),field('description','说明','long'),field('displayName','展示名'),field('school','学校'),field('rarity','稀有度')],
  characterVariants:[field('name','名称'),field('description','说明','long'),field('displayName','展示名'),field('school','学校'),field('rarity','稀有度'),reference('proto','角色原型','characters'),reference('avatar','头像','pics',true),reference('curve','培养曲线','cultivateCurves',true),reference('colorGroupId','色组','colorGroups',true),reference('themeId','主题','themes',true),field('isDefault','默认变体','boolean',true)],
  achievements:[field('title','标题'),field('clue','线索','long'),field('rewardDescription','奖励说明','long'),reference('listenerId','监听','milestoneListeners')],
  milestones:[],
  funcletDefs:[field('description','说明','long')],
  gears:[...basic,choices('slot','槽位',[['attack','攻击'],['defense','防御'],['special','特殊']]),reference('iconPicId','图标','pics',true)],
  favoriteItems:[...basic,reference('owner','所属角色变体','characterVariants')],
  uniqueWeapons:[...basic,reference('owner','所属角色变体','characterVariants')],
  traits:basic,
  shops:[...basic,reference('themeId','主题','themes',true)],
  dropTables:[field('maxRolls','最大抽取次数','number')],
  passivePools:[field('name','名称','text',true),field('owner','所属对象','text',true),field('cooldownFrames','冷却帧','number',true)],
  themeDesigns:[...basic],
  resourceDefinitions:[field('label','名称'),field('detailLabel','详情标签','text',true),field('order','顺序','number',true),
    {...choices('wallet','钱包归属',[['','未声明'],['Global','档案共享'],['InitRun','当前世界轮次']]),optional:true},
    {...choices('showWhen','显示条件',[['','未声明'],['always','常显'],['hasAmount','持有时显示']]),optional:true}],
  storyDirectories:[field('title','标题','text',true),field('description','说明','long',true),reference('initId','所属 Init','inits'),
    reference('parentId','上级目录','storyDirectories',true),field('hierarchyString','层级路径','text',true),
    {...choices('primary','表现方式',[['','未声明'],['design','采用设计'],['path','沿用路径']]),optional:true},
    reference('themeDesignId','主题设计','themeDesigns',true),reference('characterId','角色','characters',true),reference('coverPicId','封面','pics',true),
    field('public','公开显示','boolean',true),field('acceptExternalEntries','接受外包条目','boolean',true),field('order','排序','number',true)],
};
// A declaration is registered only when the actual page supports its current
// workflow; a scalar-only outline never counts as a completed specialized page.
export const hasNeoEntityPage=(table:DatapackListField)=>!!specs[table];
const pageMemory=new WeakMap<EntityDraft,'basic'|'behavior'>();

interface Ports {
  ctrl:EntityWorkbenchActions;row:EntityRow;draft:EntityDraft;view?:AuthorFileView;
  editable:boolean;canWrite():boolean;observe(signal:AbortSignal):void;refresh():void;
  accept(copy:PackWorkingCopy):void;save():void;status:string;
  commitEffects(fields:Readonly<Record<string,string>>):string|undefined;
}

export function neoEntityColumns(ctx:UIContext,p:Ports){
  const {row,draft,ctrl,view}=p,e=ctx.escapeHtml,fields=specs[row.table]??[],modal=ctrl.effectEditorModal;
  const copy=ctrl.runtime?.workingCopies.get(row.record),writes=ctrl.runtime?.workingCopies;
  const rowsFor=(table:DatapackListField)=> {const index=ctrl.index();return (index?.candidates(table)??[]).flatMap(r=>{
    const id=r.declaration.key;if(!id)return [];
    const result=index?.resolveReference(row.record,[table],id);
    if(result?.kind!=='unique'||result.row.recordId!==r.recordId||result.row.declaration!==r.declaration)return [];
    return [{value:id,label:r.declaration.name||id,source:r.recordId,path:r.declaration.record.source.path,occurrence:r.declaration.record.occurrenceId}];
  });};
  const context=():MemberValidationContext=>{const index=ctrl.index();return ({
    resourceIds:new Set(rowsFor('resourceDefinitions').map(r=>r.value)),
    itemIds:new Set(rowsFor('items').map(r=>r.value)),
    passiveStoryIds:new Set(rowsFor('passiveStories').map(r=>r.value)),
    passivePoolMembers:new Map((index?.candidates('passivePools')??[]).flatMap(r=>{
      const id=r.declaration.key;if(!id)return [];
      const found=index?.resolveReference(row.record,['passivePools'],id);
      if(found?.kind!=='unique'||found.row.declaration!==r.declaration)return [];
      return [[id,((r.declaration.record.value as {children?:{id:string}[]}).children??[]).map(x=>x.id)] as const];
    })),
    initIds:new Set(rowsFor('inits').map(r=>r.value)),
    characterMods:new Map(rowsFor('characters').map(r=>[r.value,r.value.split(':')[0]!])),
    ownerMod:row.key.split(':')[0],
    storyDirectories:new Map((index?.candidates('storyDirectories')??[]).flatMap(r=>{
      const id=r.declaration.key;if(!id)return [];
      const found=index?.resolveReference(row.record,['storyDirectories'],id);
      if(found?.kind!=='unique'||found.row.declaration!==r.declaration)return [];
      return [[id,r.declaration.record.value as StoryDirectoryDef] as const];
    })),
    tags:new Map((index?.candidates('tags')??[]).flatMap(r=>{
      const id=r.declaration.key;if(!id)return [];
      const found=index?.resolveReference(row.record,['tags'],id);
      if(found?.kind!=='unique'||found.row.declaration!==r.declaration)return [];
      const value=r.declaration.record.value as {parent?:string};return [[id,{parent:value.parent}] as const];
    }))
  });};
  const report=(message:string,root?:HTMLElement)=>{draft.message=message;const n=root?.querySelector<HTMLElement>('[data-neo-entity-status]');if(n)n.textContent=message;};
  const commit=(key:string,value:unknown,root?:HTMLElement):string|undefined=>{
    if(root&&!root.isConnected||!p.canWrite()||!copy||!writes||!row.path||writes.get(row.record)!==copy)return '来源或修订已变化，请重新打开。';
    if(draft.inputs.size)return '请先处理尚未提交的字段或冲突输入。';
    try{
      const member=value===undefined?{kind:'clear',field:key}:{kind:'set',field:key,value};
      const next=row.table==='resourceDefinitions'
        ? changeWorkingResourceMember(writes,copy,{table:'resourceDefinitions',id:row.key,path:row.path},member as never,context())
        : changeWorkingMember(writes,copy,{table:row.table,id:row.key,path:row.path},member as never,context());
      p.accept(next);p.refresh();
    }catch(error){const message=error instanceof Error?error.message:String(error);report(message,root);return message;}
  };
  const refs=new Map(fields.filter(f=>f.table).map(f=>[f.key,f]));
  const provider: NaviProvider<NaviItem>|undefined=modal?{
    escape:e,context:ctx,modal,rows(f){const spec=refs.get(f.key);const candidates=spec?.table?rowsFor(spec.table):[];
      if(f.key==='parent')return candidates.filter(r=>r.value!==row.key);
      if(f.key==='parentId'&&row.table==='storyDirectories')return candidates.filter(r=>{
        const selected=ctrl.index()?.resolveReference(row.record,['storyDirectories'],r.value);
        return r.value!==row.key&&selected?.kind==='unique'&&(selected.row.declaration.record.value as {initId?:string}).initId===row.value.initId;
      });return candidates;},
    directory:ctrl.referenceDirectory?.(ctx),save(f,values){return commit(f.key,values[0])===undefined;},
    canBrowse:r=>!!r.source,
    browse(f,r){const table=refs.get(f.key)?.table;if(table&&r.source)ctrl.files.openDeclaration(r.source,table,r.value,r.path,true);}
  }:undefined;
  const control=(f:Field)=>{
    const value=row.value[f.key],text=value===undefined?'':String(value),attrs='data-neo-entity-field="'+e(f.key)+'"'+(p.editable?'':' disabled');
    if(f.kind==='reference'&&provider) return renderNavi(provider,{key:f.key,kind:({pics:'image',tags:'tag',characters:'character',cultivateCurves:'curve',colorGroups:'colorGroup'} as Record<string,string>)[f.table??'']??String(f.table),label:f.label,owner:row.key,scope:row.record,values:value===undefined?[]:[text],required:!f.optional,readOnly:!p.editable,preview:true});
    const input=f.kind==='choice'?neoSelectControl(ctx,attrs,text,(f.options??[]).map(([id,label])=>({id,label})))
      :f.kind==='boolean'?neoSelectControl(ctx,attrs,text,[...(f.optional?[{id:'',label:'未设置'}]:[]),{id:'true',label:'是'},{id:'false',label:'否'}])
      :neoTextControl(ctx,attrs,text,{multiline:f.kind==='long',placeholder:f.optional?'未设置':undefined});
    return neoLine(ctx,f.key,f.label,p.editable?'edit':'locked',input+(f.optional&&p.editable&&value!==undefined?neoAction(ctx,'清除','data-neo-entity-clear="'+e(f.key)+'"'):''),undefined,true);
  };
  const isItem=row.table==='items',isMilestone=row.table==='milestones',isFunclet=row.table==='funcletDefs',isCharacter=row.table==='characters',isVariant=row.table==='characterVariants';
  const conditionFields:ReadonlyArray<{key:string;label:string;purpose:ConditionPurpose;optional:boolean}>=isItem?[{key:'useCondition',label:'使用条件',purpose:'item.use',optional:true}]:isMilestone?[{key:'condition',label:'里程碑条件',purpose:'rule.milestone',optional:false}]:row.table==='traits'?[{key:'learnCondition',label:'学习条件',purpose:'trait.learn',optional:true},{key:'abandonCondition',label:'放弃条件',purpose:'trait.abandon',optional:true}]:row.table==='themeDesigns'?[{key:'unlock',label:'解锁条件',purpose:'visual.unlock',optional:true}]:row.table==='shops'||row.table==='dropTables'||row.table==='passivePools'?[{key:'condition',label:'使用条件',purpose:'economy.condition',optional:true}]:[];
  const hasBehavior=isItem||isMilestone||isFunclet||isCharacter||isVariant||conditionFields.length>0;
  const active=isMilestone?'behavior':pageMemory.get(draft)??'basic';
  const price=row.value.sellPrice as {resourceId?:string;amount?:number}|undefined;
  const priceMarkup=isItem?'<section class="neo-fields"><h3>出售价格</h3>'+neoLine(ctx,'sell-resource','资源','edit',neoSelectControl(ctx,'data-neo-price-resource'+(p.editable?'':' disabled'),price?.resourceId??'',[{id:'',label:'请选择资源'},...rowsFor('resourceDefinitions').map(r=>({id:r.value,label:r.label}))]),undefined,true)+neoLine(ctx,'sell-amount','数量','edit',neoTextControl(ctx,'data-neo-price-amount'+(p.editable?'':' disabled'),String(price?.amount??'')),undefined,true)+(p.editable?neoAction(ctx,'确认价格','data-neo-price-save')+(price?neoAction(ctx,'清除售价','data-neo-entity-clear="sellPrice"'):''):'')+'</section>':'';
  const conditionMarkup=conditionFields.map(f=>renderConditionField(ctx,f.key,f.label,row.value[f.key],{purpose:f.purpose,optional:f.optional,readOnly:!p.editable,full:true,editAttribute:'data-neo-condition',clearAttribute:'data-neo-entity-clear'})).join('');
  // Each list describes a specific domain's actual declared members. No schema-driven
  // recursive form: the controls edit only these known fields and preserve other members.
  type Rows={key:string;label:string;fields:Field[];optional?:boolean;make?:(rows:Record<string,unknown>[])=>Record<string,unknown>};
  const rowLists:Rows[]=row.table==='gears'?[{key:'tiers',label:'装备层级',fields:[field('tier','层级','number'),field('levelCap','等级上限','number'),field('baseLevel','基础等级','number',true),field('expPerLevel','每级经验','number')],make:rows=>({tier:Math.max(0,...rows.map(r=>Number(r.tier)))+1,levelCap:10,expPerLevel:1})}]:row.table==='shops'?[{key:'sections',label:'商品分区',optional:true,fields:[field('id','局部 ID'),field('name','名称'),field('description','说明','long',true)]}]:row.table==='dropTables'?[{key:'entries',label:'随机掉落',fields:[reference('itemId','物品','items'),field('min','最少','number'),field('max','最多','number'),field('weight','权重','number')],make:()=>({itemId:rowsFor('items')[0]?.value,min:1,max:1,weight:1})},{key:'guaranteed',label:'必定掉落',optional:true,fields:[reference('itemId','物品','items'),field('count','数量','number')],make:()=>({itemId:rowsFor('items')[0]?.value,count:1})}]:row.table==='passivePools'?[{key:'children',label:'池成员',fields:[reference('id','被动入口','passiveStories'),field('weight','权重','number',true),field('cooldownFrames','冷却帧','number',true)],make:()=>({id:rowsFor('passiveStories')[0]?.value})}]:row.table==='favoriteItems'?[{key:'stages',label:'阶段',fields:[field('tier','阶段','number')]}]:row.table==='uniqueWeapons'?[{key:'stars',label:'星级',fields:[field('star','星级','number')]}]:[];
  const listValue=(key:string)=>Array.isArray(row.value[key])?row.value[key] as Record<string,unknown>[]:[];
  const listCandidates=(spec:Rows,f:Field)=>spec.key==='children'?[...rowsFor('passiveStories'),...rowsFor('passivePools').filter(r=>r.value!==row.key)]:f.table?rowsFor(f.table):[];
  const listMarkup=rowLists.map(spec=>'<section class="neo-fields"><h3>'+e(spec.label)+'</h3>'+listValue(spec.key).map((entry,i)=>{
    const head=neoLine(ctx,spec.key+':'+i,'第 '+(i+1)+' 项','edit',(p.editable?neoAction(ctx,'上移','data-domain-list-move="'+spec.key+'" data-index="'+i+'" data-step="-1"')+neoAction(ctx,'下移','data-domain-list-move="'+spec.key+'" data-index="'+i+'" data-step="1"')+neoAction(ctx,'移除','data-domain-list-delete="'+spec.key+'" data-index="'+i+'"'):'')||'第 '+(i+1)+' 项',undefined,true);
    return head+spec.fields.map(f=>{const value=entry[f.key],attrs='data-domain-list="'+spec.key+'" data-index="'+i+'" data-member="'+f.key+'"'+(p.editable?'':' disabled')+(spec.key==='sections'&&f.key==='id'?' disabled':'');
      const input=f.table?neoSelectControl(ctx,attrs,String(value??''),[{id:'',label:'请选择'},...listCandidates(spec,f).map(r=>({id:r.value,label:r.label}))]):neoTextControl(ctx,attrs,String(value??''),{multiline:f.kind==='long'});
      return neoLine(ctx,spec.key+':'+i+':'+f.key,f.label,p.editable?'edit':'locked',input,undefined,true);
    }).join('');}).join('')+(p.editable?(spec.make?neoAction(ctx,'新增','data-domain-list-add="'+spec.key+'"'):spec.key==='sections'?neoLine(ctx,'section-create','新分区','edit',neoTextControl(ctx,'data-domain-section-id','',{placeholder:'局部 ID'})+neoTextControl(ctx,'data-domain-section-name','',{placeholder:'分区名称'})+neoAction(ctx,'新增分区','data-domain-list-add="sections"'),undefined,true):'')+(spec.optional&&row.value[spec.key]!==undefined?neoAction(ctx,'清空声明','data-domain-list-clear="'+spec.key+'"'):''):'')+'</section>').join('');
  const writeList=(spec:Rows,next:Record<string,unknown>[]|undefined,root:HTMLElement)=>{
    const values=next??[];
    const reject=(message:string)=>{report(message,root);return message;};
    for(const entry of values)for(const f of spec.fields){const value=entry[f.key];
      if(value===undefined&&f.optional)continue;
      if(f.kind==='number'&&(typeof value!=='number'||!Number.isFinite(value)||value<0))return reject(f.label+' 必须是非负数。');
      if(f.table&&(!value||!listCandidates(spec,f).some(r=>r.value===value)))return reject(f.label+' 引用不可用。');
      if(!f.optional&&f.kind==='text'&&!String(value??'').trim())return reject(f.label+' 不能为空。');
    }
    return commit(spec.key,next,root);
  };
  const params=(row.value.params as {name:string;type:string}[]|undefined)??[];
  const calc=row.value.calc as ValueExpression|undefined;
  const funcletMarkup=isFunclet?'<section class="neo-fields"><h3>函数参数</h3>'+params.map((param,i)=>
    neoLine(ctx,'param:'+i,'参数 '+(i+1),'edit',neoTextControl(ctx,'data-neo-param-name="'+i+'"'+(p.editable?'':' disabled'),param.name)+neoSelectControl(ctx,'data-neo-param-type="'+i+'"'+(p.editable?'':' disabled'),param.type,[{id:'number',label:'数字'},{id:'string',label:'文本'}])+(p.editable?neoAction(ctx,'移除','data-neo-param-remove="'+i+'"'):''),undefined,true)).join('')+
    (p.editable?neoLine(ctx,'param-add','新增','edit',neoTextControl(ctx,'data-neo-param-new','')+neoAction(ctx,'添加参数','data-neo-param-add'),undefined,true):'')+
    '<h3>计算</h3>'+(calc?.type==='const'?neoLine(ctx,'calc-value','常数','edit',neoTextControl(ctx,'data-neo-calc-value'+(p.editable?'':' disabled'),String(calc.value)),undefined,true):neoValue(ctx,'calc','表达式',calc?describeValueExpression(calc,(_kind,id)=>id):'—','reference'))+'</section>':'';
  const collection=(key:'tags'|'affectionLevelCapByStar',label:string,show:(v:unknown)=>string)=>{
    const values=Array.isArray(row.value[key])?row.value[key] as unknown[]:[];
    return '<section class="neo-fields"><h3>'+e(label)+'</h3>'+values.map((v,i)=>neoLine(ctx,key+':'+i,'第 '+(i+1)+' 项','edit',
      neoTextControl(ctx,'data-neo-list="'+key+'" data-neo-list-index="'+i+'"'+(p.editable?'':' disabled'),show(v))+
      (p.editable?neoAction(ctx,'移除','data-neo-list-remove="'+key+'" data-neo-list-index="'+i+'"'):''),undefined,true)).join('')+
      (p.editable?neoLine(ctx,key+':add','新增','edit',neoTextControl(ctx,'data-neo-list-new="'+key+'"','')+neoAction(ctx,'添加','data-neo-list-add="'+key+'"'),undefined,true)+(row.value[key]!==undefined?neoAction(ctx,'清除声明','data-neo-entity-clear="'+key+'"'):''):'')+'</section>';
  };
  const behavior=priceMarkup+conditionMarkup+funcletMarkup+listMarkup+
    (isCharacter?collection('tags','角色标签',v=>Array.isArray(v)?v.join('/'):String(v)):'')+
    (isVariant?collection('affectionLevelCapByStar','好感星级上限',String):'')+
    renderUnifiedAffectorEditor(ctx,row.table,row.value,p.editable,draft.inputs);
  const basicBody='<section class="neo-fields"><h3>基本信息</h3>'+fields.map(control).join('')+'</section>';
  const details='<section class="neo-fields"><h3>基本身份</h3>'+neoValue(ctx,'id','ID',row.key,'fixed')+neoValue(ctx,'source','来源',row.source,'reference')+neoValue(ctx,'file','文件',row.path??'—','reference')+'</section>'+renderNeoAuthorRelations(ctx,view);
  return neoDocumentColumns(ctx,{key:'neo-entity',center:{
    column:createEditorWorkspaceColumn(ctx,{slot:'center',key:'entity-center',hostId:'entity-center',workspaceOwner:'editor-workbench',themeScope:'center.editor',bindingKey:JSON.stringify([row.record,row.table,row.key,row.revision,view?.generation,active]),title:row.label,content:''}),
    body:'<p role="status" data-neo-entity-status>'+e(p.status)+'</p>'+(p.editable?neoAction(ctx,'保存到作者文件','data-neo-entity-save'):'')+((hasBehavior||rowLists.length)&&active==='behavior'?behavior:basicBody),label:row.label,
    bind(root,signal){
      p.observe(signal);
      const mounted=()=>!signal.aborted&&root.isConnected&&p.canWrite();
      const release=provider?bindNavi(root,{...provider,save(f,values){return mounted()&&commit(f.key,values[0],root)===undefined;}}):undefined;
      bindUnifiedAffectorEditor(root,ctx,signal,mounted,modal,row.record,p.commitEffects);
      root.addEventListener('change',ev=>{
        const input=ev.target as HTMLInputElement;const key=input?.dataset?.neoEntityField,f=fields.find(f=>f.key===key);
        if(!mounted())return;
        if(input.dataset.domainList){const spec=rowLists.find(r=>r.key===input.dataset.domainList),f=spec?.fields.find(f=>f.key===input.dataset.member);if(!spec||!f)return;
          const index=Number(input.dataset.index),next=listValue(spec.key).map(r=>({...r})),entry=next[index];if(!entry)return;
          if(f.optional&&input.value==='')delete entry[f.key];else entry[f.key]=f.kind==='number'?(input.value.trim()===''?NaN:Number(input.value)):input.value;
          writeList(spec,next,root);return;}
        if(input.dataset.neoParamName!==undefined||input.dataset.neoParamType!==undefined){
          const i=Number(input.dataset.neoParamName??input.dataset.neoParamType),next=params.map(x=>({...x}));
          if(next[i]){if(input.dataset.neoParamName!==undefined)next[i]!.name=input.value;else next[i]!.type=input.value;commit('params',next,root);}return;
        }
        if(input.hasAttribute('data-neo-calc-value')&&calc?.type==='const'){commit('calc',{type:'const',value:input.value.trim()===''?NaN:Number(input.value)},root);return;}
        if(input.dataset.neoList){
          const key=input.dataset.neoList,i=Number(input.dataset.neoListIndex),values=[...((row.value[key] as unknown[])??[])];
          if(i>=0&&i<values.length){values[i]=key==='tags'?input.value.split('/').map(v=>v.trim()).filter(Boolean):Number(input.value);commit(key,values,root);}return;}
        if(!f)return;
        const raw=input.value;
        const value=raw===''&&f.optional?undefined:f.kind==='number'?(raw.trim()===''?NaN:Number(raw)):f.kind==='boolean'?raw==='true':raw;
        commit(f.key,value,root);
      },{signal});
      root.addEventListener('click',ev=>{
        const b=(ev.target as HTMLElement).closest<HTMLElement>('button');if(!b)return;
        if(b.hasAttribute('data-nc-readonly')&&modal){openReadonlyCondition(modal,ctx,b,{scope:row.record});return;}
        if(!mounted())return;
        if(b.dataset.domainListMove||b.dataset.domainListDelete||b.dataset.domainListClear||b.dataset.domainListAdd){const key=b.dataset.domainListMove??b.dataset.domainListDelete??b.dataset.domainListClear??b.dataset.domainListAdd,spec=rowLists.find(r=>r.key===key);if(!spec)return;
          const values=[...listValue(spec.key)],i=Number(b.dataset.index);
          if(b.dataset.domainListMove){const to=i+Number(b.dataset.step);if(i>=0&&i<values.length&&to>=0&&to<values.length)values.splice(to,0,values.splice(i,1)[0]!);else return;}
          else if(b.dataset.domainListDelete){if(i<0||i>=values.length)return;values.splice(i,1);}
          else if(b.dataset.domainListClear)return void writeList(spec,undefined,root);
          else if(spec.make)values.push(spec.make(values));
          else if(key==='sections'){const id=root.querySelector<HTMLInputElement>('[data-domain-section-id]')?.value.trim(),name=root.querySelector<HTMLInputElement>('[data-domain-section-name]')?.value.trim();if(!id||!name)return report('请输入分区 ID 与名称。',root);values.push({id,name});}
          return void writeList(spec,values,root);
        }
        if(b.hasAttribute('data-neo-entity-save'))p.save();
        else if(b.dataset.neoEntityClear)commit(b.dataset.neoEntityClear,undefined,root);
        else if(b.hasAttribute('data-neo-price-save')){
          const resourceId=root.querySelector<HTMLSelectElement>('[data-neo-price-resource]')?.value,raw=root.querySelector<HTMLInputElement>('[data-neo-price-amount]')?.value;
          if(!resourceId||!raw?.trim())return report('请选择资源并输入数量。',root);
          commit('sellPrice',{resourceId,amount:Number(raw)},root);
        }else if(b.dataset.neoParamRemove!==undefined)commit('params',params.filter((_,i)=>i!==Number(b.dataset.neoParamRemove)),root);
        else if(b.hasAttribute('data-neo-param-add')){
          const name=root.querySelector<HTMLInputElement>('[data-neo-param-new]')?.value.trim();
          if(!name)return report('请输入参数名称。',root);
          if(params.some(p=>p.name===name))return report('参数名称不能重复。',root);
          commit('params',[...params,{name,type:'number'}],root);
        }else if(b.dataset.neoListRemove){
          const key=b.dataset.neoListRemove;commit(key,((row.value[key] as unknown[])??[]).filter((_,i)=>i!==Number(b.dataset.neoListIndex)),root);
        }else if(b.dataset.neoListAdd){
          const key=b.dataset.neoListAdd,raw=root.querySelector<HTMLInputElement>('[data-neo-list-new="'+key+'"]')?.value.trim();if(!raw)return report('请输入新成员。',root);
          commit(key,[...((row.value[key] as unknown[])??[]),key==='tags'?raw.split('/').map(v=>v.trim()).filter(Boolean):Number(raw)],root);
        }else if(b.dataset.neoCondition&&modal){const f=conditionFields.find(f=>f.key===b.dataset.neoCondition);if(f)openConditionDialog(modal,ctx,b,{purpose:f.purpose,label:f.label,original:row.value[f.key],scope:row.record,
          directory:ctrl.referenceDirectory?.(ctx),check:()=>mounted()?undefined:'编辑位置已变化。',beforeRemove:()=>{},onClose:()=>{},commit:value=>mounted()?commit(f.key,value,root):'编辑位置已变化。'});}
      },{signal});
      return ()=>release?.();
    }},right:{column:createEditorWorkspaceColumn(ctx,{slot:'right',key:'entity-right',hostId:'entity-right',workspaceOwner:'editor-workbench',themeScope:'right.editor',bindingKey:JSON.stringify([row.record,row.table,row.key,row.revision,view?.generation]),title:entityRoute(row.table)?.label??'实体资料',content:''}),body:details,label:'实体身份'},
    tabs:(hasBehavior||rowLists.length)&&!isMilestone?{group:'neo-entity-tab',label:'实体编辑',items:[{id:'basic',label:'基本信息'},{id:'behavior',label:isItem?'使用与效果':isFunclet?'参数与计算':isVariant?'培养数据':isCharacter?'角色归属':rowLists[0]?.label??'条件与效果'}],active,select:id=>{pageMemory.set(draft,id);p.refresh();}}:undefined});
}
