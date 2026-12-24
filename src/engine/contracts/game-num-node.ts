import type { ValueExpression } from './expression';
import type { AffectorFlowTarget } from './affector-address';

/** 实体引用：解析其声明 tags，以自下而上聚合 tag 效果。global 为资源树全局层（Phase 6）。 */
export interface EntityRef {
  kind: 'spot' | 'area' | 'init' | 'enhancement' | 'global';
  id: string;
}

/** 乘区上下限夹取区间（bound 记录合并结果，zone 求值时对 mul 结果夹取）。 */
export interface ZoneBound {
  min: number;
  max: number;
  source?: string;
}

export interface GNAttrs {
  /** 节点级脏位：true 表示下次读取需重算。 */
  dirty?: boolean;
  /** 上次求值缓存（dirty===false 时有效）。 */
  cached?: number;
}

/** GameNum 节点类型。
 * 组合算子：add/sub/mul（多叉，从左到右折叠）。
 * 叶子：const/expr/owned/affectorFlows/
 * zone（按作用目标聚合的 flat 区 / mul 区，求值统一走挂载投影 aggregateZone）。
 * 整棵树必须为无环图（节点仅持子节点引用，无反向引用）。 */
export type GameNum =
  | (GNAttrs & { id: string; kind: 'const'; value: number })
  | (GNAttrs & { id: string; kind: 'expr'; expr: ValueExpression })
  | (GNAttrs & { id: string; kind: 'add' | 'sub' | 'mul'; children: GameNum[] })
  | (GNAttrs & { id: string; kind: 'owned'; spotId: string })
  | (GNAttrs & { id: string; kind: 'affectorFlows'; resource: string; target: AffectorFlowTarget; lane: 'product' | 'extra' })
  | (GNAttrs & { id: string; kind: 'zone'; scope: EntityRef; part: 'flat' | 'mul'; resource?: string });

export type ZoneNode = GameNum & { kind: 'zone' };
