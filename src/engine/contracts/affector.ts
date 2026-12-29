import type { ConditionGroup, ValueExpression } from './expression';
import type { Effect } from './effect';
import type { AreaId } from '../types/ids';
import type { ZoneModifierDecl } from './zone';
import type { ExtraCompound } from './extra';

export type AffectorState = 'Latent' | 'Active';
export type { AffectorWorldRef, AffectorOwnerScope, AffectorSourceKey, AffectorHostRef, AffectorFlowTarget } from './affector-address';
import type { AffectorWorldRef, AffectorSourceKey, AffectorHostRef, AffectorFlowTarget } from './affector-address';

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
  readonly rule: AffectorBundle;
  readonly originMod?: string;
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
export interface AffectorInformationGrant {kind:'information';target:import('./world-information').WorldInformationTargetRef;mode:'enable'}
export type AffectorFunctionalityGrant={kind:'functionality';mode:'enable'}&import('./provided-functionality').ProvidedFunctionality;
export type AffectorCapability = AffectorCapabilityGrant | AffectorGraphGrant | AffectorInformationGrant | AffectorFunctionalityGrant;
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
    label?: string;
    entryIndex: number;
    mountEntityId: string;
  };
}
export interface AffectorEffect { label?: string; extra?: ExtraCompound; condition?: ConditionGroup; effects: Effect[]; capabilities?: AffectorCapability[]; perTickEffects?: Effect[]; flows?: AffectorFlow[]; zoneModifiers?: ZoneModifierDecl[]; areaConnections?: AreaConnectionDef[]; areaTransitNetworks?: AreaTransitNetworkDef[]; }
export interface AffectorBundle {
  /** Optional display-only name. */
  label?: string;
  entries: AffectorEffect[];
  /** 声明由 Active Affector 提供的服务或星图导航能力；多个来源可并存。 */
  capabilities?: AffectorCapability[];
  /** Extra 附加数据（数据包声明的结构化元数据，见 docs/13）。 */
  extra?: ExtraCompound;
}
export interface AffectorInstance {
  readonly instanceId: MountId;
  readonly label?: string;
  readonly originMod?: string;
  readonly host: AffectorHostRef;
  readonly source: AffectorSourceKey;
  readonly scope: AffectorScope;
  readonly serial?: number;
  readonly state: AffectorState;
  readonly activeEntryIndices: readonly number[];
  /** Display-only host id. Runtime identity uses the typed host and MountId. */
  readonly mountEntityId: string;
}

/** One authored continuous contribution, never an activation reward. */
interface AffectorMetadata { label?: string; condition?: ConditionGroup; extra?: ExtraCompound; }
export type Affector = AffectorMetadata & (
  | { kind: 'modifier'; modifier: ZoneModifierDecl }
  | { kind: 'spot-max-level'; effect: Effect }
  | { kind: 'flow'; flow: AffectorFlow }
  | { kind: 'area-connection'; connection: AreaConnectionDef }
  | { kind: 'transit-network'; network: AreaTransitNetworkDef }
  | { kind: 'service'; id: ServiceCapabilityId }
  | { kind: 'graph'; graphId: string; nodeId: string }
  | {kind:'information';target:import('./world-information').WorldInformationTargetRef}
  | ({kind:'functionality'}&import('./provided-functionality').ProvidedFunctionality)
);
/** A group shares an optional condition without changing individual contribution identity. */
export interface AffectorGroup extends AffectorMetadata {
  description?: string;
  affectors: Affector[];
}
export type AffectorDeclaration = Affector | AffectorBundle;
export type WearableAffectorDeclaration = AffectorDeclaration | AffectorGroup;