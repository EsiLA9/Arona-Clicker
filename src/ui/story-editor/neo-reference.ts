import type { UIContext } from '../runtime/context';
import type { StoryEditorState, StoryEditorTarget, StorySender } from './model';
import type { NaviRow } from '../workspace/author-navi';
import { storyReferenceOptions, type StoryReferenceKind } from './property-options';
import { relationStory, relationEntry, storyRelationTarget } from './relations-model';
import type { NeoLocation } from './neo-relations';

export type NeoReferenceKind = 'sender' | StoryReferenceKind;
export interface NeoReferenceRow extends NaviRow { location?: NeoLocation; initId?: string; preferred?: boolean }
const tables: Partial<Record<NeoReferenceKind, string>> = {
  character: 'characters', variant: 'characterVariants', area: 'areas',
  activeEntry: 'activeStories', passiveEntry: 'passiveStories', init: 'inits', spot: 'spots', story: 'stories',
};
export function neoReferenceKind(key: string): NeoReferenceKind | undefined {
  if (key === 'sender') return 'sender';
  if (key === 'avatar') return 'image';
  if (key === 'character') return 'character';
  if (key === 'story' || key === 'destination') return 'story';
  if (key === 'entry') return 'activeEntry';
  if (key === 'area' || key === 'moveToArea') return 'area';
  if (key === 'moveToCharaspace') return 'variant';
  if (key === 'image') return 'image';
}

/** Author's accepted content, not global player state or opened instance bank, supplies candidates. */
export function neoReferenceRows(ctx: UIContext, state: StoryEditorState, kind: NeoReferenceKind, senders: readonly StorySender[] = []): NeoReferenceRow[] {
  const entryKind=kind==='activeEntry'||kind==='passiveEntry';
  if(state.historical&&!state.authorRelations&&(kind==='story'||entryKind))return [];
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
    const table = kind === 'sender' ? id.includes(':variant:') ? 'characterVariants' : id.includes(':npc:') ? 'npcs' : undefined : tables[kind];
    let path='', occurrence:string|undefined;
    let location: NeoLocation|undefined, disabled = Boolean(option.disabled), label = option.label, source = '', preferred = false, candidateInit: string|undefined;
    if (id && (kind==='story' || entryKind) && state.authorRelations) {
      const target: StoryEditorTarget = kind==='story' ? {kind:'story',id} : {kind:'entry',id,table:kind==='passiveEntry'?'passiveStories':'activeStories'};
      const resolved = state.authorRelations.resolve(target,record);
      const def = resolved.definition;
      disabled = !resolved.target || !def;
      if (!disabled && resolved.target) {
        location = {target:resolved.target}; source = resolved.target.recordId ?? '';
        const story = resolved.target.kind==='story' && relations ? relationStory(relations,resolved.target) : undefined;
        const entry = resolved.target.kind==='entry' && relations ? relationEntry(relations,resolved.target) : undefined;
        label = story?.name || entry?.openingTitle || id;
        candidateInit = story?.initId;
      }
    } else if (id && table && record && ctx.authoringProjectIndex) {
      const resolved = ctx.authoringProjectIndex.resolveReference(record,[table],id);
      if (resolved.kind==='unique') {
        source=resolved.row.recordId; path=resolved.row.declaration.record.source.path; occurrence=resolved.row.declaration.record.occurrenceId;
        location = kind==='story' ? {target:{kind:'story',id,recordId:source}}
          : entryKind ? {target:{kind:'entry',id,table:kind==='passiveEntry'?'passiveStories':'activeStories',recordId:source}}
          : {entity:{recordId:source, table,id}};
        label = resolved.row.declaration.name || label;
        disabled=false;
      } else if (resolved.kind==='ambiguous'||ctx.authoringProjectIndex.candidates(table,id).length) disabled=true;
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
    return {kind,value:option.value,label,source,sourceLabel,path,occurrence,disabled,location,initId:candidateInit,preferred};
  }).sort((a,b)=>Number(b.preferred)-Number(a.preferred)||Number(a.disabled)-Number(b.disabled)||a.label.localeCompare(b.label,'zh')||a.value.localeCompare(b.value));
}
