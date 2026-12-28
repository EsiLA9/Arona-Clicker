// ============================================================
// engine/def-factory/affector-bundle.ts — AffectorBundle 链式 Builder
// .entry(id) 开启一条 AffectorEffect，后续 .effect()/.mod*() 附着到该条目。
// ============================================================

import type { TagPath } from '../core/tag';
import type { ExtraCompound } from '../contracts/extra';
import type { ConditionGroup, ValueExpression } from '../contracts/expression';
import type { Effect } from '../contracts/effect';
import type { AffectorCapabilityGrant, AffectorEffect, AffectorBundle, AffectorFlow, ServiceCapabilityId, AreaConnectionDef, AffectorGraphGrant } from '../contracts/affector';
import type { TagEffectCategory, ZoneModifierDecl } from '../contracts/zone';

export class AffectorBundleBuilder {
  private readonly _label?: string;
  private _entries: AffectorEffect[] = [];
  private _extra?: ExtraCompound;
  private _capabilities: Array<AffectorCapabilityGrant | AffectorGraphGrant> = [];

  constructor(label?: string) {
    this._label = label;
  }

  /** 开启一条 AffectorEffect（后续 effect/flow/mod* 附着到该条目）。 */
  entry(label?: string, condition?: ConditionGroup): this {
    this._entries.push(condition
      ? { label, condition, effects: [], flows: [], zoneModifiers: [] }
      : { label, effects: [], flows: [], zoneModifiers: [] });
    return this;
  }

  private last(): AffectorEffect {
    const last = this._entries[this._entries.length - 1];
    if (!last) throw new Error(`AffectorBundleBuilder(${this._label}): 需先调用 entry()`);
    return last;
  }

  /** 效果（附着到当前 entry；仅在激活沿执行一次）。 */
  effect(...effs: Effect[]): this {
    this.last().effects.push(...effs);
    return this;
  }

  /** 持续期每 tick 执行的效果（附着到当前 entry；仅限幂等/维持类 op）。 */
  perTickEffect(...effs: Effect[]): this {
    (this.last().perTickEffects ??= []).push(...effs);
    return this;
  }

  /** 持续流：激活期间每 tick 懒求值产出（附着到当前 entry）。 */
  flow(resource: string, value: number | ValueExpression): this {
    this.last().flows!.push({ resource, value });
    return this;
  }

  /** 追加一条运行时 Area 连通边；默认单向，twoWay 同时开放反向移动。 */
  areaConnection(fromAreaId: AreaConnectionDef['fromAreaId'], toAreaId: AreaConnectionDef['toAreaId'], direction: AreaConnectionDef['direction'] = 'oneWay'): this {
    (this.last().areaConnections ??= []).push({ fromAreaId, toAreaId, direction });
    return this;
  }

  /** 区修饰：按 tag 目标（自下而上命中）。 */
  modTag(tag: TagPath, category: TagEffectCategory, value: number | ValueExpression): this {
    this.last().zoneModifiers!.push({ target: { kind: 'tag', tag }, category, value });
    return this;
  }

  /** 区修饰：作用于某类实体全部（spot id '*'）。 */
  modEntity(
    kind: 'spot' | 'area' | 'init' | 'enhancement',
    id: string,
    category: TagEffectCategory,
    value: number | ValueExpression,
  ): this {
    this.last().zoneModifiers!.push({ target: { kind: 'entity', ref: { kind, id } }, category, value });
    return this;
  }

  /** 任意区修饰声明（兜底）。 */
  modifier(mod: ZoneModifierDecl): this {
    this.last().zoneModifiers!.push(mod);
    return this;
  }

  extra(value: ExtraCompound): this { this._extra = value; return this; }

  serviceCapability(id: ServiceCapabilityId): this {
    this._capabilities.push({ kind: 'service', id, mode: 'enable' });
    return this;
  }

  /** 授权通往目标星图的指定节点；只影响选择页导航，不替代 Init / Enhancement 业务命令。 */
  graphCapability(graphId: string, nodeId: string): this {
    this._capabilities.push({ kind: 'graph', graphId, nodeId, mode: 'enable' });
    return this;
  }

  build(): AffectorBundle {
    if (!this._entries.length) throw new Error(`AffectorBundleBuilder(${this._label}): 至少需要一条 entry()`);
    const def: AffectorBundle = {
      ...(this._label === undefined ? {} : { label: this._label }),
      entries: this._entries.map((e: AffectorEffect): AffectorEffect => {
        const out: AffectorEffect = { ...(e.label === undefined ? {} : { label: e.label }), effects: e.effects };
        if (e.condition) out.condition = e.condition;
        if (e.perTickEffects && e.perTickEffects.length) out.perTickEffects = e.perTickEffects;
        if (e.flows && e.flows.length) out.flows = e.flows;
        if (e.zoneModifiers && e.zoneModifiers.length) out.zoneModifiers = e.zoneModifiers;
        if (e.areaConnections && e.areaConnections.length) out.areaConnections = e.areaConnections;
        return out;
      }),
    };
    if (this._extra) def.extra = this._extra;
    if (this._capabilities.length) def.capabilities = [...this._capabilities];
    return def;
  }
}

export const affectorBundle = (label?: string): AffectorBundleBuilder => new AffectorBundleBuilder(label);
