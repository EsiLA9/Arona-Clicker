import { activeStory, story } from '../def-factory/index';
import type { ActiveStoryEntry } from '../../../data-services/contracts/story-entry';
import type { StoryDef } from '../../../data-services/contracts/story';

export const baseBondStoryEntries: ActiveStoryEntry[] = [
  activeStory('base:activestory:bond_hoshino_1', 'base:story:bond_hoshino_1').owner('base:variant:hoshino').inits('base:init:abydos').replayable().openingTitle('星野 · 午后的堤防').build(),
  activeStory('base:activestory:bond_hoshino_evening', 'base:story:bond_hoshino_evening').owner('base:variant:hoshino').inits('base:init:abydos').replayable().openingTitle('星野 · 傍晚的河堤').build(),
];

export const baseBondStories: StoryDef[] = [
  story('base:story:bond_hoshino_1', '羁绊剧情 · 星野：午后的堤防').init('base:init:abydos').startInCharaspace('base:variant:hoshino').nodes([
  { id: 'p1-opening-0', type: 'operation', action: { kind: 'presentation', command: { command: 'openingTitle', title: '星野 · 午后的堤防' } } },
  { id: 'departure', type: 'talklet',  content: { kind: 'talk', text: '队长，那就说好了哦。我先去旧校舍旁的堤防，待会儿见。', speaker: 'base:variant:hoshino' } },
  { id: 'go-embankment', type: 'moveToArea', areaId: 'base:area:abydos_embankment' },
  { id: 'p1-body', type: 'talklet',  content: { kind: 'narration', text: '——阿比多斯 · 堤防 · 午后——' }, presentation: { align: 'center' } },
  { id: 'p2-body', type: 'talklet',  content: { kind: 'talk', text: '唔……老师也来吹风吗……海风很舒服哦……', speaker: 'base:variant:hoshino' } },
  { id: 'p3-body', type: 'talklet',  content: { kind: 'talk', text: '（在她旁边坐下）', speaker: 'base:npc:teacher' } },
  { id: 'p3-button', type: 'click',  interaction: { kind: 'button', text: '（默默坐下）' } },
  { id: 'p3-button-response', type: 'talklet',  content: { kind: 'talk', text: '（默默坐下）', speaker: 'base:npc:teacher' }, presentation: { side: 'right' } },
  { id: 'p4-body', type: 'talklet',  content: { kind: 'talk', text: '说起来……队长还记得第一次见面的时候吗？', speaker: 'base:variant:hoshino' } },
  { id: 'p4-choice', type: 'click',  interaction: { kind: 'choice', options: [{ id: 'option1', text: '当然记得，就在对策委员会室。', marks: ['bond-hoshino-p4-option1', 'hoshino-remembers'] }, { id: 'option2', text: '抱歉……有点记不清了。', marks: ['bond-hoshino-p4-option2', 'hoshino-new-memories'] }] } },
  { id: 'p4-option1-op', type: 'operation', requiresFlag: 'bond-hoshino-p4-option1', action: { kind: 'state', effects: [{ op: 'setFlag', flagId: 'bond_hoshino_choice', value: 'committee' }] } },
  { id: 'p4-option2-op', type: 'operation', requiresFlag: 'bond-hoshino-p4-option2', action: { kind: 'state', effects: [{ op: 'setFlag', flagId: 'bond_hoshino_choice', value: 'forget' }] } },
  { id: 'p5-body', type: 'talklet',  content: { kind: 'talk', text: '呵呵……没关系哦。反正以后的日子还长着呢，队长。', speaker: 'base:variant:hoshino' } },
  { id: 'p5-op1', type: 'operation', action: { kind: 'state', effects: [{ op: 'setFlag', flagId: 'bond_hoshino_done', value: '1' }] } },
  { id: 'back-to-contact', type: 'moveToCharaspace', characterId: 'base:variant:hoshino' },
  { id: 'contact-return', type: 'talklet',  content: { kind: 'talk', text: '队长，到家了吗？今天的海风很舒服呢。以后也常一起出来坐坐吧。', speaker: 'base:variant:hoshino' } },
]).build(),
  story('base:story:bond_hoshino_evening', '羁绊剧情 · 星野：傍晚的河堤').init('base:init:abydos').startInCharaspace('base:variant:hoshino').nodes([
  { id: 'p1-opening-0', type: 'operation', action: { kind: 'presentation', command: { command: 'openingTitle', title: '星野 · 傍晚的河堤' } } },
  { id: 'p1-body', type: 'talklet',  content: { kind: 'narration', text: '——阿比多斯 · 河堤 · 黄昏——' }, presentation: { align: 'center' } },
  { id: 'p2-body', type: 'talklet',  content: { kind: 'talk', text: '……老师，其实我一直想找机会单独跟您聊聊。', speaker: 'base:variant:hoshino' } },
  { id: 'p2-button', type: 'click',  interaction: { kind: 'button', text: '我也有话想跟你说。' } },
  { id: 'p2-button-response', type: 'talklet',  content: { kind: 'talk', text: '我也有话想跟你说。', speaker: 'base:npc:teacher' }, presentation: { side: 'right' } },
  { id: 'p3-body', type: 'talklet',  content: { kind: 'talk', text: '最近总觉得一个人发呆的时候，会想起很多以前的事。', speaker: 'base:variant:hoshino' } },
  { id: 'p3-choice', type: 'click',  interaction: { kind: 'choice', options: [{ id: 'option1', text: '回忆过去也很重要呢。', marks: ['bond-hoshino-evening-p3-option1'] }, { id: 'option2', text: '那就多创造新的回忆吧。', marks: ['bond-hoshino-evening-p3-option2'] }] } },
  { id: 'p3-option1-op', type: 'operation', requiresFlag: 'bond-hoshino-evening-p3-option1', action: { kind: 'state', effects: [{ op: 'setFlag', flagId: 'bond_evening_choice', value: 'memory' }] } },
  { id: 'p3-option2-op', type: 'operation', requiresFlag: 'bond-hoshino-evening-p3-option2', action: { kind: 'state', effects: [{ op: 'setFlag', flagId: 'bond_evening_choice', value: 'new' }] } },
  { id: 'p4-body', type: 'talklet',  content: { kind: 'talk', text: '嗯……说得对。不管是过去的还是未来的，只要和老师一起，就都是好时光。', speaker: 'base:variant:hoshino' } },
  { id: 'p4-op1', type: 'operation', action: { kind: 'state', effects: [{ op: 'setFlag', flagId: 'bond_evening_done', value: '1' }] } },
]).build(),
];
