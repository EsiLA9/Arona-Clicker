import type { UIContext } from '../../../runtime/context';
import type { StoryCardGradient } from '../../../../data-services/contracts/story-card-gradient';
import { entityNaviIcon, renderEntityNaviCard, referenceTables } from '../navi-entity-presentation';
import { resolveIndexedReference } from '../../../workspace/author-semantic-reference';
import type { AuthoringDeclaration } from '../../../../data-services/authoring/authoring-project-index';
import type { NaviField, NaviItem, NaviProvider } from '../navi';

/** A declaration's identity is separate from the ID serialized to a condition. */
export interface ConditionReferenceCandidate extends NaviItem {
  initIds: readonly string[] | null;
  scope: string;
  gradient?: StoryCardGradient;
  avatar?: string;
}

const conditionKinds=new Set(['story','resource','spot','enhancement','area','variant','areaMap']);
export const conditionReferenceTable=(kind:string):string|undefined=>conditionKinds.has(kind)?referenceTables(kind)[0]:undefined;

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
  if(ctx.historicalAuthorFile)return []; // No current Registry fallback in a historical declaration.
  const drafts=state as ConditionDraftSource|undefined;
  const owner=recordId ?? drafts?.target?.recordId ?? drafts?.sourceSelection?.replace(/^pack:/,'');
  const table=conditionReferenceTable(kind);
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
      ...(kind==='story'&&raw.cardGradient?{gradient:raw.cardGradient as StoryCardGradient}:{}),
      ...(kind==='variant'&&typeof raw.avatar==='string'?{avatar:raw.avatar}:{})};
  }
  const results:ConditionReferenceCandidate[]=[];
  const ids=new Set(index?.candidates(table).map(r=>r.declaration.key).filter((id):id is string=>!!id)??[]);
  for(const value of ids){
    const candidates=index!.candidates(table,value);
    const resolved=resolveIndexedReference(index,owner,[table],value);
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

export interface ConditionNaviOptions<T extends NaviItem> {
  context:UIContext; currentContext?:()=>UIContext; modal:NaviProvider<T>['modal'];
  rows:(field:NaviField)=>readonly T[];
  directory?:NaviProvider<T>['directory']; filters?:NaviProvider<T>['filters'];
  card?:NaviProvider<T>['card']; browse?:NaviProvider<T>['browse']; canBrowse?:NaviProvider<T>['canBrowse'];
  readOnly?:boolean; initialBranch?:string; initialFilter?:string;
  preferred?:readonly string[]; allowed?:(row:T)=>boolean;
  quickSurface?:NaviProvider<T>['quickSurface']; create?:NaviProvider<T>['create'];
  isCurrent:(field:NaviField)=>boolean; select:(field:NaviField,id:string)=>void|boolean;
}

/** The ordinary Navi owns input, suggestions, filtering, chooser and identity verification.
 * This adapter only supplies the scope-qualified candidate catalog, preview and draft setter. */
export function createConditionNaviProvider<T extends NaviItem>(o:ConditionNaviOptions<T>):NaviProvider<T> {
  const rows=(field:NaviField):T[]=>{
    const source=o.rows(field);
    const counts=new Map<string,number>();
    for(const row of source)counts.set(row.value,(counts.get(row.value)??0)+1);
    return source.map(row=>{
      const conflict=(counts.get(row.value)??0)>1;
      const outOfScope=o.allowed&&!o.allowed(row);
      return {...row,disabled:!!row.disabled||conflict||!!outOfScope,
        warning:conflict?'同 ID 多来源，无法唯一回填。':outOfScope?'不在当前条件可引用范围内。':row.warning,
        preferred:o.preferred?.includes(row.value)||row.preferred};
    });
  };
  const selectionError=(field:NaviField,values:string[],catalog:T[])=>{
    if(values.length!==1)return '请先选择唯一可用的目标。';
    const matches=catalog.filter(row=>row.value===values[0]);
    if(matches.length===1&&!matches[0].disabled)return '';
    if(!matches.length&&o.create?.(field,values[0]))return '';
    return matches.length?'当前目标不唯一或不可引用，请重新选择。':'当前目标不存在，请重新选择。';
  };
  return {context:o.context, escape:o.context.escapeHtml, modal:o.modal,
    rows,directory:o.directory,filters:o.filters,quickSurface:o.quickSurface,
    defaults:()=>({branch:o.initialBranch,filter:o.initialFilter}),
    selectionError,create:o.create,
    icon:entityNaviIcon,card:o.card??((field,row)=>renderEntityNaviCard(o.currentContext?.()??o.context,field,row)),
    browse:o.browse,canBrowse:o.canBrowse,
    save(field,values){
      if(o.readOnly||field.readOnly||!o.isCurrent(field)||selectionError(field,values,rows(field)))return false;
      return o.select(field,values[0])!==false;
    }
  };
}
