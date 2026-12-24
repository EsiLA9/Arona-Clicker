import type { ExtraCompound } from './extra';
import type { FuncletId } from '../types/ids';

export type ValueSource =
  | 'const'
  | 'res'
  | 'spotLevel'
  | 'areaSpotCount'
  | 'funclet'
  | 'data';

export interface Value {
  type: 'value';
  source: ValueSource;
  params: Record<string, string | number>;
}

export type ValueExpression =
  | { type: 'const'; value: number }
  | { type: 'value'; value: Value }
  | { type: 'add' | 'sub' | 'mul' | 'div' | 'min' | 'max' | 'pow'; left: ValueExpression; right: ValueExpression }
  | { type: 'floor' | 'ceil' | 'round'; expr: ValueExpression }
  | { type: 'clamp'; expr: ValueExpression; min: ValueExpression; max: ValueExpression };

// --- Condition 系统 ---

export type Comparator = '==' | '!=' | '>=' | '<=' | '>' | '<';
export type ConditionTarget =
  /** 恒真条件；编辑器用于创建默认叶条件，求值永远返回 1。 */
  | 'alwaysTrue'
  | 'resource'
  | 'spotLevel'
  | 'flag'
  | 'hasEnh'
  /** 存在拥有指定 tag 的已拥有 Spot（value 语义同 flag：0=不存在，1=存在）。 */
  | 'hasTag'
  /** 拥有指定 tag 的已拥有 Spot 数量（层级 tag，含 child）。 */
  | 'countTags'
  /**
   * 按 tag 聚合的收集数（TagStatService，各类型统计独立）。
   * key = `<kind>:<tagDisplay>`，如 `spots:office` / `characters:school/millennium`；
   * actual = 该类型下已收集且声明命中该 tag（含祖先前缀）的实体数量。
   */
  | 'tagCount'
  /** 统计函数 DSL 求值（key 为 `$FunctionName 参数...`），返回数值与 value 比较。 */
  | 'stat'
  /** 是否完成过某个 Story（跨 Run，全局）。key = StoryId，0 或 1。 */
  | 'hasReadStory'
  /** 是否在当前 Run 完成过某个 Story。key = StoryId，0 或 1。 */
  | 'hasReadStoryInRun'
  /** 当前 Entry 跳转链中是否经过某个 Story（含初始 Story 与所有 jumpToStory 目标，去重）。key = StoryId，0 或 1。 */
  | 'visitedStoryInChain'
  /** Extra 三层合并视图数值比较。key = ExtraPath，actual = toNumber(合并视图)，缺失 → 0（见 docs/13 §6.2）。 */
  | 'extra'
  /** 好感等级（key = VariantId，actual = 该角色当前好感等级，未拥有/缺失 → 0）。 */
  | 'affectionLevel'
  /** 当前所在 Area 是否为指定 Area（key = AreaId，actual = currentAreaId === key ? 1 : 0）。 */
  | 'area'
  /** 当前 Init 是否收录指定区域地图。 */
  | 'hasAreaMap';

export interface Condition {
  target: ConditionTarget;
  key: string;
  comparator: Comparator;
  value: number;
}

export type ConditionGroup = { type: 'AND' | 'OR'; conditions: (Condition | ConditionGroup)[] };

// --- Funclet 系统 ---

export interface FuncletDef {
  id: FuncletId;
  description: string;
  params: { name: string; type: 'number' | 'string' }[];
  calc: ValueExpression;
  /** Extra 附加数据（数据包声明的结构化元数据，见 docs/13）。 */
  extra?: ExtraCompound;
}

export interface FuncletCall {
  funcletId: string;
  args: Record<string, number | string>;
}
