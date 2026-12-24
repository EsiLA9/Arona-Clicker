import { getMapDefinitionAtNode, resolveNodeEncounter } from '../map-run-node';
import type { GameplayMapEffectConditionDef } from '../../../../data-services/contracts/gameplay-map-effects';
import type { MapRun, MapRunEncounterCommitPreview } from '../../../contracts/map/map-run';
import type { MapEncounterQueryView, MapRunEncounterWorkspaceView, MapWorkspaceActionView } from '../../../contracts/runtime/runtime';
import { MapRunError } from '../map-run-model';
import type { MapEffectSummaryContext } from '../map-effect-summary';
import { copyMapEncounterStatusInstances, copyMapRunStatusInstances } from '../map-encounter-statuses';
import type { MapRelationScope, MapTargetRef, MapUnitRef } from '../../../contracts/map/map-relations';
import type { MapEffectLocalsState, MapEffectStatusTickTraceEntry } from '../../../contracts/map/map-effects';
import type { MapRunCardInstance, MapRunCardRef } from '../../../contracts/map/map-cards';
import { mapRunCardKey, parseMapRunCardRef } from '../map-card-catalog';
import type { GameplayBActionPreview } from '../gameplay-b-action-preview-resolver';
import type { MapContentResolver } from '../../../contracts/map/map-content-resolver';
import { relationTarget, relationUnit, summarizeProgramAction } from './view-helpers';
import { freezeMapEffectStatusRemoveTrace, freezeMapEffectStatusConsumeTrace, freezeMapEffectStatusCategoryRemoveTrace, freezeMapEffectTrace, freezeMapEffectShieldTrace, freezeMapEffectTriggerTrace, freezeMapEffectStatusExpiryTriggerTrace, freezeMapEffectStatusDamageTriggerTrace, freezeCardEffectModifierReceipt } from './receipt-view';

function cloneMapEffectCondition(condition: GameplayMapEffectConditionDef): GameplayMapEffectConditionDef {
  if (condition.kind === 'not') {
    return Object.freeze({ kind: 'not', condition: cloneMapEffectCondition(condition.condition) });
  }
  if (condition.kind === 'all' || condition.kind === 'any') {
    return Object.freeze({ kind: condition.kind, conditions: Object.freeze(condition.conditions.map(cloneMapEffectCondition)) });
  }
  return Object.freeze({ ...condition });
}

function cloneMapEffectLocals(locals: MapEffectLocalsState): MapEffectLocalsState {
  const counters = Object.fromEntries(Object.entries(locals.counters)
    .map(([id, value]) => [id, Object.freeze({ ...value })]));
  return Object.freeze({
    counters: Object.freeze(counters),
    flags: Object.freeze({ ...locals.flags }),
  });
}

export function projectCurrentMapEncounter(run: MapRun, rawDefinition: ReturnType<MapContentResolver['resolve']>): MapEncounterQueryView | null {
  const nodeId = run?.activeEncounterNodeId;
  if (!run || nodeId === null || nodeId === undefined) return null;
  const definition = rawDefinition ? getMapDefinitionAtNode(rawDefinition, run.currentNodeId) : null;
  const encounter = resolveNodeEncounter(
    definition?.nodes.find(node => node.id === nodeId),
    run.activeEncounter?.activityId,
  );
  if (!definition || !encounter) return null;
  const statusDefinitions = definition.statuses ?? [];
  const activeStatuses = [...(run.activeEncounter?.statuses ?? []), ...(run.mapRunStatuses ?? [])];
  const statusDefinitionsById = new Map(statusDefinitions.map(status => [status.id, status]));
  const statusesFor = (kind: 'partyCharacter' | 'enemy', id: string) => Object.freeze(activeStatuses
    .filter(status => status.holder.kind === kind && status.holder.id === id)
    .map(status => {
      const statusDefinition = statusDefinitionsById.get(status.statusId);
      if (statusDefinition === undefined) {
        throw new MapRunError([`Map Status name for "${status.statusId}" is unavailable to the Workspace projection`]);
      }
      const sourceKey = status.source.kind === 'partyCharacter' || status.source.kind === 'enemy'
        ? [status.source.kind, status.source.id]
        : status.source.kind === 'ability'
          ? [status.source.kind, status.source.actionId]
          : [status.source.kind, status.source.actionId, status.source.itemId];
      return Object.freeze({
        key: JSON.stringify([status.statusId, sourceKey, status.actionId]),
        statusId: status.statusId,
        name: statusDefinition.name,
        stacks: status.stacks,
        remainingRounds: status.remainingRounds,
        ...(statusDefinition.kind === 'damageReduction' && statusDefinition.damageReductionPerStack !== undefined
          ? { damageReductionPerStack: statusDefinition.damageReductionPerStack } : {}),
      });
    })
    .sort((left, right) => left.key < right.key ? -1 : left.key > right.key ? 1 : 0));
  const partyHp = Object.freeze(run.partyHp.map(row => {
    const hp = definition?.initialPartyHp.find(candidate => candidate.characterId === row.characterId);
    if (!hp) throw new MapRunError([`Map party HP cap for "${row.characterId}" is unavailable to the Workspace projection`]);
    return Object.freeze({ characterId: row.characterId, currentHp: row.currentHp, maxHp: hp.maxHp,
      shield: run.activeEncounter?.shields?.[`partyCharacter:${row.characterId}`] ?? 0,
      ...(statusDefinitions.length > 0 ? { statuses: statusesFor('partyCharacter', row.characterId) } : {}) });
  }));
  const enemyHpById = new Map((run.activeEncounter?.enemies ?? []).map(row => [row.enemyId, row.currentHp]));
  const enemies = Object.freeze((encounter.enemies ?? []).map(enemy => Object.freeze({
    enemyId: enemy.id,
    currentHp: enemyHpById.get(enemy.id) ?? enemy.initialHp,
    maxHp: enemy.maxHp,
    shield: run.activeEncounter?.shields?.[`enemy:${enemy.id}`] ?? 0,
    ...(statusDefinitions.length > 0 ? { statuses: statusesFor('enemy', enemy.id) } : {}),
  })));
  const completion = encounter.completion?.kind === 'manual'
    ? Object.freeze({ kind: 'manual' as const, label: encounter.completion.label })
    : encounter.completion?.kind === 'condition'
      ? Object.freeze({
        kind: 'condition' as const,
        label: encounter.completion.label,
        condition: cloneMapEffectCondition(encounter.completion.condition),
        ...(run.activeEncounter?.locals ? { locals: cloneMapEffectLocals(run.activeEncounter.locals) } : {}),
      })
      : undefined;
  return Object.freeze({
    mapId: run.mapId,
    nodeId,
    ...(run.activeEncounter?.activityId === undefined ? {} : { activityId: run.activeEncounter.activityId }),
    title: encounter.title,
    ...(encounter.description === undefined ? {} : { description: encounter.description }),
    ...(completion ? { completion } : {}),
    ...(run.activeEncounter ? { round: run.activeEncounter.round } : {}),
    ...(Number.isSafeInteger(encounter.rounds) ? { rounds: encounter.rounds as number } : {}),
    partyHp,
    enemies,
  });
}

export function projectEncounterWorkspace(
  run: MapRun,
  definition: NonNullable<ReturnType<MapContentResolver['resolve']>>,
  currentCards: readonly MapRunCardInstance[],
  preview: GameplayBActionPreview | null,
  commitPreview: MapRunEncounterCommitPreview | null,
  itemName: (id: string) => string | undefined,
): MapRunEncounterWorkspaceView | null {
  const encounter = run.activeEncounter;
  if (!encounter) return null;
  if (!preview || !commitPreview) return null;

  const actionById = new Map((definition.actions ?? []).map(action => [action.id, action]));
  const actionViewByContext = new Map<string, MapWorkspaceActionView>();
  const scopeFor = (nodeId: string, activityId: string | null, round: number): MapRelationScope => Object.freeze({
    runId: run.runId, mapId: definition.id, nodeId, activityId, round,
  });
  const currentScope = scopeFor(encounter.nodeId, encounter.activityId ?? null, encounter.round);
  const contextFor = (scope: MapRelationScope, source: MapUnitRef | null, primary: MapTargetRef | null): MapEffectSummaryContext => ({
    scope, source, primary,
  });
  const projectAction = (actionId: string | null, context: MapEffectSummaryContext): MapWorkspaceActionView | null => {
    if (actionId === null) return null;
    const cacheKey = JSON.stringify([actionId, context.scope, context.source, context.primary]);
    const cached = actionViewByContext.get(cacheKey);
    if (cached) return cached;
    const action = actionById.get(actionId);
    if (!action) throw new MapRunError([`Map Action "${actionId}" is unavailable to the Workspace projection`]);
    const declaredEffects = summarizeProgramAction(action, context);
    const projected = Object.freeze({
      actionId: action.id,
      name: action.name,
      ...(action.description === undefined ? {} : { description: action.description }),
      targetKind: action.target.kind,
      costs: Object.freeze((action.costs ?? []).map(cost => Object.freeze({
        scope: cost.scope,
        resourceId: cost.resourceId,
        amount: cost.amount,
      }))),
      ...(declaredEffects === undefined ? {} : { declaredEffects }),
    });
    actionViewByContext.set(cacheKey, projected);
    return projected;
  };
  const requiredActionView = (actionId: string, context: MapEffectSummaryContext): MapWorkspaceActionView => {
    const action = projectAction(actionId, context);
    if (!action) throw new MapRunError([`Map Action "${actionId}" is unavailable to the Workspace projection`]);
    return action;
  };
  const projectExecutionSequence = (
    sequence: NonNullable<typeof commitPreview.executionSequence>,
  ) => Object.freeze(sequence.map(entry => {
    let sourceId = entry.owner?.id ?? null;
    if (sourceId === null && (entry.sourceKind === 'ability' || entry.sourceKind === 'item')) {
      try {
        const identity: unknown = JSON.parse(entry.sourceKey);
        if (Array.isArray(identity) && identity[5] === entry.sourceKind && identity[7] === entry.actionId
          && typeof identity[6] === 'string') sourceId = identity[6];
      } catch { /* A validated receipt normally has a canonical sourceKey; keep a safe display fallback. */ }
    }
    const action = actionById.get(entry.actionId);
    return Object.freeze({
      ...entry,
      sourceId,
      actionName: action?.name ?? entry.actionId,
      owner: entry.owner === null ? null : Object.freeze({ ...entry.owner }),
      cardRef: entry.cardRef === null ? null : parseMapRunCardRef(entry.cardRef),
      target: entry.target.kind === 'card'
        ? Object.freeze({ kind: 'card' as const, cardRef: entry.target.cardRef === null ? null : parseMapRunCardRef(entry.target.cardRef) })
        : Object.freeze({ ...entry.target }),
      resourceChanges: Object.freeze(entry.resourceChanges.map(change => Object.freeze({ ...change }))),
      hpChanges: Object.freeze(entry.hpChanges.map(change => Object.freeze({ ...change }))),
    });
  }));
  const primaryFor = (
    scope: MapRelationScope,
    targetCharacterId: string | null | undefined,
    targetEnemyId: string | null | undefined,
    targetCard?: MapRunCardRef | null,
  ): MapTargetRef | null => relationTarget(scope,
    targetCharacterId ? { kind: 'partyCharacter', characterId: targetCharacterId }
      : targetEnemyId ? { kind: 'enemy', enemyId: targetEnemyId } : null,
    targetCard);

  const projectCardEffectModifierPreviews = (prepared: typeof preview.preparedActions[number]) => {
    const sourceAction = prepared.preparedActionId ? actionById.get(prepared.preparedActionId) : undefined;
    const resolve = sourceAction?.effectProgram?.resolve;
    if (!Array.isArray(resolve) || resolve.length !== 1 || resolve[0]?.op !== 'cardEffectModifier'
      || resolve[0].path !== 'resolve[0].amount' || resolve[0].operation !== 'add'
      || !Number.isSafeInteger(resolve[0].delta) || resolve[0].delta === 0
      || !prepared.legalTargetCards?.length) return undefined;
    const candidates = new Map(currentCards.map(card => [mapRunCardKey(card.ref), card]));
    const rows = prepared.legalTargetCards.flatMap(targetCardRef => {
      const targetCard = candidates.get(mapRunCardKey(targetCardRef));
      const targetAction = targetCard?.actionId ? actionById.get(targetCard.actionId) : undefined;
      const targetResolve = targetAction?.effectProgram?.resolve;
      const leaf = targetResolve?.length === 1 ? targetResolve[0] : undefined;
      if (leaf?.op !== 'damage' && leaf?.op !== 'heal') return [];
      return [Object.freeze({ targetCardRef: Object.freeze({
        ...parseMapRunCardRef(targetCardRef)!, scope: Object.freeze({ ...targetCardRef.scope }),
      }), op: leaf.op, delta: resolve[0].delta })];
    });
    return rows.length ? Object.freeze(rows) : undefined;
  };

  const preparedActions = Object.freeze(preview.preparedActions.map(prepared => Object.freeze({
    characterId: prepared.characterId,
    hand: Object.freeze(prepared.handActionIds.map(actionId => requiredActionView(actionId,
      contextFor(currentScope, relationUnit(currentScope, 'partyCharacter', prepared.characterId), null)))),
    naturalAction: projectAction(prepared.naturalActionId, contextFor(currentScope,
      relationUnit(currentScope, 'partyCharacter', prepared.characterId),
      prepared.naturalActionId === prepared.preparedActionId
        ? primaryFor(currentScope, prepared.targetCharacterId, prepared.targetEnemyId, prepared.targetCard) : null)),
    preparedAction: projectAction(prepared.preparedActionId, contextFor(currentScope,
      relationUnit(currentScope, 'partyCharacter', prepared.characterId),
      primaryFor(currentScope, prepared.targetCharacterId, prepared.targetEnemyId, prepared.targetCard))),
    targetKind: prepared.targetKind,
    ...(prepared.targetKind === 'card' ? { legalTargetCards: prepared.legalTargetCards, targetCard: prepared.targetCard } : {}),
    ...(projectCardEffectModifierPreviews(prepared) === undefined ? {} : {
      cardEffectModifierPreviews: projectCardEffectModifierPreviews(prepared),
    }),
    legalTargetCharacterIds: Object.freeze([...prepared.legalTargetCharacterIds]),
    legalTargetEnemyIds: Object.freeze([...(prepared.legalTargetEnemyIds ?? [])]),
    targetCharacterId: prepared.targetCharacterId,
    targetEnemyId: prepared.targetEnemyId ?? null,
    ...(prepared.additionalTargetKind === undefined ? {} : { additionalTargetKind: prepared.additionalTargetKind }),
    ...(prepared.additionalTargetKind === 'partyCharacter' ? {
      legalAdditionalTargetCharacterIds: Object.freeze([...(prepared.legalAdditionalTargetCharacterIds ?? [])]),
      additionalTargetCharacterId: prepared.additionalTargetCharacterId ?? null,
    } : {}),
    ...(prepared.additionalTargetKind === 'enemy' ? {
      legalAdditionalTargetEnemyIds: Object.freeze([...(prepared.legalAdditionalTargetEnemyIds ?? [])]),
      additionalTargetEnemyId: prepared.additionalTargetEnemyId ?? null,
    } : {}),
    additionalTargetSelectionRequired: prepared.additionalTargetSelectionRequired ?? false,
    targetSelectionRequired: prepared.targetSelectionRequired,
    overrideKind: prepared.overrideKind,
    playerCost: prepared.playerCost,
    ...(prepared.skipReason === undefined ? {} : { skipReason: prepared.skipReason }),
  })));
  const preparedEnemyActions = Object.freeze(preview.preparedEnemyActions.map(prepared => Object.freeze({
    enemyId: prepared.enemyId,
    hand: Object.freeze(prepared.handActionIds.map(actionId => requiredActionView(actionId,
      contextFor(currentScope, relationUnit(currentScope, 'enemy', prepared.enemyId), null)))),
    naturalAction: projectAction(prepared.naturalActionId, contextFor(currentScope,
      relationUnit(currentScope, 'enemy', prepared.enemyId),
      primaryFor(currentScope, prepared.targetCharacterId, prepared.targetEnemyId, prepared.targetCard))),
    targetKind: prepared.targetKind,
    ...(prepared.targetKind === 'card' ? { legalTargetCards: prepared.legalTargetCards, targetCard: prepared.targetCard } : {}),
    legalTargetCharacterIds: Object.freeze([...prepared.legalTargetCharacterIds]),
    legalTargetEnemyIds: Object.freeze([...prepared.legalTargetEnemyIds]),
    targetCharacterId: prepared.targetCharacterId,
    targetEnemyId: prepared.targetEnemyId,
    targetSelectionRequired: false as const,
    ...(prepared.skipReason === undefined ? {} : { skipReason: prepared.skipReason }),
  })));
  const playerCommandOptions = Object.freeze(preview.playerCommandOptions.map(option => Object.freeze({
    characterId: option.characterId,
    action: requiredActionView(option.actionId, contextFor(currentScope,
      relationUnit(currentScope, 'partyCharacter', option.characterId), null)),
    playerCost: option.playerCost,
    canPayPlayerCost: option.canPayPlayerCost,
    canPayActionCosts: option.canPayActionCosts,
  })));
  const recentReceipt = encounter.lastCommit ?? run.lastEncounterCommit ?? null;
  const recentScope = recentReceipt === null ? currentScope
    : scopeFor(recentReceipt.nodeId, recentReceipt.activityId ?? null, recentReceipt.round);
  const recentCommit = recentReceipt === null ? null : Object.freeze({
    requestId: recentReceipt.requestId,
    commandVersion: recentReceipt.commandVersion,
    resultingCommitVersion: recentReceipt.resultingCommitVersion,
    nodeId: recentReceipt.nodeId,
    ...(recentReceipt.activityId === undefined ? {} : { activityId: recentReceipt.activityId }),
    round: recentReceipt.round,
    draftVersion: recentReceipt.draftVersion,
    settlements: Object.freeze(recentReceipt.settlements.map(settlement => Object.freeze({
      characterId: settlement.characterId,
      action: projectAction(settlement.actionId, contextFor(recentScope,
        relationUnit(recentScope, 'partyCharacter', settlement.characterId),
        primaryFor(recentScope, settlement.targetCharacterId, settlement.targetEnemyId, settlement.targetCard))),
      targetCharacterId: settlement.targetCharacterId,
      targetEnemyId: settlement.targetEnemyId ?? null,
      ...(settlement.targetCard ? { targetCard: parseMapRunCardRef(settlement.targetCard)! } : {}),
      ...(settlement.skipReason === undefined ? {} : { skipReason: settlement.skipReason }),
      overrideKind: settlement.overrideKind,
      playerCostSpent: settlement.playerCostSpent,
      ...(settlement.scostCost ? { scostCost: Object.freeze({ ...settlement.scostCost }) } : {}),
      resourceChanges: Object.freeze(settlement.resourceChanges.map(change => Object.freeze({ ...change }))),
      hpChanges: Object.freeze([...(settlement.hpChanges ?? [])].map(change => Object.freeze({ ...change }))),
    }))),
    ability: recentReceipt.ability ? Object.freeze({
      action: projectAction(recentReceipt.ability.actionId, contextFor(recentScope, null,
        relationTarget(recentScope, recentReceipt.ability.target))),
      target: Object.freeze({ ...recentReceipt.ability.target }),
      playerCostSpent: recentReceipt.ability.playerCostSpent,
      resourceChanges: Object.freeze(recentReceipt.ability.resourceChanges.map(change => Object.freeze({ ...change }))),
      hpChanges: Object.freeze(recentReceipt.ability.hpChanges.map(change => Object.freeze({ ...change }))),
    }) : null,
    item: recentReceipt.item ? Object.freeze({
      itemName: itemName(recentReceipt.item.itemId) ?? recentReceipt.item.itemId,
      action: projectAction(recentReceipt.item.actionId, contextFor(recentScope, null,
        relationTarget(recentScope, recentReceipt.item.target))),
      target: Object.freeze({ ...recentReceipt.item.target }),
      consumedCount: recentReceipt.item.consumedCount,
      resourceChanges: Object.freeze(recentReceipt.item.resourceChanges.map(change => Object.freeze({ ...change }))),
      hpChanges: Object.freeze(recentReceipt.item.hpChanges.map(change => Object.freeze({ ...change }))),
    }) : null,
    enemyActions: Object.freeze((recentReceipt.enemyActions ?? []).map(row => Object.freeze({
      enemyId: row.enemyId,
      action: projectAction(row.actionId, contextFor(recentScope, relationUnit(recentScope, 'enemy', row.enemyId),
        primaryFor(recentScope, row.targetCharacterId, row.targetEnemyId, row.targetCard))),
      targetCharacterId: row.targetCharacterId ?? null,
      targetEnemyId: row.targetEnemyId ?? null,
      ...(row.targetCard ? { targetCard: parseMapRunCardRef(row.targetCard)! } : {}),
      ...(row.scostCost ? { scostCost: Object.freeze({ ...row.scostCost }) } : {}),
      ...(row.skipReason === undefined ? {} : { skipReason: row.skipReason }),
      resourceChanges: Object.freeze(row.resourceChanges.map(change => Object.freeze({ ...change }))),
      hpChanges: Object.freeze([...(row.hpChanges ?? [])].map(change => Object.freeze({ ...change }))),
    }))),
    ...(recentReceipt.programReceiptVersion === undefined ? {} : { programReceiptVersion: recentReceipt.programReceiptVersion }),
    ...(recentReceipt.executionContractId === undefined ? {} : { executionContractId: recentReceipt.executionContractId }),
    ...(recentReceipt.executionSequence === undefined ? {} : { executionSequence: projectExecutionSequence(recentReceipt.executionSequence) }),
    ...(recentReceipt.effectScope === undefined ? {} : { effectScope: Object.freeze({ ...recentReceipt.effectScope }) }),
    ...(recentReceipt.programVisitCount === undefined ? {} : { programVisitCount: recentReceipt.programVisitCount }),
    ...(recentReceipt.programVisits === undefined ? {} : { programVisits: Object.freeze([...recentReceipt.programVisits]) }),
    ...(recentReceipt.plannedLocals === undefined ? {} : { plannedLocals: cloneMapEffectLocals(recentReceipt.plannedLocals) }),
    ...(recentReceipt.effectTrace === undefined ? {} : { effectTrace: Object.freeze(recentReceipt.effectTrace.map(freezeMapEffectTrace)) }),
    ...(recentReceipt.cardEffectModifierReceipts === undefined ? {} : { cardEffectModifierReceipts: Object.freeze(recentReceipt.cardEffectModifierReceipts.map(freezeCardEffectModifierReceipt)) }),
    ...(recentReceipt.statusReceiptVersion === undefined ? {} : { statusReceiptVersion: recentReceipt.statusReceiptVersion }),
    ...(recentReceipt.plannedStatuses === undefined ? {} : { plannedStatuses: copyMapEncounterStatusInstances(recentReceipt.plannedStatuses) }),
    ...(recentReceipt.plannedMapRunStatuses === undefined ? {} : { plannedMapRunStatuses: copyMapRunStatusInstances(recentReceipt.plannedMapRunStatuses) }),
    ...(recentReceipt.statusTrace === undefined ? {} : { statusTrace: Object.freeze(recentReceipt.statusTrace.map(entry => Object.freeze({
      ...entry,
      holder: Object.freeze({ ...entry.holder }),
      source: Object.freeze({ ...entry.source }),
      statusBefore: Object.freeze({ ...entry.statusBefore, holder: Object.freeze({ ...entry.statusBefore.holder }), source: Object.freeze({ ...entry.statusBefore.source }) }),
      statusAfter: entry.statusAfter === null ? null : Object.freeze({ ...entry.statusAfter, holder: Object.freeze({ ...entry.statusAfter.holder }), source: Object.freeze({ ...entry.statusAfter.source }) }),
    }) as MapEffectStatusTickTraceEntry)) }),
    ...(recentReceipt.statusRemoveTrace === undefined ? {} : {
      statusRemoveTrace: Object.freeze(recentReceipt.statusRemoveTrace.map(freezeMapEffectStatusRemoveTrace)),
    }),
    ...(recentReceipt.statusConsumeTrace === undefined ? {} : {
      statusConsumeTrace: Object.freeze(recentReceipt.statusConsumeTrace.map(freezeMapEffectStatusConsumeTrace)),
    }),
    ...(recentReceipt.statusCategoryRemoveTrace === undefined ? {} : {
      statusCategoryRemoveTrace: Object.freeze(recentReceipt.statusCategoryRemoveTrace.map(freezeMapEffectStatusCategoryRemoveTrace)),
    }),
    ...(recentReceipt.shieldReceiptVersion === undefined ? {} : { shieldReceiptVersion: recentReceipt.shieldReceiptVersion }),
    ...(recentReceipt.shieldTrace === undefined ? {} : {
      shieldTrace: Object.freeze(recentReceipt.shieldTrace.map(freezeMapEffectShieldTrace)),
    }),
    ...(recentReceipt.triggerReceiptVersion === undefined ? {} : { triggerReceiptVersion: recentReceipt.triggerReceiptVersion }),
    ...(recentReceipt.triggerTrace === undefined ? {} : {
      triggerTrace: Object.freeze(recentReceipt.triggerTrace.map(freezeMapEffectTriggerTrace)),
    }),
    ...(recentReceipt.statusExpiryTriggerTrace === undefined ? {} : {
      statusExpiryTriggerTrace: Object.freeze(recentReceipt.statusExpiryTriggerTrace.map(freezeMapEffectStatusExpiryTriggerTrace)),
    }),
    ...(recentReceipt.statusDamageTriggerTrace === undefined ? {} : {
      statusDamageTriggerTrace: Object.freeze(recentReceipt.statusDamageTriggerTrace.map(freezeMapEffectStatusDamageTriggerTrace)),
    }),
  });

  return Object.freeze({
    nodeId: preview.nodeId,
    round: preview.round,
    draft: Object.freeze({
      nodeId: preview.nodeId,
      ...(encounter.activityId === undefined ? {} : { activityId: encounter.activityId }),
      round: preview.round,
      draftVersion: preview.draftVersion,
    }),
    overrides: Object.freeze(preview.overrides.map(override => Object.freeze({ ...override }))),
    preparedActions,
    preparedEnemyActions,
    playerCommandOptions,
    commitPreview: Object.freeze({
      canCommit: commitPreview.canCommit,
      ...(commitPreview.schedulerTerminal === undefined ? {} : { schedulerTerminal: commitPreview.schedulerTerminal }),
      playerCostRequired: commitPreview.playerCostRequired,
      diagnostics: Object.freeze([...commitPreview.diagnostics]),
      settlements: commitPreview.settlements === null ? null : Object.freeze(commitPreview.settlements.map(settlement => Object.freeze({
        characterId: settlement.characterId,
        action: projectAction(settlement.actionId, contextFor(currentScope,
          relationUnit(currentScope, 'partyCharacter', settlement.characterId),
          primaryFor(currentScope, settlement.targetCharacterId, settlement.targetEnemyId, settlement.targetCard))),
        targetCharacterId: settlement.targetCharacterId,
        targetEnemyId: settlement.targetEnemyId ?? null,
        ...(settlement.targetCard ? { targetCard: parseMapRunCardRef(settlement.targetCard)! } : {}),
        ...(settlement.skipReason === undefined ? {} : { skipReason: settlement.skipReason }),
        overrideKind: settlement.overrideKind,
        playerCostSpent: settlement.playerCostSpent,
        ...(settlement.scostCost ? { scostCost: Object.freeze({ ...settlement.scostCost }) } : {}),
        resourceChanges: Object.freeze(settlement.resourceChanges.map(change => Object.freeze({ ...change }))),
        hpChanges: Object.freeze([...(settlement.hpChanges ?? [])].map(change => Object.freeze({ ...change }))),
      }))),
      enemyActions: commitPreview.enemyActions === null ? null : Object.freeze(commitPreview.enemyActions.map(row => Object.freeze({
        enemyId: row.enemyId,
        action: projectAction(row.actionId, contextFor(currentScope, relationUnit(currentScope, 'enemy', row.enemyId),
          primaryFor(currentScope, row.targetCharacterId, row.targetEnemyId, row.targetCard))),
        targetCharacterId: row.targetCharacterId ?? null,
        targetEnemyId: row.targetEnemyId ?? null,
        ...(row.targetCard ? { targetCard: parseMapRunCardRef(row.targetCard)! } : {}),
        ...(row.scostCost ? { scostCost: Object.freeze({ ...row.scostCost }) } : {}),
        ...(row.skipReason === undefined ? {} : { skipReason: row.skipReason }),
        resourceChanges: Object.freeze(row.resourceChanges.map(change => Object.freeze({ ...change }))),
        hpChanges: Object.freeze([...(row.hpChanges ?? [])].map(change => Object.freeze({ ...change }))),
      }))),
      ...(commitPreview.activityId === undefined ? {} : { activityId: commitPreview.activityId }),
      ...(commitPreview.programReceiptVersion === undefined ? {} : { programReceiptVersion: commitPreview.programReceiptVersion }),
      ...(commitPreview.executionContractId === undefined ? {} : { executionContractId: commitPreview.executionContractId }),
      ...(commitPreview.executionSequence === undefined ? {} : { executionSequence: projectExecutionSequence(commitPreview.executionSequence) }),
      ...(commitPreview.effectScope === undefined ? {} : { effectScope: Object.freeze({ ...commitPreview.effectScope }) }),
      ...(commitPreview.programVisitCount === undefined ? {} : { programVisitCount: commitPreview.programVisitCount }),
      ...(commitPreview.programVisits === undefined ? {} : { programVisits: Object.freeze([...commitPreview.programVisits]) }),
      ...(commitPreview.plannedLocals === undefined ? {} : { plannedLocals: cloneMapEffectLocals(commitPreview.plannedLocals) }),
      ...(commitPreview.effectTrace === undefined ? {} : { effectTrace: Object.freeze(commitPreview.effectTrace.map(freezeMapEffectTrace)) }),
      ...(commitPreview.statusReceiptVersion === undefined ? {} : { statusReceiptVersion: commitPreview.statusReceiptVersion }),
      ...(commitPreview.plannedStatuses === undefined ? {} : { plannedStatuses: copyMapEncounterStatusInstances(commitPreview.plannedStatuses) }),
      ...(commitPreview.plannedMapRunStatuses === undefined ? {} : { plannedMapRunStatuses: copyMapRunStatusInstances(commitPreview.plannedMapRunStatuses) }),
      ...(commitPreview.statusTrace === undefined ? {} : { statusTrace: Object.freeze(commitPreview.statusTrace.map(entry => Object.freeze({
        ...entry,
        holder: Object.freeze({ ...entry.holder }),
        source: Object.freeze({ ...entry.source }),
        statusBefore: Object.freeze({ ...entry.statusBefore, holder: Object.freeze({ ...entry.statusBefore.holder }), source: Object.freeze({ ...entry.statusBefore.source }) }),
        statusAfter: entry.statusAfter === null ? null : Object.freeze({ ...entry.statusAfter, holder: Object.freeze({ ...entry.statusAfter.holder }), source: Object.freeze({ ...entry.statusAfter.source }) }),
      }) as MapEffectStatusTickTraceEntry)) }),
      ...(commitPreview.statusConsumeTrace === undefined ? {} : {
        statusConsumeTrace: Object.freeze(commitPreview.statusConsumeTrace.map(freezeMapEffectStatusConsumeTrace)),
      }),
      ...(commitPreview.statusCategoryRemoveTrace === undefined ? {} : {
        statusCategoryRemoveTrace: Object.freeze(commitPreview.statusCategoryRemoveTrace.map(freezeMapEffectStatusCategoryRemoveTrace)),
      }),
      ...(commitPreview.triggerReceiptVersion === undefined ? {} : { triggerReceiptVersion: commitPreview.triggerReceiptVersion }),
      ...(commitPreview.triggerTrace === undefined ? {} : {
        triggerTrace: Object.freeze(commitPreview.triggerTrace.map(freezeMapEffectTriggerTrace)),
      }),
      ...(commitPreview.statusExpiryTriggerTrace === undefined ? {} : {
        statusExpiryTriggerTrace: Object.freeze(commitPreview.statusExpiryTriggerTrace.map(freezeMapEffectStatusExpiryTriggerTrace)),
      }),
      ...(commitPreview.statusDamageTriggerTrace === undefined ? {} : {
        statusDamageTriggerTrace: Object.freeze(commitPreview.statusDamageTriggerTrace.map(freezeMapEffectStatusDamageTriggerTrace)),
      }),
    }),
    recentCommit,
  });
}
