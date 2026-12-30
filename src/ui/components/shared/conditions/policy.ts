import type { ConditionTarget } from '../../../../engine/contracts/expression';
import { CONDITION_TOOLS, conditionTool } from './tools';

/** Stable field roles, not page names. Runtime reads and authoring constraints intersect here. */
export const CONDITION_PURPOSES = [
  'story.choice','entry.trigger','entry.reward','entry.reaction','entry.unblock','entry.reveal','entry.pool',
  'affector.entry','item.use','rule.milestone','trait.learn','trait.abandon','visual.unlock','economy.condition',
  'world.enter','world.trigger','world.reveal','area.enter','area.reveal','spot.reveal','spot.function','spot.purchase','spot.payment','spot.upgrade',
] as const;
export type ConditionPurpose = typeof CONDITION_PURPOSES[number];
export interface ConditionPolicy {
  purpose: ConditionPurpose;
  targets: readonly [ConditionTarget,string][];
  plainRoot: boolean;
  optional: boolean;
  absent: string;
  allowIncomplete: boolean;
  emptyGroups: boolean;
  emptyNestedGroups: boolean;
  reasonFor(target:string):string|undefined;
}
interface Rule { chain?:boolean; map?:boolean; optional?:string; nonempty?:boolean; draft?:boolean }
const rules = {
  'affector.entry': {map:true, optional:'无额外条件',draft:true},
  'item.use': {map:true, optional:'无使用条件'},
  'rule.milestone': {map:true,nonempty:true},
  'trait.learn': {map:true,optional:'无学习条件'},
  'trait.abandon': {map:true,optional:'无放弃条件'},
  'visual.unlock': {map:true,optional:'无解锁条件'},
  'economy.condition': {map:true,optional:'无额外条件'},
  'story.choice': {chain:true, optional:'无条件显示',draft:true},
  'entry.trigger': {},
  'entry.reward': {chain:true,draft:true},
  'entry.reaction': {optional:'匹配事件即执行',draft:true},
  'entry.unblock': {optional:'未设置阻塞',draft:true},
  'entry.reveal': {optional:'无条件揭示',draft:true},
  'entry.pool': {optional:'无抽取条件',draft:true},
  'world.enter': {map:true,optional:'无进入条件',nonempty:true},
  'world.trigger': {map:true,optional:'匹配事件即执行'},
  'area.enter': {map:true,optional:'无进入条件',nonempty:true},
  'world.reveal': {map:true,optional:'无条件揭示',draft:true},
  'area.reveal': {map:true,nonempty:true,draft:true},
  'spot.reveal': {map:true,optional:'无条件揭示',draft:true},
  'spot.function': {map:true,optional:'无功能条件',draft:true},
  'spot.purchase': {map:true,optional:'无支付条件',draft:true},
  'spot.payment': {map:true,optional:'无支付条件',draft:true},
  'spot.upgrade': {map:true,optional:'无升级条件',draft:true},
} satisfies Record<ConditionPurpose,Rule>;

export function conditionPolicy(purpose:ConditionPurpose, context:{allowIncomplete?:boolean;plainRoot?:boolean}={}):ConditionPolicy {
  const rule:Rule|undefined=Object.prototype.hasOwnProperty.call(rules,purpose)?rules[purpose]:undefined;
  const reasonFor=(target:string):string|undefined=>{
    if(!rule)return '无法识别条件用途。';
    if(!conditionTool(target))return '未知条件类型。';
    if(target==='visitedStoryInChain'&&!rule.chain)return '这里没有属于该记录的有效剧情链。';
    if(target==='hasAreaMap'&&!rule.map)return '此条件字段的作者契约不接受地图收录判断。';
  };
  return {purpose,targets:Object.values(CONDITION_TOOLS).filter(t=>!reasonFor(t.target)).map(t=>[t.target,t.label]),
    plainRoot:context.plainRoot!==false,optional:!!rule?.optional,absent:rule?.optional??'待配置',
    allowIncomplete:!!rule?.draft&&!!context.allowIncomplete,emptyGroups:!!rule&&!rule.nonempty,emptyNestedGroups:!!rule&&!rule.map,reasonFor};
}

/** Field paths are relative to an Entry, not the route that renders it. */
export function entryConditionPurpose(path:readonly (string|number)[]):ConditionPurpose|undefined {
  if(path.length===1){
    if(path[0]==='triggerCondition')return 'entry.trigger';
    if(path[0]==='block')return 'entry.unblock';
  }
  if(path.length!==3||typeof path[1]!=='number'||path[2]!=='condition')return;
  if(path[0]==='conditionalRewards')return 'entry.reward';
  if(path[0]==='revealTriggers')return 'entry.reveal';
  if(path[0]==='reactions')return 'entry.reaction';
}

