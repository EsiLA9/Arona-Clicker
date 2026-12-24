import type {
  MapRun,
  MapRunEncounterCommitReceipt,
  MapLastAccepted,
  MapStepInput,
  MapRunEncounterSourceTarget,
  MapRunEncounterSchedulerStartSnapshot,
  MapRunActiveActivity,
  MapRunEncounterEnemyActionSettlement,
} from '../../contracts/map/map-run';
import type {
  MapEncounterStatusInstance,
  MapEffectStatusTickTraceEntry,
  MapEffectStatusRemoveTraceEntry,
  MapEffectShieldLedger,
  MapEffectShieldTraceEntry,
  MapEffectTriggerTraceEntry,
  MapEffectStatusExpiryTriggerTraceEntry,
  MapEffectProgramSourceIdentity,
  MapEffectTraceEntry,
  MapEffectStatusConsumeTraceEntry,
  MapEffectStatusCategoryRemoveTraceEntry,
} from '../../contracts/map/map-effects';
import { copyMapEncounterLocalsState } from './map-encounter-locals';
import { copyMapEffectRandomState } from './gameplay-b-effect-rng';
import { copyMapRunStatusInstances, copyMapEncounterStatusInstances } from './map-encounter-statuses';
import { parseMapRunCardRef } from './map-card-catalog';
import { decideStep, equalStepInput } from '../runtime/step-retry';
import { gameplayMapUsesShieldAdd } from '../../../data-services/validation/gameplay-map-effect-context';
import { MapRunError, type MutableMapRun, type MapRunSlot } from './map-run-model';
import { copyMapRunFacts, copyCandidateSourceSnapshot, isRecord } from './map-run-facts';

export function snapshotOf(run: MutableMapRun, replayed = false): MapRun {
  const freezeStatus = (status: MapEncounterStatusInstance): MapEncounterStatusInstance => Object.freeze({
    ...status,
    holder: Object.freeze({ ...status.holder }),
    source: freezeProgramSource(status.source),
  });
  const freezeStatusTrace = (entry: MapEffectStatusTickTraceEntry): MapEffectStatusTickTraceEntry => Object.freeze({
    ...entry,
    holder: Object.freeze({ ...entry.holder }),
    source: freezeProgramSource(entry.source),
    statusBefore: freezeStatus(entry.statusBefore),
    statusAfter: entry.statusAfter === null ? null : freezeStatus(entry.statusAfter),
  }) as MapEffectStatusTickTraceEntry;
  const freezeStatusRemoveTrace = (entry: MapEffectStatusRemoveTraceEntry): MapEffectStatusRemoveTraceEntry => Object.freeze({
    ...entry,
    ...(entry.source ? { source: freezeProgramSource(entry.source) } : {}),
    ...(entry.identity ? { identity: Object.freeze({ ...entry.identity }) } : {}),
    removed: Object.freeze(entry.removed.map(row => Object.freeze({
      statusIndexBefore: row.statusIndexBefore,
      status: freezeStatus(row.status),
    }))),
  });
  const cloneReceipt = (receipt: MapRunEncounterCommitReceipt | null) => receipt === null ? null : Object.freeze({
    ...receipt,
    ...(receipt.schedulerStartSnapshot ? { schedulerStartSnapshot: copySchedulerStartSnapshot(receipt.schedulerStartSnapshot) } : {}),
    ...(receipt.schedulerTerminal ? { schedulerTerminal: Object.freeze({ ...receipt.schedulerTerminal }) } : {}),
    ...(receipt.effectScope ? { effectScope: Object.freeze({ ...receipt.effectScope }) } : {}),
    ...(receipt.programVisits ? { programVisits: Object.freeze(receipt.programVisits.map(visit => Object.freeze({
      ...visit,
      source: freezeProgramSource(visit.source),
    }))) } : {}),
    ...(receipt.plannedLocals ? { plannedLocals: copyMapEncounterLocalsState(receipt.plannedLocals) } : {}),
    ...(receipt.plannedMapRunFacts ? { plannedMapRunFacts: copyMapRunFacts(receipt.plannedMapRunFacts) } : {}),
    ...(receipt.plannedEffectRandomState ? { plannedEffectRandomState: copyMapEffectRandomState(receipt.plannedEffectRandomState) } : {}),
    ...(receipt.shieldStart ? { shieldStart: copyShieldLedger(receipt.shieldStart) } : {}),
    ...(receipt.plannedShields ? { plannedShields: copyShieldLedger(receipt.plannedShields) } : {}),
    ...(receipt.shieldTrace ? { shieldTrace: Object.freeze(receipt.shieldTrace.map(freezeShieldTraceEntry)) } : {}),
    ...(receipt.triggerTrace ? { triggerTrace: Object.freeze(receipt.triggerTrace.map(freezeTriggerTraceEntry)) } : {}),
    ...(receipt.statusExpiryTriggerTrace ? { statusExpiryTriggerTrace: Object.freeze(receipt.statusExpiryTriggerTrace.map(freezeStatusExpiryTriggerTraceEntry)) } : {}),
    ...(receipt.statusDamageTriggerTrace ? { statusDamageTriggerTrace: Object.freeze(receipt.statusDamageTriggerTrace.map(entry => Object.freeze({
      ...entry, status: freezeDamageRewardStatus(entry.status), holder: Object.freeze({ ...entry.holder }),
    }))) } : {}),
    ...(receipt.effectTrace ? { effectTrace: Object.freeze(receipt.effectTrace.map(freezeProgramTraceEntry)) } : {}),
    ...(receipt.plannedStatuses ? { plannedStatuses: Object.freeze(receipt.plannedStatuses.map(freezeStatus)) } : {}),
    ...(receipt.plannedMapRunStatuses ? { plannedMapRunStatuses: copyMapRunStatusInstances(receipt.plannedMapRunStatuses) } : {}),
    ...(receipt.statusTrace ? { statusTrace: Object.freeze(receipt.statusTrace.map(freezeStatusTrace)) } : {}),
    ...(receipt.statusRemoveTrace ? { statusRemoveTrace: Object.freeze(receipt.statusRemoveTrace.map(freezeStatusRemoveTrace)) } : {}),
    ...(receipt.statusConsumeTrace ? { statusConsumeTrace: Object.freeze(receipt.statusConsumeTrace.map(freezeMapEffectStatusConsumeTrace)) } : {}),
    ...(receipt.statusCategoryRemoveTrace ? { statusCategoryRemoveTrace: Object.freeze(receipt.statusCategoryRemoveTrace.map(freezeMapEffectStatusCategoryRemoveTrace)) } : {}),
    ...(receipt.executionSequence ? { executionSequence: Object.freeze(receipt.executionSequence.map(entry => Object.freeze({
      ...entry,
      owner: entry.owner ? Object.freeze({ ...entry.owner }) : null,
      cardRef: entry.cardRef ? parseMapRunCardRef(entry.cardRef)! : null,
      additionalTarget: entry.additionalTarget ? cloneSourceTarget(entry.additionalTarget)! : null,
      target: entry.target.kind === 'card'
        ? Object.freeze({ kind: 'card' as const, cardRef: entry.target.cardRef ? parseMapRunCardRef(entry.target.cardRef)! : null })
        : Object.freeze({ ...entry.target }),
      resourceChanges: Object.freeze(entry.resourceChanges.map(change => Object.freeze({ ...change }))),
      hpChanges: Object.freeze(entry.hpChanges.map(change => Object.freeze({ ...change }))),
    }))) } : {}),
    ...(receipt.cardEffectModifierReceipts ? { cardEffectModifierReceipts: Object.freeze(receipt.cardEffectModifierReceipts.map(row => Object.freeze({
      ...row, sourceCardRef: parseMapRunCardRef(row.sourceCardRef)!, targetCardRef: parseMapRunCardRef(row.targetCardRef)!,
      ...(row.reason ? { reason: row.reason } : {}),
      hits: Object.freeze(row.hits.map(hit => Object.freeze({ ...hit, identity: Object.freeze({ ...hit.identity }),
        ...(hit.batch ? { batch: Object.freeze({ ...hit.batch }) } : {}) }))),
    }))) } : {}),
    ...(receipt.enemyActions ? { enemyActions: freezeEnemyActionSettlements(receipt.enemyActions) } : {}),
    ...(receipt.ability ? { ability: Object.freeze({
      ...receipt.ability,
      target: cloneSourceTarget(receipt.ability.target)!,
      ...(receipt.ability.additionalTarget === undefined ? {} : { additionalTarget: cloneSourceTarget(receipt.ability.additionalTarget) }),
      resourceChanges: Object.freeze(receipt.ability.resourceChanges.map(change => Object.freeze({ ...change }))),
      hpChanges: Object.freeze(receipt.ability.hpChanges.map(change => Object.freeze({ ...change }))),
    }) } : {}),
    ...(receipt.item ? { item: Object.freeze({
      ...receipt.item,
      target: cloneSourceTarget(receipt.item.target)!,
      ...(receipt.item.additionalTarget === undefined ? {} : { additionalTarget: cloneSourceTarget(receipt.item.additionalTarget) }),
      resourceChanges: Object.freeze(receipt.item.resourceChanges.map(change => Object.freeze({ ...change }))),
      hpChanges: Object.freeze(receipt.item.hpChanges.map(change => Object.freeze({ ...change }))),
    }) } : {}),
    settlements: Object.freeze(receipt.settlements.map(settlement => Object.freeze({
      ...settlement,
      ...(settlement.additionalTarget === undefined ? {} : { additionalTarget: cloneSourceTarget(settlement.additionalTarget) }),
      ...(settlement.targetCard ? { targetCard: parseMapRunCardRef(settlement.targetCard)! } : {}),
      ...(settlement.scostCost ? { scostCost: Object.freeze({ ...settlement.scostCost }) } : {}),
      ...(settlement.hpChanges ? { hpChanges: Object.freeze(settlement.hpChanges.map(change => Object.freeze({ ...change }))) } : {}),
      resourceChanges: Object.freeze(settlement.resourceChanges.map(change => Object.freeze({ ...change }))),
    }))),
  });
  const lastCommit = cloneReceipt(run.activeEncounter?.lastCommit ?? null);
  const activeEncounter = run.activeEncounter === null ? null : Object.freeze({
    ...run.activeEncounter,
    hands: Object.freeze(run.activeEncounter.hands.map(hand => Object.freeze({
      characterId: hand.characterId,
      actionIds: Object.freeze([...hand.actionIds]),
    }))),
    enemyHands: Object.freeze(run.activeEncounter.enemyHands.map(hand => Object.freeze({
      enemyId: hand.enemyId,
      actionIds: Object.freeze([...hand.actionIds]),
    }))),
    enemyActorResources: Object.freeze(run.activeEncounter.enemyActorResources.map(balance => Object.freeze({ ...balance }))),
    enemyTeamResources: Object.freeze(run.activeEncounter.enemyTeamResources.map(balance => Object.freeze({ ...balance }))),
    overrides: Object.freeze(run.activeEncounter.overrides.map(override => Object.freeze({ ...override }))),
    targetSelections: Object.freeze(run.activeEncounter.targetSelections.map(selection => Object.freeze({ ...selection,
      ...(selection.targetCard ? { targetCard: parseMapRunCardRef(selection.targetCard)! } : {}),
    }))),
    ...(run.activeEncounter.abilityDraft == null ? {} : {
      abilityDraft: Object.freeze({ ...run.activeEncounter.abilityDraft, target: cloneSourceTarget(run.activeEncounter.abilityDraft.target), additionalTarget: cloneSourceTarget(run.activeEncounter.abilityDraft.additionalTarget) }),
    }),
    ...(run.activeEncounter.itemDraft == null ? {} : {
      itemDraft: Object.freeze({ ...run.activeEncounter.itemDraft, target: cloneSourceTarget(run.activeEncounter.itemDraft.target), additionalTarget: cloneSourceTarget(run.activeEncounter.itemDraft.additionalTarget) }),
    }),
    ...(run.activeEncounter.locals === undefined ? {} : {
      locals: copyMapEncounterLocalsState(run.activeEncounter.locals),
    }),
    ...(run.activeEncounter.effectRandomState === undefined ? {} : {
      effectRandomState: copyMapEffectRandomState(run.activeEncounter.effectRandomState),
    }),
    ...(run.activeEncounter.candidateSourceSnapshot === undefined ? {} : {
      candidateSourceSnapshot: copyCandidateSourceSnapshot(run.activeEncounter.candidateSourceSnapshot),
    }),
    ...(run.activeEncounter.statuses === undefined ? {} : {
      statuses: copyMapEncounterStatusInstances(run.activeEncounter.statuses),
    }),
    ...(run.activeEncounter.shields === undefined ? {} : { shields: copyShieldLedger(run.activeEncounter.shields) }),
    enemies: Object.freeze(run.activeEncounter.enemies.map(enemy => Object.freeze({ ...enemy }))),
    ...(run.activeEncounter.enemyAgility === undefined ? {} : {
      enemyAgility: Object.freeze(run.activeEncounter.enemyAgility.map(row => Object.freeze({ ...row }))),
    }),
    randomState: Object.freeze({ ...run.activeEncounter.randomState }),
    lastCommit,
  });
  const snapshot = {
    ...run,
    party: Object.freeze(run.party.map(member => Object.freeze({ ...member }))),
    ...(run.partyAgility === undefined ? {} : {
      partyAgility: Object.freeze(run.partyAgility.map(row => Object.freeze({ ...row }))),
    }),
    partyHp: Object.freeze(run.partyHp.map(row => Object.freeze({ ...row }))),
    ...(run.mapRunFacts === undefined ? {} : {
      mapRunFacts: Object.freeze({
        counters: Object.freeze(run.mapRunFacts.counters.map(row => Object.freeze({ ...row }))),
        flags: Object.freeze(run.mapRunFacts.flags.map(row => Object.freeze({ ...row }))),
      }),
    }),
    ...(run.mapRunStatuses === undefined ? {} : { mapRunStatuses: copyMapRunStatusInstances(run.mapRunStatuses) }),
    lastEncounterCommit: cloneReceipt(run.lastEncounterCommit),
    lastAccepted:run.lastAccepted === null ? null : freezeAccepted(run.lastAccepted),
    ...(replayed ? {replayed:true as const} : {}),
    actorResources: Object.freeze(run.actorResources.map(balance => Object.freeze({ ...balance }))),
    teamResources: Object.freeze(run.teamResources.map(balance => Object.freeze({ ...balance }))),
    visitedNodeIds: Object.freeze([...run.visitedNodeIds]),
    completedEncounterNodeIds: Object.freeze([...run.completedEncounterNodeIds]),
    completedActivityIds: Object.freeze([...run.completedActivityIds]),
    activeActivity: freezeActiveActivity(run.activeActivity),
    activeEncounter,
  };
  Object.defineProperty(snapshot, 'activeEncounterNodeId', {
    enumerable: false,
    configurable: false,
    get: () => snapshot.activeEncounter?.nodeId ?? null,
  });
  return Object.freeze(snapshot) as MapRun;
}

export function freezeAccepted(accepted: MapLastAccepted): MapLastAccepted {
  return Object.freeze({...accepted,input:Object.freeze([...accepted.input]) as MapStepInput,receipt:Object.freeze({...accepted.receipt})});
}

export function inspectMapStep(run: MutableMapRun, runId: string, baseStep:number, input: MapStepInput): boolean {
  const decision = decideStep({runId:run.runId,currentStep:run.step,open:run.status === 'inProgress',lastAccepted:run.lastAccepted},
    {runId,baseStep,input},equalStepInput);
  if (decision.kind === 'deny') throw new MapRunError([decision.reason + ': current MapRun step ' + decision.currentStep],decision.reason);
  return decision.kind === 'replay';
}

export function recordMapStep(run:MutableMapRun, input:MapStepInput, receipt:MapLastAccepted['receipt'], operationId: string = globalThis.crypto.randomUUID()): Pick<MutableMapRun,'step'|'lastAccepted'> {
  if (!Number.isSafeInteger(run.step) || run.step >= Number.MAX_SAFE_INTEGER) throw new MapRunError(['StepExhausted'],'StepExhausted');
  const step = run.step + 1;
  return {step,lastAccepted:freezeAccepted({runId:run.runId,baseStep:run.step,afterStep:step,operationId,input,receipt})};
}

export function cloneSourceTarget(target: MapRunEncounterSourceTarget | null): MapRunEncounterSourceTarget | null {
  return target === null ? null : Object.freeze({ ...target });
}

function copySchedulerStartSnapshot(snapshot: MapRunEncounterSchedulerStartSnapshot): MapRunEncounterSchedulerStartSnapshot {
  const encounter = snapshot.encounter;
  return Object.freeze({
    runId: snapshot.runId,
    mapId: snapshot.mapId,
    party: Object.freeze(snapshot.party.map(row => Object.freeze({ ...row }))),
    partyAgility: Object.freeze(snapshot.partyAgility.map(row => Object.freeze({ ...row }))),
    partyHp: Object.freeze(snapshot.partyHp.map(row => Object.freeze({ ...row }))),
    playerCost: snapshot.playerCost,
    actorResources: Object.freeze(snapshot.actorResources.map(row => Object.freeze({ ...row }))),
    teamResources: Object.freeze(snapshot.teamResources.map(row => Object.freeze({ ...row }))),
    ...(snapshot.mapRunFacts === undefined ? {} : { mapRunFacts: copyMapRunFacts(snapshot.mapRunFacts) }),
    ...(snapshot.mapRunStatuses === undefined ? {} : { mapRunStatuses: copyMapRunStatusInstances(snapshot.mapRunStatuses) }),
    encounter: Object.freeze({
      nodeId: encounter.nodeId,
      ...(encounter.activityId === undefined ? {} : { activityId: encounter.activityId }),
      round: encounter.round,
      hands: Object.freeze(encounter.hands.map(row => Object.freeze({
        characterId: row.characterId, actionIds: Object.freeze([...row.actionIds]),
      }))),
      enemyHands: Object.freeze(encounter.enemyHands.map(row => Object.freeze({
        enemyId: row.enemyId, actionIds: Object.freeze([...row.actionIds]),
      }))),
      enemyActorResources: Object.freeze(encounter.enemyActorResources.map(row => Object.freeze({ ...row }))),
      enemyTeamResources: Object.freeze(encounter.enemyTeamResources.map(row => Object.freeze({ ...row }))),
      overrides: Object.freeze(encounter.overrides.map(row => Object.freeze({ ...row }))),
      targetSelections: Object.freeze(encounter.targetSelections.map(row => {
        if (row.targetCharacterId !== undefined) return Object.freeze({ characterId: row.characterId, targetCharacterId: row.targetCharacterId,
          ...(row.additionalTargetCharacterId === undefined ? {} : { additionalTargetCharacterId: row.additionalTargetCharacterId }),
          ...(row.additionalTargetEnemyId === undefined ? {} : { additionalTargetEnemyId: row.additionalTargetEnemyId }) });
        if (row.targetEnemyId !== undefined) return Object.freeze({ characterId: row.characterId, targetEnemyId: row.targetEnemyId,
          ...(row.additionalTargetCharacterId === undefined ? {} : { additionalTargetCharacterId: row.additionalTargetCharacterId }),
          ...(row.additionalTargetEnemyId === undefined ? {} : { additionalTargetEnemyId: row.additionalTargetEnemyId }) });
        return Object.freeze({ characterId: row.characterId, targetCard: parseMapRunCardRef(row.targetCard!)! });
      })),
      abilityDraft: encounter.abilityDraft === null ? null : Object.freeze({
        ...encounter.abilityDraft, target: cloneSourceTarget(encounter.abilityDraft.target)!,
        additionalTarget: cloneSourceTarget(encounter.abilityDraft.additionalTarget)!,
      }),
      itemDraft: encounter.itemDraft === null ? null : Object.freeze({
        ...encounter.itemDraft, target: cloneSourceTarget(encounter.itemDraft.target)!,
        additionalTarget: cloneSourceTarget(encounter.itemDraft.additionalTarget)!,
      }),
      enemies: Object.freeze(encounter.enemies.map(row => Object.freeze({ ...row }))),
      enemyAgility: Object.freeze(encounter.enemyAgility.map(row => Object.freeze({ ...row }))),
      draftVersion: encounter.draftVersion,
      drawCursorStart: encounter.drawCursorStart,
      randomState: Object.freeze({ ...encounter.randomState }),
      effectRandomState: copyMapEffectRandomState(encounter.effectRandomState),
      locals: copyMapEncounterLocalsState(encounter.locals),
      statuses: copyMapEncounterStatusInstances(encounter.statuses),
      ...(encounter.shields === undefined ? {} : { shields: copyShieldLedger(encounter.shields) }),
      ...(encounter.candidateSourceSnapshot === undefined ? {} : {
        candidateSourceSnapshot: copyCandidateSourceSnapshot(encounter.candidateSourceSnapshot),
      }),
    }),
  });
}

export function copyShieldLedger(value: MapEffectShieldLedger): MapEffectShieldLedger {
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, amount]) => [key, amount])));
}

export function restoreShieldLedger(
  value: unknown,
  partyIds: readonly string[],
  enemyIds: readonly string[],
): MapEffectShieldLedger | null {
  if (!isRecord(value)) return null;
  const validKeys = new Set([
    ...partyIds.map(id => `partyCharacter:${id}`),
    ...enemyIds.map(id => `enemy:${id}`),
  ]);
  const restored: Record<string, number> = {};
  for (const [key, amount] of Object.entries(value)) {
    if (!validKeys.has(key) || !Number.isSafeInteger(amount) || (amount as number) <= 0) return null;
    restored[key] = amount as number;
  }
  return copyShieldLedger(restored);
}

export function freezeShieldTraceEntry(entry: MapEffectShieldTraceEntry): MapEffectShieldTraceEntry {
  return Object.freeze({
    ...entry,
    ...(entry.source ? { source: freezeProgramSource(entry.source) } : {}),
    identity: Object.freeze({ ...entry.identity }),
  });
}

export function freezeTriggerTraceEntry(entry: MapEffectTriggerTraceEntry): MapEffectTriggerTraceEntry {
  if (entry.event === 'enemyDefeated') return Object.freeze({
    ...entry,
    target: Object.freeze({ kind: 'enemy' as const, id: entry.target.id }),
    rewardRecipient: Object.freeze({ kind: 'partyCharacter' as const, id: entry.rewardRecipient.id }),
  });
  return Object.freeze({ ...entry, target: Object.freeze({ ...entry.target }) });
}

export function freezeStatusExpiryTriggerTraceEntry(entry: MapEffectStatusExpiryTriggerTraceEntry): MapEffectStatusExpiryTriggerTraceEntry {
  return Object.freeze({
    ...entry,
    holder: Object.freeze({ ...entry.holder }),
    status: Object.freeze({ ...entry.status, holder: Object.freeze({ ...entry.status.holder }),
      source: freezeProgramSource(entry.status.source) }),
  });
}

export function freezeDamageRewardStatus(status: MapEncounterStatusInstance): MapEncounterStatusInstance {
  return Object.freeze({ ...status, holder: Object.freeze({ ...status.holder }), source: freezeProgramSource(status.source) });
}

export function schedulerStartSnapshotOf(slot: MapRunSlot): MapRunEncounterSchedulerStartSnapshot {
  const encounter = slot.run.activeEncounter;
  if (!encounter) throw new MapRunError(['there is no active Encounter to snapshot']);
  return copySchedulerStartSnapshot({
    runId: slot.run.runId,
    mapId: slot.run.mapId,
    party: slot.run.party,
    partyAgility: slot.run.partyAgility ?? slot.run.party.map(member => ({ characterId: member.characterId, agility: 0 })),
    partyHp: slot.run.partyHp,
    playerCost: slot.run.playerCost,
    actorResources: slot.run.actorResources,
    teamResources: slot.run.teamResources,
    ...(slot.run.mapRunFacts === undefined ? {} : { mapRunFacts: slot.run.mapRunFacts }),
    ...(slot.run.mapRunStatuses === undefined ? {} : { mapRunStatuses: slot.run.mapRunStatuses }),
    encounter: {
      nodeId: encounter.nodeId,
      ...(encounter.activityId === undefined ? {} : { activityId: encounter.activityId }),
      round: encounter.round,
      hands: encounter.hands,
      enemyHands: encounter.enemyHands,
      enemyActorResources: encounter.enemyActorResources,
      enemyTeamResources: encounter.enemyTeamResources,
      overrides: encounter.overrides,
      targetSelections: encounter.targetSelections,
      abilityDraft: encounter.abilityDraft ?? null,
      itemDraft: encounter.itemDraft ?? null,
      enemies: encounter.enemies,
      enemyAgility: encounter.enemyAgility ?? encounter.enemies.map(enemy => ({ enemyId: enemy.enemyId, agility: 0 })),
      draftVersion: encounter.draftVersion,
      drawCursorStart: encounter.drawCursorStart,
      randomState: encounter.randomState,
      effectRandomState: copyMapEffectRandomState(encounter.effectRandomState),
      locals: encounter.locals ?? { counters: {}, flags: {} },
      statuses: encounter.statuses ?? [],
      ...(gameplayMapUsesShieldAdd(slot.definition) ? { shields: encounter.shields ?? {} } : {}),
      ...(encounter.candidateSourceSnapshot === undefined ? {} : {
        candidateSourceSnapshot: encounter.candidateSourceSnapshot,
      }),
    },
  });
}

function freezeActiveActivity(activity: MapRunActiveActivity | null): MapRunActiveActivity | null {
  if (activity === null) return null;
  return Object.freeze({
    ...activity,
    lastPurchase: activity.lastPurchase === null ? null : Object.freeze({
      ...activity.lastPurchase,
      costs: Object.freeze(activity.lastPurchase.costs.map(row => Object.freeze({ ...row }))),
      effects: Object.freeze(activity.lastPurchase.effects.map(row => Object.freeze({ ...row }))),
      heal: activity.lastPurchase.heal === null ? null : Object.freeze({ ...activity.lastPurchase.heal }),
    }),
  });
}

export function freezeProgramSource(source: MapEffectProgramSourceIdentity): MapEffectProgramSourceIdentity {
  return Object.freeze({ ...source });
}

export function freezeProgramTraceEntry(entry: MapEffectTraceEntry): MapEffectTraceEntry {
  const source = entry.source ? freezeProgramSource(entry.source) : undefined;
  const identity = entry.identity ? Object.freeze({ ...entry.identity }) : undefined;
  const damageReduction = entry.op === 'damage' && entry.damageReduction ? Object.freeze({
    total: entry.damageReduction.total,
    sources: Object.freeze(entry.damageReduction.sources.map(row => Object.freeze({
      ...row,
      source: freezeProgramSource(row.source),
    }))),
  }) : undefined;
  const damageProtection = entry.op === 'damage' && entry.damageProtection ? Object.freeze({
    ...entry.damageProtection,
    statusBefore: Object.freeze({
      ...entry.damageProtection.statusBefore,
      holder: Object.freeze({ ...entry.damageProtection.statusBefore.holder }),
      source: freezeProgramSource(entry.damageProtection.statusBefore.source),
    }),
    statusAfter: entry.damageProtection.statusAfter === null ? null : Object.freeze({
      ...entry.damageProtection.statusAfter,
      holder: Object.freeze({ ...entry.damageProtection.statusAfter.holder }),
      source: freezeProgramSource(entry.damageProtection.statusAfter.source),
    }),
  }) : undefined;
  if (entry.op === 'targetSet') return Object.freeze({
    ...entry,
    ...(source ? { source } : {}),
    selector: entry.selector ? Object.freeze({ ...entry.selector }) : null,
    identities: Object.freeze(entry.identities.map(candidate => Object.freeze({ ...candidate }))),
  });
  if ('batch' in entry && entry.batch) return Object.freeze({
    ...entry, ...(source ? { source } : {}), ...(identity ? { identity } : {}),
    ...(damageReduction ? { damageReduction } : {}), ...(damageProtection ? { damageProtection } : {}),
    batch: Object.freeze({ ...entry.batch }),
  }) as MapEffectTraceEntry;
  if (entry.op === 'discountSCost') {
    return Object.freeze({
      ...entry,
      ...(source ? { source } : {}),
      targetCard: Object.freeze({ ...entry.targetCard, scope: Object.freeze({ ...entry.targetCard.scope }) }),
      receiver: entry.receiver ? Object.freeze({ ...entry.receiver }) : null,
    });
  }
  if (entry.op === 'when') return Object.freeze({
    ...entry,
    ...(source ? { source } : {}),
    reads: Object.freeze(entry.reads.map(read => Object.freeze({
      ...read,
      ...('identity' in read ? { identity: Object.freeze({ ...read.identity }) } : {}),
    }))),
  }) as MapEffectTraceEntry;
  return Object.freeze({ ...entry, ...(source ? { source } : {}), ...(identity ? { identity } : {}),
    ...(damageReduction ? { damageReduction } : {}), ...(damageProtection ? { damageProtection } : {}) }) as MapEffectTraceEntry;
}

export function freezeMapEffectStatusRemoveTrace(entry: MapEffectStatusRemoveTraceEntry): MapEffectStatusRemoveTraceEntry {
  return Object.freeze({
    ...entry,
    ...(entry.source ? { source: freezeProgramSource(entry.source) } : {}),
    ...(entry.identity ? { identity: Object.freeze({ ...entry.identity }) } : {}),
    removed: Object.freeze(entry.removed.map(row => Object.freeze({
      statusIndexBefore: row.statusIndexBefore,
      status: Object.freeze({
        ...row.status,
        holder: Object.freeze({ ...row.status.holder }),
        source: freezeProgramSource(row.status.source),
      }),
    }))),
  });
}

export function freezeMapEffectStatusConsumeTrace(entry: MapEffectStatusConsumeTraceEntry): MapEffectStatusConsumeTraceEntry {
  const freezeStatus = (status: MapEncounterStatusInstance): MapEncounterStatusInstance => Object.freeze({
    ...status,
    holder: Object.freeze({ ...status.holder }),
    source: freezeProgramSource(status.source),
  });
  return Object.freeze({
    ...entry,
    ...(entry.source ? { source: freezeProgramSource(entry.source) } : {}),
    ...(entry.identity ? { identity: Object.freeze({ ...entry.identity }) } : {}),
    changes: Object.freeze(entry.changes.map(change => Object.freeze({
      statusIndexBefore: change.statusIndexBefore,
      statusBefore: freezeStatus(change.statusBefore),
      consumedStacks: change.consumedStacks,
      statusAfter: change.statusAfter === null ? null : freezeStatus(change.statusAfter),
    }))),
  });
}

export function freezeMapEffectStatusCategoryRemoveTrace(entry: MapEffectStatusCategoryRemoveTraceEntry): MapEffectStatusCategoryRemoveTraceEntry {
  return Object.freeze({
    ...entry,
    ...(entry.source ? { source: freezeProgramSource(entry.source) } : {}),
    identity: Object.freeze({ ...entry.identity }),
    removed: Object.freeze(entry.removed.map(row => Object.freeze({
      statusIndexBefore: row.statusIndexBefore,
      status: Object.freeze({ ...row.status, holder: Object.freeze({ ...row.status.holder }), source: freezeProgramSource(row.status.source) }),
    }))),
  });
}

export function freezeEnemyActionSettlements(
  settlements: readonly MapRunEncounterEnemyActionSettlement[],
): readonly MapRunEncounterEnemyActionSettlement[] {
  return Object.freeze(settlements.map(settlement => Object.freeze({
    ...settlement,
    ...(settlement.targetCard ? { targetCard: parseMapRunCardRef(settlement.targetCard)! } : {}),
    resourceChanges: Object.freeze(settlement.resourceChanges.map(change => Object.freeze({ ...change }))),
    ...(settlement.hpChanges ? { hpChanges: Object.freeze(settlement.hpChanges.map(change => Object.freeze({ ...change }))) } : {}),
  })));
}
