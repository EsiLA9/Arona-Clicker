/** Semantic request identity. Transport request IDs are deliberately not members. */
export type StepRequest<I> = Readonly<{ runId: string; baseStep: number; input: I }>;
export type LastAccepted<I, R> = StepRequest<I> & Readonly<{
  afterStep: number;
  operationId: string;
  receipt: R;
}>;
export type StepDenial = 'WrongRun' | 'StepConflict' | 'StepExpired' | 'FutureStep' | 'RunClosed' | 'StepExhausted' | 'InvalidStep';
export type StepDecision<I,R> =
  | { readonly kind:'fresh' }
  | { readonly kind:'replay'; readonly accepted:LastAccepted<I,R> }
  | { readonly kind:'deny'; readonly reason:StepDenial; readonly currentStep:number };
