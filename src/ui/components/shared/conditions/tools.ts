import type { Comparator, ConditionTarget } from '../../../../engine/contracts/expression';
import { statText } from '../../../presentation/condition-presentation';

export type ConditionReferenceKind = 'resource' | 'spot' | 'enhancement' | 'story' | 'variant' | 'area' | 'areaMap';
export type ConditionToolFamily = 'number' | 'state' | 'tag' | 'key' | 'constant';
export interface ConditionTool {
  target: ConditionTarget;
  label: string;
  key: string;
  comparator: string;
  value: string;
  family: ConditionToolFamily;
  reference?: ConditionReferenceKind;
  hint?: string;
  positive?: string;
  negative?: string;
  defaultComparator: Comparator;
  defaultValue: string;
}
const tool = (target: ConditionTarget, label: string, family: ConditionToolFamily, key: string, value: string,
  options: Partial<Pick<ConditionTool, 'reference'|'hint'|'positive'|'negative'|'defaultComparator'|'defaultValue'>> = {}): ConditionTool =>
  ({target,label,family,key,value,comparator:'比较方式',defaultComparator:'==',defaultValue:'1', ...options});
export const CONDITION_TOOLS = {
  alwaysTrue: tool('alwaysTrue','恒定数值 1','constant','固定值','比较值',{hint:'此判断对象固定为 1，不需要引用。'}),
  resource: tool('resource','资源','number','资源','资源数量',{reference:'resource',defaultComparator:'>='}),
  spotLevel: tool('spotLevel','设施等级','number','设施','设施等级',{reference:'spot',defaultComparator:'>='}),
  flag: tool('flag','存档标记','state','存档标记名称','标记比较值',{positive:'存在',negative:'不存在',hint:'检查存档标记键是否存在，不读取它的内容，也不是剧情局部标记。'}),
  hasEnh: tool('hasEnh','拥有强化','state','强化','持有状态值',{reference:'enhancement',positive:'已拥有',negative:'未拥有'}),
  hasTag: tool('hasTag','拥有标签','tag','设施标签路径','标签存在状态值',{positive:'拥有',negative:'未拥有',hint:'匹配已拥有设施的层级标签。'}),
  countTags: tool('countTags','标签数量','tag','设施标签路径','拥有数量',{defaultComparator:'>='}),
  tagCount: tool('tagCount','分类统计','tag','统计类别与标签','收集数量',{defaultComparator:'>=',hint:'填写 kind:tag，例如 characters:school/abydos。'}),
  stat: tool('stat','统计函数','key','统计函数调用','统计数值',{defaultComparator:'>=',hint:'填写实际统计函数调用，例如 $GlobalUnlockedSpots。'}),
  hasReadStory: tool('hasReadStory','已读剧情','state','Story','完成状态值',{reference:'story',positive:'已读',negative:'未读',hint:'读取存档中已完成的正文。'}),
  hasReadStoryInRun: tool('hasReadStoryInRun','本轮已读剧情','state','Story','完成状态值',{reference:'story',positive:'本轮已读',negative:'本轮未读'}),
  visitedStoryInChain: tool('visitedStoryInChain','本次剧情链','state','Story','经过状态值',{reference:'story',positive:'经过',negative:'未经过',hint:'读取本次演出的正文访问记录，不是存档阅读记录。'}),
  extra: tool('extra','Extra','key','Extra 路径','转换后的数值',{hint:'读取合并视图，依运行时规则转换为数字。'}),
  affectionLevel: tool('affectionLevel','好感等级','number','角色版本','好感等级',{reference:'variant',defaultComparator:'>='}),
  area: tool('area','当前区域','state','区域','位置状态值',{reference:'area',positive:'位于',negative:'不在'}),
  hasAreaMap: tool('hasAreaMap','已收录区域地图','state','区域地图','收录状态值',{reference:'areaMap',positive:'已收录',negative:'未收录'}),
} satisfies Record<ConditionTarget, ConditionTool>;

export const CONDITION_COMPARATORS: readonly [Comparator,string][] = [
  ['==','等于'], ['!=','不等于'], ['>=','大于等于'], ['<=','小于等于'], ['>','大于'], ['<','小于'],
];
export function conditionTool(target:string): ConditionTool | undefined {
  return Object.prototype.hasOwnProperty.call(CONDITION_TOOLS,target) ? CONDITION_TOOLS[target as ConditionTarget] : undefined;
}
export const CONDITION_REFERENCES = Object.fromEntries(Object.values(CONDITION_TOOLS).flatMap(t=>t.reference?[[t.target,t.reference]]:[])) as Partial<Record<ConditionTarget,ConditionReferenceKind>>;
export function conditionFieldLabels(target:string) {
  const t=conditionTool(target);
  return t? {key:t.key,comparator:t.comparator,value:t.value}:{key:'条件键',comparator:'比较方式',value:'比较值'};
}
type LeafText = {target:string;key?:string;comparator:string;value:string};
export function stateRelation(node:LeafText): 'yes'|'no'|undefined {
  const t=conditionTool(node.target);
  if (!t?.positive || node.comparator!=='==')return;
  if(node.value==='1')return 'yes';
  if(node.value==='0')return 'no';
}
const math:Record<string,string>={'==':'＝','!=':'≠','>=':'≥','<=':'≤'};
export function describeConditionLeaf(node:LeafText,labelOf?:(kind:ConditionReferenceKind,key:string)=>string):string {
  if(!node.target)return '条件 · 待选择';
  const t=conditionTool(node.target);
  if(!t)return '未知判断 · '+node.target;
  const key=node.key??'';
  const name=key && t.reference ? labelOf?.(t.reference,key)??key : key;
  if((!key && t.family!=='constant')||!node.comparator||!node.value)return t.label+' · 待填写';
  const relation=stateRelation(node);
  if(relation) return (relation==='yes'?t.positive:t.negative)+'「'+name+'」';
  const subject=t.family==='constant'?'固定值 1':t.target==='stat'?statText(key,(_,id)=>id):t.label+'「'+name+'」';
  return subject+' '+(math[node.comparator]??node.comparator)+' '+node.value;
}

