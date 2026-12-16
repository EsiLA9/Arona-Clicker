import type { ObservationFailure } from '../../../engine/core/event-bus';

export type NotificationWarning = ObservationFailure;
export type RejectionCategory = 'denied' | 'conflict' | 'rule-fault' | 'unavailable';

export type CommandRejection<D = unknown> = Readonly<{
  status: 'rejected';
  category: RejectionCategory;
  reason: string;
  detail?: D;
  diagnostic?: Readonly<{ operationId: string; message: string }>;
}>;

export type CommandOutcome<T, D = unknown> =
  | CommandRejection<D>
  | Readonly<{ status: 'indeterminate'; operationId: string; reason: string; knownPrefix?: T }>
  | Readonly<{
      status: 'committed'; operationId: string; result: T;
      replayed: boolean; notificationWarnings: readonly NotificationWarning[];
    }>;

export type FactRef = Readonly<{ operationId: string; sequence: number; cause: number | null; type: string }>;

export function rejected<D = never>(category: RejectionCategory, reason: string, detail?: D): CommandRejection<D> {
  return Object.freeze(detail === undefined ? { status: 'rejected', category, reason } : { status: 'rejected', category, reason, detail });
}

export function replay<T, D>(result: CommandOutcome<T, D>): CommandOutcome<T, D> {
  return result.status === 'committed' ? Object.freeze({ ...result, replayed: true }) : result;
}

export type CommandLookup =
  | Readonly<{ state: 'unknown' }>
  | Readonly<{ state: 'in-progress'; operationId: string }>
  | Readonly<{
      state: 'committed'; operationId: string; kind: string; result: unknown;
      delivery: 'notifying' | 'complete'; warnings: readonly NotificationWarning[];
    }>
  | Readonly<{ state: 'indeterminate'; operationId: string; kind: string; reason: string }>;

/** Implemented by the per-instance write boundary. Domain services receive only this port. */
export interface PreparedOwnerWrite {
  /** Check the same private owner and original slot after all synchronous rules ran. */
  preflight(): boolean;
  /** Publish a prepared replacement through the owner's one synchronous pointer write. */
  install(): void;
}

/** Borrowed only for the synchronous preparation of one instance command. */
export interface CommandPreparation {
  readonly operationId: string;
  facts(): readonly FactRef[];
  stageOwner(write: PreparedOwnerWrite): void;
  /** Optional delivery, after authority and captured business facts have been published. */
  afterCommit(label: string, work: () => void): void;
}

export interface CommandCommitPort {
  assertPreparation(context: CommandPreparation): void;
  execute<T, D = never>(
    kind: string,
    prepare: (context: CommandPreparation) => {kind: 'ready'; result: T} | CommandRejection<D>,
  ): CommandOutcome<T, D>;
  lookup(operationId: string): CommandLookup;
  readonly isBusy: boolean;
  readonly isQuarantined: boolean;
}
