import type { GameplayMapActionDef } from '../../../data-services/contracts/gameplay-map';
import type { MapRunCardInstance } from '../../contracts/map/map-cards';
import { catalogMapRunCards, mapRunCardKey } from './map-card-catalog';
import { resolveGameplayBAg1SourceOrder, type GameplayBAg1SourceOrderCandidate } from './gameplay-b-ag1-scheduler';
import { normalizeMapActionEffects } from '../../../data-services/normalization/gameplay-map-effect-program';
import { fail, type GameplayBActionPreviewInput, type GameplayBPreparedActionPreview, type GameplayBPreparedEnemyActionPreview } from './gameplay-b-action-preview-contract';
import { isNonEmptyId, type CardActionPreviewFacts } from './gameplay-b-preview-input';

/** Finalize CardRef targets only after both sides' prepared cards are visible. */
export function resolvePreparedCardTargets(input: Pick<GameplayBActionPreviewInput, 'runId' | 'definition' | 'encounter' | 'party'>,
  facts: CardActionPreviewFacts, preparedActions: GameplayBPreparedActionPreview[], preparedEnemyActions: GameplayBPreparedEnemyActionPreview[]) {
  const { definition, encounter, party } = input;
  const { actionsById, targetSelections } = facts;
  const hasCardTargets = preparedActions.some(row => row.targetKind === 'card')
    || preparedEnemyActions.some(row => row.targetKind === 'card');
  let resolvedPrepared = preparedActions;
  let resolvedPreparedEnemyActions = preparedEnemyActions;
  if (hasCardTargets) {
    if (!isNonEmptyId(input.runId)) fail('Card target preview requires its MapRun identity');
    const catalog = catalogMapRunCards({ runId: input.runId, mapId: definition.id, activeEncounter: encounter, status: 'inProgress' }, {
      preparedActions,
      preparedEnemyActions,
    });
    const partyOrderCandidate = (card: MapRunCardInstance, ownerDeclarationIndex: number): GameplayBAg1SourceOrderCandidate | null => {
      if (ownerDeclarationIndex < 0 || card.owner.kind !== 'partyCharacter' || !card.actionId) return null;
      const action = actionsById.get(card.actionId);
      if (!action) return null;
      const baseAgility = action.agility?.base ?? 0;
      const maxAgility = action.agility?.max ?? 0;
      const actorAgility = definition.partyAgility?.find(row => row.characterId === card.owner.id)?.agility ?? 0;
      if (![baseAgility, maxAgility, actorAgility].every(value => Number.isSafeInteger(value) && value >= 0)
        || maxAgility < baseAgility) return null;
      const finalAgility = actorAgility >= maxAgility - baseAgility ? maxAgility : baseAgility + actorAgility;
      return {
        sourceKey: JSON.stringify([input.runId, definition.id, encounter.nodeId, encounter.activityId ?? null,
          encounter.round, 'partyAction', card.owner.id, action.id]),
        finalAgility, baseAgility, sideRank: 0, sourceRank: 0, ownerDeclarationIndex, logicalIndex: card.logicalIndex,
      };
    };
    const legalCardsFor = (side: 'self' | 'ally' | 'opponent' | 'any', ownerKind: 'partyCharacter' | 'enemy', ownerId: string,
      modifierSource?: GameplayMapActionDef) =>
      Object.freeze(catalog.filter(card => {
        const own = card.owner.kind === ownerKind && card.owner.id === ownerId;
        const allied = card.owner.kind === ownerKind;
        if ((side === 'self' && !own) || (side === 'ally' && !allied) || (side === 'opponent' && allied)) return false;
        const targetAction = card.actionId === null ? null : actionsById.get(card.actionId);
        if (modifierSource) {
          const targetEffects = targetAction ? normalizeMapActionEffects(targetAction).resolve : [];
          if (definition.executionContractId !== 'AG-1' || ownerKind !== 'partyCharacter'
            || card.owner.kind !== 'partyCharacter' || own || !card.prepared
            || targetEffects.length !== 1 || (targetEffects[0]?.op !== 'damage' && targetEffects[0]?.op !== 'heal')) return false;
          const targetPrepared = preparedActions.find(row => row.characterId === card.owner.id);
          const sourcePrepared = preparedActions.find(row => row.characterId === ownerId);
          if (!targetPrepared?.preparedActionId || targetPrepared.preparedActionId !== card.actionId || !sourcePrepared
            || sourcePrepared.preparedActionId !== modifierSource.id) return false;
          const targetZone = targetPrepared.overrideKind === 'playerCommand' ? 'playerCommand' : 'hand';
          const sourceZone = sourcePrepared.overrideKind === 'playerCommand' ? 'playerCommand' : 'hand';
          if (card.ref.id !== JSON.stringify([targetZone, 'partyCharacter', card.owner.id, card.actionId])) return false;
          const sourceCard = catalog.find(candidate => candidate.prepared && candidate.zone === sourceZone
            && candidate.owner.kind === 'partyCharacter' && candidate.owner.id === ownerId
            && candidate.actionId === modifierSource.id);
          if (!sourceCard) return false;
          const sourceOrder = partyOrderCandidate(sourceCard, party.findIndex(row => row.characterId === ownerId));
          const targetOrder = partyOrderCandidate(card, party.findIndex(row => row.characterId === card.owner.id));
          if (!sourceOrder || !targetOrder) return false;
          const ordered = resolveGameplayBAg1SourceOrder([sourceOrder, targetOrder]);
          return ordered[1]?.sourceKey === targetOrder.sourceKey;
        }
        return (targetAction?.costs ?? []).some(cost => cost.scope === 'actor' && cost.resourceId === 'sCost' && cost.amount > 0);
      }).map(card => card.ref));

    resolvedPrepared = preparedActions.map(row => {
      if (row.targetKind !== 'card') return row;
      const action = actionsById.get(row.preparedActionId!)!;
      const effects = normalizeMapActionEffects(action);
      const modifierSource = effects.resolve.length === 1 && effects.resolve[0]?.op === 'cardEffectModifier'
        ? action : undefined;
      if (action.target.kind !== 'card' || (effects.prepare.length === 0 && !modifierSource)
        || (modifierSource && effects.prepare.length !== 0)) fail(`Action "${action.id}" has no valid card prepare effects`);
      const legalTargetCards = legalCardsFor(action.target.side, 'partyCharacter', row.characterId, modifierSource);
      const selected = targetSelections.get(row.characterId);
      if (selected && (selected.kind !== 'card' || !legalTargetCards.some(ref => mapRunCardKey(ref) === mapRunCardKey(selected.ref)))) {
        fail(`Card target selection is not legal for "${row.characterId}"`);
      }
      const targetCard = selected?.kind === 'card' ? selected.ref : legalTargetCards[0] ?? null;
      return Object.freeze({
        ...row,
        legalTargetCards,
        targetCard,
        targetSelectionRequired: false,
        ...(legalTargetCards.length === 0 ? { skipReason: 'noLegalTarget' as const } : {}),
      });
    });
    resolvedPreparedEnemyActions = preparedEnemyActions.map(row => {
      if (row.targetKind !== 'card') return row;
      const action = actionsById.get(row.naturalActionId!)!;
      const effects = normalizeMapActionEffects(action);
      if (action.target.kind !== 'card' || effects.prepare.length === 0
        || effects.resolve.some(instruction => instruction.op === 'cardEffectModifier')) fail(`Action "${action.id}" has no valid card prepare effects`);
      const legalTargetCards = legalCardsFor(action.target.side, 'enemy', row.enemyId);
      return Object.freeze({
        ...row,
        legalTargetCards,
        targetCard: legalTargetCards[0] ?? null,
        ...(legalTargetCards.length === 0 ? { skipReason: 'noLegalTarget' as const } : {}),
      });
    });
  }

  return { resolvedPrepared, resolvedPreparedEnemyActions };
}
