import { type GameplayBActionPreview } from './gameplay-b-action-preview-resolver';
import { type MapCardActionChoice, resolveMapCardEffects, mapCardActorKey, mapScostCost } from './map-card-effects';
import type { MapRunEncounterActionSettlement, MapRunEncounterSourceSettlement, MapRunEncounterItemSettlement, MapRunEncounterHpChange, MapRunEncounterSourceTarget, MapRunEncounterAbilityDraft, MapRunEncounterItemDraft, MapRunEncounterEnemyActionSettlement } from '../../contracts/map/map-run';
import type { MapEffectProgramSourceIdentity } from '../../contracts/map/map-effects';

import type { GameplayMapActionDef } from '../../../data-services/contracts/gameplay-map';
import { planMapEffectSource } from './map-effect-planner';

import { selectGameplayBUnitTarget } from './gameplay-b-target-selection';

import { MapRunError, type MapRunSlot, type MapRunEncounterCommitPlan, type SettlementActor } from './map-run-model';
import { resolveNodeEncounter, candidateActionIdsFor } from './map-run-node';

import { settlementChangesFor, settlementUnitTarget, actorlessSourceAction, validateSourceTarget, validateAdditionalSourceTarget } from './map-encounter-settlement';

type Encounter = NonNullable<MapRunSlot['run']['activeEncounter']>;
type EncounterDefinition = NonNullable<ReturnType<typeof resolveNodeEncounter>>;
type CardPlan = ReturnType<typeof resolveMapCardEffects>;
import type { GroupedTrace } from './map-grouped-encounter-trace';
import type { GroupedProgramProjection } from './map-grouped-encounter-program';
import type { GroupedResourceLedger } from './map-grouped-encounter-ledger';
export function planGroupedParty(slot: MapRunSlot, encounter: Encounter, preview: GameplayBActionPreview, cardPlan: CardPlan,
  program: GroupedProgramProjection, trace: GroupedTrace, ledger: GroupedResourceLedger) {
  const {actionById, partyHpAfter, enemyHpAfter, partyCaps, enemyDefinitions, planProgramSource, programHpChanges} = program;
  const {attachProgramResourceEntry} = trace;
  const {addRequiredCosts} = ledger;
  const settlements: MapRunEncounterActionSettlement[] = [];
  let playerCostRequired = 0;
  for (const prepared of preview.preparedActions) {
    if (prepared.targetSelectionRequired) {
      throw new MapRunError([`Character "${prepared.characterId}" still requires a target selection`]);
    }
    if (prepared.additionalTargetSelectionRequired) {
      throw new MapRunError([`Character "${prepared.characterId}" still requires an additional target selection`]);
    }
    const actionId = prepared.preparedActionId;
    if (actionId === null) {
      if (prepared.targetCharacterId !== null || prepared.overrideKind !== null || prepared.playerCost !== 0) {
        throw new MapRunError([`Character "${prepared.characterId}" has an invalid Wait preparation`]);
      }
      settlements.push({
        characterId: prepared.characterId,
        actionId: null,
        targetCharacterId: null,
        overrideKind: null,
        playerCostSpent: 0,
        resourceChanges: [],
      });
      continue;
    }
    const action = actionById.get(actionId);
    if (!action || !action.eligibleCharacterIds.includes(prepared.characterId)) {
      throw new MapRunError([`Prepared Action "${actionId}" is no longer valid for "${prepared.characterId}"`]);
    }
    let targetCharacterId = prepared.targetCharacterId;
    let targetEnemyId = prepared.targetEnemyId ?? null;
    const targetSelection = encounter.targetSelections.find(selection => selection.characterId === prepared.characterId);
    let skipReason: MapRunEncounterActionSettlement['skipReason'];
    if (prepared.skipReason === 'noLegalTarget') {
      if (action.target.kind !== 'card' || prepared.targetCard !== null || prepared.legalTargetCards?.length !== 0) {
        throw new MapRunError([`Prepared Action "${actionId}" has an invalid noLegalTarget skip`]);
      }
      skipReason = 'noLegalTarget';
    } else if (action.target.kind === 'enemy') {
      const currentHp = targetEnemyId === null ? 0 : enemyHpAfter.get(targetEnemyId) ?? 0;
      if (currentHp <= 0 && targetSelection?.targetEnemyId === undefined) {
        targetEnemyId = selectGameplayBUnitTarget(enemyDefinitions.flatMap(enemy => {
          const hp = enemyHpAfter.get(enemy.id) ?? 0;
          return hp > 0 ? [{ id: enemy.id, currentHp: hp, maxHp: enemy.maxHp }] : [];
        }), action.target.preference ?? 'stableOrder');
      }
      if (targetEnemyId === null) skipReason = 'noLegalTarget';
    } else if (action.target.kind === 'partyCharacter') {
      const currentHp = targetCharacterId === null ? 0 : partyHpAfter.get(targetCharacterId) ?? 0;
      if (currentHp <= 0 && targetSelection?.targetCharacterId === undefined) {
        targetCharacterId = selectGameplayBUnitTarget(slot.run.party.flatMap(member => {
          const hp = partyHpAfter.get(member.characterId) ?? 0;
          return hp > 0 ? [{ id: member.characterId, currentHp: hp, maxHp: partyCaps.get(member.characterId)! }] : [];
        }), action.target.preference ?? 'stableOrder');
      }
      if (targetCharacterId === null) skipReason = 'noLegalTarget';
    }

    const playerCostSpent = prepared.playerCost;
    playerCostRequired += playerCostSpent;
    if (skipReason) {
      settlements.push({
        characterId: prepared.characterId,
        actionId,
        targetCharacterId: null,
        overrideKind: prepared.overrideKind,
        playerCostSpent,
        resourceChanges: [],
        skipReason,
      });
      continue;
    }
    if ((action.target.kind === 'none' && targetCharacterId !== null)
      || (action.target.kind === 'self' && targetCharacterId !== prepared.characterId)
      || (action.target.kind === 'partyCharacter'
        && (!targetCharacterId || !slot.run.party.some(member => member.characterId === targetCharacterId)))
      || (action.target.kind === 'enemy' && (!targetEnemyId || !encounter.enemies.some(enemy => enemy.enemyId === targetEnemyId)))) {
      throw new MapRunError([`Prepared Action "${actionId}" has an invalid resolved target`]);
    }

    const reduction = cardPlan.reductions.get(mapCardActorKey('partyCharacter', prepared.characterId)) ?? 0n;
    const scostCost = mapScostCost(action, reduction);
    const partySource: MapEffectProgramSourceIdentity = { kind: 'partyCharacter', id: prepared.characterId };
    const programPlan = action.effectProgram === undefined ? undefined : planProgramSource(
      action,
      partySource,
      targetEnemyId !== null ? { kind: 'enemy', id: targetEnemyId }
        : targetCharacterId !== null ? { kind: 'partyCharacter', id: targetCharacterId } : null,
      'party',
    );
    const resourceChanges = settlementChangesFor(action, { kind: 'partyCharacter', id: prepared.characterId },
      settlementUnitTarget(targetCharacterId, targetEnemyId), reduction,
      { programPlan, onProgramResourceChange: attachProgramResourceEntry });
    addRequiredCosts(resourceChanges);
    const hpChanges = programHpChanges(action, programPlan);
    const settlement: MapRunEncounterActionSettlement = {
      characterId: prepared.characterId,
      actionId,
      targetCharacterId,
      ...(cardPlan.targets.has(mapCardActorKey('partyCharacter', prepared.characterId))
        ? { targetCard: cardPlan.targets.get(mapCardActorKey('partyCharacter', prepared.characterId))! } : {}),
      ...(scostCost ? { scostCost } : {}),
      ...(targetEnemyId === null ? {} : { targetEnemyId }),
      overrideKind: prepared.overrideKind,
      playerCostSpent,
      resourceChanges,
      ...(hpChanges ? { hpChanges } : {}),
    };
    settlements.push(settlement);
  }

  return { settlements, playerCostRequired };
}
export function planGroupedActorless(slot: MapRunSlot, encounter: Encounter, encounterDef: EncounterDefinition,
  program: GroupedProgramProjection, trace: GroupedTrace, ledger: GroupedResourceLedger) {
  const {planProgramSource, programHpChanges} = program;
  const {attachProgramResourceEntry} = trace;
  const {addRequiredCosts} = ledger;
  const pendingSourceHpChanges: {
    readonly settlement: { readonly kind: 'ability' } | { readonly kind: 'item' };
    readonly action: GameplayMapActionDef;
    readonly programPlan?: ReturnType<typeof planMapEffectSource>;
  }[] = [];
  let playerCostRequired = 0;
  let ability: MapRunEncounterSourceSettlement | null = null;
  let item: MapRunEncounterItemSettlement | null = null;
  const sourceTargetIds = (target: MapRunEncounterSourceTarget) => ({
    targetCharacterId: target.kind === 'partyCharacter' ? target.characterId : null,
    targetEnemyId: target.kind === 'enemy' ? target.enemyId : null,
  });
  const abilityDraft: MapRunEncounterAbilityDraft | null = encounter.abilityDraft ?? null;
  if (abilityDraft !== null) {
    const exposed = encounterDef.abilityActionIds ?? [];
    if (!exposed.includes(abilityDraft.actionId)) {
      throw new MapRunError([`Ability Action "${abilityDraft.actionId}" is not exposed by this Encounter`]);
    }
    const action = actorlessSourceAction(slot, abilityDraft.actionId, 'Ability');
    validateSourceTarget(abilityDraft.target, action, slot, 'Ability');
    const abilityPrimary = abilityDraft.target;
    if (!abilityPrimary) throw new MapRunError(['Ability has no selected primary target']);
    if (action.additionalTarget) {
      const candidates = action.additionalTarget === 'partyCharacter'
        ? slot.run.partyHp.filter(row => row.currentHp > 0 && !(abilityPrimary.kind === 'partyCharacter' && row.characterId === abilityPrimary.characterId))
        : encounter.enemies.filter(row => row.currentHp > 0 && !(abilityPrimary.kind === 'enemy' && row.enemyId === abilityPrimary.enemyId));
      if (candidates.length === 0) throw new MapRunError(['Ability has no legal additional target and cannot be committed']);
      validateAdditionalSourceTarget(abilityDraft.additionalTarget, action, abilityPrimary, slot, 'Ability');
    } else if (abilityDraft.additionalTarget !== null) throw new MapRunError(['Ability does not accept an additional target']);
    playerCostRequired += 1;
    const { targetCharacterId, targetEnemyId } = sourceTargetIds(abilityDraft.target);
    const abilitySource: MapEffectProgramSourceIdentity = { kind: 'ability', actionId: action.id };
    const programPlan = action.effectProgram === undefined ? undefined : planProgramSource(
      action,
      abilitySource,
      targetEnemyId !== null ? { kind: 'enemy', id: targetEnemyId } : { kind: 'partyCharacter', id: targetCharacterId! },
      'party',
    );
    const resourceChanges = settlementChangesFor(action, null,
      settlementUnitTarget(targetCharacterId, targetEnemyId), 0n,
      { programPlan, onProgramResourceChange: attachProgramResourceEntry });
    addRequiredCosts(resourceChanges);
    ability = {
      actionId: action.id,
      target: abilityDraft.target,
      playerCostSpent: 1,
      resourceChanges,
      hpChanges: [],
    };
    pendingSourceHpChanges.push({ settlement: { kind: 'ability' }, action, programPlan });
  }

  const itemDraft: MapRunEncounterItemDraft | null = encounter.itemDraft ?? null;
  if (itemDraft !== null) {
    const mappings = encounterDef.itemActions ?? [];
    const mapping = mappings.find(candidate => candidate.itemId === itemDraft.itemId);
    if (!mapping || mapping.actionId !== itemDraft.actionId) {
      throw new MapRunError([`Item "${itemDraft.itemId}" is not mapped to this Encounter Action`]);
    }
    const action = actorlessSourceAction(slot, itemDraft.actionId, 'Item');
    validateSourceTarget(itemDraft.target, action, slot, 'Item');
    const itemPrimary = itemDraft.target;
    if (!itemPrimary) throw new MapRunError(['Item has no selected primary target']);
    if (action.additionalTarget) {
      const candidates = action.additionalTarget === 'partyCharacter'
        ? slot.run.partyHp.filter(row => row.currentHp > 0 && !(itemPrimary.kind === 'partyCharacter' && row.characterId === itemPrimary.characterId))
        : encounter.enemies.filter(row => row.currentHp > 0 && !(itemPrimary.kind === 'enemy' && row.enemyId === itemPrimary.enemyId));
      if (candidates.length === 0) throw new MapRunError(['Item has no legal additional target and cannot be committed']);
      validateAdditionalSourceTarget(itemDraft.additionalTarget, action, itemPrimary, slot, 'Item');
    } else if (itemDraft.additionalTarget !== null) throw new MapRunError(['Item does not accept an additional target']);
    const { targetCharacterId, targetEnemyId } = sourceTargetIds(itemDraft.target);
    const itemSource: MapEffectProgramSourceIdentity = {
      kind: 'item', actionId: action.id, itemId: itemDraft.itemId,
    };
    const programPlan = action.effectProgram === undefined ? undefined : planProgramSource(
      action,
      itemSource,
      targetEnemyId !== null ? { kind: 'enemy', id: targetEnemyId } : { kind: 'partyCharacter', id: targetCharacterId! },
      'party',
    );
    const resourceChanges = settlementChangesFor(action, null,
      settlementUnitTarget(targetCharacterId, targetEnemyId), 0n,
      { programPlan, onProgramResourceChange: attachProgramResourceEntry });
    addRequiredCosts(resourceChanges);
    item = {
      itemId: itemDraft.itemId,
      actionId: action.id,
      target: itemDraft.target,
      consumedCount: 1,
      resourceChanges,
      hpChanges: [],
    };
    pendingSourceHpChanges.push({ settlement: { kind: 'item' }, action, programPlan });
  }

  return { ability, item, playerCostRequired, pendingSourceHpChanges };
}
export function applyActorlessHp(sources: ReturnType<typeof planGroupedActorless>, program: GroupedProgramProjection) {
  let {ability, item} = sources;
  const {pendingSourceHpChanges} = sources;
  const {programHpChanges} = program;
  const pendingHpChanges: { settlement: (typeof pendingSourceHpChanges)[number]['settlement']; changes: MapRunEncounterHpChange[] }[] = [];
  for (const pending of pendingSourceHpChanges) {
    const changes = programHpChanges(pending.action, pending.programPlan);
    if (changes && changes.length > 0) pendingHpChanges.push({ settlement: pending.settlement, changes });
  }
  for (const applied of pendingHpChanges) {
    if (applied.settlement.kind === 'ability' && ability) {
      ability = { ...ability, hpChanges: applied.changes };
    } else if (applied.settlement.kind === 'item' && item) {
      item = { ...item, hpChanges: applied.changes };
    }
  }

  return {ability, item};
}
export function planGroupedEnemies(slot: MapRunSlot, encounter: Encounter, preview: GameplayBActionPreview, cardPlan: CardPlan,
  activeCardChoices: readonly MapCardActionChoice[], program: GroupedProgramProjection, trace: GroupedTrace, ledger: GroupedResourceLedger,
  terminal: MapRunEncounterCommitPlan['terminal'], isDefeated: () => boolean, allEnemiesDefeated: () => boolean) {
  const {actionById, partyHpAfter, enemyHpAfter, partyCaps, enemyDefinitions, planProgramSource, programHpChanges} = program;
  const {attachProgramResourceEntry, appendPrepareMetadata} = trace;
  const {applyEnemyResourceChanges, enemyActionCostsArePayable} = ledger;
  const enemyActions: MapRunEncounterEnemyActionSettlement[] = [];
  const enemyDiscounts = new Map(cardPlan.reductions);
  const cardScope = { runId: slot.run.runId, mapId: slot.run.mapId,
    nodeId: encounter.nodeId, activityId: encounter.activityId ?? null, round: encounter.round };
  const enemyById = new Map(enemyDefinitions.map(enemy => [enemy.id, enemy]));
  const enemyOrder = new Map(enemyDefinitions.map((enemy, index) => [enemy.id, index]));
  const pushEnemySkip = (enemyId: string, actionId: string, skipReason: 'defeated' | 'noLegalTarget' | 'unaffordable' | 'roundEnded') => {
    enemyActions.push({ enemyId, actionId, skipReason, resourceChanges: [] });
  };
  for (const prepared of preview.preparedEnemyActions) {
    const enemyId = prepared.enemyId;
    const actionId = prepared.naturalActionId;
    const enemy = enemyById.get(enemyId);
    if (!enemy) throw new MapRunError([`Prepared Enemy "${enemyId}" is no longer in the Encounter roster`]);
    if (actionId === null) {
      enemyActions.push({ enemyId, actionId: null, resourceChanges: [] });
      continue;
    }
    const action = actionById.get(actionId);
    if (!action || !candidateActionIdsFor(slot.definition, enemy.actions, enemy.candidatePoolIds,
      encounter.candidateSourceSnapshot).has(actionId)) {
      throw new MapRunError([`Enemy Prepared Action "${actionId}" is no longer valid for "${enemyId}"`]);
    }
    if ((enemyHpAfter.get(enemyId) ?? 0) <= 0) {
      pushEnemySkip(enemyId, actionId, 'defeated');
      continue;
    }
    if (terminal !== 'none') {
      pushEnemySkip(enemyId, actionId, 'roundEnded');
      continue;
    }

    let targetCharacterId: string | null = null;
    let targetEnemyId: string | null = null;
    let targetCard = prepared.targetCard ?? null;
    if (action.target.kind === 'partyCharacter') {
      targetCharacterId = prepared.targetCharacterId;
      if (targetCharacterId === null || (partyHpAfter.get(targetCharacterId) ?? 0) <= 0) {
        targetCharacterId = selectGameplayBUnitTarget(slot.run.party.flatMap(member => {
          const hp = partyHpAfter.get(member.characterId) ?? 0;
          return hp > 0 ? [{ id: member.characterId, currentHp: hp, maxHp: partyCaps.get(member.characterId)! }] : [];
        }), action.target.preference ?? 'stableOrder');
      }
      if (targetCharacterId === null) {
        pushEnemySkip(enemyId, actionId, 'noLegalTarget');
        continue;
      }
    } else if (action.target.kind === 'enemy') {
      targetEnemyId = prepared.targetEnemyId;
      if (targetEnemyId === null || (enemyHpAfter.get(targetEnemyId) ?? 0) <= 0) {
        targetEnemyId = selectGameplayBUnitTarget(enemyDefinitions.flatMap(candidate => {
          const hp = enemyHpAfter.get(candidate.id) ?? 0;
          return hp > 0 ? [{ id: candidate.id, currentHp: hp, maxHp: candidate.maxHp }] : [];
        }), action.target.preference ?? 'stableOrder');
      }
      if (targetEnemyId === null) {
        pushEnemySkip(enemyId, actionId, 'noLegalTarget');
        continue;
      }
    } else if (action.target.kind === 'self') {
      targetEnemyId = enemyId;
    } else if (action.target.kind === 'card') {
      if (targetCard === null) {
        pushEnemySkip(enemyId, actionId, 'noLegalTarget');
        continue;
      }
    }

    const reduction = enemyDiscounts.get(mapCardActorKey('enemy', enemyId)) ?? 0n;
    const enemyActor: SettlementActor = { kind: 'enemy', id: enemyId };
    const resolvedTarget = settlementUnitTarget(targetCharacterId, targetEnemyId);
    const isProgramAction = action.effectProgram !== undefined;
    const costChanges = settlementChangesFor(action, enemyActor, resolvedTarget, reduction,
      isProgramAction ? { programCostProbe: true } : {});
    if (!enemyActionCostsArePayable(costChanges)) {
      pushEnemySkip(enemyId, actionId, 'unaffordable');
      continue;
    }
    if (isProgramAction) applyEnemyResourceChanges(actionId, costChanges);
    const enemyChoice: MapCardActionChoice | null = action.target.kind === 'card'
      ? { enemyId, actionId, overrideKind: null, targetCard } : null;
    const activePlan = enemyChoice === null ? null
      : resolveMapCardEffects(slot.definition, cardScope, [enemyChoice], activeCardChoices, encounter.candidateSourceSnapshot);
    for (const metadata of activePlan?.prepareMetadata ?? []) appendPrepareMetadata(metadata, activePlan!);
    const enemySource: MapEffectProgramSourceIdentity = { kind: 'enemy', id: enemyId };
    const programPlan = isProgramAction ? planProgramSource(
      action,
      enemySource,
      targetEnemyId !== null ? { kind: 'enemy', id: targetEnemyId }
        : targetCharacterId !== null ? { kind: 'partyCharacter', id: targetCharacterId } : null,
      'enemy',
    ) : undefined;
    const plannedResourceChanges = isProgramAction
      ? settlementChangesFor(action, enemyActor, resolvedTarget, reduction,
        { programPlan, onProgramResourceChange: attachProgramResourceEntry }).filter(change => change.kind === 'effect')
      : costChanges;
    applyEnemyResourceChanges(actionId, plannedResourceChanges);
    const resourceChanges = isProgramAction ? [...costChanges, ...plannedResourceChanges] : plannedResourceChanges;
    const hpChanges = programHpChanges(action, programPlan);
    const scostCost = mapScostCost(action, reduction);
    enemyActions.push({
      enemyId,
      actionId,
      ...(targetCharacterId === null ? {} : { targetCharacterId }),
      ...(targetEnemyId === null ? {} : { targetEnemyId }),
      ...(targetCard === null ? {} : { targetCard }),
      ...(scostCost ? { scostCost } : {}),
      resourceChanges,
      ...(hpChanges ? { hpChanges } : {}),
    });

    if (activePlan) {
      for (const [futureEnemyId, orderIndex] of enemyOrder) {
        if (orderIndex <= (enemyOrder.get(enemyId) ?? -1)) continue;
        const key = mapCardActorKey('enemy', futureEnemyId);
        const gained = activePlan.reductions.get(key) ?? 0n;
        if (gained > 0n) enemyDiscounts.set(key, (enemyDiscounts.get(key) ?? 0n) + gained);
      }
    }
    if (isDefeated()) {
      terminal = 'failure';
    } else if (allEnemiesDefeated()) {
      terminal = 'victory';
    }
  }

  return {enemyActions, terminal};
}
