import type { UIContext } from '../../../runtime/context';
import { bindOverlayScrollbars } from '../../../interaction/overlay-scrollbar';
import { renderStoryIdentityPreview, type StoryIdentity } from '../../story/story-identity';
import type { AuthoringDeclaration } from '../../../../data-services/authoring/authoring-project-index';
import { bindNaviChooser, naviIdentity, naviMatches, renderNaviChooser, type NaviChooserState, type NaviItem, type NaviProvider } from '../navi';

/** A declaration's identity is separate from the ID serialized to a condition. */
export interface ConditionReferenceCandidate extends NaviItem {
  initIds: readonly string[] | null;
  scope: string;
  storyIdentity?: StoryIdentity;
}

const tables: Record<string, string> = {
  story:'stories', resource:'resourceDefinitions', spot:'spots', enhancement:'enhancements',
  area:'areas', variant:'characterVariants', areaMap:'areaMaps',
};

interface ConditionDraftSource {
  target?: {recordId?:string}|null;
  sourceSelection?:string;
  drafts?:readonly {
    draftId:string; sourceId:string|null; targetPackId?:string; entryOnly?:string;
    document:{id:string;name?:string;initId?:string;publicDescription?:string};
  }[];
}

export function conditionReferenceRows({ctx,state,kind,preferred=[],recordId}: {
  ctx:UIContext; state?:unknown; kind:string; preferred?:readonly string[]; recordId?:string;
}): ConditionReferenceCandidate[] {
  const drafts=state as ConditionDraftSource|undefined;
  const owner=recordId ?? drafts?.target?.recordId ?? drafts?.sourceSelection?.replace(/^pack:/,'');
  const table=tables[kind];
  if(!table)return [];
  const registry=ctx.game.registry, index=ctx.authoringProjectIndex;
  const indexed=(id:string)=>Boolean(index?.coverage.projects.some(project=>project.modName===id.split(':',1)[0]));
  const areaScope=(id:string)=>{
    if(owner && index){
      const hit=index.resolveReference(owner,['areas'],id);
      if(hit.kind==='unique'){
        const init=(hit.row.declaration.record.value as {initId?:unknown}).initId;
        return typeof init==='string'?[init]:null;
      }
      if(index.candidates('areas',id).length || indexed(id))return null;
    }
    const init=registry.areas.get(id)?.initId;
    return init?[init]:null;
  };
  function make(value:string,label:string,raw:Record<string,unknown>, source?:AuthoringDeclaration, warning?:string):ConditionReferenceCandidate {
    let initIds:readonly string[]|null=[];
    if(kind==='story'||kind==='area')initIds=typeof raw.initId==='string'?[raw.initId]:null;
    if(kind==='spot')initIds=raw.global?[]:typeof raw.areaId==='string'?areaScope(raw.areaId):null;
    if(kind==='enhancement'){
      const a=raw.attachment as {kind?:string;areaId?:string;spotId?:string}|undefined;
      if(!a)initIds=null;
      else if(a.kind==='area')initIds=areaScope(a.areaId??'');
      else if(a.kind==='spot'){
        const id=a.spotId??'', resolved=owner&&index?.resolveReference(owner,['spots'],id);
        const spot=resolved&&resolved.kind==='unique'?resolved.row.declaration.record.value as {areaId?:string;global?:boolean}
          : index?.candidates('spots',id).length || indexed(id)?undefined:registry.spots.get(id);
        initIds=spot?.global?[]:spot?.areaId?areaScope(spot.areaId):null;
      }
    }
    const labelOf=(id:string)=>registry.inits.get(id)?.name||id;
    const scope=initIds===null?'未标明 Init':initIds.length?initIds.map(labelOf).join(' / '):'Global';
    return {value,label,source:source?.recordId,sourceLabel:source?.label,
      occurrence:source?.declaration.record.occurrenceId,path:source?.declaration.record.source.path,
      scope,note:scope,branch:scope,initIds,description:typeof raw.description==='string'?raw.description:typeof raw.publicDescription==='string'?raw.publicDescription:undefined,
      preferred:initIds?.some(id=>preferred.includes(id)),disabled:!!warning,warning,
      ...(kind==='story'?{storyIdentity:{kind:'story',id:value,title:label}}:{})};
  }
  const results:ConditionReferenceCandidate[]=[];
  const ids=new Set(index?.candidates(table).map(r=>r.declaration.key).filter((id):id is string=>!!id)??[]);
  for(const value of ids){
    const candidates=index!.candidates(table,value);
    const resolved=owner?index!.resolveReference(owner,[table],value):undefined;
    // A declaration uniquely resolved from the actual owner is the valid identity.
    // Filtering never chooses a source among ambiguous declarations.
    const visible=resolved?.kind==='unique'?[resolved.row]:candidates;
    for(const source of visible){
      const raw=source.declaration.record.value as Record<string,unknown>;
      const label=String(raw.displayName??raw.name??raw.title??raw.label??source.declaration.name??value);
      const warning=resolved?.kind==='unique'&&source.declaration.state!=='duplicate'?undefined:
        resolved?.kind==='ambiguous'||source.declaration.state==='duplicate'?'同 ID 多来源，无法唯一回填。':'当前工作来源无法引用此对象。';
      results.push(make(value,label,raw,source,warning));
    }
  }
  const maps:Record<string,ReadonlyMap<string,unknown>>={story:registry.stories,resource:registry.resourceDefinitions,spot:registry.spots,
    enhancement:registry.enhancements,area:registry.areas,variant:registry.characterVariants,areaMap:registry.areaMaps};
  const localDrafts=kind==='story'?(drafts?.drafts??[]).filter(item=>!item.entryOnly&&!indexed(item.document.id)):[];
  const overlayIds=new Set(localDrafts.filter(item=>item.sourceId===item.document.id).map(item=>item.document.id));
  for(const [value,definition] of maps[kind]??[]){
    // Indexed namespaces are authoritative, including deletions. Only a draft
    // editing the same unindexed declaration overlays its registry identity.
    if(ids.has(value)||indexed(value)||overlayIds.has(value))continue;
    const raw=definition as Record<string,unknown>;
    results.push(make(value,String(raw.displayName??raw.name??raw.title??raw.label??value),raw));
  }
  for(const draft of localDrafts){
    if(ids.has(draft.document.id))continue;
    const row=make(draft.document.id,draft.document.name||draft.document.id,draft.document);
    results.push({...row,source:draft.targetPackId,occurrence:draft.draftId,sourceLabel:'当前草稿'});
  }
  return results;
}

export interface ConditionReferenceChooserOptions<T extends NaviItem> {
  context:UIContext; label:string; kind:string; scope:string; owner:string; key:string; value:string;
  rows:()=>readonly T[]; directory?:NaviProvider<T>['directory']; filters?:NaviProvider<T>['filters'];
  card?:NaviProvider<T>['card']; readOnly?:boolean; query?:string; initialBranch?:string; initialFilter?:string;
  preferred?:readonly string[]; allowed?:(row:T)=>boolean;
  isCurrent:()=>boolean; select:(id:string)=>void;
}

/** Uses the complete unfiltered catalog for identity checks, then delegates the
 * soft query, directory and intent filters to the ordinary NEO Navi. */
function catalog<T extends NaviItem>(o:ConditionReferenceChooserOptions<T>):T[]{
  const rows=o.rows();
  const counts=new Map<string,number>();
  for(const row of rows)counts.set(row.value,(counts.get(row.value)??0)+1);
  return rows.map(row=>{
    const conflict=(counts.get(row.value)??0)>1;
    const outOfScope=o.allowed && !o.allowed(row);
    return {...row,disabled:!!row.disabled||conflict||!!outOfScope,
      warning:conflict?'同 ID 多来源，无法唯一回填。':outOfScope?'不在当前条件可引用范围内。':row.warning,
      preferred:o.preferred?.includes(row.value)||row.preferred};
  });
}
function unique<T extends NaviItem>(rows:T[],id:string){
  const hits=rows.filter(row=>row.value===id);
  return hits.length===1&&!hits[0].disabled?hits[0]:undefined;
}

export function createConditionReferenceChooser<T extends NaviItem>(o:ConditionReferenceChooserOptions<T>){
  const rows=catalog(o);
  const selectionError=(values:string[])=>{
    if(values.length!==1)return '请先选择唯一可用的目标。';
    if(unique(rows,values[0]))return '';
    return rows.some(row=>row.value===values[0])?'当前目标不唯一或不可引用，请重新选择。':'当前目标不存在，请重新选择。';
  };
  let disposed=false,committed=false;
  const state:NaviChooserState<T>={
    f:{kind:o.kind,scope:o.scope,owner:o.owner,key:o.key,label:o.label,values:o.value?[o.value]:[],required:true,recent:false,readOnly:o.readOnly},
    p:{context:o.context,escape:o.context.escapeHtml,rows:()=>rows,directory:o.directory,filters:o.filters,
      save:()=>false,card:o.card??((_,row)=>{
        const identity=(row as T & {storyIdentity?:StoryIdentity}).storyIdentity;
        return identity?renderStoryIdentityPreview(o.context,identity):undefined;
      })},
    rows,matches:query=>naviMatches(rows,query),initialBranch:o.initialBranch,initialFilter:o.initialFilter,selectionError,
    commit(values){
      if(disposed||committed||o.readOnly||!o.isCurrent())return '编辑位置已变化，请重新打开选择。';
      const problem=selectionError(values);if(problem)return problem;
      const before=unique(rows,values[0]),now=unique(catalog(o),values[0]);
      if(!before||!now||naviIdentity(before)!==naviIdentity(now))return '目标或来源已变化，请重新选择。';
      committed=true;o.select(values[0]);return '';
    }
  };
  return {
    render:()=>renderNaviChooser(state,o.query??'',true),
    bind(root:HTMLElement,back:()=>void){
      const scroll=bindOverlayScrollbars(root,true);
      const binding=bindNaviChooser(root,state,back);
      return ()=>{if(disposed)return;disposed=true;binding.release();scroll.dispose();};
    }
  };
}
