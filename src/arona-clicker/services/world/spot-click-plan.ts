import { isClickYieldAmount } from '../../../data-services/contracts/click-yield';
import type { SpotDef } from '../../../data-services/contracts/world';
import type { SpotFunctionalityView } from '../../../engine/contracts/spot-functionality-query';
import type { ConditionQueryPort } from '../../contracts/runtime/condition-query';
import type { PlayerState } from '../../types/state';
import type { SpotClickDenial } from '../../contracts/runtime/results';

export type SpotClickPlan = Readonly<{ok:true;resourceId:string;amount:number}>
  | Readonly<{ok:false;reason:SpotClickDenial}>;

/** Manual collection admits one actual functionality and a known wallet. No
 * output is credited here, including failure or an ambiguous functionality ID. */
export function planSpotClick(input:{
  spot?:SpotDef;
  functionalityId:string;
  state:Pick<PlayerState,'activeInit'|'worldProgressId'|'currentAreaId'|'spotLevels'>;
  canMutate(spotId:string):boolean;
  visible(spotId:string):boolean;
  evaluate(condition:Parameters<ConditionQueryPort['evaluateExpr']>[0]):boolean;
  functionalities(spot:SpotDef):readonly SpotFunctionalityView[];
  hasWallet(id:string):boolean;
}):SpotClickPlan {
  const {spot,state,functionalityId}=input;
  if(!spot)return {ok:false,reason:'NotFound'};
  const spotId=spot.id;
  if(!state.activeInit||!state.worldProgressId||spot.areaId!==state.currentAreaId||!input.canMutate(spotId))return {ok:false,reason:'Unavailable'};
  if(!(state.spotLevels[spotId]>0)){
    const utility=spot.revealTriggers?.filter(rule=>rule.reveal==='utility')??[];
    if(!input.visible(spotId)||utility.length&&!utility.some(rule=>!rule.condition||input.evaluate(rule.condition)))return {ok:false,reason:'Unavailable'};
  }
  const rows=input.functionalities(spot).filter(fn=>fn.kind==='clickYield'&&fn.id===functionalityId);
  if(rows.length!==1)return {ok:false,reason:'Unavailable'};
  const {resource,amount}=rows[0];
  if(!resource||!input.hasWallet(resource)||!isClickYieldAmount(amount))return {ok:false,reason:'InvalidGrant'};
  return {ok:true,resourceId:resource,amount};
}
