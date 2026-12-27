import { story } from '../def-factory/index';
import type { StoryDef } from '../../../data-services/contracts/story';

export const baseAbydosMainStories: StoryDef[] = [
  story('base:story:abydos_welcome', '沙漠中的学园').init('base:init:abydos').startInArea('base:area:abydos_campus').nodes([
  { id: 'p1-body', type: 'talklet',  content: { kind: 'narration', text: '—— 阿比多斯学院 · 对策委员会室 ——' }, presentation: { align: 'center' } },
  { id: 'p2-body', type: 'talklet',  content: { kind: 'talk', text: '……你来了。阿比多斯对策委员会，欢迎你的加入。', speaker: 'base:variant:shiroko' } },
  { id: 'p2-button', type: 'click',  interaction: { kind: 'button', text: '请多关照，白子。' } },
  { id: 'p2-button-response', type: 'talklet',  content: { kind: 'talk', text: '请多关照，白子。', speaker: 'base:npc:teacher' }, presentation: { side: 'right' } },
  { id: 'p3-body', type: 'talklet',  content: { kind: 'narration', text: '* 门边探出半个脑袋，星野正打着哈欠。*' }, presentation: { align: 'right' } },
  { id: 'p4-body', type: 'talklet',  content: { kind: 'talk', text: '呼啊～又多了一个人呢。不过大叔我今天想偷懒……让野乃美带你转转吧。', speaker: 'base:variant:hoshino' } },
  { id: 'p4-button', type: 'click',  interaction: { kind: 'button', text: '星野前辈，请认真一点！' } },
  { id: 'p4-button-response', type: 'talklet',  content: { kind: 'talk', text: '星野前辈，请认真一点！', speaker: 'base:npc:teacher' }, presentation: { side: 'right' } },
  { id: 'p5-body', type: 'talklet',  content: { kind: 'talk', text: '老师，这边是校舍和泳池。虽然设施有点旧了，但大家都很努力在维护。', speaker: 'base:npc:nonomi' } },
  { id: 'p5-choice', type: 'click',  interaction: { kind: 'choice', options: [{ id: 'option1', text: '先去对策委员会室看看', marks: ['abydos-welcome-p5-option1'] }, { id: 'option2', text: '去泳池那边巡逻', marks: ['abydos-welcome-p5-option2'] }] } },
  { id: 'p5-option1-op', type: 'operation', requiresFlag: 'abydos-welcome-p5-option1', action: { kind: 'state', effects: [{ op: 'setFlag', flagId: 'abydos_choice', value: 'committee' }] } },
  { id: 'p5-option2-op', type: 'operation', requiresFlag: 'abydos-welcome-p5-option2', action: { kind: 'state', effects: [{ op: 'setFlag', flagId: 'abydos_choice', value: 'pool' }] } },
  { id: 'p6-body', type: 'talklet',  content: { kind: 'talk', text: '老师，请多帮忙了！我们一定会把学园恢复成以前的样子！', speaker: 'base:variant:serika' } },
  { id: 'p6-op1', type: 'operation', action: { kind: 'state', effects: [{ op: 'addResource', resourceId: Resource.Credit, amount: 15 }, { op: 'addItem', itemId: 'base:item:tactical_kit', amount: 1 }] } },
]).build(),
];
import { Resource } from '../../types/ids';
