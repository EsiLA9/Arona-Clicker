import type { GameplayEncounterEnemyDef } from '../../../data-services/contracts/gameplay-map';
import type { MapRunCardRef } from '../../contracts/map/map-cards';
import { selectGameplayBUnitTarget, requiresPartyHpSnapshot } from './gameplay-b-target-selection';
import { fail, type GameplayBActionPreviewInput, type GameplayBPreparedEnemyActionPreview } from './gameplay-b-action-preview-contract';
import type { EnemyActionPreviewFacts } from './gameplay-b-preview-input';

/** The Enemy hand-first decision uses its independent declaration and HP order. */
export function projectEnemyActions(input: Pick<GameplayBActionPreviewInput, 'party' | 'partyHp'>, facts: EnemyActionPreviewFacts) {
  const { party } = input;
  const { enemyDefinitions, enemyHandsById, enemyHpById, actionsById, livingPartyIds, partyHp, partyHpCaps,
    livingEnemyIds, enemyMaxHpById } = facts;
  const preparedEnemyActions: GameplayBPreparedEnemyActionPreview[] = [];
  for (const enemy of enemyDefinitions as readonly GameplayEncounterEnemyDef[]) {
    const handActionIds = [...(enemyHandsById.get(enemy.id) ?? [])];
    const isLiving = (enemyHpById.get(enemy.id) ?? 0) > 0;
    const naturalActionId = isLiving ? handActionIds[0] ?? null : null;
    const action = naturalActionId === null ? null : actionsById.get(naturalActionId) ?? null;
    if (naturalActionId !== null && !action) fail(`Enemy Prepared Action "${naturalActionId}" is missing from the Map`);

    let targetKind: GameplayBPreparedEnemyActionPreview['targetKind'] = null;
    let legalTargetCharacterIds: string[] = [];
    let legalTargetEnemyIds: string[] = [];
    let targetCharacterId: string | null = null;
    let targetEnemyId: string | null = null;
    let targetCard: MapRunCardRef | null | undefined;
    let skipReason: 'noLegalTarget' | undefined;
    if (action) {
      targetKind = action.target.kind;
      if (action.target.kind === 'self') {
        legalTargetEnemyIds = [enemy.id];
        targetEnemyId = enemy.id;
      } else if (action.target.kind === 'partyCharacter') {
        legalTargetCharacterIds = action.target.includeDefeated === true
          ? party.map(member => member.characterId)
          : party.map(member => member.characterId).filter(id => livingPartyIds.has(id));
        if (legalTargetCharacterIds.length > 0) {
          const preference = action.target.preference ?? 'stableOrder';
          if (requiresPartyHpSnapshot(preference) && input.partyHp === undefined) {
            fail(`Action "${action.id}" requires a MapRun HP snapshot for its target preference`);
          }
          targetCharacterId = selectGameplayBUnitTarget(legalTargetCharacterIds.map(id => ({
            id,
            currentHp: partyHp.get(id)!,
            maxHp: partyHpCaps.get(id)!,
          })), preference);
        } else {
          skipReason = 'noLegalTarget';
        }
      } else if (action.target.kind === 'enemy') {
        legalTargetEnemyIds = [...livingEnemyIds];
        if (legalTargetEnemyIds.length > 0) {
          targetEnemyId = selectGameplayBUnitTarget(legalTargetEnemyIds.map(id => ({
            id,
            currentHp: enemyHpById.get(id)!,
            maxHp: enemyMaxHpById.get(id)!,
          })), action.target.preference ?? 'stableOrder');
        } else {
          skipReason = 'noLegalTarget';
        }
      } else if (action.target.kind === 'card') {
        // Card targets are resolved after both sides' full Hands are known.
      }
    }
    preparedEnemyActions.push(Object.freeze({
      enemyId: enemy.id,
      handActionIds: Object.freeze(handActionIds),
      naturalActionId,
      actionName: action?.name ?? null,
      actionDescription: action?.description ?? null,
      targetKind,
      legalTargetCharacterIds: Object.freeze(legalTargetCharacterIds),
      legalTargetEnemyIds: Object.freeze(legalTargetEnemyIds),
      targetCharacterId,
      targetEnemyId,
      targetSelectionRequired: false,
      ...(skipReason === undefined ? {} : { skipReason }),
      ...(action?.target.kind === 'card' ? { targetCard } : {}),
    }));
  }

  return preparedEnemyActions;
}
