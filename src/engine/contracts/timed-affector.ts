import type { AffectorBundle } from './affector';
import type { AffectorFlowTarget, AffectorHostRef, AffectorSourceKey } from './affector-address';

export type AffectorDuration = Readonly<{ kind: 'frames'; count: number } | { kind: 'indefinite' }>;
export type AffectorStackPolicy = 'refresh' | 'replace' | 'independent';
export interface TimedAffectorTerms {
  readonly grantKey: string;
  readonly stackGroup: string;
  readonly policy: AffectorStackPolicy;
  readonly duration: AffectorDuration;
  readonly binding: 'independentOfOwner' | 'requiresOwner';
}
/** Authored effect template; the trigger and the current Init provide its source. */
export interface TimedAffectorEffectValue extends Omit<TimedAffectorTerms, 'grantKey'> {
  readonly rule: AffectorBundle;
  readonly host: AffectorHostRef;
  readonly target: AffectorFlowTarget;
}
export interface TimedAffectorRequest {
  readonly source: AffectorSourceKey;
  readonly rule: AffectorBundle;
  readonly originMod?: string;
  readonly host: AffectorHostRef;
  readonly target: AffectorFlowTarget;
  readonly terms: TimedAffectorTerms;
}
export interface QueuedTimedAffector extends TimedAffectorRequest {
  readonly serial: number;
  readonly ruleSignature: string;
}
export interface EffectiveTimedAffector extends QueuedTimedAffector {
  readonly endExclusive: number | null;
}
export interface SavedTimedAffectorRow extends QueuedTimedAffector {
  readonly remainingFrames: number | null;
}
export interface SavedTimedAffectorEffects {
  readonly nextSerial: number;
  readonly rows: readonly SavedTimedAffectorRow[];
  readonly pending: readonly QueuedTimedAffector[];
}
export interface TimedAffectorRestorePlan {
  readonly initId: string;
  readonly totalFrames: number;
  readonly nextSerial: number;
  readonly rows: readonly EffectiveTimedAffector[];
  readonly pending: readonly QueuedTimedAffector[];
}
export interface TimedAffectorTransition {
  readonly frame: number;
  readonly expired: readonly number[];
  readonly requests: readonly Readonly<{
    serial: number;
    status: 'attached' | 'refreshed' | 'unchanged' | 'superseded-before-open' | 'owner-lost';
    effectiveSerial?: number;
  }>[];
}
