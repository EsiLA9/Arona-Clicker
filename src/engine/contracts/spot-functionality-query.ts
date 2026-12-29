import type {FunctionalityIdentity,SourcedFunctionality} from './functionality-identity';
import type { ConditionGroup, ValueExpression } from './expression';
import type { FunctionalityState } from './state-query';

export interface SpotFunctionalityView {
  readonly id: string;
  /** Runtime queries attach an identity; author definitions retain local id. */
  readonly identity?:FunctionalityIdentity;
  readonly kind: string;
  readonly requiresOwned?: boolean;
  readonly condition?: ConditionGroup;
  readonly resource?: string;
  readonly amount?: number | ValueExpression;
  readonly amountPerLevel?: number;
  readonly startLevel?: number;
  readonly productionLane?: 'product' | 'extra';
  readonly shopId?: string;
  readonly mapId?: string;
  /** Authored Map Entry button text; falls back to the built-in label when omitted. */
  readonly mapEntryLabel?: string;
}

export interface SpotFunctionalitySubject {
  readonly id: string;
  readonly functionalities?: SpotFunctionalityView[];
}

/** UI 展示设施交互入口所需的功能查询能力。 */
export interface SpotFunctionalityQueryPort {
  /** Collects native and active sources, including temporarily unowned or gated definitions. */
  collectDefinitionsOf?(spot:SpotFunctionalitySubject,state:FunctionalityState):SourcedFunctionality<SpotFunctionalityView>[];
  /** Public actions keep known but temporarily unusable entries. Unknown utility produces no rows. */
  actionsOf(spot:SpotFunctionalitySubject,state:FunctionalityState,disclosed:boolean):{definition:SpotFunctionalityView;ready:boolean}[];
  /** 返回来源和持有要求已满足的功能定义；保留 condition 未满足项供 Affector 监听。 */
  definitionsOf(spot: SpotFunctionalitySubject, state: FunctionalityState): SpotFunctionalityView[];
  /** 返回当前准入条件均满足、可展示和使用的功能。 */
  functionalitiesOf(spot: SpotFunctionalitySubject, state: FunctionalityState): SpotFunctionalityView[];
  hasFunctionality(spot: SpotFunctionalitySubject, state: FunctionalityState, kind: string): boolean;
}
