import type { GameplayMapActionDef } from '../../../data-services/contracts/gameplay-map';
import { gameplayMapUsesShieldAdd } from '../../../data-services/validation/gameplay-map-effect-context';
import { mapCardActorKey } from './map-card-effects';
import type { MapRunEncounterProgramVisit, MapRunEncounterSettlementResourceChange, MapRunEncounterProgramScope } from '../../contracts/map/map-run';
import { parseMapRunCardRef } from './map-card-catalog';
import { copyMapEffectRandomState } from './gameplay-b-effect-rng';
import type { MapEffectShieldLedger, MapEffectShieldTraceEntry, MapEffectResourceBalanceSnapshot, MapRunStatusInstance, MapEncounterStatusInstance, MapEffectTraceEntry, MapEffectTriggerTraceEntry, MapEffectStatusDamageTriggerTraceEntry, MapEffectResourceLedgerEntry, MapEffectProgramSourceIdentity, MapEffectStatusRemoveTraceEntry, MapEffectStatusConsumeTraceEntry, MapEffectStatusCategoryRemoveTraceEntry, MapEffectActorIdentity, MapEffectStatusTickTraceEntry, MapEffectStatusExpiryTriggerTraceEntry } from '../../contracts/map/map-effects';
import { copyMapEncounterLocalsState } from './map-encounter-locals';
import { compareMapEncounterStatusStableOrder, copyMapRunStatusInstances, applyMapStatusRoundEnd, applyMapEncounterStatusRoundEnd, copyMapEncounterStatusInstances } from './map-encounter-statuses';
import { planMapEffectSource } from './map-effect-planner';
import { MapRunError, type MapRunSlot, type MapRunEncounterCommitPlan, type SettlementActor } from './map-run-model';
import { encounterRounds, encounterCompletionSatisfied } from './map-run-node';
import { copyShieldLedger, freezeProgramSource, freezeTriggerTraceEntry, freezeDamageRewardStatus, freezeShieldTraceEntry, freezeMapEffectStatusRemoveTrace, freezeMapEffectStatusConsumeTrace, freezeMapEffectStatusCategoryRemoveTrace, freezeProgramTraceEntry, freezeStatusExpiryTriggerTraceEntry } from './map-run-snapshot';
import { actorResourceKey } from './map-run-resources';
import { copyMapRunFacts, mapRunStatusIdentityKey, gameplayMapUsesMapRunStatus, isNonEmptyId, gameplayMapUsesStatusDamageReward, gameplayMapStatusReceiptVersion } from './map-run-facts';
import { normalizeMapRunActionEffects, settlementUnitTarget, settlementChangesFor } from './map-encounter-settlement';
import type { Ag1RoundPreparation } from './map-ag1-round-preparation';
import type { Ag1SourceOutcome } from './map-ag1-source-outcome';

/** Own all detached effects, RNG cursor, balance operations and linked receipt traces.
 * No schedule can write these maps or replace a trace; it uses the operations below.
 */
export function createAg1EffectLedger(slot: MapRunSlot, prepared: Ag1RoundPreparation) {
  const { encounter, encounterDef, schedulerStartSnapshot, hasBattle, hasProgramActions,
    preview, scope, cardPlan, actions, enemyDefinitions, partyCaps, enemyCaps } = prepared;
  let plannedEffectRandomState = copyMapEffectRandomState(encounter.effectRandomState);
  const partyHp = new Map(slot.run.partyHp.map(row => [row.characterId, row.currentHp]));
  const enemyHp = new Map(encounter.enemies.map(row => [row.enemyId, row.currentHp]));
  const shieldMap = gameplayMapUsesShieldAdd(slot.definition);
  let shields: MapEffectShieldLedger | undefined = shieldMap
    ? copyShieldLedger(encounter.shields ?? {})
    : undefined;
  const shieldStart = shields === undefined ? undefined : copyShieldLedger(shields);
  const shieldTrace: MapEffectShieldTraceEntry[] = [];
  const actorBalances = new Map(slot.run.actorResources.map(row => [actorResourceKey(row.characterId, row.resourceId), row.value]));
  const teamBalances = new Map(slot.run.teamResources.map(row => [row.resourceId, row.value]));
  const enemyActorBalances = new Map(encounter.enemyActorResources.map(row => [actorResourceKey(row.enemyId, row.resourceId), row.value]));
  const enemyTeamBalances = new Map(encounter.enemyTeamResources.map(row => [row.resourceId, row.value]));
  let plannedMapRunFacts = slot.run.mapRunFacts === undefined ? undefined : copyMapRunFacts(slot.run.mapRunFacts);
  const resourceBalancesForSource = (): MapEffectResourceBalanceSnapshot => {
    const actors: Record<string, Record<string, number>> = {};
    for (const member of slot.run.party) actors[`partyCharacter:${member.characterId}`] = {};
    for (const enemy of encounter.enemies) actors[`enemy:${enemy.enemyId}`] = {};
    const addActorBalances = (kind: 'partyCharacter' | 'enemy', balances: ReadonlyMap<string, number>) => {
      for (const [key, value] of balances) {
        let identity: unknown;
        try { identity = JSON.parse(key); }
        catch { throw new MapRunError(['the MapRun contains a malformed Actor resource balance key']); }
        if (!Array.isArray(identity) || identity.length !== 2
          || typeof identity[0] !== 'string' || typeof identity[1] !== 'string') {
          throw new MapRunError(['the MapRun contains a malformed Actor resource balance key']);
        }
        const accountKey = `${kind}:${identity[0]}`;
        const account = actors[accountKey] ?? (actors[accountKey] = {});
        account[identity[1]] = value;
      }
    };
    addActorBalances('partyCharacter', actorBalances);
    addActorBalances('enemy', enemyActorBalances);
    return {
      actors,
      teams: { party: Object.fromEntries(teamBalances), enemy: Object.fromEntries(enemyTeamBalances) },
    };
  };
  const preparedPartyTagSources = Object.freeze(preview.preparedActions.flatMap(row => {
    if (!row.preparedActionId) return [];
    const action = actions.get(row.preparedActionId);
    if (!action) throw new MapRunError([`Prepared Action "${row.preparedActionId}" is no longer defined`]);
    return [Object.freeze({ characterId: row.characterId, actionId: action.id,
      origin: row.overrideKind === 'playerCommand' ? 'playerCommand' as const : 'hand' as const,
      tags: Object.freeze([...(action.tags ?? [])]) })];
  }));
  let locals = copyMapEncounterLocalsState(encounter.locals ?? { counters: {}, flags: {} }, encounterDef.locals);
  let plannedMapRunStatuses: readonly MapRunStatusInstance[] = slot.run.mapRunStatuses ?? [];
  let statuses: readonly MapEncounterStatusInstance[] = [...(encounter.statuses ?? []), ...plannedMapRunStatuses];
  const sortStatusProjection = (rows: readonly MapEncounterStatusInstance[]): MapEncounterStatusInstance[] => {
    const partyOrder = new Map(slot.run.party.map((member, index) => [member.characterId, index]));
    const enemyOffset = partyOrder.size;
    const enemyOrder = new Map(enemyDefinitions.map((enemy, index) => [enemy.id, enemyOffset + index]));
    const holderOrder = (status: MapEncounterStatusInstance) => status.holder.kind === 'partyCharacter'
      ? partyOrder.get(status.holder.id) ?? Number.MAX_SAFE_INTEGER
      : enemyOrder.get(status.holder.id) ?? Number.MAX_SAFE_INTEGER;
    return [...rows].sort((left, right) => holderOrder(left) - holderOrder(right)
      || compareMapEncounterStatusStableOrder(left, right));
  };
  statuses = sortStatusProjection(statuses);
  const programVisits: MapRunEncounterProgramVisit[] = [];
  const effectTrace: MapEffectTraceEntry[] = [];
  const triggerTrace: MapEffectTriggerTraceEntry[] = [];
  const statusDamageTriggerTrace: MapEffectStatusDamageTriggerTraceEntry[] = [];
  const triggerTraceByLedgerEntry = new WeakMap<MapEffectResourceLedgerEntry, { readonly trace: MapEffectTriggerTraceEntry; readonly source: MapEffectProgramSourceIdentity }>();
  const statusDamageTraceByLedgerEntry = new WeakMap<MapEffectResourceLedgerEntry, { readonly index: number; readonly trace: MapEffectStatusDamageTriggerTraceEntry; readonly source: MapEffectProgramSourceIdentity }>();
  const triggerTraceBySettlementChange = new WeakMap<MapRunEncounterSettlementResourceChange, { readonly trace: MapEffectTriggerTraceEntry; readonly source: MapEffectProgramSourceIdentity }>();
  const statusDamageTraceBySettlementChange = new WeakMap<MapRunEncounterSettlementResourceChange, { readonly index: number; readonly trace: MapEffectStatusDamageTriggerTraceEntry; readonly source: MapEffectProgramSourceIdentity }>();
  let nextTriggerQueueIndex = 1;
  const statusRemoveTrace: MapEffectStatusRemoveTraceEntry[] = [];
  const statusConsumeTrace: MapEffectStatusConsumeTraceEntry[] = [];
  const statusCategoryRemoveTrace: MapEffectStatusCategoryRemoveTraceEntry[] = [];
  const programScope: MapRunEncounterProgramScope = Object.freeze({ ...scope });
  const resourceEntries = new WeakMap<MapRunEncounterSettlementResourceChange, MapEffectResourceLedgerEntry>();
  const visitsForSource = (sourceIdentity: MapEffectProgramSourceIdentity, actionId: string, path: string, kind: 'prepare' | 'statement' | 'condition') => {
    if (programVisits.length >= 4096) throw new MapRunError(['the Encounter program visit budget exceeds 4096']);
    const sourceKey = sourceIdentity.kind === 'partyCharacter' || sourceIdentity.kind === 'enemy'
      ? mapCardActorKey(sourceIdentity.kind, sourceIdentity.id)
      : sourceIdentity.kind === 'ability' ? JSON.stringify(['ability', sourceIdentity.actionId])
        : JSON.stringify(['item', sourceIdentity.itemId, sourceIdentity.actionId]);
    programVisits.push(Object.freeze({ sourceKey, source: freezeProgramSource(sourceIdentity), actionId, path, kind, mode: 'program' }));
    return sourceKey;
  };
  const hpObject = () => Object.fromEntries([
    ...[...partyHp].map(([id, current]) => [`partyCharacter:${id}`, { current, cap: partyCaps.get(id)! }] as const),
    ...[...enemyHp].map(([id, current]) => [`enemy:${id}`, { current, cap: enemyCaps.get(id)! }] as const),
  ]);
  const planSource = (action: GameplayMapActionDef, sourceIdentity: MapEffectProgramSourceIdentity,
    primary: MapEffectActorIdentity | null, additionalTarget: MapEffectActorIdentity | null, side: 'party' | 'enemy',
    parentExecutionIndex: number,
    pendingCardEffectModifier?: { readonly sourceKey: string; readonly actionId: string; readonly delta: number }) => {
    const sourceKey = sourceIdentity.kind === 'partyCharacter' || sourceIdentity.kind === 'enemy'
      ? mapCardActorKey(sourceIdentity.kind, sourceIdentity.id)
      : sourceIdentity.kind === 'ability' ? JSON.stringify(['ability', sourceIdentity.actionId])
        : JSON.stringify(['item', sourceIdentity.itemId, sourceIdentity.actionId]);
    const normalized = normalizeMapRunActionEffects(action);
    let result: ReturnType<typeof planMapEffectSource>;
    const priorMapRunStatuses = plannedMapRunStatuses;
    try {
      result = planMapEffectSource({ input: { sourceKey, actionId: action.id,
        source: sourceIdentity.kind === 'partyCharacter' || sourceIdentity.kind === 'enemy' ? sourceIdentity : null,
        primary, additionalTarget, sourceTeam: { kind: 'team', side }, preparedPartyTagSources, sourceIdentity,
        statusDefinitions: slot.definition.statuses ?? [], statuses, hp: hpObject(), locals,
        ...(plannedMapRunFacts === undefined || slot.definition.mapRunFacts === undefined ? {} : {
          mapRunFacts: { declarations: slot.definition.mapRunFacts, state: copyMapRunFacts(plannedMapRunFacts) },
        }),
        resourceBalances: resourceBalancesForSource(), effectRandomState: copyMapEffectRandomState(plannedEffectRandomState),
        ...(shields === undefined ? {} : { shields }),
        round: encounter.round,
        targetOrder: { party: slot.run.party.map(row => row.characterId), enemy: enemyDefinitions.map(row => row.id) } },
        effects: normalized, ...(pendingCardEffectModifier ? { pendingCardEffectModifier } : {}),
        parentExecutionIndex,
        triggerQueueStart: nextTriggerQueueIndex,
        triggerActivationBudget: 32 - triggerTrace.length - statusDamageTriggerTrace.length,
        visit: entry => { visitsForSource(sourceIdentity, action.id, entry.path, entry.kind); } });
    } catch (error) { throw new MapRunError([error instanceof Error ? error.message : String(error)]); }
    const usedLedgerRows = new Set<number>();
    for (const [index, entry] of result.triggerTrace.entries()) {
      const recipient = entry.event === 'enemyDefeated' ? entry.rewardRecipient : entry.target;
      const ledgerIndex = result.resourceLedger.findIndex((candidate, candidateIndex) => !usedLedgerRows.has(candidateIndex)
        && candidate.path === entry.path && candidate.resourceId === entry.resourceId && candidate.delta === entry.delta
        && candidate.identity.kind === recipient.kind && candidate.identity.id === recipient.id
        && candidate.account === (entry.event === 'enemyDefeated' ? 'sourceActor' : 'primaryActor'));
      const ledgerEntry = ledgerIndex < 0 ? undefined : result.resourceLedger[ledgerIndex];
      if (!ledgerEntry || ledgerEntry.path !== entry.path || ledgerEntry.resourceId !== entry.resourceId
        || ledgerEntry.delta !== entry.delta || ledgerEntry.identity.kind !== recipient.kind
        || ledgerEntry.identity.id !== recipient.id || ledgerEntry.account !== (entry.event === 'enemyDefeated' ? 'sourceActor' : 'primaryActor')) {
        throw new MapRunError(['Trigger trace does not match its parent source resource ledger']);
      }
      triggerTrace.push(freezeTriggerTraceEntry(entry));
      triggerTraceByLedgerEntry.set(ledgerEntry, { trace: entry, source: sourceIdentity });
      usedLedgerRows.add(ledgerIndex);
    }
    for (const entry of result.statusDamageTriggerTrace) {
      const ledgerIndex = result.resourceLedger.findIndex((candidate, candidateIndex) => !usedLedgerRows.has(candidateIndex)
        && candidate.path === `status:${entry.status.statusId}.onDamageTaken`
        && candidate.resourceId === entry.resourceId && candidate.delta === entry.delta
        && candidate.identity.kind === entry.holder.kind && candidate.identity.id === entry.holder.id
        && candidate.account === 'primaryActor');
      const ledgerEntry = ledgerIndex < 0 ? undefined : result.resourceLedger[ledgerIndex];
      if (!ledgerEntry) throw new MapRunError(['Status damage reward is missing its parent source resource intent']);
      const trace = Object.freeze({ ...entry, status: freezeDamageRewardStatus(entry.status), holder: Object.freeze({ ...entry.holder }) });
      const traceIndex = statusDamageTriggerTrace.length;
      statusDamageTriggerTrace.push(trace);
      statusDamageTraceByLedgerEntry.set(ledgerEntry, { index: traceIndex, trace, source: sourceIdentity });
      usedLedgerRows.add(ledgerIndex);
    }
    nextTriggerQueueIndex += result.triggerTrace.length + result.statusDamageTriggerTrace.length;
    for (const [key, state] of Object.entries(result.hp)) {
      const separator = key.indexOf(':');
      const kind = key.slice(0, separator); const id = key.slice(separator + 1);
      if (kind === 'partyCharacter') partyHp.set(id, state.current); else if (kind === 'enemy') enemyHp.set(id, state.current);
    }
    locals = copyMapEncounterLocalsState(result.locals, encounterDef.locals);
    const partitionedStatuses = result.plannedStatuses.map(status => {
      const statusDefinition = slot.definition.statuses?.find(candidate => candidate.id === status.statusId);
      if (statusDefinition?.lifetime !== 'mapRun') return status;
      const prior = priorMapRunStatuses.find(candidate => mapRunStatusIdentityKey(candidate) === mapRunStatusIdentityKey(status));
      if (prior) return {
        ...status,
        originNodeId: prior.originNodeId,
        ...(prior.originActivityId === undefined ? {} : { originActivityId: prior.originActivityId }),
        appliedCommitVersion: prior.appliedCommitVersion,
        lastTriggeredCommitVersion: prior.lastTriggeredCommitVersion,
      } satisfies MapRunStatusInstance;
      if (status.source.kind !== 'partyCharacter') throw new MapRunError(['MapRun Status requires a Party Character Action source']);
      return {
        ...status,
        originNodeId: encounter.nodeId,
        ...(encounter.activityId === undefined ? {} : { originActivityId: encounter.activityId }),
        appliedCommitVersion: slot.run.commitVersion,
        lastTriggeredCommitVersion: null,
      } satisfies MapRunStatusInstance;
    });
    statuses = sortStatusProjection(partitionedStatuses);
    plannedMapRunStatuses = copyMapRunStatusInstances(statuses.filter(status =>
      slot.definition.statuses?.find(candidate => candidate.id === status.statusId)?.lifetime === 'mapRun') as MapRunStatusInstance[]);
    if (shields !== undefined) {
      if (result.plannedShields === undefined || result.shieldTrace === undefined) {
        throw new MapRunError(['Shield Map source plan omitted Shield evidence']);
      }
      shields = copyShieldLedger(result.plannedShields);
      for (const entry of result.shieldTrace) {
        shieldTrace.push(freezeShieldTraceEntry({ ...entry, source: sourceIdentity, mode: 'program' }));
      }
    }
    for (const entry of result.statusRemoveTrace) {
      statusRemoveTrace.push(freezeMapEffectStatusRemoveTrace({ ...entry, source: sourceIdentity, mode: 'program' }));
    }
    for (const entry of result.statusConsumeTrace) {
      statusConsumeTrace.push(freezeMapEffectStatusConsumeTrace({ ...entry, source: sourceIdentity, mode: 'program' }));
    }
    for (const entry of result.statusCategoryRemoveTrace) {
      statusCategoryRemoveTrace.push(freezeMapEffectStatusCategoryRemoveTrace({ ...entry, source: sourceIdentity, mode: 'program' }));
    }
    if (result.plannedMapRunFacts !== undefined) plannedMapRunFacts = copyMapRunFacts(result.plannedMapRunFacts);
    if (result.effectRandomState !== undefined) plannedEffectRandomState = copyMapEffectRandomState(result.effectRandomState);
    for (const trace of result.trace) if (trace.op !== 'resourceChange') effectTrace.push(freezeProgramTraceEntry({ ...trace, source: sourceIdentity, mode: 'program' }));
    for (const entry of result.triggerTrace) effectTrace.push(freezeProgramTraceEntry({ sourceKey: entry.sourceKey,
      source: sourceIdentity, actionId: entry.actionId, path: entry.path, op: 'resourceChange', mode: 'program',
      identity: entry.event === 'enemyDefeated' ? entry.rewardRecipient : entry.target,
      resourceId: entry.resourceId, delta: entry.delta }));
    return result;
  };
  const balancesFor = (change: MapRunEncounterSettlementResourceChange) => change.scope === 'actor'
    ? change.enemyId === undefined ? actorBalances : enemyActorBalances
    : change.teamSide === 'enemy' ? enemyTeamBalances : teamBalances;
  const balanceKeyFor = (change: MapRunEncounterSettlementResourceChange) => change.scope === 'actor'
    ? actorResourceKey(change.characterId ?? change.enemyId ?? '', change.resourceId) : change.resourceId;
  const applyChanges = (changes: readonly MapRunEncounterSettlementResourceChange[], actionId: string,
    kind: 'cost' | 'effect') => {
    for (const change of changes) {
      if (change.kind !== kind) continue;
      const balances = balancesFor(change); const key = balanceKeyFor(change); const before = balances.get(key);
      if (before === undefined) throw new MapRunError([`Action costs reference a resource without a MapRun balance: "${change.resourceId}"`]);
      const after = before + change.delta;
      if (!Number.isSafeInteger(after) || after < 0) throw new MapRunError([`Action "${actionId}" would leave an invalid balance for "${change.resourceId}"`]);
      balances.set(key, after);
      const entry = resourceEntries.get(change);
      if (kind === 'effect' && entry) {
        const visit = [...programVisits].reverse().find(row => row.actionId === actionId && row.path === entry.path);
        const trigger = triggerTraceBySettlementChange.get(change);
        const statusDamage = statusDamageTraceBySettlementChange.get(change);
        if (!visit && !trigger && !statusDamage) throw new MapRunError(['Program resource has no matching source visit']);
        if (statusDamage) statusDamageTriggerTrace[statusDamage.index] = Object.freeze({ ...statusDamage.trace,
          balanceBefore: before, balanceAfter: after });
        effectTrace.push(freezeProgramTraceEntry({ sourceKey: trigger?.trace.sourceKey ?? statusDamage?.trace.sourceKey ?? visit!.sourceKey,
          source: trigger?.source ?? statusDamage?.source ?? visit!.source, actionId,
          path: entry.path, op: 'resourceSettlement', mode: 'program', identity: entry.identity, account: entry.account,
          resourceId: entry.resourceId, intentDelta: entry.intentDelta, before, after, delta: after - before }));
      }
    }
  };
  const sourceCanPay = (changes: readonly MapRunEncounterSettlementResourceChange[]) => {
    const required = new Map<string, { readonly change: MapRunEncounterSettlementResourceChange; amount: bigint }>();
    for (const change of changes) if (change.kind === 'cost') {
      const key = JSON.stringify([change.scope, change.characterId ?? change.enemyId ?? null, change.teamSide ?? 'party', change.resourceId]);
      const previous = required.get(key);
      required.set(key, { change, amount: (previous?.amount ?? 0n) + BigInt(-change.delta) });
    }
    for (const { change, amount } of required.values()) {
      const balance = balancesFor(change).get(balanceKeyFor(change));
      if (balance === undefined) throw new MapRunError([`Action costs reference a resource without a MapRun balance: "${change.resourceId}"`]);
      if (amount > BigInt(balance)) return false;
    }
    return true;
  };
  const recordPrepareMetadata = () => {
    // Prepare discounts are fixed before the queue and do not change with later HP or execution order.
    for (const metadata of cardPlan.prepareMetadata) {
      const targetCard = cardPlan.targets.get(metadata.sourceKey);
      if (!targetCard) throw new MapRunError([`Action "${metadata.actionId}" has no resolved prepare CardRef`]);
      const source = metadata.source;
      const sourceKey = visitsForSource(source, metadata.actionId, metadata.effectPath, 'prepare');
      effectTrace.push(freezeProgramTraceEntry({ sourceKey, source, actionId: metadata.actionId, path: metadata.effectPath,
        op: 'discountSCost', mode: 'program', amount: metadata.leaf.amount, targetCard, receiver: null }));
    }
  };
  const settleEffects = (action: GameplayMapActionDef, actor: SettlementActor,
    unit: ReturnType<typeof settlementUnitTarget>, reduction: bigint, effectPlan: ReturnType<typeof planMapEffectSource> | undefined) => {
    const fullChanges = settlementChangesFor(action, actor, unit, reduction,
      effectPlan ? { programPlan: effectPlan, onProgramResourceChange: (change, entry) => {
        resourceEntries.set(change, entry);
        const trigger = triggerTraceByLedgerEntry.get(entry);
        if (trigger) triggerTraceBySettlementChange.set(change, trigger);
        const statusDamage = statusDamageTraceByLedgerEntry.get(entry);
        if (statusDamage) statusDamageTraceBySettlementChange.set(change, statusDamage);
      } } : {});
    const effects = fullChanges.filter(change => change.kind === 'effect');
    applyChanges(effects, action.id, 'effect');
    return effects;
  };
  const isDefeated = () => slot.run.party.every(member => (partyHp.get(member.characterId) ?? 0) <= 0);
  const allEnemiesDefeated = () => hasBattle && enemyDefinitions.every(enemy => (enemyHp.get(enemy.id) ?? 0) <= 0);

  const finishRound = (outcome: Ag1SourceOutcome): MapRunEncounterCommitPlan => {
    let { terminal, schedulerTerminal } = outcome;
    const { partySettlements, enemySettlements, abilitySettlement, itemSettlement,
      playerCostRequired, sequence, modifierReceipts } = outcome;
    let statusTrace: readonly MapEffectStatusTickTraceEntry[] = [];
    const statusExpiryTriggerTrace: MapEffectStatusExpiryTriggerTraceEntry[] = [];
    const terminalBeforeStatusTick = terminal !== 'none';
    if (terminal === 'none' && (slot.definition.statuses?.length ?? 0) > 0) {
      const tick = gameplayMapUsesMapRunStatus(slot.definition)
        ? applyMapStatusRoundEnd({
          round: encounter.round,
          commitVersion: slot.run.commitVersion,
          definitions: slot.definition.statuses ?? [],
          statuses: statuses.filter(status => slot.definition.statuses?.find(definition => definition.id === status.statusId)?.lifetime !== 'mapRun'),
          mapRunStatuses: plannedMapRunStatuses,
          partyOrder: slot.run.party.map(row => row.characterId),
          enemyOrder: enemyDefinitions.map(row => row.id),
          hp: hpObject(),
        })
        : (() => {
          const localTick = applyMapEncounterStatusRoundEnd({ round: encounter.round, definitions: slot.definition.statuses ?? [], statuses,
            partyOrder: slot.run.party.map(row => row.characterId), enemyOrder: enemyDefinitions.map(row => row.id), hp: hpObject() });
          return { hp: localTick.hp, encounterStatuses: localTick.statuses, mapRunStatuses: [], trace: localTick.trace };
        })();
      statuses = sortStatusProjection([...tick.encounterStatuses, ...tick.mapRunStatuses]);
      plannedMapRunStatuses = gameplayMapUsesMapRunStatus(slot.definition)
        ? copyMapRunStatusInstances(tick.mapRunStatuses)
        : plannedMapRunStatuses;
      statusTrace = tick.trace;
      for (const [key, state] of Object.entries(tick.hp)) {
        const separator = key.indexOf(':'); const kind = key.slice(0, separator); const id = key.slice(separator + 1);
        if (kind === 'partyCharacter') partyHp.set(id, state.current); else if (kind === 'enemy') enemyHp.set(id, state.current);
      }
      const naturalExpirations = tick.trace.flatMap((entry, statusTraceIndex) => {
        if (!entry.removed || entry.remainingRoundsBefore !== 1 || entry.remainingRoundsAfter !== 0) return [];
        const definition = slot.definition.statuses?.find(candidate => candidate.id === entry.statusId);
        return definition?.onExpire ? [{ entry, statusTraceIndex, effect: definition.onExpire }] : [];
      });
      if (triggerTrace.length + statusDamageTriggerTrace.length + naturalExpirations.length > 32) {
        throw new MapRunError(['the Commit Trigger activation budget exceeds 32 after Status expiry']);
      }
      for (const { entry, statusTraceIndex, effect } of naturalExpirations) {
        if (!Number.isSafeInteger(effect.delta) || effect.delta <= 0 || !isNonEmptyId(effect.resourceId)) {
          throw new MapRunError([`Status "${entry.statusId}" has an invalid onExpire resource effect`]);
        }
        const balances = entry.holder.kind === 'partyCharacter' ? actorBalances : enemyActorBalances;
        const key = actorResourceKey(entry.holder.id, effect.resourceId);
        const balanceBefore = balances.get(key);
        if (balanceBefore === undefined) {
          throw new MapRunError([`Status "${entry.statusId}" onExpire references a resource without a holder balance: "${effect.resourceId}"`]);
        }
        const balanceAfter = balanceBefore + effect.delta;
        if (!Number.isSafeInteger(balanceAfter) || balanceAfter < 0) {
          throw new MapRunError([`Status "${entry.statusId}" onExpire would leave an invalid holder balance for "${effect.resourceId}"`]);
        }
        balances.set(key, balanceAfter);
        statusExpiryTriggerTrace.push(freezeStatusExpiryTriggerTraceEntry({
          queueIndex: triggerTrace.length + statusDamageTriggerTrace.length + statusExpiryTriggerTrace.length + 1,
          event: 'statusExpired', statusTraceIndex, round: encounter.round,
          status: { ...entry.statusBefore, holder: { ...entry.statusBefore.holder }, source: { ...entry.statusBefore.source } },
          holder: { ...entry.holder }, resourceId: effect.resourceId, delta: effect.delta,
          balanceBefore, balanceAfter,
        }));
      }
      if (isDefeated()) terminal = 'failure'; else if (allEnemiesDefeated()) terminal = 'victory';
      if (terminal !== 'none') schedulerTerminal = { outcome: terminal, checkpoint: 'afterStatusRoundEnd' };
    }
    if (terminal === 'none' && !hasBattle && encounterRounds(encounterDef) !== undefined
      && encounter.round >= encounterRounds(encounterDef)!) {
      terminal = 'victory'; schedulerTerminal = { outcome: terminal, checkpoint: 'afterNonBattleCompletion' };
    }
    if (terminal === 'none' && !hasBattle && encounterDef.completion?.kind === 'condition'
      && encounterCompletionSatisfied(encounterDef.completion.condition, locals)) {
      terminal = 'victory'; schedulerTerminal = { outcome: terminal, checkpoint: 'afterNonBattleCompletion' };
    }
    if (terminalBeforeStatusTick) statuses = gameplayMapUsesMapRunStatus(slot.definition)
      ? statuses.filter(status => slot.definition.statuses?.find(definition => definition.id === status.statusId)?.lifetime === 'mapRun')
      : [];
    const encounterNode = slot.definition.nodes.find(node => node.id === encounter.nodeId);
    const activityRows = encounterNode?.activities ?? [];
    const finalExitEncounter = terminal === 'victory' && slot.definition.exitNodeIds.includes(encounter.nodeId)
      && (encounter.activityId === undefined || activityRows.findIndex(activity => activity.id === encounter.activityId) === activityRows.length - 1);
    if (terminal === 'failure' || finalExitEncounter) {
      statuses = statuses.filter(status => slot.definition.statuses?.find(definition => definition.id === status.statusId)?.lifetime !== 'mapRun');
      plannedMapRunStatuses = [];
    }
    const executionSequence = Object.freeze(sequence);
    return {
      settlements: Object.freeze(slot.run.party.map(row => partySettlements.get(row.characterId)!)),
      enemyActions: Object.freeze(enemyDefinitions.map(row => enemySettlements.get(row.id)!)),
      ability: abilitySettlement, item: itemSettlement, playerCostRequired, actorBalancesAfter: actorBalances, teamBalancesAfter: teamBalances,
      enemyActorBalancesAfter: enemyActorBalances, enemyTeamBalancesAfter: enemyTeamBalances,
      partyHpAfter: partyHp, enemyHpAfter: enemyHp, terminal,
      schedulerFormatVersion: gameplayMapUsesMapRunStatus(slot.definition) ? 7 : shieldMap ? 6 : 5,
      schedulerStartSnapshot, schedulerTerminal: Object.freeze({ ...schedulerTerminal }), executionSequence,
      ...(shieldMap ? { shieldReceiptVersion: 1 as const, shieldStart: shieldStart!, plannedShields: copyShieldLedger(shields!),
        shieldTrace: Object.freeze([...shieldTrace]) } : {}),
      ...(gameplayMapUsesStatusDamageReward(slot.definition) ? {
        triggerReceiptVersion: 4 as const,
        triggerTrace: Object.freeze([...triggerTrace]),
        statusExpiryTriggerTrace: Object.freeze([...statusExpiryTriggerTrace]),
        statusDamageTriggerTrace: Object.freeze([...statusDamageTriggerTrace]),
      } : triggerTrace.some(entry => entry.event === 'enemyDefeated') ? {
        triggerReceiptVersion: 3 as const,
        triggerTrace: Object.freeze([...triggerTrace]),
        statusExpiryTriggerTrace: Object.freeze([...statusExpiryTriggerTrace]),
      } : statusExpiryTriggerTrace.length > 0 ? {
        triggerReceiptVersion: 2 as const,
        triggerTrace: Object.freeze([...triggerTrace]),
        statusExpiryTriggerTrace: Object.freeze([...statusExpiryTriggerTrace]),
      } : triggerTrace.length > 0 ? { triggerReceiptVersion: 1 as const, triggerTrace: Object.freeze([...triggerTrace]) } : {}),
      ...(plannedMapRunFacts === undefined ? {} : { plannedMapRunFacts: copyMapRunFacts(plannedMapRunFacts) }),
      plannedEffectRandomState: copyMapEffectRandomState(plannedEffectRandomState),
      executionContractId: 'AG-1',
      ...((slot.definition.statuses?.length ?? 0) === 0 ? {} : { statusReceiptVersion: gameplayMapStatusReceiptVersion(slot.definition),
        plannedStatuses: copyMapEncounterStatusInstances(statuses.filter(status =>
          slot.definition.statuses?.find(definition => definition.id === status.statusId)?.lifetime !== 'mapRun')),
        ...(gameplayMapUsesMapRunStatus(slot.definition) ? { plannedMapRunStatuses: copyMapRunStatusInstances(plannedMapRunStatuses) } : {}),
        statusTrace: Object.freeze([...statusTrace]),
        ...(gameplayMapStatusReceiptVersion(slot.definition) >= 2
          ? { statusRemoveTrace: Object.freeze([...statusRemoveTrace]) } : {}),
        ...(gameplayMapStatusReceiptVersion(slot.definition) >= 3
          ? { statusConsumeTrace: Object.freeze([...statusConsumeTrace]) } : {}),
        ...(gameplayMapStatusReceiptVersion(slot.definition) >= 4
          ? { statusCategoryRemoveTrace: Object.freeze([...statusCategoryRemoveTrace]) } : {}) }),
      ...(modifierReceipts.length ? { cardEffectModifierReceipts: Object.freeze(modifierReceipts.map(row => Object.freeze({
        ...row, sourceCardRef: parseMapRunCardRef(row.sourceCardRef)!, targetCardRef: parseMapRunCardRef(row.targetCardRef)!,
        hits: Object.freeze(row.hits.map(hit => Object.freeze({ ...hit, identity: Object.freeze({ ...hit.identity }) }))),
      }))) } : {}),
      ...(!hasProgramActions ? {} : { programReceiptVersion: modifierReceipts.length ? 2 as const : 1 as const, effectScope: programScope,
        programVisits: Object.freeze([...programVisits]), plannedLocals: copyMapEncounterLocalsState(locals, encounterDef.locals),
        effectTrace: Object.freeze(effectTrace.map(freezeProgramTraceEntry)) }),
    };
  };
  return { partyHp: partyHp as ReadonlyMap<string, number>, enemyHp: enemyHp as ReadonlyMap<string, number>,
    sourceCanPay, applyChanges, planSource, recordPrepareMetadata, settleEffects, isDefeated, allEnemiesDefeated, finishRound } as const;
}
export type Ag1EffectLedger = ReturnType<typeof createAg1EffectLedger>;
