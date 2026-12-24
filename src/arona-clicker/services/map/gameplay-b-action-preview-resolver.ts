import type { MapRunActionOverride } from '../../contracts/map/map-run';
import type { GameplayBActionPreviewInput, GameplayBActionPreview } from './gameplay-b-action-preview-contract';
import { indexGameplayBActionPreview } from './gameplay-b-preview-input';
import { projectPartyActions } from './gameplay-b-preview-party-actions';
import { projectEnemyActions } from './gameplay-b-preview-enemy-actions';
import { resolvePreparedCardTargets } from './gameplay-b-preview-card-targets';
export { GameplayBActionPreviewError } from './gameplay-b-action-preview-contract';
export type { GameplayBActionPreviewInput, GameplayBActionPreview, GameplayBPreparedActionPreview,
  GameplayBPreparedEnemyActionPreview, GameplayBPlayerCommandOptionPreview } from './gameplay-b-action-preview-contract';

function immutableOverrides(value: readonly MapRunActionOverride[]): readonly MapRunActionOverride[] {
  return Object.freeze(value.map(override => Object.freeze({ ...override })));
}

/** Read-only preparation. All validation precedes ordered Party, Enemy and CardRef projections. */
export function resolveGameplayBActionPreview(input: GameplayBActionPreviewInput): GameplayBActionPreview {
  const { encounter } = input;
  const facts = indexGameplayBActionPreview(input);
  const { overrides } = facts;
  const { preparedActions, commandOptions } = projectPartyActions(input, facts.party);
  const preparedEnemyActions = projectEnemyActions(input, facts.enemies);
  const { resolvedPrepared, resolvedPreparedEnemyActions } = resolvePreparedCardTargets(input, facts.cards, preparedActions, preparedEnemyActions);
  return Object.freeze({
    nodeId: encounter.nodeId,
    round: encounter.round,
    draftVersion: encounter.draftVersion,
    overrides: immutableOverrides(overrides),
    preparedActions: Object.freeze(resolvedPrepared),
    preparedEnemyActions: Object.freeze(resolvedPreparedEnemyActions),
    playerCommandOptions: Object.freeze(commandOptions),
  });
}
