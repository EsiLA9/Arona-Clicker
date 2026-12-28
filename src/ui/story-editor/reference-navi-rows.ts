import type { UIContext } from '../runtime/context';
import { storyReferenceRow, type ConditionReferenceRow } from '../components/shared/condition-reference-picker';
import { storyEntries, type StoryEditorState } from './model';
import { resolveStoryIdentity } from '../components/story/story-identity';
import { storyReferenceDocuments, storyReferenceOptions } from './property-options';

/** The older ordinary Story/Entry reference fields still need their preview rows.
 * This adapts the existing authoring options for shared Navi; it is not a
 * condition editor or condition capability source. */
export function storyEntryReferenceRows(ctx: UIContext, state: StoryEditorState | undefined,
  kind: 'story' | 'entry' | 'activeEntry' | 'passiveEntry', preferred: readonly string[] = []): ConditionReferenceRow[] {
  const registry=ctx.game.registry;
  const stories=storyReferenceDocuments(ctx,state);
  const entries=kind!=='story'&&state?storyEntries(state,registry.storyEntries):registry.storyEntries;
  const rows=storyReferenceOptions(ctx,kind,state).map((row):ConditionReferenceRow=>{
    if(kind==='story'){
      const story=stories.get(row.value);
      return storyReferenceRow(ctx,row,story?.initId,resolveStoryIdentity({kind,id:row.value},stories,entries));
    }
    const entry=entries.get(row.value);
    const storyIdentity=resolveStoryIdentity({kind:'entry',id:row.value},stories,entries);
    const type=entry?.activation.kind==='active'?'主动入口':entry?.activation.kind==='random'?'随机入口':'好感／角色阶段入口';
    const initIds=entry?.availableInits.filter(Boolean)??null;
    const scope=initIds?.length?initIds.map(id=>registry.inits.get(id)?.name||id).join(' / '):'通用入口';
    return {...row,initIds,scope:`${type} · ${scope}`,storyIdentity};
  });
  const rank=(row:ConditionReferenceRow)=>row.initIds?.some(id=>preferred.includes(id))?0:row.initIds?.length===0?1:row.initIds?2:3;
  return rows.sort((a,b)=>rank(a)-rank(b)||a.label.localeCompare(b.label)||a.value.localeCompare(b.value));
}
