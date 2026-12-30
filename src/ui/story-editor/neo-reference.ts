import {neoRelationCard} from '../components/shared/neo-relation-card';
import type { UIContext } from '../runtime/context';
import type { StoryEditorState, StoryEditorTarget, StorySender } from './model';
import type { NaviRow } from '../workspace/author-navi';
import { storyReferenceOptions, type StoryReferenceKind } from './property-options';
import { relationStory, relationEntry, storyRelationTarget, sameStoryRelationTarget, storyRelationsForView, type StoryRelations } from './relations-model';
import { authorStoryIssue } from './author-story-analysis';
import type { StoryIdentity } from '../components/story/story-identity';
import { storyIdentityTitle } from '../components/story/story-identity';
import { resolveIndexedReference } from '../workspace/author-semantic-reference';
import { renderEntityNaviCard, referenceTables } from '../components/shared/navi-entity-presentation';
import { storyEntryType } from '../../data-services/contracts/story-entry';
import type { NeoLocation } from './neo-relations';

export type NeoReferenceKind = 'sender' | StoryReferenceKind;
export interface NeoReferenceRow extends NaviRow { location?: NeoLocation; initId?: string; preferred?: boolean; storyIdentity?: StoryIdentity; avatar?: string; picture?:string; areaId?:string }
// All Story/Entry presenters consume the same scoped identity, not a registry name lookup.
export function resolveNeoStoryReference(ctx: UIContext, state: StoryEditorState, target: StoryEditorTarget,
  owner?: string, relations: StoryRelations = storyRelationsForView(ctx,state)) {
  const origin=state.target&&storyRelationTarget(state,state.target);
  if(state.historical&&(!origin||!sameStoryRelationTarget(origin,target)))return {target,issue:'\u5386\u53f2\u5f15\u7528\uff1a\u672a\u5efa\u7acb\u540c\u7248\u7d22\u5f15'};
  const analyzed = state.authorRelations?.resolve(target, owner);
  const exact = analyzed?.target ?? target;
  const def = state.authorRelations ? analyzed?.definition : state.historical ? undefined
    : exact.kind === 'story' ? relationStory(relations,exact) : relationEntry(relations,exact);
  if (!def) return { target: exact, issue: authorStoryIssue(analyzed?.issue ?? 'missing') };
  const entry = 'storyId' in def ? def : undefined;
  const called = entry && relations.calls.find(call => call.from.kind==='entry' && call.from.id===exact.id
    && call.from.recordId===exact.recordId && call.from.table===(exact.kind==='entry'?exact.table:undefined) && call.path==='$.storyId');
  const title=storyIdentityTitle(exact.kind,entry ? entry.openingTitle || (called && relationStory(relations,called.to)?.name) || ''
    : 'name' in def ? def.name : '', exact.id);
  const identity:StoryIdentity={kind:exact.kind,id:exact.id,title,gradient:def.cardGradient,entryType:storyEntryType(entry)};
  return {target:exact,identity,definition:def};
}

export function renderNeoStoryReference(ctx:UIContext,state:StoryEditorState,target:StoryEditorTarget,
  options:{detail?:string;location?:NeoLocation;relations?:StoryRelations;role:string;locator?:string;actionLabel?:string}) {
  const resolved=resolveNeoStoryReference(ctx,state,target,target.recordId,options.relations);
  const e=ctx.escapeHtml, ready=!!resolved.identity&&(!state.historical||!!(options.location&&'target' in options.location&&options.location.nodeId)), issue=resolved.issue??'';
  const location=options.location?{...options.location,target:resolved.target}:{target:resolved.target};
  const attributes=`data-reference-role="${e(options.role)}" type="button" data-neo-navigation="${e(JSON.stringify(location))}"${ready?'':' disabled'} title="${e(issue||options.actionLabel||options.detail||target.id)}"`;
  if(options.locator!==undefined)return `<button class="mini-action neo-relation-locator" ${attributes}>${e(options.locator)}</button>`;
  const content=renderEntityNaviCard(ctx,{kind:target.kind},{value:target.id,label:resolved.identity?.title??issue,
    disabled:!ready,storyIdentity:resolved.identity});
  return neoRelationCard(ctx,attributes,content,options.detail,ready);
}

export function neoReferenceKind(key: string): NeoReferenceKind | undefined {
  if (key === 'sender') return 'sender';
  if (key === 'avatar'||key==='coverPicId'||key==='iconPicId'||key==='centerPicId'||key==='portraitPicId') return 'image';
  if (key === 'character') return 'character';
  if (key === 'story' || key === 'destination') return 'story';
  if (key === 'entry') return 'activeEntry';
  if (key === 'area' || key === 'moveToArea') return 'area';
  if (key === 'moveToCharaspace') return 'variant';
  if (key === 'image') return 'image';
}

/** Author's accepted content, not global player state or opened instance bank, supplies candidates. */
export function neoReferenceRows(ctx: UIContext, state: StoryEditorState, kind: NeoReferenceKind, senders: readonly StorySender[] = []): NeoReferenceRow[] {
  const entryKind=kind==='entry'||kind==='activeEntry'||kind==='passiveEntry';
  if(state.historical)return [];
  const owner = state.target && storyRelationTarget(state,state.target);
  const record = owner?.recordId ?? (state.sourceSelection?.startsWith('pack:') ? state.sourceSelection.slice(5) : undefined);
  const relations = state.authorRelations?.relations;
  const current = owner?.kind === 'story' && relations ? relationStory(relations,owner) : undefined;
  const initId = current?.initId;
  const options = kind === 'sender' ? senders.map(sender=>({value:sender.id,label:sender.label,disabled:false}))
    : storyReferenceOptions(ctx,kind,state);
  if (relations && kind==='story') {
    const seen=new Set(options.map(option=>option.value));
    for(const def of relations.stories.values())if(!seen.has(def.id)){
      options.push({value:def.id,label:def.name,disabled:false});
      seen.add(def.id);
    }
  }
  return options.map(option=>{
    const id = kind === 'sender' ? senders.find(sender => sender.id === option.value)?.speaker ?? '' : option.value;
    const table = kind === 'sender' ? id.includes(':variant:') ? 'characterVariants' : id.includes(':npc:') ? 'npcs' : undefined : referenceTables(kind)[0];
    let path='', occurrence:string|undefined;
    let location: NeoLocation|undefined, disabled = Boolean(option.disabled), label = option.label, source = '', preferred = false, candidateInit: string|undefined;
    let storyIdentity: StoryIdentity|undefined, avatar:string|undefined, picture:string|undefined, areaId:string|undefined;
    if (id && (kind==='story' || entryKind) && state.authorRelations) {
      const target: StoryEditorTarget = kind==='story' ? {kind:'story',id} : {kind:'entry',id,...(kind==='entry'?{}:{table:kind==='passiveEntry'?'passiveStories':'activeStories'})};
      const resolved = resolveNeoStoryReference(ctx,state,target,record,relations);
      disabled = !resolved.identity;
      if (resolved.identity) {
        storyIdentity=resolved.identity;
        location={target:resolved.target};source=resolved.target.recordId??'';
        label=storyIdentity.title;
        candidateInit=resolved.definition && 'initId' in resolved.definition ? resolved.definition.initId : undefined;
      }
    } else if (id && table && record && ctx.authoringProjectIndex) {
      const resolved = resolveIndexedReference(ctx.authoringProjectIndex,record,kind==='entry'?referenceTables(kind):[table],id);
      if (resolved.kind==='unique') {
        source=resolved.row.recordId; path=resolved.row.declaration.record.source.path; occurrence=resolved.row.declaration.record.occurrenceId;
        location = kind==='story' ? {target:{kind:'story',id,recordId:source}}
          : entryKind ? {target:{kind:'entry',id,table:resolved.row.declaration.record.table==='passiveStories'?'passiveStories':'activeStories',recordId:source}}
          : {entity:{recordId:source, table,id}};
        label = resolved.row.declaration.name || label;
        const raw=resolved.row.declaration.record.value as {avatar?:unknown;areaId?:unknown;coverPicId?:unknown;iconPicId?:unknown};
        if(typeof raw.coverPicId==='string')picture=raw.coverPicId;else if(typeof raw.iconPicId==='string')picture=raw.iconPicId;
        if(typeof raw.avatar==='string')avatar=raw.avatar;
        if(typeof raw.areaId==='string')areaId=raw.areaId;
        disabled=false;
      } else if (resolved.kind!=='unindexed') disabled=true;
    }
    if (!location && !disabled && (kind==='story'||entryKind) && !state.authorRelations) {
      location={target: kind==='story' ? {kind:'story',id} : {kind:'entry',id,table:kind==='passiveEntry'?'passiveStories':'activeStories'}};
      if(kind==='story') candidateInit=ctx.game.registry.stories.get(id)?.initId;
    }
    if (source && table && !path) {
      const hit=ctx.authoringProjectIndex?.candidates(table,id).find(row=>row.recordId===source);
      path=hit?.declaration.record.source.path??'';
      occurrence=hit?.declaration.record.occurrenceId;
    }
    preferred = !!(source && source===record || initId && initId===candidateInit);
    const sourceLabel=state.sourceOptions?.find(option=>option.value==='pack:'+source)?.label;
    return {kind,value:option.value,label,source,sourceLabel,path,occurrence,disabled,location,initId:candidateInit,preferred,storyIdentity,avatar,picture,areaId};
  }).sort((a,b)=>Number(b.preferred)-Number(a.preferred)||Number(a.disabled)-Number(b.disabled)||a.label.localeCompare(b.label,'zh')||a.value.localeCompare(b.value));
}
