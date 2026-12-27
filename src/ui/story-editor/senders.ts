import type { UIContext } from '../runtime/context';
import type { StoryDraftDocument, StorySender } from './model';
import { projectStoryContent } from '../../data-services/authoring/story-content-display';

export function storySenders(ctx: UIContext, document?: Pick<StoryDraftDocument,'id'|'cast'>): StorySender[] {
  const { characterVariants, npcs } = ctx.game.registry;
  const rows: StorySender[] = [{id:'narrator', label:'旁白'}, {id:'anonymous', label:'匿名'}];
  for (const variant of characterVariants?.values() ?? []) {
    rows.push({id:'variant:' + variant.id, label:variant.displayName || variant.name || variant.id, speaker:variant.id, source:variant.id});
  }
  for (const npc of npcs?.values() ?? []) {
    rows.push({id:npc.id === 'base:npc:teacher' ? 'teacher' : 'npc:' + npc.id, label:npc.name, speaker:npc.id, avatar:npc.avatar});
  }
  for (const key of Object.keys(document?.cast ?? {})) {
    const page = projectStoryContent({kind:'talk', text:'', speaker:key}, undefined, document);
    const source = page.characterId;
    const variant = source && characterVariants.get(source) || undefined;
    const npc = source && npcs?.get(source) || undefined;
    rows.push({id:'cast:' + key, speaker:key, source, avatar:page.avatar || npc?.avatar,
      label:page.displayName || npc?.name || variant?.displayName || variant?.name || key});
  }
  return rows;
}
