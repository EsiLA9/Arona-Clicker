import type { GameplayMapActionDef } from '../../../data-services/contracts/gameplay-map';
import { mapCardActorKey, mapScostCost } from './map-card-effects';
import type { MapRunEncounterSettlementResourceChange, MapRunEncounterActionSettlement, MapRunEncounterEnemyActionSettlement, MapRunEncounterSourceSettlement, MapRunEncounterItemSettlement, MapRunEncounterExecutionSequenceEntry, MapRunEncounterSchedulerTerminal, MapRunEncounterExecutionTarget, MapRunEncounterSourceTarget, MapRunCardEffectModifierReceipt, MapRunEncounterHpChange } from '../../contracts/map/map-run';
import { type GameplayBAg1ExecutionTarget } from './gameplay-b-ag1-source-adapter';
import { parseMapRunCardRef, mapRunCardKey } from './map-card-catalog';
import type { MapEffectProgramSourceIdentity, MapEffectActorIdentity } from '../../contracts/map/map-effects';
import type { MapRunCardRef } from '../../contracts/map/map-cards';
import { selectGameplayBUnitTarget } from './gameplay-b-target-selection';
import { MapRunError, type MapRunSlot, type MapRunEncounterCommitPlan, type SettlementActor } from './map-run-model';
import { cloneSourceTarget } from './map-run-snapshot';
import { settlementUnitTarget, actorlessSourceAction, settlementChangesFor } from './map-encounter-settlement';
import type { Ag1RoundPreparation } from './map-ag1-round-preparation';
import type { Ag1EffectLedger } from './map-ag1-effect-ledger';
import type { Ag1SourceOutcome } from './map-ag1-source-outcome';

/** Traverse the already-sorted AG-1 sources. A skip never calls the effect ledger. */
export function runAg1Sources(slot: MapRunSlot, prepared: Ag1RoundPreparation, ledger: Ag1EffectLedger): Ag1SourceOutcome {
  const { encounter, schedulerStartSnapshot, preview, cardPlan, sources, actions, enemyDefinitions, partyCaps } = prepared;
  const { partyHp, enemyHp, isDefeated, allEnemiesDefeated } = ledger;
  const commandCost = preview.preparedActions.reduce((sum, row) => sum + (row.overrideKind === 'playerCommand' ? row.playerCost : 0), 0);
  if (!Number.isSafeInteger(commandCost) || commandCost > slot.run.playerCost) throw new MapRunError(['the Encounter round cannot pay its combined PlayerCost costs']);
  let playerCostRequired = commandCost;
  const entityReduction = cardPlan.reductions;
  const partySettlements = new Map<string, MapRunEncounterActionSettlement>();
  const enemySettlements = new Map<string, MapRunEncounterEnemyActionSettlement>();
  let abilitySettlement: MapRunEncounterSourceSettlement | null = null;
  let itemSettlement: MapRunEncounterItemSettlement | null = null;
  const sequence: MapRunEncounterExecutionSequenceEntry[] = [];
  let terminal: MapRunEncounterCommitPlan['terminal'] = isDefeated() ? 'failure' : allEnemiesDefeated() ? 'victory' : 'none';
  let schedulerTerminal: MapRunEncounterSchedulerTerminal = terminal === 'none'
    ? { outcome: 'none', checkpoint: null }
    : { outcome: terminal, checkpoint: 'commitStart' };
  const toReceiptTarget = (target: GameplayBAg1ExecutionTarget): MapRunEncounterExecutionTarget => {
    if (target.kind === 'actor') {
      if (target.actorKind === 'partyCharacter') return target.actorId === null ? { kind: 'none' } : { kind: 'partyCharacter', characterId: target.actorId };
      return target.actorId === null ? { kind: 'none' } : { kind: 'enemy', enemyId: target.actorId };
    }
    if (target.kind === 'card') return { kind: 'card', cardRef: target.cardRef };
    return { kind: 'none' };
  };
  const targetFor = (source: typeof sources[number], action: GameplayMapActionDef,
    additionalTarget: MapEffectActorIdentity | null) => {
    let partyId: string | null = null; let enemyId: string | null = null; let targetCard: MapRunCardRef | null = null;
    if (action.target.kind === 'partyCharacter' || action.target.kind === 'enemy') {
      const selected = source.target.kind === 'actor' ? source.target.actorId : null;
      const ownerId = source.owner?.id;
      const explicit = ownerId ? encounter.targetSelections.find(row => row.characterId === ownerId) : undefined;
      const explicitId = action.target.kind === 'partyCharacter' ? explicit?.targetCharacterId : explicit?.targetEnemyId;
      const current = action.target.kind === 'partyCharacter' ? partyHp : enemyHp;
      let selectedId = explicitId ?? selected;
      const actorlessLockedTarget = source.sourceKind === 'ability' || source.sourceKind === 'item';
      if (explicitId === undefined && !actorlessLockedTarget
        && (selectedId === null || (current.get(selectedId) ?? 0) <= 0)) {
        selectedId = action.target.kind === 'partyCharacter'
          ? selectGameplayBUnitTarget(slot.run.party.flatMap(member => {
            const hp = partyHp.get(member.characterId) ?? 0;
            return hp > 0 && !(additionalTarget?.kind === 'partyCharacter' && additionalTarget.id === member.characterId)
              ? [{ id: member.characterId, currentHp: hp, maxHp: partyCaps.get(member.characterId)! }] : [];
          }), action.target.preference ?? 'stableOrder')
          : selectGameplayBUnitTarget(enemyDefinitions.flatMap(enemy => {
            const hp = enemyHp.get(enemy.id) ?? 0;
            return hp > 0 && !(additionalTarget?.kind === 'enemy' && additionalTarget.id === enemy.id)
              ? [{ id: enemy.id, currentHp: hp, maxHp: enemy.maxHp }] : [];
          }), action.target.preference ?? 'stableOrder');
      }
      if (action.target.kind === 'partyCharacter') partyId = selectedId;
      else enemyId = selectedId;
    } else if (action.target.kind === 'self') {
      if (source.owner?.kind === 'partyCharacter') partyId = source.owner.id; else if (source.owner?.kind === 'enemy') enemyId = source.owner.id;
    } else if (action.target.kind === 'card') {
      targetCard = cardPlan.targets.get(source.owner ? mapCardActorKey(source.owner.kind, source.owner.id) : '') ?? null;
    }
    return { partyId, enemyId, targetCard, unit: settlementUnitTarget(partyId, enemyId) };
  };
  const sourceIdentity = (source: typeof sources[number]): MapEffectProgramSourceIdentity => {
    if (source.sourceKind === 'partyAction') return { kind: 'partyCharacter', id: source.owner!.id };
    if (source.sourceKind === 'enemyAction') return { kind: 'enemy', id: source.owner!.id };
    if (source.sourceKind === 'ability') return { kind: 'ability', actionId: source.actionId };
    return { kind: 'item', actionId: source.actionId, itemId: source.sourceKey && JSON.parse(source.sourceKey)[6] as string };
  };
  const additionalTargetFor = (source: typeof sources[number], action: GameplayMapActionDef): MapEffectActorIdentity | null => {
    let selected: MapRunEncounterSourceTarget | null = null;
    if (source.sourceKind === 'partyAction' && source.owner) {
      const row = preview.preparedActions.find(candidate => candidate.characterId === source.owner!.id);
      if (row?.additionalTargetCharacterId) selected = { kind: 'partyCharacter', characterId: row.additionalTargetCharacterId };
      else if (row?.additionalTargetEnemyId) selected = { kind: 'enemy', enemyId: row.additionalTargetEnemyId };
    } else if (source.sourceKind === 'ability') selected = encounter.abilityDraft?.additionalTarget ?? null;
    else if (source.sourceKind === 'item') selected = encounter.itemDraft?.additionalTarget ?? null;
    if (!action.additionalTarget) {
      if (selected !== null) throw new MapRunError([`Action "${action.id}" does not accept an additional target`]);
      return null;
    }
    if (source.sourceKind === 'enemyAction') throw new MapRunError([`Enemy Action "${action.id}" cannot declare an additional target`]);
    const partySkippedWithoutTarget = source.sourceKind === 'partyAction'
      && preview.preparedActions.find(candidate => candidate.characterId === source.owner?.id)?.skipReason === 'noLegalTarget';
    if (!selected) {
      if (partySkippedWithoutTarget) return null;
      throw new MapRunError([`Action "${action.id}" has no selected additional target`]);
    }
    if (selected.kind !== action.additionalTarget) throw new MapRunError([`Action "${action.id}" has an additional target on the wrong side`]);
    const primary = source.target.kind === 'actor' && source.target.actorId !== null
      ? { kind: source.target.actorKind, id: source.target.actorId } as MapEffectActorIdentity : null;
    const additional: MapEffectActorIdentity = selected.kind === 'partyCharacter'
      ? { kind: 'partyCharacter', id: selected.characterId } : { kind: 'enemy', id: selected.enemyId };
    if ((primary?.kind === additional.kind && primary.id === additional.id)
      || (source.owner?.kind === 'partyCharacter' && additional.kind === 'partyCharacter' && source.owner.id === additional.id)) {
      throw new MapRunError([`Action "${action.id}" additional target must differ from its primary and Party source`]);
    }
    const livingAtQueueStart = additional.kind === 'partyCharacter'
      ? schedulerStartSnapshot.partyHp.some(row => row.characterId === additional.id && row.currentHp > 0)
      : schedulerStartSnapshot.encounter.enemies.some(row => row.enemyId === additional.id && row.currentHp > 0);
    const belongsToQueue = additional.kind === 'partyCharacter'
      ? slot.run.party.some(row => row.characterId === additional.id)
      : encounter.enemies.some(row => row.enemyId === additional.id);
    if (!livingAtQueueStart || !belongsToQueue) throw new MapRunError([`Action "${action.id}" additional target is not a living current Encounter unit`]);
    return additional;
  };
  const appendSequence = (source: typeof sources[number], input: Omit<MapRunEncounterExecutionSequenceEntry, 'executionIndex' | 'sourceKey' | 'sourceKind' | 'owner' | 'actionId' | 'cardRef' | 'baseAgility' | 'actorAgility' | 'finalAgility' | 'sideRank' | 'sourceRank' | 'ownerDeclarationIndex' | 'logicalIndex'>) => {
    sequence.push(Object.freeze({ executionIndex: sequence.length, sourceKey: source.sourceKey, sourceKind: source.sourceKind,
      owner: source.owner ? Object.freeze({ ...source.owner }) : null, actionId: source.actionId,
      cardRef: source.cardRef, baseAgility: source.baseAgility, actorAgility: source.actorAgility,
      finalAgility: source.finalAgility, sideRank: source.orderCandidate.sideRank,
      sourceRank: source.orderCandidate.sourceRank, ownerDeclarationIndex: source.orderCandidate.ownerDeclarationIndex,
      logicalIndex: source.orderCandidate.logicalIndex, ...input,
      additionalTarget: input.additionalTarget === null ? null : cloneSourceTarget(input.additionalTarget)!,
      target: Object.freeze(input.target.kind === 'card' && input.target.cardRef
        ? { kind: 'card' as const, cardRef: parseMapRunCardRef(input.target.cardRef)! } : { ...input.target }),
      resourceChanges: Object.freeze(input.resourceChanges.map(row => Object.freeze({ ...row }))),
      hpChanges: Object.freeze(input.hpChanges.map(row => Object.freeze({ ...row }))) }));
  };
  const pushSkipped = (source: typeof sources[number], reason: 'defeated' | 'noLegalTarget' | 'unaffordable' | 'roundEnded',
    target: MapRunEncounterExecutionTarget, additionalTarget: MapEffectActorIdentity | null) => {
    const sourceModifier = modifierReceipts?.find(row => row.sourceOwnerId === source.owner?.id && row.sourceActionId === source.actionId);
    if (sourceModifier) {
      const index = modifierReceipts.indexOf(sourceModifier);
      modifierReceipts[index] = { ...sourceModifier, outcome: 'sourceSkipped', reason, hits: [] };
    }
    const targetKey = source.cardRef ? mapRunCardKey(source.cardRef) : '';
    const pendingModifier = pendingModifiers?.get(targetKey);
    if (pendingModifier) {
      const prior = modifierReceipts[pendingModifier.receiptIndex]!;
      modifierReceipts[pendingModifier.receiptIndex] = { ...prior, outcome: 'notApplied', reason, hits: [] };
      pendingModifiers.delete(targetKey);
    }
    const commandSpent = source.sourceKind === 'partyAction' && source.owner
      && preview.preparedActions.find(row => row.characterId === source.owner!.id)?.overrideKind === 'playerCommand' ? 1 : 0;
    const resourceChanges: MapRunEncounterSettlementResourceChange[] = [];
    if (source.sourceKind === 'partyAction') partySettlements.set(source.owner!.id, {
      characterId: source.owner!.id, actionId: source.actionId,
      targetCharacterId: target.kind === 'partyCharacter' ? target.characterId : null,
      additionalTarget: additionalTarget === null ? null : additionalTarget.kind === 'partyCharacter'
        ? { kind: 'partyCharacter', characterId: additionalTarget.id } : { kind: 'enemy', enemyId: additionalTarget.id },
      ...(target.kind === 'enemy' ? { targetEnemyId: target.enemyId } : {}),
      ...(target.kind === 'card' && target.cardRef ? { targetCard: target.cardRef } : {}),
      overrideKind: preview.preparedActions.find(row => row.characterId === source.owner!.id)?.overrideKind ?? null,
      playerCostSpent: commandSpent as 0 | 1, resourceChanges,
      ...(reason === 'noLegalTarget' ? { skipReason: reason } : {}),
    });
    if (source.sourceKind === 'enemyAction') enemySettlements.set(source.owner!.id, {
      enemyId: source.owner!.id, actionId: source.actionId, skipReason: reason, resourceChanges,
    });
    appendSequence(source, { target, additionalTarget: additionalTarget === null ? null : additionalTarget.kind === 'partyCharacter'
      ? { kind: 'partyCharacter', characterId: additionalTarget.id } : { kind: 'enemy', enemyId: additionalTarget.id },
      skipReason: reason, playerCostSpent: commandSpent as 0 | 1,
      itemConsumed: false, resourceChanges, hpChanges: [] });
  };

  const modifierTargets = new Map<string, string>();
  const modifierSources = new Map<string, typeof sources[number]>();
  const modifierReceipts: MapRunCardEffectModifierReceipt[] = [];
  const claimedModifierTargets = new Set<string>();
  for (const modifier of cardPlan.modifiers) {
    const sourceIndex = sources.findIndex(row => row.owner?.id === modifier.sourceKey && row.sourceKind === 'partyAction'
      && row.actionId === modifier.actionId && row.owner?.kind === 'partyCharacter');
    const targetIndex = sources.findIndex(row => row.cardRef !== null && mapRunCardKey(row.cardRef) === mapRunCardKey(modifier.targetCard));
    const targetKey = mapRunCardKey(modifier.targetCard);
    if (claimedModifierTargets.has(targetKey)) throw new MapRunError(['a CardRef target cannot receive more than one modifier']);
    if (sourceIndex < 0 || targetIndex < 0 || targetIndex <= sourceIndex || sources[targetIndex]?.sourceKind !== 'partyAction'
      || sources[targetIndex]?.owner?.kind !== 'partyCharacter' || sources[targetIndex]?.owner?.id === sources[sourceIndex]?.owner?.id
      || !sources[sourceIndex]?.cardRef) throw new MapRunError(['CardRef modifier source or target is not a later selected Party Prepared Action']);
    modifierTargets.set(modifier.sourceKey, mapRunCardKey(modifier.targetCard));
    claimedModifierTargets.add(targetKey);
    modifierSources.set(modifier.sourceKey, sources[sourceIndex]!);
    const modifierSource = sources[sourceIndex]!;
    const modifierTarget = sources[targetIndex]!;
    modifierReceipts.push({ sourceKey: modifierSource.sourceKey, sourceActionId: modifierSource.actionId,
      sourceOwnerId: modifierSource.owner!.id, sourceCardRef: parseMapRunCardRef(modifierSource.cardRef)!,
      sourceExecutionIndex: sourceIndex, targetCardRef: parseMapRunCardRef(modifier.targetCard)!,
      targetOwnerId: modifierTarget.owner!.id, targetActionId: modifierTarget.actionId, targetExecutionIndex: targetIndex,
      path: 'resolve[0].amount', delta: modifier.delta, outcome: 'notApplied', hits: [] });
  }
  const pendingModifiers = new Map<string, { readonly sourceKey: string; readonly actionId: string; readonly delta: number; readonly receiptIndex: number }>();

  ledger.recordPrepareMetadata();
  for (const source of sources) {
    const action = actions.get(source.actionId);
    if (!action) throw new MapRunError([`Selected Action "${source.actionId}" is no longer defined`]);
    const additionalTarget = additionalTargetFor(source, action);
    if (terminal !== 'none') { pushSkipped(source, 'roundEnded', toReceiptTarget(source.target), additionalTarget); continue; }
    if (source.owner?.kind === 'partyCharacter' && (partyHp.get(source.owner.id) ?? 0) <= 0) {
      pushSkipped(source, 'defeated', toReceiptTarget(source.target), additionalTarget); continue;
    }
    if (source.owner?.kind === 'enemy' && (enemyHp.get(source.owner.id) ?? 0) <= 0) {
      pushSkipped(source, 'defeated', toReceiptTarget(source.target), additionalTarget); continue;
    }
    const resolved = targetFor(source, action, additionalTarget);
    if (source.skipReason === 'noLegalTarget') {
      pushSkipped(source, 'noLegalTarget', toReceiptTarget(source.target), additionalTarget); continue;
    }
    if ((action.target.kind === 'enemy' && resolved.enemyId === null)
      || (action.target.kind === 'partyCharacter' && resolved.partyId === null)
      || (action.target.kind === 'card' && resolved.targetCard === null)) {
      pushSkipped(source, 'noLegalTarget', toReceiptTarget(source.target), additionalTarget); continue;
    }
    if (source.sourceKind === 'ability' || source.sourceKind === 'item') {
      const target = source.target.kind === 'actor' && source.target.actorId !== null
        ? source.target.actorKind === 'partyCharacter' ? { kind: 'partyCharacter' as const, characterId: source.target.actorId }
          : { kind: 'enemy' as const, enemyId: source.target.actorId } : null;
      if (!target) throw new MapRunError([`Actorless Action "${action.id}" has an invalid target`]);
      actorlessSourceAction(slot, action.id, source.sourceKind === 'ability' ? 'Ability' : 'Item');
      if ((target.kind === 'partyCharacter' && !slot.run.party.some(row => row.characterId === target.characterId))
        || (target.kind === 'enemy' && !encounter.enemies.some(row => row.enemyId === target.enemyId))) {
        throw new MapRunError([`Actorless Action "${action.id}" has a target outside the current Encounter`]);
      }
      if (source.sourceKind === 'ability') {
        if (slot.run.playerCost < playerCostRequired + 1) throw new MapRunError(['the Encounter round cannot pay its PlayerCost costs']);
        playerCostRequired += 1;
      }
    }
    const actor: SettlementActor = source.owner
      ? { kind: source.owner.kind === 'partyCharacter' ? 'partyCharacter' : 'enemy', id: source.owner.id } : null;
    const reduction = source.owner ? entityReduction.get(mapCardActorKey(source.owner.kind, source.owner.id)) ?? 0n : 0n;
    if ((source.sourceKind === 'ability' || source.sourceKind === 'item') && (action.costs?.length ?? 0) > 0) {
      throw new MapRunError([`Actorless Action "${action.id}" cannot declare Action costs`]);
    }
    const costProbe = settlementChangesFor(action, actor, resolved.unit, reduction, { programCostProbe: true });
    if (!ledger.sourceCanPay(costProbe)) {
      if (source.sourceKind === 'enemyAction') { pushSkipped(source, 'unaffordable', toReceiptTarget(source.target), additionalTarget); continue; }
      throw new MapRunError([`the fixed-party source "${source.actionId}" cannot afford its resource cost`]);
    }
    ledger.applyChanges(costProbe, action.id, 'cost');
    const primary = resolved.enemyId !== null ? { kind: 'enemy' as const, id: resolved.enemyId }
      : resolved.partyId !== null ? { kind: 'partyCharacter' as const, id: resolved.partyId } : null;
    const identity = sourceIdentity(source);
    const pendingKey = source.cardRef ? mapRunCardKey(source.cardRef) : '';
    const pendingModifier = pendingModifiers.get(pendingKey);
    const effectPlan = action.effectProgram === undefined ? undefined : ledger.planSource(action, identity, primary,
      additionalTarget, source.sourceKind === 'enemyAction' ? 'enemy' : 'party', sequence.length, pendingModifier);
    if (pendingModifier) {
      if (!effectPlan) throw new MapRunError(['CardRef modifier target did not produce a Program plan']);
      const receipt = modifierReceipts[pendingModifier.receiptIndex]!;
      const hits = effectPlan.trace.flatMap(trace => (trace.op === 'damage' || trace.op === 'heal')
        && trace.identity !== undefined && (trace.identity.kind === 'partyCharacter' || trace.identity.kind === 'enemy')
        && trace.modifierSourceKey === pendingModifier.sourceKey
        && trace.requestedAmount !== undefined && trace.modifierDelta !== undefined
        && trace.modifiedRequestedAmount !== undefined
        ? [{ op: trace.op, identity: { kind: trace.identity.kind, id: trace.identity.id },
          requestedAmount: trace.requestedAmount, modifierDelta: trace.modifierDelta,
          modifiedRequestedAmount: trace.modifiedRequestedAmount, before: trace.before, after: trace.after,
          hpDelta: trace.delta, ...(trace.batch ? { batch: trace.batch } : {}) }]
        : []);
      modifierReceipts[pendingModifier.receiptIndex] = { ...receipt, outcome: 'applied', hits };
      pendingModifiers.delete(pendingKey);
    }
    const effects = ledger.settleEffects(action, actor, resolved.unit, reduction, effectPlan);
    const sourceHpChanges: MapRunEncounterHpChange[] = (effectPlan?.trace ?? []).flatMap(trace => {
      if ((trace.op !== 'hpChange' && trace.op !== 'damage' && trace.op !== 'heal') || !trace.identity
        || (trace.identity.kind !== 'partyCharacter' && trace.identity.kind !== 'enemy')) return [];
      return [trace.identity.kind === 'enemy' ? { scope: 'enemy', enemyId: trace.identity.id, delta: trace.delta }
        : { scope: 'party', characterId: trace.identity.id, delta: trace.delta }];
    });
    const allChanges = [...costProbe, ...effects];
    const target = resolved.targetCard ? { kind: 'card' as const, cardRef: resolved.targetCard }
      : resolved.partyId ? { kind: 'partyCharacter' as const, characterId: resolved.partyId }
        : resolved.enemyId ? { kind: 'enemy' as const, enemyId: resolved.enemyId } : { kind: 'none' as const };
    const commandSpent = source.sourceKind === 'partyAction'
      && preview.preparedActions.find(row => row.characterId === source.owner!.id)?.overrideKind === 'playerCommand' ? 1 : 0;
    let itemConsumed = false;
    if (source.sourceKind === 'partyAction') {
      const prepared = preview.preparedActions.find(row => row.characterId === source.owner!.id)!;
      const settlement: MapRunEncounterActionSettlement = {
        characterId: source.owner!.id, actionId: action.id,
        targetCharacterId: resolved.partyId, ...(resolved.enemyId === null ? {} : { targetEnemyId: resolved.enemyId }),
        additionalTarget: additionalTarget === null ? null : additionalTarget.kind === 'partyCharacter'
          ? { kind: 'partyCharacter', characterId: additionalTarget.id } : { kind: 'enemy', enemyId: additionalTarget.id },
        ...(resolved.targetCard ? { targetCard: resolved.targetCard } : {}),
        ...(mapScostCost(action, reduction) ? { scostCost: mapScostCost(action, reduction)! } : {}),
        overrideKind: prepared.overrideKind, playerCostSpent: commandSpent as 0 | 1,
        resourceChanges: allChanges, ...(sourceHpChanges.length ? { hpChanges: sourceHpChanges } : {}),
      };
      partySettlements.set(source.owner!.id, settlement);
    } else if (source.sourceKind === 'enemyAction') {
      const settlement: MapRunEncounterEnemyActionSettlement = {
        enemyId: source.owner!.id, actionId: action.id,
        ...(resolved.partyId === null ? {} : { targetCharacterId: resolved.partyId }),
        ...(resolved.enemyId === null ? {} : { targetEnemyId: resolved.enemyId }),
        ...(resolved.targetCard ? { targetCard: resolved.targetCard } : {}),
        ...(mapScostCost(action, reduction) ? { scostCost: mapScostCost(action, reduction)! } : {}),
        resourceChanges: allChanges, ...(sourceHpChanges.length ? { hpChanges: sourceHpChanges } : {}),
      };
      enemySettlements.set(source.owner!.id, settlement);
    } else if (source.sourceKind === 'ability') {
      playerCostRequired += 1;
      const selectedTarget = source.target.kind === 'actor' && source.target.actorId !== null
        ? source.target.actorKind === 'partyCharacter' ? { kind: 'partyCharacter' as const, characterId: source.target.actorId }
          : { kind: 'enemy' as const, enemyId: source.target.actorId } : null;
      if (!selectedTarget) throw new MapRunError([`Ability Action "${action.id}" has no target`]);
      abilitySettlement = { actionId: action.id, target: selectedTarget, playerCostSpent: 1,
        ...(additionalTarget === null ? { additionalTarget: null } : { additionalTarget: additionalTarget.kind === 'partyCharacter'
          ? { kind: 'partyCharacter' as const, characterId: additionalTarget.id } : { kind: 'enemy' as const, enemyId: additionalTarget.id } }),
        resourceChanges: allChanges, hpChanges: sourceHpChanges };
    } else {
      itemConsumed = true;
      const selectedTarget = source.target.kind === 'actor' && source.target.actorId !== null
        ? source.target.actorKind === 'partyCharacter' ? { kind: 'partyCharacter' as const, characterId: source.target.actorId }
          : { kind: 'enemy' as const, enemyId: source.target.actorId } : null;
      if (!selectedTarget) throw new MapRunError([`Item Action "${action.id}" has no target`]);
      const itemId = JSON.parse(source.sourceKey)[6] as string;
      itemSettlement = { itemId, actionId: action.id, target: selectedTarget, consumedCount: 1,
        ...(additionalTarget === null ? { additionalTarget: null } : { additionalTarget: additionalTarget.kind === 'partyCharacter'
          ? { kind: 'partyCharacter' as const, characterId: additionalTarget.id } : { kind: 'enemy' as const, enemyId: additionalTarget.id } }),
        resourceChanges: allChanges, hpChanges: sourceHpChanges };
    }
    appendSequence(source, { target, additionalTarget: additionalTarget === null ? null : additionalTarget.kind === 'partyCharacter'
      ? { kind: 'partyCharacter', characterId: additionalTarget.id } : { kind: 'enemy', enemyId: additionalTarget.id },
      skipReason: null, playerCostSpent: source.sourceKind === 'ability' ? 1 : commandSpent as 0 | 1,
      itemConsumed, resourceChanges: allChanges, hpChanges: sourceHpChanges });
    const ownModifier = cardPlan.modifiers.find(row => row.sourceKey === source.owner?.id && row.actionId === source.actionId);
    if (ownModifier) {
      const modifierSource = modifierSources.get(ownModifier.sourceKey)!;
      const targetKey = modifierTargets.get(ownModifier.sourceKey)!;
      if (pendingModifiers.has(targetKey)) throw new MapRunError(['a CardRef target cannot receive more than one modifier']);
      const receiptIndex = modifierReceipts.findIndex(row => row.sourceOwnerId === source.owner?.id && row.sourceActionId === source.actionId);
      if (receiptIndex < 0) throw new MapRunError(['CardRef modifier receipt source is missing']);
      pendingModifiers.set(targetKey, { sourceKey: modifierSource.sourceKey, actionId: modifierSource.actionId,
        delta: ownModifier.delta, receiptIndex });
    }
    if (isDefeated()) terminal = 'failure'; else if (allEnemiesDefeated()) terminal = 'victory';
    if (terminal !== 'none') schedulerTerminal = { outcome: terminal, checkpoint: 'afterSource', executionIndex: sequence.length - 1 };
  }

  for (const row of preview.preparedActions) if (!partySettlements.has(row.characterId)) {
    partySettlements.set(row.characterId, { characterId: row.characterId, actionId: null, targetCharacterId: null,
      additionalTarget: null, overrideKind: null, playerCostSpent: 0, resourceChanges: [] });
  }
  for (const row of preview.preparedEnemyActions) if (!enemySettlements.has(row.enemyId)) {
    enemySettlements.set(row.enemyId, { enemyId: row.enemyId, actionId: row.naturalActionId, resourceChanges: [] });
  }
  return { partySettlements, enemySettlements, abilitySettlement, itemSettlement, playerCostRequired, sequence,
    terminal, schedulerTerminal, modifierReceipts };
}
