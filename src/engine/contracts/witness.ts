import type { AffectorFlowTarget, AffectorHostRef, AffectorSourceKey } from './affector-address';

export type WitnessFocus =
  | Readonly<{ kind: 'resource'; resource: string }>
  | Readonly<{ kind: 'spot'; spot: string; resource: string }>
  | Readonly<{ kind: 'rule'; rule: string }>
  | Readonly<{ kind: 'event'; type: string }>;

export interface WitnessRequest {
  readonly targets: readonly WitnessFocus[];
  readonly reads?: 'settlement' | 'settlement-and-queries';
  readonly maxRecords?: number;
  readonly maxBytes?: number;
}

export interface WitnessScope {
  readonly instanceId: number;
  readonly mountEpoch: number;
  readonly worldProgressId: string | null;
  readonly generation: number | null;
  readonly contentRevision: number | null;
  readonly adoptionId: string | null;
  readonly reportId: string | null;
}

export interface WitnessHandle { readonly captureId: number; readonly scope: WitnessScope }
export interface WitnessKey { readonly captureId: number; readonly recordSeq: number }
export interface WitnessStepKey extends WitnessKey { readonly step: number }
export type WitnessNumber = number | '-0' | 'NaN' | '+Infinity' | '-Infinity';
export interface WitnessFact { readonly sequence: number; readonly cause: number | null; readonly type: string }
export interface WitnessDeclaration {
  readonly recordId: string;
  readonly table: string;
  readonly key: string;
  readonly occurrence: string;
  readonly recordEpoch?: string;
  readonly location: Readonly<
    | { kind: 'file'; path: string; pointer: string; fileRevision: number }
    | { kind: 'compiled'; materialDigest: string; ordinal: number }
    | { kind: 'fixed-file'; materialDigest: string; path: string; pointer: string }
    | { kind: 'location-unavailable' }
  >;
}
export interface WitnessContribution {
  readonly row: string;
  readonly rule: string;
  readonly source: AffectorSourceKey;
  readonly host: AffectorHostRef;
  readonly entry: string;
  readonly slot: number;
  readonly serial?: number;
  readonly effectiveRule?: WitnessDeclaration;
  readonly ownerDeclaration?: WitnessDeclaration;
}
export type WitnessOutcome = 'committed' | 'read-only' | 'rejected-attempt' | 'indeterminate';
export type WitnessCoverage = 'complete' | 'truncated' | 'capture-fault';

export type WitnessStep =
  | Readonly<{ kind: 'node'; node: string; op: string; value: WitnessNumber }>
  | Readonly<{ kind: 'input'; source: string; key?: string; scope?: 'account' | 'current-init'; value: WitnessNumber }>
  | Readonly<{ kind: 'formula'; op: string; operands: readonly WitnessNumber[]; value: WitnessNumber }>
  | Readonly<{ kind: 'cache'; node: string; value: WitnessNumber; origin: WitnessStepKey | 'not-recorded' }>
  | Readonly<{ kind: 'fold'; op: string; lane: string; node?: string; before: WitnessNumber; operand: WitnessNumber; after: WitnessNumber;
      route?: string; contributedBy?: WitnessContribution; target?: AffectorFlowTarget; group?: string }>
  | Readonly<{ kind: 'bound'; route: string; contributedBy?: WitnessContribution; min?: WitnessNumber; max?: WitnessNumber }>
  | Readonly<{ kind: 'clamp'; before: WitnessNumber; after: WitnessNumber; min?: WitnessNumber; max?: WitnessNumber; conflict?: true }>
  | Readonly<{ kind: 'tested'; path: readonly number[]; target: string; key: string; comparator: string;
      actual: WitnessNumber; expected: WitnessNumber; passed: boolean }>
  | Readonly<{ kind: 'not-run'; path?: readonly number[]; from?: number; count?: number; reason: string }>
  | Readonly<{ kind: 'decision'; rule: string; origin: readonly (string | number)[]; result: string; declaration?: WitnessDeclaration }>
  | Readonly<{ kind: 'event-value'; event: 'resourceChanged'; key: string; before: WitnessNumber; after: WitnessNumber }>
  | Readonly<{ kind: 'effect'; index: number; op: string; target: string; result: string; delta?: WitnessNumber; serial?: number; startsAt?: number }>
  | Readonly<{ kind: 'settle'; resource: string; computed: WitnessNumber; actual: WitnessNumber; before: WitnessNumber; after: WitnessNumber;
      fact?: WitnessFact }>
  | Readonly<{ kind: 'fault'; code: string }>;

export interface WitnessRecord {
  readonly key: WitnessKey;
  readonly scope: WitnessScope;
  readonly subject: WitnessFocus;
  readonly operation?: Readonly<{ id: string; kind: string; progressBefore: number; progressAfter?: number }>;
  readonly frame: number;
  readonly purpose: 'production' | 'query' | 'rule';
  readonly fact?: WitnessFact;
  readonly outcome: WitnessOutcome;
  readonly coverage: WitnessCoverage;
  readonly result?: WitnessNumber | boolean;
  readonly steps: readonly WitnessStep[];
}

export type WitnessRead<T> =
  | Readonly<{ status: 'ok'; value: T }>
  | Readonly<{ status: 'missing'; why: 'closed' | 'expired-scope' | 'evicted' | 'unknown-key' | 'in-progress' }>;

/** Write only previously observed values. The installed recorder and its writer are not exposed to UI. */
export interface WitnessWriter {
  readonly fact?: WitnessFact;
  step(value: WitnessStep): WitnessStepKey | undefined;
  finish(result?: WitnessNumber | boolean): void;
}
