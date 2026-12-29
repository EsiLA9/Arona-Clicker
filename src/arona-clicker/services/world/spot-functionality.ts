import {functionalityActionId,type FunctionalityIdentity} from '../../../engine/contracts/functionality-identity';
import type { FunctionalityState } from '../../../engine/contracts/state-query';
import type { SpotFunctionalitySubject, SpotFunctionalityView } from '../../../engine/contracts/spot-functionality-query';
import { TagPath, matchesTag } from '../../../engine/core/tag';
import { Registry } from '../../../data-services/registry/registry';
import { ConditionSystem } from '../../../engine/expression/condition-system';

export interface SourcedSpotFunctionality {
  readonly source: { kind: 'spot' | 'enhancement'; id: string };
  readonly definition: SpotFunctionalityView;
  readonly identity:FunctionalityIdentity;
}

export class SpotFunctionalitySystem {
  constructor(
    private readonly registry: Registry,
    private readonly conditionSystem?: ConditionSystem,
    private readonly enhTargetTags?: (enhId: string) => TagPath[],
  ) {}
  sourcedDefinitionsOf(spot: SpotFunctionalitySubject, state: FunctionalityState): SourcedSpotFunctionality[] {
    const out: SourcedSpotFunctionality[] = (spot.functionalities ?? []).map(definition => ({
      source: {kind:'spot',id:spot.id},definition,identity:{host:{kind:'spot',id:spot.id},source:{kind:'native'},localId:definition.id},
    }));
    const effective = this.registry.effectiveSpotTags(spot.id, state.spotTagOverrides);
    for (const enhId of new Set(state.unlockedEnhancements)) {
      const enh = this.registry.enhancements.get(enhId);
      if (!enh?.addsFunctionalities?.length) continue;
      const tags = this.enhTargetTags?.(enhId) ?? [];
      if (tags.length > 0 && !tags.some(query => effective.some(declared => matchesTag(declared, query)))) continue;
      for (const definition of enh.addsFunctionalities) out.push({source:{kind:'enhancement',id:enhId},definition,identity:{host:{kind:'spot',id:spot.id},source:{kind:'enhancement',id:enhId},localId:definition.id}});
    }
    const owned = (state.spotLevels[spot.id] ?? 0) > 0;
    return out.filter(fn => fn.definition.requiresOwned === false || owned);
  }
  definitionsOf(spot: SpotFunctionalitySubject, state: FunctionalityState): SpotFunctionalityView[] {
    return this.sourcedDefinitionsOf(spot,state).map(row=>({...row.definition,id:functionalityActionId(row.identity),identity:row.identity}));
  }
  functionalitiesOf(spot: SpotFunctionalitySubject, state: FunctionalityState): SpotFunctionalityView[] {
    return this.definitionsOf(spot, state).filter(fn =>
      !fn.condition || !!this.conditionSystem?.evaluateGroup(fn.condition, state),
    );
  }
  hasFunctionality(spot: SpotFunctionalitySubject, state: FunctionalityState, kind: string): boolean {
    return this.functionalitiesOf(spot, state).some(fn => fn.kind === kind);
  }
}
