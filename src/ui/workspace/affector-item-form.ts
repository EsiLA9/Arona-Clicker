import type { UIContext } from '../runtime/context';
import { ModalManager } from '../interaction/modal';
import { neoLine, neoSelectControl, neoTextControl,neoAction } from '../components/shared/neo-controls';
import {openConditionDialog,renderConditionSummary} from '../components/shared/conditions/dialog';
import {spotProvidedFunctionKinds} from '../../engine/contracts/provided-functionality';
import {areaMapFunctionKinds,expandMapDiscovery,type AreaMapDef} from '../../data-services/contracts/area-map';
import {discoverySummary,openMapDiscoveryPicker} from './neo-map-discovery-picker';
import { openStoryEditorDialog } from '../story-editor/editor-dialog';
import { isWorkingReferenceNamespace,storyReferenceOptions, type StoryReferenceKind } from '../story-editor/property-options';
import { normalizeAffectorRule } from '../../engine/contracts/affector-normalize';
import { validateAffectorBundle } from '../../engine/contracts/affector-validation';
import type { Affector } from '../../engine/contracts/affector';

export const affectorKinds = [
  ['modifier','数值修正'], ['spot-max-level','设施等级上限'], ['flow','持续资源流'],
  ['area-connection','区域连接'], ['transit-network','交通网络'], ['service','服务授权'], ['graph','星图授权'],['information','临时提供信息'],['functionality','提供功能'],
] as const;

export type AffectorRow = Record<string, any>;
const clone = (value: AffectorRow):AffectorRow => structuredClone(value);
function seed(kind: string) : AffectorRow {
  switch (kind) {
    case 'modifier': return {kind,modifier:{target:{kind:'entity',ref:{kind:'global',id:'*'}},category:'mul',value:1}};
    case 'spot-max-level': return {kind,effect:{op:'setSpotMaxLevel',target:'',value:1}};
    case 'flow': return {kind,flow:{resource:'',value:1}};
    case 'area-connection': return {kind,connection:{fromAreaId:'',toAreaId:'',direction:'oneWay'}};
    case 'transit-network': return {kind,network:{name:'',areaIds:[]}};
    case 'service': return {kind,id:'user-theme.editor'};
    case 'information':return {kind,target:{entityKind:'area',entityId:'',target:'name'}};
    case 'functionality':return {kind,host:{kind:'spot',id:''},definition:{id:'',kind:'parkInit'}};
    default: return {kind:'graph',graphId:'',nodeId:''};
  }
}

export function openAffectorItem(modal: ModalManager,ctx:UIContext,trigger:HTMLElement,original:AffectorRow|undefined,commit:(value:AffectorRow)=>string|undefined) {
  let row = original ? clone(original) : seed('modifier');
  const e=ctx.escapeHtml;
  const conditionModal=new ModalManager(),discoveryModal=new ModalManager();
  const options=(values:readonly (readonly [string,string])[])=>values.map(([id,label])=>({id,label}));
  const choices=(key:string,label:string,value:unknown,items:readonly {id:string;label:string;disabled?:boolean}[])=>neoLine(ctx,key,label,'edit',neoSelectControl(ctx,'data-affector-edit="'+e(key)+'"',String(value??''),items));
  const field=(key:string,label:string,value:unknown)=>neoLine(ctx,key,label,'edit',neoTextControl(ctx,'data-affector-edit="'+e(key)+'"',String(value??'')));
  const ref=(key:string,label:string,value:unknown,kind:StoryReferenceKind)=>choices(key,label,value,[{id:'',label:'请选择'},...storyReferenceOptions(ctx,kind).map(x=>({id:x.value,label:x.label,disabled:x.disabled}))]);
  const numeric=(key:string,label:string,value:unknown)=>field(key,label,typeof value==='object'?JSON.stringify(value):value);
  const mapFor=(id:string):AreaMapDef|undefined=>{
    const rows=(ctx.authoringProjectIndex?.candidates('areaMaps')??[]).filter(r=>r.declaration.key===id);
    return rows.length===1?rows[0].declaration.record.value as unknown as AreaMapDef:rows.length||isWorkingReferenceNamespace(ctx,id??'')?undefined:ctx.game.registry.areaMaps.get(id);
  };
  const mapChoices=()=>{
    const maps=new Map(storyReferenceOptions(ctx,'areaMap').map(o=>[o.value,{id:o.value,label:o.label,disabled:o.disabled}]));
    for(const map of ctx.game.registry.areaMaps.values())if(map.type==='atlas'&&!isWorkingReferenceNamespace(ctx,map.id))maps.set(map.id,{id:map.id,label:map.name,disabled:false});
    return [...maps.values()];
  };
  const targetOptions=(table:'maps'|'shops')=>{
    const byId=new Map<string,{id:string;label:string;disabled?:boolean}>();
    for(const x of ctx.game.registry[table].values())if(!isWorkingReferenceNamespace(ctx,x.id))byId.set(x.id,{id:x.id,label:x.name??x.id});
    for(const row of ctx.authoringProjectIndex?.candidates(table)??[]){const id=row.declaration.key;if(!id)continue;byId.set(id,{id,label:row.declaration.name,disabled:row.declaration.state==='duplicate'||byId.has(id)});}
    return [{id:'',label:'请选择'},...byId.values()];
  };
  const labels:Record<string,string>={clickYield:'收取资源',parkInit:'停放本轮',retireInitRun:'结束本轮',gacha:'招募',shop:'商店',mapEntry:'玩法入口',attemptAreaTravel:'移动到区域',openMap:'打开地图',selectInit:'世界线',selectEnhancement:'全局强化',investigate:'调查节点'};
  const definitionSeed=(kind:string,id='')=>({id,kind,...(kind==='clickYield'?{resource:'',amount:1}:kind==='shop'?{shopId:''}:kind==='mapEntry'||kind==='openMap'?{mapId:''}:kind==='attemptAreaTravel'?{areaId:''}:kind==='selectInit'?{initId:''}:kind==='selectEnhancement'?{enhancementId:''}:kind==='investigate'?{discovery:{selectors:[]}}:{})});
  function render(){
    let out=choices('kind','影响种类',row.kind,options(affectorKinds))+field('label','备注',row.label);
    switch(row.kind){
      case 'modifier': {
        const m=row.modifier,t=m.target;
        out+=choices('modifier.target.kind','作用目标',t.kind,options([['entity','实体'],['tag','标签']]));
        if(t.kind==='tag')out+=field('modifier.target.tag','标签路径',(t.tag??[]).join('/'));
        else {
          out+=choices('modifier.target.ref.kind','实体类型',t.ref.kind,options([['global','全局'],['spot','设施'],['area','区域'],['init','世界线']]));
          if(t.ref.kind!=='global')out+=choices('modifier.target.ref.id','实体',t.ref.id,[{id:'*',label:'全部'},...storyReferenceOptions(ctx,t.ref.kind).map(x=>({id:x.value,label:x.label,disabled:x.disabled}))]);
        }
        out+=choices('modifier.category','修正方式',m.category,options([['flat','加法'],['mul','乘数'],['custom','自定义乘区'],['bound','上下限']]));
        if(m.category==='custom')out+=field('modifier.multiplierId','乘区名称',m.multiplierId);
        if(m.category==='bound')out+=numeric('modifier.min','下限（可空）',m.min)+numeric('modifier.max','上限（可空）',m.max);
        else out+=numeric('modifier.value','数值或表达式',m.value);
        out+=ref('modifier.resource','限定资源（可空）',m.resource,'resource');break;
      }
      case 'spot-max-level':out+=choices('effect.op','操作',row.effect.op,options([['setSpotMaxLevel','设定上限'],['removeSpotMaxLevel','移除上限']]))+ref('effect.target','设施',row.effect.target,'spot')+numeric('effect.value','等级',row.effect.value);break;
      case 'flow':
        out+=ref('flow.resource','资源',row.flow.resource,'resource')+numeric('flow.value','每周期数值或表达式',row.flow.value)
          +choices('flow.target.kind','产出落点',row.flow.target?.kind??'root',options([['root','全局'],['spot','设施'],['area','区域'],['init','世界线']]));
        if(row.flow.target?.kind&&row.flow.target.kind!=='root')out+=ref('flow.target.id','落点',row.flow.target.id,row.flow.target.kind);
        if(row.flow.target?.kind==='spot')out+=choices('flow.lane','产出类型',row.flow.lane??'extra',options([['extra','附加'],['product','生产']]));
        break;
      case 'area-connection':out+=ref('connection.fromAreaId','起点区域',row.connection.fromAreaId,'area')+ref('connection.toAreaId','到达区域',row.connection.toAreaId,'area')+choices('connection.direction','方向',row.connection.direction??'oneWay',options([['oneWay','单向'],['twoWay','双向']]));break;
      case 'transit-network':out+=field('network.name','网络名称',row.network.name)+neoLine(ctx,'network.areaIds','网络成员','edit','<select data-affector-edit="network.areaIds" multiple size="6">'+storyReferenceOptions(ctx,'area').map(x=>'<option value="'+e(x.value)+'"'+(row.network.areaIds.includes(x.value)?' selected':'')+(x.disabled?' disabled':'')+'>'+e(x.label)+'</option>').join('')+'</select>');break;
      case 'service':out+=choices('id','服务',row.id,[{id:'user-theme.editor',label:'主题编辑'}]);break;
      case 'functionality':{
        const h=row.host,d=row.definition,map=h.kind==='mapNode'?mapFor(h.mapId):undefined;
        out+=choices('host.kind','宿主',h.kind,options([['spot','设施'],['mapNode','地图节点']]))+(h.kind==='spot'?ref('host.id','设施',h.id,'spot'):
          choices('host.mapId','地图',h.mapId,[{id:'',label:'请选择'},...mapChoices()])+choices('host.nodeId','节点',h.nodeId,[{id:'',label:'请选择'},...(map?.nodes??[]).map(n=>({id:n.id,label:n.name??n.id,disabled:map!.nodes.filter(x=>x.id===n.id).length!==1}))]));
        const kinds=h.kind==='spot'?spotProvidedFunctionKinds:areaMapFunctionKinds[map?.type==='atlas'?'atlas':'area'];
        out+=field('definition.id','局部 ID',d.id)+choices('definition.kind','功能',d.kind,kinds.map(id=>({id,label:labels[id]})));
        if(h.kind==='spot')out+=choices('definition.requiresOwned','需要持有设施',d.requiresOwned??true,options([['true','是'],['false','否']]));
        if(d.kind==='clickYield')out+=ref('definition.resource','资源',d.resource,'resource')+numeric('definition.amount','数量',d.amount);
        if(d.kind==='shop')out+=choices('definition.shopId','商店',d.shopId,targetOptions('shops'));
        if(d.kind==='mapEntry')out+=choices('definition.mapId','玩法地图',d.mapId,targetOptions('maps'))+field('definition.mapEntryLabel','入口文字（可空）',d.mapEntryLabel);
        if(d.kind==='openMap')out+=ref('definition.mapId','目标地图',d.mapId,'areaMap');
        if(d.kind==='attemptAreaTravel')out+=ref('definition.areaId','目标区域',d.areaId,'area')+choices('definition.travelMode','移动方式',d.travelMode??'route',options([['route','按路线移动'],['mapDirect','导览直达']]));
        if(d.kind==='selectInit')out+=ref('definition.initId','世界线',d.initId,'init');
        if(d.kind==='selectEnhancement')out+=ref('definition.enhancementId','强化',d.enhancementId,'enhancement');
        if(d.kind==='investigate'){
          const faces=d.discovery?.targets??['existence'];
          out+=field('definition.label','调查名称（可空）',d.label)
            +neoLine(ctx,'definition.discovery','发现名单','edit',e(discoverySummary(map,d.discovery))+neoAction(ctx,'选择','data-provided-discovery'+(map?'':' disabled')),undefined,true)
            +neoLine(ctx,'definition.discovery.targets','发现信息','edit','<select data-affector-edit="definition.discovery.targets" multiple size="4">'+
              [['existence','存在'],['name','名称'],['utility','用途'],['condition','条件']].map(([id,label])=>'<option value="'+e(id)+'"'+(faces.includes(id)?' selected':'')+'>'+e(label)+'</option>').join('')+'</select>');
        }
        out+=neoLine(ctx,'definition.condition','操作条件','edit',renderConditionSummary(ctx,d.condition,{purpose:'spot.function',optional:true})+neoAction(ctx,'编辑','data-provided-condition'),undefined,true);break;
      }
      case 'information':{
        const t=row.target;
        const maps=new Map(storyReferenceOptions(ctx,'areaMap').map(o=>[o.value,{id:o.value,label:o.label,disabled:o.disabled}]));
        for(const map of ctx.game.registry.areaMaps.values())if(map.type==='atlas'&&!isWorkingReferenceNamespace(ctx,map.id))maps.set(map.id,{id:map.id,label:map.name,disabled:false});
        const id=t.entityKind==='areaMapNode'?t.mapId:t.entityId;
        const candidates=(ctx.authoringProjectIndex?.candidates('areaMaps')??[]).filter(r=>r.declaration.key===id);
        const map=candidates.length===1?candidates[0].declaration.record.value as unknown as import('../../data-services/contracts/area-map').AreaMapDef:
          candidates.length||isWorkingReferenceNamespace(ctx,id??'')?undefined:ctx.game.registry.areaMaps.get(id);
        out+=choices('target.entityKind','信息对象',t.entityKind,options([['area','Area'],['areaMap','地图'],['areaMapNode','地图节点']]))+
          (t.entityKind==='area'?ref('target.entityId','区域',t.entityId,'area'):
            choices(t.entityKind==='areaMapNode'?'target.mapId':'target.entityId','地图',id,[{id:'',label:'请选择'},...maps.values()]))+
          (t.entityKind==='areaMapNode'?choices('target.nodeId','节点',t.nodeId,[{id:'',label:'请选择'},...(map?.nodes??[]).map(n=>({id:n.id,label:n.name??n.id,disabled:map!.nodes.filter(x=>x.id===n.id).length!==1}))]):'')+
          choices('target.target','信息项',t.target,options([['existence','存在'],['name','名称'],['utility','用途'],['condition','条件']]));break;
      }
      case 'graph': {
        const maps=[...ctx.game.registry.areaMaps.values()].filter(m=>m.type==='atlas');
        const map=maps.find(m=>m.id===row.graphId);
        out+=choices('graphId','星图',row.graphId,[{id:'',label:'请选择'},...maps.map(m=>({id:m.id,label:m.name??m.id}))])+choices('nodeId','落点节点',row.nodeId,[{id:'',label:'请选择'},...(map?.nodes??[]).map(n=>({id:n.id,label:n.name??n.id}))]);break;
      }
    }
    return out;
  }
  const panel=openStoryEditorDialog(modal,{title:'持续影响',body:'<div class="neo-fields" data-affector-form>'+render()+'</div><p role="alert" data-affector-error></p>',footer:'<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="save-affector">确认</button>',
    onClose:()=>{conditionModal.dispose();discoveryModal.dispose();},onAction(action){if(action!=='save-affector'||conditionModal.isOpen()||discoveryModal.isOpen())return;try{
      validateAffectorBundle(normalizeAffectorRule(row as Affector));
      if(row.kind==='functionality'){
        const d=row.definition;const required:Record<string,string>={clickYield:'resource',shop:'shopId',mapEntry:'mapId',openMap:'mapId',attemptAreaTravel:'areaId',selectInit:'initId',selectEnhancement:'enhancementId'};
        if(required[d.kind]&&!d[required[d.kind]])throw Error('请选择功能目标。');
        if(d.kind==='clickYield'&&(!Number.isSafeInteger(d.amount)||d.amount<=0))throw Error('点击产出需要正整数。');
        if(d.kind==='investigate'){
          const map=row.host.kind==='mapNode'?mapFor(row.host.mapId):undefined;
          if(!map||expandMapDiscovery(map,d.discovery)===undefined)throw Error('请选择有效的本图发现名单。');
        }
      }
      if(row.kind==='graph'&&(!row.graphId||!row.nodeId))throw Error('请选择星图和落点。');
      if(row.kind==='area-connection'&&(!row.connection.fromAreaId||!row.connection.toAreaId))throw Error('请选择区域。');
      if(row.kind==='transit-network'&&(!row.network.name||row.network.areaIds.length<2))throw Error('交通网络需要名称和至少两个区域。');
      if(row.kind==='spot-max-level'&&(!row.effect.target||!Number.isInteger(row.effect.value)||row.effect.value<0))throw Error('请选择设施并填写合法级数。');
      const error=commit(row);if(error)throw Error(error);modal.close();
    }catch(error){panel.querySelector('[data-affector-error]')!.textContent=String(error);}}},trigger);
  panel.addEventListener('change',event=>{
    const input=event.target;
    if(!(input instanceof HTMLInputElement||input instanceof HTMLSelectElement)||!input.dataset.affectorEdit)return;
    const path=input.dataset.affectorEdit;
    const value=input.value;
    if(path==='kind'){if(value!==row.kind){const meta=Object.fromEntries(Object.entries(row).filter(([key])=>['label','condition','extra'].includes(key)));row={...seed(value),...meta};}}
    else if(path==='modifier.target.kind'){row.modifier.target=value==='tag'?{kind:'tag',tag:[]}:{kind:'entity',ref:{kind:'global',id:'*'}};}
    else if(path==='modifier.target.ref.kind'){row.modifier.target.ref={kind:value,id:'*'};}
    else if(path==='flow.target.kind'){row.flow.target=value==='root'?{kind:value}:{kind:value,id:''};if(value!=='spot')delete row.flow.lane;}
    else if(path==='graphId'){row.graphId=value;row.nodeId='';}
    else if(path==='target.entityKind')row.target=value==='areaMapNode'?{entityKind:value,mapId:'',nodeId:'',target:row.target.target}:{entityKind:value,entityId:'',target:row.target.target};
    else if(path==='target.mapId'){row.target.mapId=value;row.target.nodeId='';}
    else if(path==='host.kind'){row.host=value==='spot'?{kind:value,id:''}:{kind:value,mapId:'',nodeId:''};row.definition=definitionSeed(value==='spot'?'parkInit':'attemptAreaTravel',row.definition.id);}
    else if(path==='host.mapId'){row.host.mapId=value;row.host.nodeId='';row.definition=definitionSeed(mapFor(value)?.type==='atlas'?'selectInit':'attemptAreaTravel',row.definition.id);}
    else if(path==='definition.kind'){row.definition={...definitionSeed(value,row.definition.id),condition:row.definition.condition,requiresOwned:row.host.kind==='spot'?row.definition.requiresOwned:undefined};}
    else if(path==='definition.requiresOwned')row.definition.requiresOwned=value==='true';
    else if(path==='definition.amount')row.definition.amount=Number(value);
    else if(path==='definition.discovery.targets'&&input instanceof HTMLSelectElement){
      row.definition.discovery??={selectors:[]};
      const targets=Array.from(input.selectedOptions,x=>x.value);if(targets.length)row.definition.discovery.targets=targets;else delete row.definition.discovery.targets;
    }
    else{
      const parts=path.split('.'),leaf=parts.pop()!;let owner=row;
      for(const part of parts)owner=owner[part];
      if(path==='network.areaIds'&&input instanceof HTMLSelectElement)owner[leaf]=Array.from(input.selectedOptions,x=>x.value);
      else if(path==='modifier.target.tag')owner[leaf]=value.split('/').filter(Boolean);
      else if(['value','min','max'].includes(leaf)){
        if(value===''&&['min','max'].includes(leaf))delete owner[leaf];
        else{try{owner[leaf]=JSON.parse(value);}catch{owner[leaf]=value;}}
      }else if(!value&&['label','resource','multiplierId','mapEntryLabel'].includes(leaf))delete owner[leaf];else owner[leaf]=value;
    }
    // Rebuild only when a field changes the form's shape.
    if(['kind','modifier.target.kind','modifier.target.ref.kind','modifier.category','flow.target.kind','graphId','target.entityKind','target.mapId','host.kind','host.mapId','definition.kind'].includes(path))panel.querySelector('[data-affector-form]')!.innerHTML=render();
  });
  panel.addEventListener('click',event=>{
    const discovery=(event.target as Element|null)?.closest<HTMLElement>('[data-provided-discovery]');
    if(discovery&&row.kind==='functionality'&&row.host.kind==='mapNode'&&row.definition.kind==='investigate'){
      const mapId=row.host.mapId;
      const read=()=>{
        const map=mapFor(mapId);if(!map)return;
        const matches=(ctx.authoringProjectIndex?.candidates('areaMaps')??[]).filter(r=>r.declaration.key===mapId);
        const source=matches[0];
        return {map,identity:JSON.stringify([source?.recordId,source?.revision,source?.declaration.record.occurrenceId,map])};
      };
      openMapDiscoveryPicker(ctx,discoveryModal,discovery,mapId,read,row.definition.discovery,value=>{
        row.definition.discovery=value;
        if(panel.isConnected)panel.querySelector('[data-affector-form]')!.innerHTML=render();
      },()=>panel.isConnected&&discovery.isConnected&&row.host.kind==='mapNode'&&row.host.mapId===mapId&&row.definition.kind==='investigate');
      return;
    }
    const button=(event.target as Element|null)?.closest<HTMLElement>('[data-provided-condition]');
    if(!button||row.kind!=='functionality')return;
    openConditionDialog(conditionModal,ctx,button,{purpose:'spot.function',label:'操作条件',original:row.definition.condition,beforeRemove:()=>{},onClose:()=>{if(panel.isConnected)panel.querySelector('[data-affector-form]')!.innerHTML=render();},commit:value=>{row.definition.condition=value;return undefined;}});
  });
  return panel;
}
