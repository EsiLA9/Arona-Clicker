import type { LastAccepted, StepDecision, StepDenial, StepRequest } from '../../contracts/runtime/step-retry';

/** Call before planning, looking at mutable availability or consuming any randomness. */
export function decideStep<I,R>(
  owner: Readonly<{runId:string; currentStep:number; lastAccepted:LastAccepted<I,R>|null; open:boolean}>,
  request: StepRequest<I>, equal: (accepted:I,incoming:I)=>boolean,
): StepDecision<I,R> {
  const deny = (reason:StepDenial) => ({kind:'deny',reason,currentStep:owner.currentStep} as const);
  if (owner.runId !== request.runId) return deny('WrongRun');
  if (!Number.isSafeInteger(request.baseStep) || request.baseStep < 0) return deny('InvalidStep');
  const last = owner.lastAccepted;
  if (last && last.runId === owner.runId && last.afterStep === owner.currentStep && last.baseStep === request.baseStep) {
    return equal(last.input,request.input) ? {kind:'replay',accepted:last} : deny('StepConflict');
  }
  if (request.baseStep < owner.currentStep) return deny('StepExpired');
  if (request.baseStep > owner.currentStep) return deny('FutureStep');
  if (!owner.open) return deny('RunClosed');
  if (owner.currentStep === Number.MAX_SAFE_INTEGER) return deny('StepExhausted');
  return {kind:'fresh'};
}

/** Only apply to domain-produced, ordered tuples after parsing. */
export function equalStepInput(left:unknown,right:unknown):boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}
