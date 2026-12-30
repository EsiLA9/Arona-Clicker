import {assertLoadedReferenceIndex,captureEntityDeletionScope} from '../../data-services/datapack/delete-working-entity';
import {normalizeAreaMap} from '../../data-services/contracts/map-node-art-migration';
import { constellationIssue, type AreaMapDef, type AreaMapNodeDef, type MapNodeDiscovery } from '../../data-services/contracts/area-map';
import { validateAreaMapShapes } from '../../data-services/registry/area-map-validation';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { editorPackSources, runtimePackAvailable } from './runtime-pack-source';
import type { EntityWorkbenchActions } from './entity-sources';
import { setEntityInput, type EntityRow, type EntityDraft, entityInputConflict } from './entity-document';

export interface NeoMapNodeEditor {
  readonly map: AreaMapDef;
  readonly path: string;
  referenceImpact(id:string): {edges:string[];local:string[];external:string[]};
  generation(): number;
  writable(): boolean;
  canRetry(): boolean;
  editMap(patch: Partial<Omit<AreaMapDef,'id'|'type'|'nodes'|'edges'>>): void;
  edit(id: string, patch: Partial<Omit<AreaMapNodeDef,'id'>>): void;
  editNodes(patches:readonly {id:string;patch:Partial<Omit<AreaMapNodeDef,'id'>>}[]):void;
  create(node: AreaMapNodeDef): void;
  copy(id: string, newId: string): void;
  removalImpact(id: string): string[];
  rename(id: string, newId: string): Promise<void>;
  remove(id: string): Promise<void>;
  save(): Promise<void>;
  status(): string;
}

type NodeRef = { kind?:unknown; entityKind?:unknown; graphId?:unknown; mapId?:unknown; nodeId?:unknown };
/** Resolve local discovery selectors only through the provided function's
 * actual qualified host. Both group and node editing use the same search. */
export function providedMapDiscoveryReferences(value:unknown,mapId:string,target:{kind:'node'|'group';id:string},path='$'):string[]{
  if(!value||typeof value!=='object')return [];
  const r=value as {kind?:unknown;host?:{kind?:string;mapId?:string};definition?:{kind?:string;discovery?:MapNodeDiscovery}};
  const selectors=r.kind==='functionality'&&r.host?.kind==='mapNode'&&r.host.mapId===mapId&&r.definition?.kind==='investigate'
    ?r.definition.discovery?.selectors:undefined;
  const direct=Array.isArray(selectors)?selectors.flatMap((s,i)=>s&&(
    target.kind==='node'&&s.kind==='node'&&s.nodeId===target.id||target.kind==='group'&&s.kind==='group'&&s.groupId===target.id
  )?[path+'.definition.discovery.selectors['+i+']']:[]):[];
  return [...direct,...Object.entries(value).flatMap(([k,v])=>providedMapDiscoveryReferences(v,mapId,target,Array.isArray(value)?path+'['+k+']':path+'.'+k))];
}
/** Match actual qualified addresses, not bare IDs or equal entity targets. */
function qualifiedNodeReferences(value:unknown,mapId:string,id:string,path:string):string[]{
  if(!value||typeof value!=='object')return [];
  const r=value as NodeRef;
  const own=r.nodeId===id&&(r.graphId===mapId||(r.entityKind==='areaMapNode'||r.kind==='mapNode')&&r.mapId===mapId);
  return [...(own?[path]:[]),...Object.entries(value).flatMap(([k,v])=>qualifiedNodeReferences(v,mapId,id,Array.isArray(value)?path+'['+k+']':path+'.'+k))];
}
export function mapNodeReferences(value:unknown,mapId:string,id:string,path='$'):string[]{
  return [...qualifiedNodeReferences(value,mapId,id,path),...providedMapDiscoveryReferences(value,mapId,{kind:'node',id},path)];
}
/** Keep local group membership and discovery selectors attached to the actual
 * node across rename/removal. Invalid empty referenced groups require an explicit
 * author choice rather than silently deleting a discovery operation. */
export function rewriteMapDiscoveryNodeReferences(map:AreaMapDef,id:string,replacement?:string):AreaMapDef{
  const edit=(d:MapNodeDiscovery,path:string):MapNodeDiscovery=>{
    const selectors=d.selectors.flatMap(s=>s.kind==='node'&&s.nodeId===id?(replacement?[{...s,nodeId:replacement}]:[]):[s]);
    if(!selectors.length)throw Error(path+' 只引用了待删除节点，请先修改发现名单。');
    return {...d,selectors};
  };
  const groups=map.nodeGroups?.map(g=>({...g,nodeIds:g.nodeIds.flatMap(member=>member===id?(replacement?[replacement]:[]):[member])}));
  const empty=new Set(groups?.filter(g=>!g.nodeIds.length).map(g=>g.id));
  const rewrite=(d:MapNodeDiscovery,path:string)=>{
    const result=edit(d,path);
    if(result.selectors.some(s=>s.kind==='group'&&empty.has(s.groupId)))throw Error(path+' 引用了将变空的节点组，请先修改发现名单。');
    return result;
  };
  const nodes=map.nodes.map(node=>({...node,
    ...(node.functionalities?{functionalities:node.functionalities.map(fn=>fn.kind==='investigate'
      ?{...fn,discovery:rewrite(fn.discovery,'节点 '+node.id+' / 操作 '+fn.id)}:fn)}:{})}));
  return {...map,nodes,...(groups?{nodeGroups:groups.filter(g=>g.nodeIds.length>0)}:{}),
    ...(map.firstEntryDiscovery?{firstEntryDiscovery:rewrite(map.firstEntryDiscovery,'首次进入发现名单')}: {})};
}
function discoveryNodeImpacts(map:AreaMapDef,id:string):string[]{
  const out=(map.nodeGroups??[]).filter(g=>g.nodeIds.includes(id)).map(g=>'节点组：'+(g.name??g.id));
  if(map.firstEntryDiscovery?.selectors.some(s=>s.kind==='node'&&s.nodeId===id))out.push('首次进入发现名单');
  for(const n of map.nodes)for(const f of n.functionalities??[])if(f.kind==='investigate'&&f.discovery.selectors.some(s=>s.kind==='node'&&s.nodeId===id))out.push('节点 '+n.id+' / 调查 '+f.id);
  return out;
}
function uniqueNode(map:AreaMapDef,id:string):AreaMapNodeDef {
  const matches=map.nodes.filter(n=>n.id===id);
  if(matches.length!==1)throw Error('该节点不存在或 ID 重复，不能修改。');
  return matches[0];
}
function assertNewId(map:AreaMapDef,id:string) {
  const pattern=map.type==='atlas'?/^[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)*$/:/^[a-zA-Z0-9_-]+$/;
  if(!pattern.test(id)||map.nodes.some(n=>n.id===id))throw Error('局部 ID 格式无效或已存在。');
}
export function projectMapNodeDraft(row:EntityRow,draft:EntityDraft):AreaMapDef {
  const value={...row.value};
  for(const key of ['nodes','edges','name','description','atlasRoot','collection','background','openCondition','reveal','themeId','initId','nodeGroups','firstEntryDiscovery']){
    const input=draft.inputs.get(key);
    if(input) { try { if(input.text==='')delete value[key];else value[key]=['name','description','collection','themeId','initId'].includes(key)?input.text:JSON.parse(input.text); } catch { /* Preserve malformed text in the document draft, not the canvas. */ } }
  }
  return normalizeAreaMap(value) as unknown as AreaMapDef;
}
export function createNeoMapNodeEditor(ctrl:EntityWorkbenchActions,row:EntityRow,draft:EntityDraft,
  copy:PackWorkingCopy,mayWrite:()=>boolean,changed:()=>void,save:()=>Promise<void>,retryable:()=>boolean=()=>false):NeoMapNodeEditor {
  const current=()=>projectMapNodeDraft(row,draft);
  const revision=ctrl.packs.getRunningPackRevision?.();
  const writable=()=>mayWrite()&&runtimePackAvailable(ctrl.packs,row.record,revision)&&ctrl.runtime?.workingCopies.get(row.record)===copy;
  function guard(){
    if(!writable())throw Error('当前地图来源或版本已变化，请重新打开。');
    for(const [key,input] of draft.inputs)if(entityInputConflict(row,input,key,copy))
      throw Error('地图工作稿已变化，未保存输入仍保留。');
  }
  function stage(next:AreaMapDef){
    guard();
    validateAreaMapShapes([next],m=>{throw Error(m)});
    const old=current();
    for(const group of old.nodeGroups??[])if(!(next.nodeGroups??[]).some(g=>g.id===group.id)){
      const refs=externalReferences(value=>providedMapDiscoveryReferences(value,old.id,{kind:'group',id:group.id}));
      if(refs.length)throw Error('节点组 '+group.id+' 仍有外部调查引用：'+refs.join('；'));
    }
    const index=ctrl.index();
    const lookup=(table:string,id:string)=>{
      const r=index?.resolveReference(row.record,[table],id);
      if(r?.kind!=='unique')throw Error('引用缺失或存在歧义：'+id);
      return r.row.declaration.record.value as Record<string,unknown>;
    };
    if(next.initId&&next.initId!==old.initId)lookup('inits',next.initId);
    if(next.themeId&&next.themeId!==old.themeId)lookup('themes',next.themeId);
    if(next.background?.picId&&next.background.picId!==old.background?.picId)lookup('pics',next.background.picId);
    for(const node of next.nodes){
      const previous=old.nodes.find(n=>n.id===node.id);
      for(const action of node.functionalities??[]){
        if(JSON.stringify(action)===JSON.stringify(previous?.functionalities?.find(f=>f.id===action.id)))continue;
        if(action?.kind==='selectInit')lookup('inits',action.initId);
        else if(action?.kind==='selectEnhancement'){
          const value=lookup('enhancements',action.enhancementId);
          if((value.attachment as {kind?:string}|undefined)?.kind!=='global')throw Error('请选择全局强化。');
        }else if(action?.kind==='attemptAreaTravel')lookup('areas',action.areaId);
        else if(action?.kind==='openMap'&&lookup('areaMaps',action.mapId).type==='atlas')throw Error('区域地图不能打开星图。');
      }
      const art=node.appearance;
      if(art?.art?.kind==='picture'&&JSON.stringify(art.art)!==JSON.stringify(previous?.appearance?.art))lookup('pics',art.art.picId);
      if(JSON.stringify(art?.constellation)!==JSON.stringify(previous?.appearance?.constellation)){
        const c=art?.constellation;const issue=constellationIssue(c);if(issue)throw Error(issue);
        if(c?.enabled&&c.target){
          const m=c.target.graphId===next.id?next:lookup('areaMaps',c.target.graphId) as unknown as AreaMapDef;
          if(m.type!=='atlas'||!m.nodes.some(n=>n.id===c.target!.nodeId))throw Error('星座预览目标不可用。');
        }
      }
      if(JSON.stringify(art?.sourceBackdrop)!==JSON.stringify(previous?.appearance?.sourceBackdrop)){
        const b=art?.sourceBackdrop;
        if(b&&(!Number.isFinite(b.offset?.x)||!Number.isFinite(b.offset?.y)||!Number.isFinite(b.scale)||b.scale<=0))throw Error('回望来源图须有有效坐标及正数比例。');
      }
    }
    for(const key of ['nodes','edges','name','description','atlasRoot','collection','background','openCondition','reveal','themeId','initId','nodeGroups','firstEntryDiscovery'] as const){
      const encode=(value:unknown)=>['name','description','collection','themeId','initId'].includes(key)?String(value??''):JSON.stringify(value)??'';
      const text=encode(next[key]);
      if(text===encode(current()[key]))continue;
      setEntityInput(draft,row,key,text,copy);
      if(text===encode(row.value[key]))draft.inputs.delete(key);
    }
    if(!draft.inputs.size)return;
    // Accept the valid edit now. Persistence and undo history belong to the shared working copy.
    // Only advance this mounted editor over a revision it actually produced.
    const promise=save();
    const accepted=ctrl.runtime?.workingCopies.get(row.record);
    if(accepted && accepted!==copy && !draft.inputs.size){
      copy=accepted;
      row={...row,revision:copy.revision,value:next as unknown as Record<string,unknown>};
    }
    void promise.catch(()=>{}); // The owner reports failures and retains the working copy for retry.
    changed();
  }
  function externalReferences(match:(value:unknown)=>readonly string[]){
    if(!runtimePackAvailable(ctrl.packs,row.record,revision))throw Error('地图来源已变化。');
    const copies=ctrl.runtime?.workingCopies;
    if(!copies)throw Error('作者工作副本不可用，不能确认节点引用。');
    const scope=()=>captureEntityDeletionScope(copies,editorPackSources(ctrl.packs),ctrl.packs.getRunningPackRevision?.());
    const index=assertLoadedReferenceIndex(scope(),scope,()=>ctrl.index());
    const selected=index.resolve({recordId:row.record,table:'areaMaps',key:row.key});
    if(selected.kind!=='unique'||selected.row.revision!==copy.revision||selected.row.declaration.record.source.path!==row.path)
      throw Error('作者索引无法唯一定位当前地图声明。');
    return index.search('').flatMap(item=>{
      const d=item.declaration;
      if(item.recordId===row.record&&d.record.table==='areaMaps'&&d.key===row.key)return [];
      return match(d.record.value).map(p=>[d.name||d.key,d.record.source.path,p].join(' · '));
    });
  }
  const external=(id:string)=>externalReferences(value=>mapNodeReferences(value,row.key,id));
  function referenceImpact(id:string) {
    const map=current();uniqueNode(map,id);
    return {edges:map.edges.filter(e=>e.fromNodeId===id||e.toNodeId===id).map(e=>'连线：'+e.fromNodeId+' → '+e.toNodeId),
      local:[...mapNodeReferences(map.nodes,map.id,id).map(p=>'本图引用：'+p),...discoveryNodeImpacts(map,id)],external:external(id)};
  }
  function impacts(id:string){const {edges,local,external}=referenceImpact(id);return [...edges,...local,...external];}
  function replace(id:string,node:AreaMapNodeDef){const map=current();uniqueNode(map,id);stage({...map,nodes:map.nodes.map(n=>n.id===id?node:n)})}
  return {
    get map(){return current()},path:row.path??row.key,referenceImpact,generation:()=>draft.editEpoch,writable,canRetry:()=>retryable(),
    status:()=>draft.message,
    editMap(patch){guard();stage({...current(),...patch});},
    edit(id,patch){guard();const node=uniqueNode(current(),id);replace(id,{...node,...patch,id})},
    editNodes(patches){guard();const map=current();for(const {id} of patches)uniqueNode(map,id);
      const updates=new Map(patches.map(row=>[row.id,row.patch]));if(updates.size!==patches.length)throw Error('同一节点不能重复修改。');
      stage({...map,nodes:map.nodes.map(n=>updates.has(n.id)?{...n,...updates.get(n.id),id:n.id}:n)});},
    create(node){guard();const map=current();assertNewId(map,node.id);stage({...map,nodes:[...map.nodes,structuredClone(node)]})},
    copy(id,newId){guard();const map=current();assertNewId(map,newId);stage({...map,nodes:[...map.nodes,{...structuredClone(uniqueNode(map,id)),id:newId}]})},
    removalImpact:impacts,
    async rename(id,newId){
      guard();const map=current();uniqueNode(map,id);if(id===newId)return;assertNewId(map,newId);
      const refs=external(id);if(refs.length)throw Error('外部引用需先调整：'+refs.join('；'));
      const nodes=map.nodes.map(n=>{
        const target=n.appearance?.constellation?.target;
        const renamed=n.id===id?{...n,id:newId}:n;
        return target?.graphId===map.id&&target.nodeId===id?{...renamed,appearance:{...n.appearance,
          constellation:{...n.appearance!.constellation!,target:{...target,nodeId:newId}}}}:renamed;
      });
      stage(rewriteMapDiscoveryNodeReferences({...map,nodes,edges:map.edges.map(e=>({...e,fromNodeId:e.fromNodeId===id?newId:e.fromNodeId,toNodeId:e.toNodeId===id?newId:e.toNodeId}))},id,newId));
    },
    async remove(id){
      guard();const map=current();uniqueNode(map,id);
      const refs=[...external(id),...mapNodeReferences(map.nodes.filter(n=>n.id!==id),map.id,id)];
      if(refs.length)throw Error('仍有节点引用：'+refs.join('；'));
      stage(rewriteMapDiscoveryNodeReferences({...map,nodes:map.nodes.filter(n=>n.id!==id),edges:map.edges.filter(e=>e.fromNodeId!==id&&e.toNodeId!==id)},id));
    },
    async save(){guard();const next=current();const old=row.value as unknown as AreaMapDef;for(const n of old.nodes)if(!next.nodes.some(v=>v.id===n.id)){const refs=external(n.id);if(refs.length)throw Error('已有新的外部引用，请重新核对：'+refs.join('；'));}await save()},

  };
}
