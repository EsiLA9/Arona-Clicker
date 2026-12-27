import { passiveStory, story } from '../def-factory/index';
import type { PassiveStoryEntry } from '../../../data-services/contracts/story-entry';
import type { StoryDef } from '../../../data-services/contracts/story';

export const baseAffectionStepStories: StoryDef[] = [
  story('base:story:affinity_hoshino_1', '好感台阶 · 星野：午后的便当').init('base:init:abydos').startInCharaspace('base:variant:hoshino').nodes([
  { id: 'p1-body', type: 'talklet',  content: { kind: 'talk', text: '……队长，便当还合口味吗？', speaker: 'base:variant:hoshino' } },
  { id: 'p2-body', type: 'talklet',  content: { kind: 'talk', text: '呵呵，那就好。下次……也一起吃吧。', speaker: 'base:variant:hoshino' } },
  { id: 'p2-op1', type: 'operation', action: { kind: 'state', effects: [{ op: 'addAffectionExp', variantId: 'base:variant:hoshino', amount: 50 }] } },
]).build(),
  story('base:story:affinity_hoshino_2', '好感台阶 · 星野：黄昏的堤防').init('base:init:abydos').startInCharaspace('base:variant:hoshino').nodes([
  { id: 'p1-body', type: 'talklet',  content: { kind: 'narration', text: '——阿比多斯 · 堤防 · 黄昏——' }, presentation: { align: 'center' } },
  { id: 'p2-body', type: 'talklet',  content: { kind: 'talk', text: '黄昏的海，总会让人想起点什么……', speaker: 'base:variant:hoshino' } },
  { id: 'p3-body', type: 'talklet',  content: { kind: 'talk', text: '能这样并肩看海，就已经很满足了哦，队长。', speaker: 'base:variant:hoshino' } },
  { id: 'p3-op1', type: 'operation', action: { kind: 'state', effects: [{ op: 'addAffectionExp', variantId: 'base:variant:hoshino', amount: 50 }] } },
]).build(),
  story('base:story:affinity_hoshino_bond_tail', '好感邀约 · 星野：午后的堤防').init('base:init:abydos').startInCharaspace('base:variant:hoshino').nodes([
  { id: 'bond-invitation', type: 'talklet',  content: { kind: 'talk', text: '队长，午后一起去堤防坐坐吧。', speaker: 'base:variant:hoshino' } },
  { id: 'bond-card', type: 'click',  interaction: { kind: 'entryCard', card: { request: { entryId: 'base:activestory:bond_hoshino_1', entryType: 'active', owner: null, intent: 'card' }, continuation: { returnFlags: ['hoshino-remembers', 'hoshino-new-memories'] } } } },
  { id: 'remembered', type: 'talklet',  requiresFlag: 'hoshino-remembers', content: { kind: 'talk', text: '原来队长一直记得第一次见面呀。看到这条消息，我又有点开心了。', speaker: 'base:variant:hoshino' } },
  { id: 'new-memories', type: 'talklet',  requiresFlag: 'hoshino-new-memories', content: { kind: 'talk', text: '那就从今天开始，再多留下一些新回忆吧，队长。', speaker: 'base:variant:hoshino' } },
  { id: 'p3-body', type: 'talklet',  content: { kind: 'talk', text: '下次的约定，我会再发消息告诉你的。今天就好好休息吧。', speaker: 'base:variant:hoshino' } },
]).build(),
];

export const baseAffectionSteps: PassiveStoryEntry[] = [
  passiveStory('base:passivestory:affinity_hoshino_1', 'base:story:affinity_hoshino_1').owner('base:variant:hoshino').inits('base:init:abydos').repeatable(false).affectionRequired(1).build(),
  passiveStory('base:passivestory:affinity_hoshino_2', 'base:story:affinity_hoshino_2').owner('base:variant:hoshino').inits('base:init:abydos').repeatable(false).affectionRequired(3).build(),
  passiveStory('base:passivestory:affinity_hoshino_bond_tail', 'base:story:affinity_hoshino_bond_tail').owner('base:variant:hoshino').inits('base:init:abydos').repeatable(false).affectionRequired(3).replayable().build(),
];
