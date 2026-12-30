import {normalizeAreaMap} from '../../data-services/contracts/map-node-art-migration';
import {mapBody} from '../components/map/area-map-geometry';
import { constellationIssue,mapFunctionTarget,mapDiscoveryFacts,type AreaMapDef } from '../../data-services/contracts/area-map';
import type { PicDef } from '../../data-services/contracts/pic';
import { projectRecord } from '../../data-services/datapack/project-source';
import type { CanvasNode, CanvasResources } from '../components/map/area-map-workspace';
import type { AuthorDeclarationView } from './author-view-contracts';
import { entityRows,resolveEntityDocument, type EntityRow } from './entity-document';
import type { EntitySources } from './entity-sources';
import { editorPackSources, runtimePackAvailable } from './runtime-pack-source';
import { readPictureUrl } from './pic-preview';

type Table = 'areas'|'areaMaps'|'pics'|'inits'|'enhancements'|'themes'|'colorGroups';
type Reference = {label:string; theme?:import('../../engine/types/theme').ThemeDef; group?:import('../../data-services/contracts/color').ColorGroupDef; map?:AreaMapDef; picture?:PicDef; url?:string};
type Lookup = (table:Table,id:string)=>Promise<Reference|undefined>;

export function authorMapLookup(ctrl:EntitySources, row:EntityRow, declaration?:AuthorDeclarationView):Lookup {
  const mode = declaration?.mode ?? 'current';
  const rows = new Map<string,EntityRow|null>();
  if (mode === 'current') {
    for (const item of entityRows(ctrl,['areas','areaMaps','pics','inits','enhancements','themes','colorGroups'])) {
      const key = item.table+':'+item.key;
      rows.set(key,rows.has(key)?null:item);
    }
  }
  const revision=ctrl.packs.getRunningPackRevision?.();
  return async (table,id) => {
    if(!runtimePackAvailable(ctrl.packs,row.record,revision))return;
    let item = rows.get(table+':'+id);
    let source;
    if(mode==='current'){
      // The author index can be between revisions immediately after a save.
      // Reuse exact working-file resolution rather than showing incorrect IDs for a ready map.
      const candidates=editorPackSources(ctrl.packs).flatMap(pack=>{
        const value=resolveEntityDocument(ctrl,{record:pack.packRecordId,table,key:id});
        return value?[value]:[];
      });
      if(candidates.length===1)item=candidates[0];
      else if(candidates.length>1)item=null;
      else if(item&&ctrl.runtime?.workingCopies?.get(item.record)?.revision!==undefined&&
        ctrl.runtime.workingCopies.get(item.record)?.revision!==item.revision)item=undefined;
    }
    if (mode !== 'current' && declaration) {
      const session = ctrl.runtime?.getAuthorContentSession?.();
      const result = await session?.probe({...declaration.key,type:table,id},mode,declaration.source);
      if (result?.kind !== 'ready' || result.source.recordId !== row.record ||
          result.source.recordEpoch !== declaration.source?.recordEpoch) return;
      const value = projectRecord(result.value);
      if (!value) return;
      source = result.source;
      item = {record:row.record,table,key:id,source:source.label,value,label:String(value.name??value.label??id)};
    }
    if (!item || !runtimePackAvailable(ctrl.packs,row.record,revision) || !runtimePackAvailable(ctrl.packs,item.record,revision)) return;
    if(table==='themes')return {label:item.label,theme:item.value.theme as import('../../engine/types/theme').ThemeDef};
    if(table==='colorGroups')return {label:item.label,group:item.value as unknown as import('../../data-services/contracts/color').ColorGroupDef};
    if(table==='areaMaps')return {label:item.label,map:item.value as unknown as AreaMapDef};
    if (table !== 'pics') return {label:item.label};
    return {label:item.label,picture:item.value as unknown as PicDef,url:await readPictureUrl(ctrl,item,mode,source)};
  };
}

export async function projectAuthorMap(map:AreaMapDef, lookup:Lookup) {
  map=normalizeAreaMap(map);
  const refs = new Map<string,Promise<Reference|undefined>>();
  function read(table:Table,id:string) {
    const key = table+':'+id;
    if (!refs.has(key)) refs.set(key,lookup(table,id).catch(()=>undefined));
    return refs.get(key)!;
  }
  const pictures = new Map<string,Reference>();
  const nodes:CanvasNode[] = [];
  const counts=new Map<string,number>();
  for(const node of map.nodes)counts.set(node.id,(counts.get(node.id)??0)+1);
  const relations = await Promise.all(map.nodes.map(async node=>{
    const functions=await Promise.all((node.functionalities??[]).map(async action=>{
      const target=mapFunctionTarget(action);
      if(!target)return {action,target:undefined};
      const ref=await read(target.table,target.id);
      return {action,target:{...target,label:ref?.label??target.id,available:!!ref}};
    }));
    const target=functions.length===1?functions[0].target:undefined;
    const icon=node.appearance?.art?.kind==='picture'?node.appearance.art.picId:undefined;
    const pic=icon?await read('pics',icon):undefined;
    const issues:string[] = [];
    let constellation:CanvasNode['constellation'];
    const c=node.appearance?.constellation, invalid=constellationIssue(c);
    if(invalid)issues.push(invalid+'；不显示缩影');
    else if(c?.enabled && c.target){
      const m=(await read('areaMaps',c.target.graphId))?.map;
      if(m?.type!=='atlas'||!m.nodes.some(n=>n.id===c.target?.nodeId))issues.push('星座预览目标不可用：'+c.target.graphId+' / '+c.target.nodeId);
      else constellation={graphId:m.id,targetId:c.target.nodeId,offset:c.offset,scale:c.scale,renderLink:!!c.renderLink,
        nodes:m.nodes.filter(n=>Number.isFinite(n.position?.x)&&Number.isFinite(n.position?.y)).map(n=>({id:n.id,position:mapBody(n)})),edges:m.edges};

    }
    for(const f of functions)if(f.target&&!f.target.available)issues.push('功能 '+f.action.id+' 的目标不可用：'+f.target.id);
    if(new Set(functions.map(f=>f.action.id)).size!==functions.length)issues.push('功能局部 ID 重复');
    if(map.type==='atlas'&&node.reveal&&Object.keys(node.reveal).length&&!functions.length)issues.push('星图独立节点的揭示规则尚未支持，游戏中隐藏。');
    if('actionCondition' in node||'action' in node)issues.push('旧动作条件无法无损迁移，请保留源文件。');
    if (icon && !pic?.url) issues.push('图片不可用：'+icon);
    if (icon && pic?.url) pictures.set(icon,pic);
    const duplicate=(counts.get(node.id)??0)>1;
    if(duplicate)issues.push('重复局部 ID');
    const drawable = !duplicate && Number.isFinite(node.position?.x) && Number.isFinite(node.position?.y);
    if (!drawable && !duplicate) issues.push('无效坐标');
    return {node,functions,drawable,duplicate,issues,constellation,related:[] as string[],name:node.name??target?.label??node.id,target};
  }));
  const index = new Map(relations.filter(row=>!row.duplicate).map(row=>[row.node.id,row]));
  for (const {node,name,drawable,constellation} of relations) if (drawable) {
    nodes.push({id:node.id,name,constellation,description:node.description,position:node.position,ready:true,
      appearance:{...node.appearance}});
  }
  const issues = relations.flatMap(row=>row.issues.map(message=>row.node.id+' · '+message));
  const background=map.background;
  if(background?.picId){
    const pic=await read('pics',background.picId);
    if(pic?.url)pictures.set(background.picId,pic);
    else issues.push('底图不可用：'+background.picId);
  }
  const edges = [];
  for (const {fromNodeId,toNodeId,ground} of map.edges) {
    const a=index.get(fromNodeId), b=index.get(toNodeId);
    if (!a || !b) {
      issues.push('断边：'+fromNodeId+' — '+toNodeId);
      continue;
    }
    a.related.push(toNodeId);
    b.related.push(fromNodeId);
    if (a.drawable && b.drawable) edges.push({fromNodeId,toNodeId,...(ground!==undefined?{ground}:{})});
  }
    if(map.initId&&!(await read('inits',map.initId)))issues.push('所属世界线不可用：'+map.initId);
    const theme=map.themeId?(await read('themes',map.themeId))?.theme:undefined;
    const themeGroup=theme?.colorGroupId?(await read('colorGroups',theme.colorGroupId))?.group:undefined;
    if(map.themeId&&!theme)issues.push('地图主题不可用：'+map.themeId);
    const references=new Map<string,Reference>();
  for(const [key,promise] of refs){const entry=await promise;if(entry)references.set(key,entry);}
  const pics:CanvasResources['pics'] = {
    defOf:id=>pictures.get(id)?.picture,
    urlOf:id=>id ? pictures.get(id)?.url : undefined,
  };
  return {map,references,theme,themeGroup,view:{name:map.name,background,nodes,edges},relations,index,issues,pics};
}

export type KnowledgePreview='author'|'unknown'|'existence'|'name'|'utility'|'condition'|'all'|'entry';
export type DiscoveryPreviewStep={nodeId:string;functionId:string};
/** Pure author preview: no runtime queries, writes or knowledge registration. */
export function projectKnowledgePreview(projection:Awaited<ReturnType<typeof projectAuthorMap>>,mode:KnowledgePreview,steps:readonly DiscoveryPreviewStep[]=[]){
  const {map,view}=projection;
  if(mode==='author'||mode==='all')return {view,nameKnown:true};
  const discovered=new Set<string>();
  const key=(id:string,face:string)=>JSON.stringify([id,face]);
  const known=(rules:AreaMapDef['reveal'],target:'existence'|'name'|'utility'|'condition',nodeId?:string)=>
    !rules?.[target]||(mode==='entry'?nodeId!==undefined&&discovered.has(key(nodeId,target)):mode===target||target==='existence'&&mode!=='unknown');
  if(mode==='entry'){
    const apply=(discovery:import('../../data-services/contracts/area-map').MapNodeDiscovery|undefined)=>{
      if(!discovery)return;
      for(const fact of mapDiscoveryFacts(map,discovery)??[])if(fact.entityKind==='areaMapNode')discovered.add(key(fact.nodeId,fact.target));
    };
    apply(map.firstEntryDiscovery);
    // Simulate the effect of a successful explicit investigation, without
    // guessing live condition values, registering knowledge or writing progress.
    for(const step of steps){
      const node=map.nodes.find(n=>n.id===step.nodeId);
      if(!node||!known(node.reveal,'existence',node.id)||!known(node.reveal,'utility',node.id)
        ||map.type==='atlas'&&!known(node.reveal,'name',node.id))continue;
      const f=node.functionalities?.find(f=>f.id===step.functionId);
      if(f?.kind==='investigate')apply(f.discovery);
    }
  }
  const present=mode==='entry'||known(map.reveal,'existence'),nameKnown=present&&known(map.reveal,'name'),utility=present&&known(map.reveal,'utility');
  const definitions=new Map(map.nodes.map(n=>[n.id,n]));
  const nodes=present?view.nodes.flatMap(node=>{
    const rule=definitions.get(node.id)?.reveal;
    if(!known(rule,'existence',node.id))return [];
    const identity=known(rule,'name',node.id),content=known(rule,'utility',node.id);
    return[{...node,name:identity?node.name:'未知节点',description:identity&&content?node.description:undefined,
      appearance:identity?node.appearance:{},constellation:identity&&content?node.constellation:undefined}];
  }):[];
  const ids=new Set(nodes.map(n=>n.id));
  return {nameKnown,view:{...view,name:nameKnown?view.name:present?'未知地图':'地图尚未发现',
    background:nameKnown&&utility?view.background:undefined,nodes,edges:view.edges.filter(e=>ids.has(e.fromNodeId)&&ids.has(e.toNodeId))}};
}
