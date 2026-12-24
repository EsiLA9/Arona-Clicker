import type { GameplayMapDef } from '../../../data-services/contracts/gameplay-map';
import type { MapRunActionOverride, MapRunActorResourceBalance, MapRunEncounterSnapshot, MapRunPartyMember, MapRunPartyHp, MapRunEncounterSourceTarget, MapRunTeamResourceBalance } from '../../contracts/map/map-run';
import type { MapRunCardRef } from '../../contracts/map/map-cards';

export interface GameplayBActionPreviewInput {
  /** Required when resolving round-local card identities. */
  readonly runId?: string;
  readonly definition: GameplayMapDef;
  readonly encounter: MapRunEncounterSnapshot;
  readonly party: readonly MapRunPartyMember[];
  readonly partyHp?: readonly MapRunPartyHp[];
  readonly playerCost: number;
  readonly actorResources: readonly MapRunActorResourceBalance[];
  readonly teamResources: readonly MapRunTeamResourceBalance[];
}

export interface GameplayBPreparedActionPreview {
  readonly characterId: string;
  readonly handActionIds: readonly string[];
  /** First Hand item before applying the shared override, or null for Wait. */
  readonly naturalActionId: string | null;
  /** Effective action after applying the shared override, or null for Wait. */
  readonly preparedActionId: string | null;
  /** Player-facing title copied into this detached read model; null means Wait. */
  readonly actionName: string | null;
  /** Optional player-facing explanation copied into this detached read model. */
  readonly actionDescription: string | null;
  readonly targetKind: 'none' | 'self' | 'partyCharacter' | 'enemy' | 'card' | null;
  readonly legalTargetCharacterIds: readonly string[];
  /** Present for Enemy-target Actions; IDs are local to this Encounter. */
  readonly legalTargetEnemyIds?: readonly string[];
  /** Null means no actor target or no legal target; normal unit multi-targets receive a default. */
  readonly targetCharacterId: string | null;
  /** Present for Enemy-target Actions. */
  readonly targetEnemyId?: string | null;
  readonly targetSelectionRequired: boolean;
  readonly additionalTargetKind?: 'partyCharacter' | 'enemy';
  readonly legalAdditionalTargetCharacterIds?: readonly string[];
  readonly legalAdditionalTargetEnemyIds?: readonly string[];
  readonly additionalTargetCharacterId?: string | null;
  readonly additionalTargetEnemyId?: string | null;
  readonly additionalTargetSelectionRequired?: boolean;
  readonly skipReason?: 'noLegalTarget';
  readonly legalTargetCards?: readonly MapRunCardRef[];
  readonly targetCard?: MapRunCardRef | null;
  readonly overrideKind: MapRunActionOverride['kind'] | null;
  /** PlayerCommand reserves exactly one PlayerCost at Commit; Swap reserves zero. */
  readonly playerCost: 0 | 1;
}

/** Read-only Enemy Hand-first Action and target; Enemy actions never have overrides. */
export interface GameplayBPreparedEnemyActionPreview {
  readonly enemyId: string;
  readonly handActionIds: readonly string[];
  readonly naturalActionId: string | null;
  readonly actionName: string | null;
  readonly actionDescription: string | null;
  readonly targetKind: 'none' | 'self' | 'partyCharacter' | 'enemy' | 'card' | null;
  readonly legalTargetCharacterIds: readonly string[];
  readonly legalTargetEnemyIds: readonly string[];
  readonly targetCharacterId: string | null;
  readonly targetEnemyId: string | null;
  readonly targetSelectionRequired: false;
  readonly skipReason?: 'noLegalTarget';
  readonly legalTargetCards?: readonly MapRunCardRef[];
  readonly targetCard?: MapRunCardRef | null;
}

export interface GameplayBPlayerCommandOptionPreview {
  readonly characterId: string;
  readonly actionId: string;
  readonly actionName: string;
  readonly actionDescription: string | null;
  readonly playerCost: 1;
  readonly canPayPlayerCost: boolean;
  readonly canPayActionCosts: boolean;
}

/** Detached action and target view derived from the current Encounter snapshot. */
export interface GameplayBActionPreview {
  readonly nodeId: string;
  readonly round: number;
  readonly draftVersion: number;
  readonly overrides: readonly MapRunActionOverride[];
  readonly preparedActions: readonly GameplayBPreparedActionPreview[];
  readonly preparedEnemyActions: readonly GameplayBPreparedEnemyActionPreview[];
  /** Hand-out Encounter candidates that may be selected by PlayerCommand. */
  readonly playerCommandOptions: readonly GameplayBPlayerCommandOptionPreview[];
}

export type TargetSelectionRef =
  | { readonly kind: 'partyCharacter'; readonly id: string; readonly additional?: MapRunEncounterSourceTarget }
  | { readonly kind: 'enemy'; readonly id: string; readonly additional?: MapRunEncounterSourceTarget }
  | { readonly kind: 'card'; readonly ref: MapRunCardRef };

export class GameplayBActionPreviewError extends Error {
  constructor(readonly diagnostics: readonly string[]) {
    super(diagnostics.join('; '));
    this.name = 'GameplayBActionPreviewError';
  }
}

export function fail(message: string): never {
  throw new GameplayBActionPreviewError([message]);
}
