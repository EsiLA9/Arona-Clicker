import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { AreaMapDef } from '../../data-services/contracts/area-map';
import type { AreaDef } from '../../data-services/contracts/world';
import { normalizeAreaMap } from '../../data-services/contracts/map-node-art-migration';
import { resolveAreaMapOwners } from '../../data-services/registry/area-map-ownership';
import type { UIContext } from '../runtime/context';
import { neoAction, neoSelectControl } from '../components/shared/neo-controls';
import { neoRelationCard,neoRelationRow } from '../components/shared/neo-relation-card';
import { encodedTarget } from '../workspace/neo-author-relations';
import type { AuthorFileView } from '../workspace/author-view-contracts';
import type { WorldFields } from './world-edit-model';
import { areaNeighbors } from './working-area';

type Row=ReturnType<AuthoringProjectIndex['candidates']>[number];
type Choice={value:string;label:string;disabled?:boolean};
type Field='initId'|'navigationMapId';
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const indexRows=(index:AuthoringProjectIndex,table:string)=>{
  const groups=new Map<string,Row[]>();
  for(const row of index.candidates(table))if(row.declaration.key){
    const list=groups.get(row.declaration.key)??[];list.push(row);groups.set(row.declaration.key,list);
  }
  return groups;
};

// Immutable working-index snapshots already have revision-aware replacement.
const snapshots=new WeakMap<AuthoringProjectIndex,ReturnType<typeof buildScope>>();
function buildScope(index:AuthoringProjectIndex) {
  const areaRows=indexRows(index,'areas'), mapRows=indexRows(index,'areaMaps'), initRows=indexRows(index,'inits');
  const areas=new Map<string,AreaDef>(),maps=new Map<string,AreaMapDef>();
  for(const [id,rows] of areaRows)if(rows.length===1){
    const a=rows[0].declaration.record.value;
    if(object(a)&&typeof a.initId==='string')areas.set(id,a as unknown as AreaDef);
  }
  const bad=new Set<string>();
  for(const [id,rows] of mapRows)if(rows.length===1){
    const m=normalizeAreaMap(rows[0].declaration.record.value);
    if(!object(m)||(m.type!==undefined&&m.type!=='area'&&m.type!=='atlas')||!Array.isArray(m.nodes)||m.nodes.some(n=>!object(n)||n.action!==undefined
      ||n.functionalities!==undefined&&(!Array.isArray(n.functionalities)||n.functionalities.some(f=>!object(f))))){bad.add(id);continue;}
    maps.set(id,m as unknown as AreaMapDef);
  }
  const owners=resolveAreaMapOwners(maps,areas);
  // A missing target leaves ownership uncertain, including the linked map component.
  for(const [id,map] of maps)if(map.type!=='atlas')for(const node of map.nodes)for(const fn of node.functionalities??[]){
    if(fn.kind==='attemptAreaTravel'&&!areas.has(fn.areaId)||fn.kind==='openMap'&&(!maps.has(fn.mapId)||maps.get(fn.mapId)?.type==='atlas'))bad.add(id);
  }
  const badComponents=new Set([...bad].flatMap(id=>owners.get(id)?[owners.get(id)!]:[]));
  const ownerOf=(id:string)=>{const set=owners.get(id);return set?.size===1&&!badComponents.has(set)?[...set][0]:undefined;};
  return {areas,maps,areaRows,mapRows,initRows,ownerOf};
}
function scopeOf(index:AuthoringProjectIndex|undefined){
  if(!index)return;
  let snapshot=snapshots.get(index);
  if(!snapshot){snapshot=buildScope(index);snapshots.set(index,snapshot);}
  return snapshot;
}
function uniqueChoice(index:AuthoringProjectIndex,owner:string,table:string,id:string,rows:readonly Row[]):Choice|undefined {
  if(rows.length!==1)return;
  const found=index.resolveReference(owner,[table],id);
  if(found.kind!=='unique'||found.row.declaration!==rows[0].declaration)return;
  return {value:id,label:found.row.declaration.name||id};
}
export function neoAreaReferenceChoices(index:AuthoringProjectIndex|undefined,owner:string,area:Record<string,unknown>,field:Field):Choice[]{
  const scope=scopeOf(index);
  if(!index||!scope)return [];
  const rows=field==='initId'?scope.initRows:scope.mapRows;
  return [...rows].flatMap(([id,values])=>{
    if(field==='navigationMapId'&&(typeof area.initId!=='string'||scope.ownerOf(id)!==area.initId))return [];
    const found=uniqueChoice(index,owner,field==='initId'?'inits':'areaMaps',id,values);
    return found?[found]:[];
  });
}
function neoNeighborChoices(index:AuthoringProjectIndex|undefined,owner:string,area:Record<string,unknown>):Choice[]{
  const scope=scopeOf(index);
  if(!scope||!index)return [];
  return [...scope.areaRows].flatMap(([id,rows])=>{
    if(id===area.id||scope.areas.get(id)?.initId!==area.initId)return [];
    const choice=uniqueChoice(index,owner,'areas',id,rows);
    return choice?[choice]:[];
  });
}
export function isNeoAreaNeighbor(index:AuthoringProjectIndex|undefined,owner:string,area:Record<string,unknown>,id:string,revision?:number):boolean {
  if(!index||typeof area.id!=='string')return false;
  const own=index.resolve({recordId:owner,table:'areas',key:area.id});
  return own.kind==='unique'&&(revision===undefined||own.row.revision===revision)&&neoNeighborChoices(index,owner,area).some(row=>row.value===id);
}

/** Refuse a move that would rewrite the meaning of another declaration. Never repair foreign records here. */
export function validateNeoAreaField(index:AuthoringProjectIndex|undefined,owner:string,area:Record<string,unknown>,field:Field,next:string,revision?:number):string|undefined {
  if(next===String(area[field]??''))return;
  if(field==='navigationMapId'&&!next)return; // Clear the authored reference, including a missing target.
  const scope=scopeOf(index);
  if(!scope||!index||typeof area.id!=='string')return '当前作者关系尚未就绪，请重新选择。';
  const current=index.resolve({recordId:owner,table:'areas',key:area.id});
  if(current.kind!=='unique')return '当前区域声明不唯一。';
  if(revision!==undefined&&current.row.revision!==revision)return '当前作者索引已变化，请重新选择。';
  if(!neoAreaReferenceChoices(index,owner,area,field).some(row=>row.value===next))
    return field==='initId'?'所选世界线不存在、目标不唯一或作者范围未覆盖。':'导航图必须为有明确归属的同世界线普通地图。';
  if(field==='navigationMapId')return;
  for(const [id,rows] of scope.initRows)if(id!==next&&rows.some(row=>{
    const value=row.declaration.record.value;
    return object(value)&&Array.isArray(value.defaultAreas)&&value.defaultAreas.includes(area.id);
  }))return '旧世界线默认名单仍引用本区域，请先处理：'+id;
  const outgoing=areaNeighbors(area.adjacentAreaIds);
  if(!outgoing)return '当前相邻区域原文无法读取，请先修正。';
  for(const id of outgoing)if(scope.areas.get(id)?.initId!==next)
    return '本区域仍有不属于目标世界线的相邻区域：'+id;
  for(const [id,rows] of scope.areaRows)if(id!==area.id&&rows.some(row=>{
    const value=row.declaration.record.value;
    if(!object(value)||value.initId===next)return false;
    return Array.isArray(value.adjacentAreaIds)&&value.adjacentAreaIds.includes(area.id);
  }))return '其他区域仍有跨世界线相邻引用：'+id;
  if(typeof area.navigationMapId==='string'&&scope.ownerOf(area.navigationMapId)!==next)
    return '先清除或修改仍属于旧世界线的导航图：'+area.navigationMapId;
  for(const [id,map] of scope.maps)if(map.type!=='atlas'&&map.nodes.some(node=>
    node.functionalities?.some(fn=>fn.kind==='attemptAreaTravel'&&fn.areaId===area.id))&&scope.ownerOf(id)!==next)
    return '另有普通地图仍以本区域为移动目标，请先处理：'+id;
  // Raw indexed declarations whose syntax failed the scope projection can still point here.
  for(const edge of index.references(current.row.declaration,'in').incoming){
    if(edge.source.table==='areaMaps'&&edge.source.path?.includes('.areaId')
      &&(!edge.source.key||scope.ownerOf(edge.source.key)!==next))return '存在尚未核实或旧世界线的地图引用：'+(edge.source.key??edge.source.source.path);
  }
}
export function renderNeoAreaTopology(ctx:UIContext,working:WorldFields,view:AuthorFileView|undefined,readOnly:boolean):string {
  const e=ctx.escapeHtml,neighbors=areaNeighbors(working.value.adjacentAreaIds);
  if(!neighbors)return '<p role="status">相邻区域原文无法读取，请在作者文件中修正。</p>';
  const choices=!readOnly&&working.copy?neoNeighborChoices(ctx.authoringProjectIndex,working.copy.recordId,working.value):[];
  const available=choices.filter(row=>!neighbors.includes(row.value));
  const relations=readOnly?undefined:view?.relations?.();
  const rows=neighbors.map((id,index)=>{
    const relation=relations?.outgoing.find(row=>row.reference.source.path==='$.adjacentAreaIds['+index+']');
    const address=relation&&encodedTarget(view?.generation??-1,'out',relation);
    const ref=neoRelationCard(ctx,address?'type="button" data-author-semantic-reference="'+e(address)+'"':'type="button" disabled',
      '<span>'+e(relation?.label??id)+'</span>',address?id:readOnly?'原声明': '无法确认目标',Boolean(address));
    return neoRelationRow('<div data-area-edge-id="'+e(id)+'">'+ref+
      (!readOnly?neoAction(ctx,'移除','data-area-edge-action="remove"'):'')+'</div>');
  }).join('');
  return '<section data-neo-area-topology data-editor-key="ias-area-topology" class="neo-relations"><h3>相邻区域</h3>'
    +(rows||'<p>暂无相邻区域。</p>')+(!readOnly?neoSelectControl(ctx,'data-area-edge-target','',[
      {id:'',label:'选择同世界线区域'},...available.map(row=>({id:row.value,label:row.label}))])
      +neoAction(ctx,'添加','data-area-edge-action="add"'+(available.length?'':' disabled')):'')
    +'<p role="status" data-area-edge-status></p></section>';
}
