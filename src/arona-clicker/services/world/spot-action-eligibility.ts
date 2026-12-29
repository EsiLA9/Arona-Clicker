import type { SpotDef } from '../../../data-services/contracts/world';
import type { ConditionQueryPort } from '../../contracts/runtime/condition-query';
import type { PlayerState } from '../../types/state';
import { containsInformation } from '../../state/information-progress';
import { existenceMet } from '../../../engine/visibility/reveal';

/** Current facility action access is independent of the action's source and condition.
 * An owned Spot is known; otherwise enforce the existence and utility gates before
 * resolving a particular action, exactly as for the visible facility. */
export function spotActionDisclosed(spot:SpotDef,state:Readonly<PlayerState>,evaluate:(condition:Parameters<ConditionQueryPort['evaluateExpr']>[0])=>boolean):boolean{
  if(!state.activeInit||!state.worldProgressId||spot.areaId!==state.currentAreaId)return false;
  if((state.spotLevels[spot.id]??0)>0)return true;
  if(!existenceMet(spot.revealTriggers,evaluate))return false;
  const rules=spot.revealTriggers?.filter(rule=>rule.reveal==='utility')??[];
  const key={entityKind:'spot' as const,entityId:spot.id,target:'utility' as const};
  return !rules.length||containsInformation(state.informationRevealProgress,key)
    ||containsInformation(state.initInformationRevealProgress,key)
    ||rules.some(rule=>!rule.condition||evaluate(rule.condition));
}
