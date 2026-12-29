import {interactionAvailability} from '../../../engine/visibility/interaction-availability';
import {ownFunctionalities,projectFunctionality,type FunctionalityIdentity} from '../../../engine/contracts/functionality-identity';
import type { FunctionalityState } from '../../../engine/contracts/state-query';
import type { SpotFunctionalitySubject, SpotFunctionalityView } from '../../../engine/contracts/spot-functionality-query';
import { TagPath, matchesTag } from '../../../engine/core/tag';
import { Registry } from '../../../data-services/registry/registry';
import { ConditionSystem } from '../../../engine/expression/condition-system';

export interface SourcedSpotFunctionality {
  readonly source: { kind: 'spot' | 'enhancement' | 'affector'; id: string };
  readonly definition: SpotFunctionalityView;
  readonly identity:FunctionalityIdentity;
}

export class SpotFunctionalitySystem {
  constructor(
    private readonly registry: Registry,
    private readonly conditionSystem?: ConditionSystem,
    private readonly enhTargetTags?: (enhId: string) => TagPath[],
    private readonly provided?: (id:string)=>readonly import('../../../engine/contracts/provided-functionality').ActiveProvidedFunctionality[],
  ) {}
  collectDefinitionsOf(spot: SpotFunctionalitySubject, state: FunctionalityState):SourcedSpotFunctionality[]{
    const out:SourcedSpotFunctionality[]=ownFunctionalities({kind:'spot',id:spot.id},spot.functionalities).map(row=>({...row,source:{kind:'spot',id:spot.id}}));
    const effective = this.registry.effectiveSpotTags(spot.id, state.spotTagOverrides);
    for (const enhId of new Set(state.unlockedEnhancements)) {
      const enh = this.registry.enhancements.get(enhId);
      if (!enh?.addsFunctionalities?.length) continue;
      const tags = this.enhTargetTags?.(enhId) ?? [];
      if (tags.length > 0 && !tags.some(query => effective.some(declared => matchesTag(declared, query)))) continue;
      for (const definition of enh.addsFunctionalities) out.push({source:{kind:'enhancement',id:enhId},definition,identity:{host:{kind:'spot',id:spot.id},source:{kind:'enhancement',id:enhId},localId:definition.id}});
    }
    for(const row of this.provided?.(spot.id)??[])if(row.host.kind==='spot'&&row.identity.source.kind==='affector')out.push({definition:row.definition as SpotFunctionalityView,identity:row.identity,source:{kind:'affector',id:row.identity.source.id}});
    return out;
  }
  sourcedDefinitionsOf(spot: SpotFunctionalitySubject, state: FunctionalityState): SourcedSpotFunctionality[] {
    const owned=(state.spotLevels[spot.id]??0)>0;
    return this.collectDefinitionsOf(spot,state).filter(row=>row.definition.requiresOwned===false||owned);
  }
  definitionsOf(spot: SpotFunctionalitySubject, state: FunctionalityState): SpotFunctionalityView[] {
    return this.sourcedDefinitionsOf(spot,state).map(projectFunctionality);
  }
  actionsOf(spot:SpotFunctionalitySubject,state:FunctionalityState,disclosed:boolean){
    if(!disclosed)return [];
    const owned=(state.spotLevels[spot.id]??0)>0;
    return this.collectDefinitionsOf(spot,state).map(row=>{
      const fn=row.definition;
      const access=interactionAvailability({exists:true,disclosed,authorized:fn.requiresOwned===false||owned,
        conditionMet:!fn.condition||!!this.conditionSystem?.evaluateGroup(fn.condition,state)});
      return {definition:projectFunctionality(row),ready:access.state==='available'};
    });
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
