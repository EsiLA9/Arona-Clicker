import {authorDocumentReadContext,hasHistoricalAuthorReference} from './author-semantic-reference';
import type { UIContext } from '../runtime/context';
import { neoAction,neoLine,neoSelectControl,neoTextControl,neoValue } from '../components/shared/neo-controls';
import { neoDocumentSource } from '../components/shared/neo-document-identity';
import { bindNavi,renderNavi,type NaviItem,type NaviProvider } from '../components/shared/navi';
import { openConditionDialog,openReadonlyCondition,renderConditionField } from '../components/shared/conditions/dialog';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import { neoDocumentColumns } from './neo-document-columns';
import { workingCopyLease } from './neo-working-copy-lease';
import { renderNeoAuthorRelations } from './neo-author-relations';
import { changeWorkingMember } from '../../data-services/datapack/working-members';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import type { GachaPoolDef,GachaRateEntry } from '../../data-services/contracts/gacha-pool';
import type { FieldTripMapDef } from '../../data-services/contracts/field-trip';
import { entityDocumentSource,type EntityRow,type EntityDraft } from './entity-document';
import type { EntityWorkbenchActions } from './entity-sources';
import type { AuthorFileView } from './author-view-contracts';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import {AuthorLocalInput,bindAuthorLocalInput,type AuthorLocalField} from './author-local-input';
import { neoFieldTripEditor } from './neo-field-trip-editor';

interface Ports {
  ctrl:EntityWorkbenchActions;row:EntityRow;draft:EntityDraft;view?:AuthorFileView;editable:boolean;
  canWrite():boolean;observe(signal:AbortSignal):void;refresh():void;accept(copy:PackWorkingCopy):void;save():void;status:string;
}
export const hasNeoSpecialized=(table:DatapackListField)=>table==='gachaPools'||table==='maps';
const rarities=[{id:'common',label:'普通'},{id:'rare',label:'稀有'},{id:'super_rare',label:'超稀有'}];
const tabs=new WeakMap<EntityDraft,'basic'|'detail'>();
const number=(s:string)=>s.trim()===''?NaN:Number(s);

export function neoSpecializedEntityColumns(ctx:UIContext,p:Ports){
  const {row,draft,ctrl,view}=p,e=ctx.escapeHtml,mode=p.editable?'edit':'locked',disabled=p.editable?'':' disabled';
  const historical=hasHistoricalAuthorReference(view);
  ctx=authorDocumentReadContext(ctx,view);
  const copy=ctrl.runtime?.workingCopies.get(row.record),writes=ctrl.runtime?.workingCopies,modal=ctrl.effectEditorModal;
  const local=draft.localInput??=new AuthorLocalInput();
  const witness=JSON.stringify([row.record,row.table,row.key,row.path,workingCopyLease(copy),row.revision]);
  const pool=row.table==='gachaPools'?row.value as unknown as GachaPoolDef:undefined;
  const map=row.table==='maps'?row.value as unknown as FieldTripMapDef:undefined;
  const page=tabs.get(draft)??'basic';
  const refs=(table:DatapackListField):NaviItem[]=>{
    const index=historical?undefined:ctrl.index();return (index?.candidates(table)??[]).flatMap(r=>{
      const id=r.declaration.key;if(!id)return [];
      const resolved=index?.resolveReference(row.record,[table],id);
      if(resolved?.kind!=='unique'||resolved.row.recordId!==r.recordId||resolved.row.declaration!==r.declaration)return [];
      return [{value:id,label:r.declaration.name||id,source:r.recordId,path:r.declaration.record.source.path,occurrence:r.declaration.record.occurrenceId}];
    });
  };
  const refTables:Record<string,DatapackListField>={currency:'resourceDefinitions',members:'characterVariants',featured:'characterVariants',cover:'pics'};
  const skills=():NaviItem[]=>{const index=historical?undefined:ctrl.index();return (index?.candidates('characterVariants')??[]).flatMap(r=>{
    const id=r.declaration.key;if(!id)return [];
    const resolved=index?.resolveReference(row.record,['characterVariants'],id);if(resolved?.kind!=='unique'||resolved.row.declaration!==r.declaration)return [];
    const variant=r.declaration.record.value as import('../../data-services/contracts/character-variant').CharacterVariantDef|undefined;
    return (variant?.progression?.skills??[]).map(skill=>({value:skill.id,label:skill.name??skill.id,sourceLabel:variant?.name}));
  });};
  const context=()=>({resourceIds:new Set(refs('resourceDefinitions').map(r=>r.value)),variantIds:new Set(refs('characterVariants').map(r=>r.value)),pictureIds:new Set(refs('pics').map(r=>r.value)),
    ...(map?{fieldTripCharacterIds:new Set(refs('characters').map(r=>r.value)),fieldTripGearIds:new Set(refs('gears').map(r=>r.value)),fieldTripSkillIds:new Set(skills().map(r=>r.value))}:{})});
  const report=(reason:string,root?:HTMLElement)=>{draft.message=reason;const out=root?.querySelector<HTMLElement>('[data-neo-specialized-status]');if(out)out.textContent=reason;return reason;};
  const commit=(key:string,value:unknown,root?:HTMLElement,group?:string):string|undefined=>{
    if(root&&!root.isConnected||!p.canWrite()||!copy||!writes||!row.path||writes.get(row.record)!==copy)return report('当前作者来源或修订已变化。',root);
    if(!local.permits(group,witness))return report('请先确认或放弃未完成的局部编辑。',root);
    if(draft.inputs.size)return report('请先处理待修正输入。',root);
    try{
      const member=value===undefined?{kind:'clear',field:key}:{kind:'set',field:key,value};
      const next=changeWorkingMember(writes,copy,{table:row.table,id:row.key,path:row.path},member as never,context());if(group)local.accept(group);p.accept(next);p.refresh();
    }catch(error){return report(error instanceof Error?error.message:String(error),root);}
  };
  const writeInfo=(key:string,value:unknown,root?:HTMLElement,group?:string)=>{
    const info:Record<string,unknown>={...map?.entryInfo};if(value===undefined)delete info[key];else info[key]=value;
    return commit('entryInfo',Object.keys(info).length?info:undefined,root,group);
  };
  const navi:NaviProvider<NaviItem>|undefined=modal&&!historical?{
    escape:e,context:ctx,modal,rows:f=>refs(refTables[f.key]).map(r=>f.key==='featured'&&!pool?.members.includes(r.value)?{...r,note:'需由玩家世界池提供后才可抽取'}:r),
    directory:ctrl.referenceDirectory?.(ctx),save(f,values){return f.key==='cover'?writeInfo('coverPicId',values[0])===undefined:commit(f.key,f.multiple?values:values[0])===undefined;},
    canBrowse:r=>!!r.source,browse(f,r){const table=refTables[f.key];if(r.source&&table)ctrl.files.openDeclaration(r.source,table,r.value,r.path,true);}
  }:undefined;
  const ref=(key:string,label:string,values:string[],multiple=false,required=false)=>navi?renderNavi(navi,{key,owner:row.key,scope:row.record,kind:key==='cover'?'image':key==='currency'?'resource':'variant',label,values,multiple,required,readOnly:!p.editable,preview:!multiple}):neoValue(ctx,key,label,values.join('、'),'reference');
  const text=(key:string,label:string,value:string|number|undefined,multiline=false)=>neoLine(ctx,key,label,mode,neoTextControl(ctx,`data-special-text="${e(key)}"${disabled}`,String(value??''),{multiline}),undefined,true);
  const group=(label:string,body:string)=>'<section class="neo-fields"><h3>'+e(label)+'</h3>'+body+'</section>';
  const action=(label:string,attrs:string)=>p.editable?neoAction(ctx,label,attrs):'';
  const ordering=(field:string,i:number,n:number)=>
    (i>0?action('上移',`data-special-move="${field}" data-index="${i}" data-step="-1"`):'')+(i<n-1?action('下移',`data-special-move="${field}" data-index="${i}" data-step="1"`):'');
  const listRefOrder=(field:'members'|'featured',values:readonly string[])=>values.map((v,i)=>neoLine(ctx,field+':'+i,String(i+1),'reference',e(refs('characterVariants').find(r=>r.value===v)?.label??v)+ordering(field,i,values.length),undefined,true)).join('');
  const basic=pool?group('基本信息',text('name','名称',pool.name)+text('description','说明',pool.description,true)+neoValue(ctx,'mode','招募模式','经典招募','fixed')+ref('currency','抽取货币',[pool.currency],false,true)+text('costPerPull','每次抽取消耗',pool.costPerPull))
    +group('关闭条件',renderConditionField(ctx,'closeWhen','关闭条件',pool.closeWhen,{purpose:'economy.condition',optional:true,readOnly:!p.editable,full:true,editAttribute:'data-special-condition',clearAttribute:'data-special-clear'}))
    :map?group('玩法入口',text('name','名称',map.name)+text('entryDescription','入口说明',map.entryInfo?.description,true)+ref('cover','入口封面',map.entryInfo?.coverPicId?[map.entryInfo.coverPicId]:[])+text('resumeVersion','恢复版本',map.resumeVersion)+neoValue(ctx,'resumeHint','版本含义','修改版本将使旧玩法进度无法按该版本恢复。','reference')
      +(map.entryInfo?.tips??[]).map((v,i)=>neoLine(ctx,'tip:'+i,'提示 '+(i+1),mode,neoTextControl(ctx,`data-special-tip="${i}"${disabled}`,v,{multiline:true})+ordering('tips',i,map.entryInfo!.tips!.length)+action('移除',`data-special-tip-remove="${i}"`),undefined,true)).join('')
      +(p.editable?neoLine(ctx,'tip-new','新增提示','edit',neoTextControl(ctx,'data-special-tip-new','')+action('添加','data-special-tip-add'),undefined,true):'')+action('移除入口说明组','data-special-clear="entryInfo"')):'';
  const rates=pool?.rates??[],remaining=rarities.filter(r=>!rates.some(rate=>rate.rarity===r.id));
  const rateBody=rates.map((r,i)=>neoLine(ctx,'rate:'+i,'第 '+(i+1)+' 项',mode,
    neoSelectControl(ctx,`data-special-rate="rarity" data-index="${i}"${disabled}`,r.rarity,rarities)+neoTextControl(ctx,`data-special-rate="weight" data-index="${i}"${disabled}`,String(r.weight))+ordering('rates',i,rates.length)+action('移除',`data-special-rate-remove="${i}"`),undefined,true)).join('')
    +(p.editable&&remaining.length?neoLine(ctx,'rate-add','新增稀有度','edit',neoSelectControl(ctx,'data-special-rate-new',remaining[0].id,remaining)+action('添加','data-special-rate-add'),undefined,true):'');
  const bonus=pool?.dupRewards?.bonusResources??{};
  const benefits=pool?group('保底',pool.pity?text('pity.guaranteedAt','触发次数',pool.pity.guaranteedAt)+neoLine(ctx,'keepOnHit','抽中仍积累保底',mode,neoSelectControl(ctx,`data-special-pity-keep${disabled}`,String(pool.pity.keepOnHit??''),[{id:'',label:'默认'},{id:'true',label:'是'},{id:'false',label:'否'}]),undefined,true)+action('移除保底','data-special-clear="pity"'):action('添加保底','data-special-pity-add')||neoValue(ctx,'no-pity','保底','未声明','reference'))
    +group('重复获得奖励',pool.dupRewards?text('reward.shards','碎片数',pool.dupRewards.shards)+Object.entries(bonus).map(([id,v])=>neoLine(ctx,'bonus:'+id,refs('resourceDefinitions').find(r=>r.value===id)?.label??id,mode,neoTextControl(ctx,`data-special-bonus="${e(id)}"${disabled}`,String(v))+action('移除',`data-special-bonus-remove="${e(id)}"`),undefined,true)).join('')+(p.editable?neoLine(ctx,'bonus-add','新增奖励资源','edit',neoSelectControl(ctx,'data-special-bonus-new','',[{id:'',label:'请选择'},...refs('resourceDefinitions').filter(r=>!(r.value in bonus)).map(r=>({id:r.value,label:r.label}))])+neoTextControl(ctx,'data-special-bonus-amount','0')+action('添加','data-special-bonus-add'),undefined,true):'')+action('移除重复奖励设置','data-special-clear="dupRewards"'):action('添加重复奖励','data-special-reward-add')||neoValue(ctx,'no-reward','重复奖励','采用默认碎片','reference')):'';
  const trip=map?neoFieldTripEditor(ctx,map,{row,draft,ctrl,editable:p.editable,canWrite:p.canWrite,refresh:p.refresh,commit:(value,root,group)=>commit('fieldTrip',value,root,group),refs,skills,local,witness}):undefined;
  const detailed=pool?group('稀有度权重',rateBody+neoValue(ctx,'rateSum','权重合计',String(rates.reduce((a,r)=>a+r.weight,0)),'reference'))
    +group('招募成员',ref('members','池成员',pool.members,true,true)+listRefOrder('members',pool.members)+ref('featured','精选成员',pool.featured??[],true)+listRefOrder('featured',pool.featured??[])+((pool.featured??[]).some(id=>!pool.members.includes(id))?neoValue(ctx,'world-pool','提示','部分精选不在固定成员内，需要由玩家世界池提供，否则运行时不可抽取。','reference'):'')+action('清除精选','data-special-clear="featured"'))+benefits
    :trip?.html??'';
  const details=group('基本身份',neoValue(ctx,'id','ID',row.key,'fixed')+neoDocumentSource(ctx,entityDocumentSource(row,view)))+renderNeoAuthorRelations(ctx,view);
  const changedReward=(value:Record<string,number>|undefined,root:HTMLElement,group?:string)=>commit('dupRewards',{...pool!.dupRewards,bonusResources:value},root,group);
  const col=(slot:'center'|'right',title:string)=>createEditorWorkspaceColumn(ctx,{slot,key:'entity-'+slot,hostId:'entity-'+slot,workspaceOwner:'editor-workbench',themeScope:slot+'.editor',bindingKey:JSON.stringify([row.record,row.table,row.key,row.revision,workingCopyLease(copy),view?.generation,page,slot==='center'&&page==='detail'?trip?.key:undefined]),title,content:'',rebindPreservingDOM:slot==='center'});
  return neoDocumentColumns(ctx,{key:'neo-specialized',center:{column:col('center',row.label),body:'<p role="status" data-neo-specialized-status>'+e(p.status||(p.editable&&local.pending?'存在未确认的局部输入。':''))+'</p>'+action('放弃未提交输入','data-special-discard'+(local.pending?'':' hidden'))+action('保存到作者文件','data-special-save')+(page==='basic'?basic:detailed),label:row.label,
    bind(root,signal){
      p.observe(signal);const live=()=>!signal.aborted&&root.isConnected&&p.canWrite();
      const release=map&&page==='detail'?trip?.bind(root,signal):navi?bindNavi(root,{...navi,save(f,v){return live()&&navi.save(f,v);}}):undefined;
      const localField=(f:HTMLElement):AuthorLocalField|undefined=>{
        const d=f.dataset;
        if(d.specialText!==undefined)return {group:JSON.stringify(['text',d.specialText]),key:'value'};
        if(map&&d.specialTip!==undefined)return {group:JSON.stringify(['tip',d.specialTip,map.entryInfo?.tips?.[Number(d.specialTip)]]),key:'value'};
        if(map&&d.specialTipNew!==undefined)return {group:'tip-new',key:'value'};
        if(pool&&d.specialRate!==undefined)return {group:JSON.stringify(['rate',d.index,rates[Number(d.index)]?.rarity,d.specialRate]),key:'value'};
        if(pool&&d.specialBonus!==undefined)return {group:JSON.stringify(['bonus',d.specialBonus]),key:'value'};
        if(pool&&d.specialRateNew!==undefined)return {group:'rate-new',key:'rarity'};
        if(pool&&d.specialBonusAmount!==undefined)return {group:'bonus-new',key:'amount'};
        if(pool&&d.specialBonusNew!==undefined)return {group:'bonus-new',key:'resource'};
      };
      const updatePending=(blocked=false)=>{const discard=root.querySelector<HTMLElement>('[data-special-discard]');if(discard)discard.hidden=!local.pending;if(local.pending)report(blocked?'请先确认或放弃另一项输入。':'存在未确认的局部输入。',root);};
      const restore=p.editable?bindAuthorLocalInput(root,signal,local,witness,localField,live,updatePending,()=>!draft.inputs.size):undefined;
      const query=(sel:string)=>root.querySelector<HTMLInputElement>(sel)?.value??'';
      root.addEventListener('change',event=>{
        const f=event.target as HTMLInputElement;if(!live()){if(root.isConnected&&Object.keys(f.dataset??{}).some(k=>k.startsWith('special')))report('当前作者位置或修订已变化，请重新打开。',root);return;}
        if(local.composing)return;
        const key=f.dataset.specialText,v=f.value,group=localField(f)?.group;
        if(key==='name'||key==='description')commit(key,key==='description'&&v===''?undefined:v,root,group);
        else if(key==='entryDescription')writeInfo('description',v===''?undefined:v,root,group);
        else if(key==='resumeVersion'||key==='costPerPull')commit(key,number(v),root,group);
        else if(key==='pity.guaranteedAt'&&pool?.pity)commit('pity',{...pool.pity,guaranteedAt:number(v)},root,group);
        else if(key==='reward.shards'&&pool?.dupRewards)commit('dupRewards',{...pool.dupRewards,shards:number(v)},root,group);
        else if(f.hasAttribute('data-special-pity-keep')&&pool?.pity){const next={...pool.pity};if(v==='')delete next.keepOnHit;else next.keepOnHit=v==='true';commit('pity',next,root);}
        else if(f.dataset.specialRate){const next=structuredClone(rates),i=Number(f.dataset.index);if(!next[i])return;if(f.dataset.specialRate==='rarity')next[i].rarity=v;else next[i].weight=number(v);commit('rates',next,root,group);}
        else if(f.dataset.specialBonus!==undefined&&pool?.dupRewards)changedReward({...bonus,[f.dataset.specialBonus]:number(v)},root,group);
        else if(f.dataset.specialTip!==undefined&&map){const next=[...(map.entryInfo?.tips??[])],i=Number(f.dataset.specialTip);if(i>=0&&i<next.length){next[i]=v;writeInfo('tips',next,root,group);}}
      },{signal});
      root.addEventListener('click',event=>{
        const b=(event.target as HTMLElement).closest<HTMLElement>('button');if(!b)return;
        if(b.hasAttribute('data-nc-readonly')&&modal){openReadonlyCondition(modal,ctx,b,{scope:row.record});return;}
        if(!live())return;const d=b.dataset;
        if(b.hasAttribute('data-special-discard')){if(local.composing)return;local.discard();draft.editEpoch++;draft.message='';p.refresh();return;}
        if(b.hasAttribute('data-special-save')){if(local.pending){updatePending(true);return;}p.save();}
        else if(d.specialClear)commit(d.specialClear,undefined,root);
        else if(d.specialCondition&&modal&&pool)openConditionDialog(modal,ctx,b,{purpose:'economy.condition',label:'关闭条件',original:pool.closeWhen,scope:row.record,directory:ctrl.referenceDirectory?.(ctx),check:()=>live()?undefined:'来源已变化。',beforeRemove:()=>{},onClose:()=>{},commit:v=>live()?commit('closeWhen',v,root):'来源已变化。'});
        else if(d.specialMove){const field=d.specialMove,i=Number(d.index),to=i+Number(d.step);const list:unknown[]=field==='tips'?[...(map?.entryInfo?.tips??[])]:field==='rates'?[...rates]:field==='members'?[...(pool?.members??[])]:[...(pool?.featured??[])];if(i<0||i>=list.length||to<0||to>=list.length)return;list.splice(to,0,list.splice(i,1)[0]);if(field==='tips')writeInfo('tips',list,root);else commit(field,list,root);}
        else if(b.hasAttribute('data-special-rate-add')){const rarity=query('[data-special-rate-new]');if(remaining.some(r=>r.id===rarity))commit('rates',[...rates,{rarity,weight:1} satisfies GachaRateEntry],root,'rate-new');}
        else if(d.specialRateRemove!==undefined)commit('rates',rates.filter((_,i)=>i!==Number(d.specialRateRemove)),root);
        else if(b.hasAttribute('data-special-pity-add'))commit('pity',{guaranteedAt:50},root);
        else if(b.hasAttribute('data-special-reward-add'))commit('dupRewards',{shards:1},root);
        else if(b.hasAttribute('data-special-bonus-add')){const id=query('[data-special-bonus-new]');if(id&&!(id in bonus))changedReward({...bonus,[id]:number(query('[data-special-bonus-amount]'))},root,'bonus-new');}
        else if(d.specialBonusRemove!==undefined){const next={...bonus};delete next[d.specialBonusRemove];changedReward(Object.keys(next).length?next:undefined,root);}
        else if(b.hasAttribute('data-special-tip-add')){const tip=query('[data-special-tip-new]').trim();if(tip)writeInfo('tips',[...(map?.entryInfo?.tips??[]),tip],root,'tip-new');}
        else if(d.specialTipRemove!==undefined)writeInfo('tips',(map?.entryInfo?.tips??[]).filter((_,i)=>i!==Number(d.specialTipRemove)),root);
      },{signal});return {afterContentUpdate:()=>{restore?.();if(release&&typeof release!=='function')release.afterContentUpdate();},dispose:()=>{if(typeof release==='function')release();else release?.dispose();}};
    }},right:{column:col('right','实体资料'),body:details,label:'实体资料'},tabs:{group:'neo-specialized-tab',label:'实体编辑',items:[{id:'basic',label:'基本信息'},{id:'detail',label:pool?'权重与成员':'玩法结构'}],active:page,select:id=>{if(local.composing)return;tabs.set(draft,id);p.refresh();}}});
}
