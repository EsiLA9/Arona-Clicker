import type { OperationClaimReceipt, OperationRewardDef, OperationRunVersionCommand, OperationStepInput } from '../../contracts/operation/operation';
import type { AccountSettlement } from '../../contracts/economy/payment';
import type { PreparedOwnerWrite } from '../../contracts/runtime/command-outcome';
import { isOperationRecord as isRecord } from './operation-definition-validation';
import { paymentRow, authorizePayment } from '../economy/payment-authorization';
import { type RunSlot, type MutableRun, OperationRuntimeError, deepCopy, advancePlanVersion, frozenCopy } from './operation-run-model';
import { decideStep, equalStepInput } from '../runtime/step-retry';
import { freezeEventResult } from './operation-run-progress';

export type OperationRewardPreparation =
  | Readonly<{kind:'denied'; reason:string; prior?:OperationClaimReceipt}>
  | Readonly<{kind:'replay'; receipt:OperationClaimReceipt}>
  | Readonly<{kind:'grant'; reward:OperationRewardDef; stage(award:AccountSettlement,operationId:string):
      {receipt:OperationClaimReceipt; write:PreparedOwnerWrite}}>;

export function terminalReward(slot:RunSlot):OperationRewardDef|undefined {
  const kind = slot.result?.kind;
  return kind === 'success' || kind === 'partialSuccess' ? slot.rules.definition.rewards?.[kind] : undefined;
}

function sameAwardEvidence(expected:unknown,actual:unknown):boolean {
  if (Object.is(expected,actual)) return true;
  if (!isRecord(expected) || !isRecord(actual)) return false;
  const keys = Object.keys(expected);
  return Object.keys(actual).length === keys.length
    && keys.every(key=>Object.prototype.hasOwnProperty.call(actual,key) && sameAwardEvidence(expected[key],actual[key]));
}

export function matchesRewardAward(reward:OperationRewardDef,value:AccountSettlement):boolean {
  try {
    // Historical reward evidence retains its original wallet. Live dispatch resolves the
    // effective account through the resource definition before creating this grant.
    if (value.account.kind !== 'resource' || value.account.id !== reward.resourceId) return false;
    const account = value.account;
    const row = paymentRow({lineId:'operation.reward',account,quantity:1,origin:'reward',flow:'grant'},reward.amount);
    const expected = authorizePayment([row],()=>({rawBefore:value.rawBefore}));
    return expected.payable && sameAwardEvidence(expected.accounts[0],value);
  } catch { return false; }
}

/** Build the detached claim receipt, while only the real owner can prepare its eventual installation. */
export function prepareOperationReward(slot:RunSlot|null,command:OperationRunVersionCommand,
  ownerWrite:(slot:RunSlot,run:MutableRun,replacement:RunSlot)=>PreparedOwnerWrite):OperationRewardPreparation {
  if (!slot || slot.run.runId !== command.runId) return {kind:'denied',reason:'WrongRun'};
  if (!slot.result || slot.run.status === 'inProgress') return {kind:'denied',reason:'NotTerminal'};
  const run = slot.run;
  const decision = decideStep({runId:run.runId,currentStep:run.planVersion,lastAccepted:run.lastAccepted,open:true},
    {runId:command.runId,baseStep:command.planVersion,input:['claim'] as OperationStepInput},equalStepInput);
  if (decision.kind === 'deny') return {kind:'denied',reason:decision.reason};
  if (decision.kind === 'replay' && run.rewardClaim) return {kind:'replay',receipt:run.rewardClaim};
  if (run.rewardClaim) return {kind:'denied',reason:'AlreadyClaimed',prior:run.rewardClaim};
  const reward = terminalReward(slot);
  const terminalKind = slot.result.kind;
  if (!reward || terminalKind === 'failure') return {kind:'denied',reason:'NoReward'};
  return {kind:'grant',reward,stage:(award,operationId)=>{
    if (!matchesRewardAward(reward,award)) throw new OperationRuntimeError(['Operation award differs from accepted resource grant']);
    const next = deepCopy(run);
    next.planVersion = advancePlanVersion(run);
    const receipt:OperationClaimReceipt = frozenCopy({
      runId:run.runId,eventId:run.eventId,terminalKind,basePlanVersion:run.planVersion,resultingPlanVersion:next.planVersion,operationId,award,
    });
    next.rewardClaim = receipt;
    next.lastAccepted = {
      runId:run.runId,baseStep:run.planVersion,afterStep:next.planVersion,input:['claim'],operationId,receipt:{kind:'claim'},
    };
    const replacement = {rules:slot.rules,run:next,result:freezeEventResult(next,terminalKind)};
    return {receipt,write:ownerWrite(slot,run,replacement)};
  }};
}
