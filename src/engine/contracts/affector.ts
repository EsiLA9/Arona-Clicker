import type { ConditionGroup, Effect, ValueExpression } from '../types/expression';
import type { AreaId } from '../types/ids';
import type { ZoneModifierDecl } from '../expression/tag-effect';
import type { ExtraCompound } from './extra';

export type AffectorState = 'Latent' | 'Active';
export type AffectorWorldRef = Readonly<{ kind: 'lobby' } | { kind: 'init'; initId: string }>;
export type AffectorOwnerScope = AffectorWorldRef | Readonly<{ kind: 'account' }>;
export type AffectorSourceKey = Readonly<{
  ownerScope: AffectorOwnerScope;
  family: string;
  owner: readonly string[];
  grantKey: string;
}>;
export type AffectorHostRef = Readonly<{ kind: string; id: string }>;
export type AffectorFlowTarget = Readonly<{ kind: 'root' } | { kind: 'spot' | 'area' | 'init'; id: string }>;

declare const mountIdentity: unique symbol;
export type MountId = string & { readonly [mountIdentity]: true };
export interface AffectorScope {
  readonly instanceId: number;
  /** A local projection lifetime, not the host adoption generation. */
  readonly mountEpoch: number;
  readonly world: AffectorWorldRef;
}
export interface AffectorBindRequest {
  readonly source: AffectorSourceKey;
  readonly rule: AffectorPackRef;
  readonly host: AffectorHostRef;
  readonly serial?: number;
}
export interface AffectorOwnerSelector {
  readonly family?: string;
  readonly ownerPrefix?: readonly string[];
  readonly host?: AffectorHostRef;
}
export type AffectorProjectionReason = 'normal' | 'restore' | 'replace';
export type MountRemoval = 'removed' | 'already-removed' | 'stale-scope';
export type ServiceCapabilityId = 'user-theme.editor' | (string & {});
export interface AffectorCapabilityGrant {
  kind: 'service';
  id: ServiceCapabilityId;
  mode: 'enable';
}
export interface AffectorGraphGrant {
  /**
   * UI 导航授权的目标星图和目标节点 ID。目标节点同时作为母图星座的链接锚点；
   * 图的布局由产品图谱定义提供，本授权不创建或持久化导航状态。
   */
  kind: 'graph';
  graphId: string;
  nodeId: string;
  mode: 'enable';
}
/** 持续流：Affector 激活期间每 tick 懒求值入账的资源产出。 */
export interface AffectorFlow {
  /** 目标资源。 */
  resource: string;
  /** 每 tick 数量（数值或表达式，如 spotLevel × amountPerLevel）。 */
  value: number | ValueExpression;
  /** 缺省明确定义为根的附加流；宿主不决定数值落点。 */
  target?: AffectorFlowTarget;
  lane?: 'product' | 'extra';
}
/** Affector 激活期间追加的 Area 连通边。默认单向；twoWay 同时提供反向边。 */
export interface AreaConnectionDef {
  fromAreaId: AreaId;
  toAreaId: AreaId;
  direction?: 'oneWay' | 'twoWay';
}
/** 实际交通网络；Active 期间成员之间存在双向交通连接，不依赖地图是否可见。 */
export interface AreaTransitNetworkDef {
  name: string;
  /** @ref areas */
  areaIds: AreaId[];
}
/** 当前活跃连接及其提供来源；同一条边可有多个来源。 */
export interface ActiveAreaConnection extends AreaConnectionDef {
  source: {
    instanceId: string;
    packId: string;
    entryId: string;
    mountEntityId: string;
  };
}
export interface AffectorEffect { id: string; condition?: ConditionGroup; effects: Effect[]; perTickEffects?: Effect[]; flows?: AffectorFlow[]; zoneModifiers?: ZoneModifierDecl[]; areaConnections?: AreaConnectionDef[]; areaTransitNetworks?: AreaTransitNetworkDef[]; }
export interface AffectorPackDef {
  /** @label ID */
  id: string;
  entries: AffectorEffect[];
  /** 声明由 Active Affector 提供的服务或星图导航能力；多个来源可并存。 */
  capabilities?: Array<AffectorCapabilityGrant | AffectorGraphGrant>;
  /** Extra 附加数据（数据包声明的结构化元数据，见 docs/13）。 */
  extra?: ExtraCompound;
}
export type AffectorPackRef = string | AffectorPackDef;
export interface AffectorInstance {
  readonly instanceId: MountId;
  readonly packId: string;
  readonly host: AffectorHostRef;
  readonly source: AffectorSourceKey;
  readonly scope: AffectorScope;
  readonly serial?: number;
  readonly state: AffectorState;
  readonly activeEntryIds: readonly string[];
  /** Display-only host id. Runtime identity uses the typed host and MountId. */
  readonly mountEntityId: string;
}
