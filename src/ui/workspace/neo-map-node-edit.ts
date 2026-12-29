import {normalizeAreaMap} from '../../data-services/contracts/map-node-art-migration';
import { constellationIssue, type AreaMapDef, type AreaMapNodeDef } from '../../data-services/contracts/area-map';
import { validateAreaMapShapes } from '../../data-services/registry/area-map-validation';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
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
  create(node: AreaMapNodeDef): void;
  copy(id: string, newId: string): void;
  removalImpact(id: string): string[];
  rename(id: string, newId: string): Promise<void>;
  remove(id: string): Promise<void>;
  save(): Promise<void>;
  status(): string;
}

type NodeRef = { kind?:unknown; entityKind?:unknown; graphId?:unknown; mapId?:unknown; nodeId?:unknown };
/** Match actual qualified addresses, not bare IDs or equal entity targets. */
export function mapNodeReferences(value: unknown, mapId: string, id: string, path='$'): string[] {
  if (!value || typeof value !== 'object') return [];
  const r = value as NodeRef;
  const own = r.nodeId === id && (r.graphId === mapId || (r.entityKind==='areaMapNode'||r.kind==='mapNode')&&r.mapId===mapId);
  return [...(own ? [path] : []), ...Object.entries(value).flatMap(([k,v]) =>
    mapNodeReferences(v,mapId,id,Array.isArray(value)?path+'['+k+']':path+'.'+k))];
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
  for(const key of ['nodes','edges','name','description','atlasRoot','collection','background','openCondition','reveal','themeId','initId']){
    const input=draft.inputs.get(key);
    if(input) { try { if(input.text==='')delete value[key];else value[key]=['name','description','collection','themeId','initId'].includes(key)?input.text:JSON.parse(input.text); } catch { /* Preserve malformed text in the document draft, not the canvas. */ } }
  }
  return normalizeAreaMap(value) as unknown as AreaMapDef;
}
export function createNeoMapNodeEditor(ctrl:EntityWorkbenchActions,row:EntityRow,draft:EntityDraft,
  copy:PackWorkingCopy,mayWrite:()=>boolean,changed:()=>void,save:()=>Promise<void>,retryable:()=>boolean=()=>false):NeoMapNodeEditor {
  const current=()=>projectMapNodeDraft(row,draft);
  const writable=()=>mayWrite()&&ctrl.runtime?.workingCopies.get(row.record)===copy;
  function guard(){
    if(!writable())throw Error('当前地图来源或版本已变化，请重新打开。');
    for(const [key,input] of draft.inputs)if(entityInputConflict(row,input,key,copy))
      throw Error('地图工作稿已变化，未保存输入仍保留。');
  }
  function stage(next:AreaMapDef){
    guard();
    validateAreaMapShapes([next],m=>{throw Error(m)});
    const old=current();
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
    for(const key of ['nodes','edges','name','description','atlasRoot','collection','background','openCondition','reveal','themeId','initId'] as const){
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
  function external(id:string){
    const index=ctrl.index();
    if(!index)throw Error('作者引用索引不可用，不能确认节点引用。');
    for(const p of ctrl.packs.getRunningPackSources?.()??[]){
      const source=ctrl.runtime?.workingCopies.get(p.packRecordId);
      if(source&&(!index.declarationsForRecord(p.packRecordId).length||index.declarationsForRecord(p.packRecordId).some(r=>r.revision!==source.revision)))
        throw Error('引用索引尚未追上工作稿，请稍后重试。');
    }
    return index.search('').flatMap(item=>{
      const d=item.declaration;
      if(item.recordId===row.record&&d.record.table==='areaMaps'&&d.key===row.key)return [];
      return mapNodeReferences(d.record.value,row.key,id).map(p=>[d.name||d.key,d.record.source.path,p].join(' · '));
    });
  }
  function referenceImpact(id:string) {
    const map=current();uniqueNode(map,id);
    return {edges:map.edges.filter(e=>e.fromNodeId===id||e.toNodeId===id).map(e=>'连线：'+e.fromNodeId+' → '+e.toNodeId),
      local:mapNodeReferences(map.nodes,map.id,id).map(p=>'本图引用：'+p),external:external(id)};
  }
  function impacts(id:string){const {edges,local,external}=referenceImpact(id);return [...edges,...local,...external];}
  function replace(id:string,node:AreaMapNodeDef){const map=current();uniqueNode(map,id);stage({...map,nodes:map.nodes.map(n=>n.id===id?node:n)})}
  return {
    get map(){return current()},path:row.path??row.key,referenceImpact,generation:()=>draft.editEpoch,writable,canRetry:()=>retryable(),
    status:()=>draft.message,
    editMap(patch){guard();stage({...current(),...patch});},
    edit(id,patch){guard();const node=uniqueNode(current(),id);replace(id,{...node,...patch,id})},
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
      stage({...map,nodes,edges:map.edges.map(e=>({...e,fromNodeId:e.fromNodeId===id?newId:e.fromNodeId,toNodeId:e.toNodeId===id?newId:e.toNodeId}))});
    },
    async remove(id){
      guard();const map=current();uniqueNode(map,id);
      const refs=[...external(id),...mapNodeReferences(map.nodes.filter(n=>n.id!==id),map.id,id)];
      if(refs.length)throw Error('仍有节点引用：'+refs.join('；'));
      stage({...map,nodes:map.nodes.filter(n=>n.id!==id),edges:map.edges.filter(e=>e.fromNodeId!==id&&e.toNodeId!==id)});
    },
    async save(){guard();const next=current();const old=row.value as unknown as AreaMapDef;for(const n of old.nodes)if(!next.nodes.some(v=>v.id===n.id)){const refs=external(n.id);if(refs.length)throw Error('已有新的外部引用，请重新核对：'+refs.join('；'));}await save()},

  };
}
