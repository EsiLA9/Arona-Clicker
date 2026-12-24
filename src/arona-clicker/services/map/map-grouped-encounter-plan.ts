import { validateGameplayMapEffectContext } from '../../../data-services/validation/gameplay-map-effect-context';
import { type GameplayBActionPreview, resolveGameplayBActionPreview } from './gameplay-b-action-preview-resolver';
import { type MapCardActionChoice, resolveMapCardEffects } from './map-card-effects';

import { copyMapEncounterLocalsState } from './map-encounter-locals';

import { MapRunError, type MapRunSlot, type MapRunEncounterCommitPlan } from './map-run-model';
import { getMapDefinitionAtNode, resolveNodeEncounter, encounterHasProgramActions, encounterRounds } from './map-run-node';
import { freezeProgramTraceEntry } from './map-run-snapshot';

import { createGroupedTrace } from './map-grouped-encounter-trace';
import { createGroupedResourceLedger } from './map-grouped-encounter-ledger';
import { createGroupedProgramProjection } from './map-grouped-encounter-program';
import { planGroupedParty, planGroupedActorless, applyActorlessHp, planGroupedEnemies } from './map-grouped-encounter-actions';

/** Authored grouped phases: combine Player-side plans before admitting Enemy-side replies. */
export function resolveGroupedEncounterCommitPlan(slot: MapRunSlot): MapRunEncounterCommitPlan {
  const encounter = slot.run.activeEncounter;
  if (!encounter) throw new MapRunError(['there is no active Encounter to commit']);
  const nodeDefinition = getMapDefinitionAtNode(slot.definition, encounter.nodeId);
  const node = slot.definition.nodes.find(candidate => candidate.id === encounter.nodeId);
  const encounterDef = resolveNodeEncounter(node, encounter.activityId);
  if (!encounterDef) throw new MapRunError([`Encounter "${encounter.nodeId}" is not declared by the current Map`]);
  const transitionDiagnostics: string[] = [];
  const hasConditionCompletion = encounterDef.completion?.kind === 'condition';
  if (hasConditionCompletion && (encounterDef.enemies?.length ?? 0) > 0) {
    transitionDiagnostics.push('E1 condition completion is not available in Battle Encounters');
  }
  const hasProgramActions = encounterHasProgramActions(slot);
  if (transitionDiagnostics.length > 0) throw new MapRunError(transitionDiagnostics);
  if (hasProgramActions || hasConditionCompletion) {
    const contextIssues = validateGameplayMapEffectContext(slot.definition);
    if (contextIssues.length > 0) throw new MapRunError(contextIssues.map(issue => `${issue.path}: ${issue.message}`));
  }

  let preview: GameplayBActionPreview;
  try {
    preview = resolveGameplayBActionPreview({
      runId: slot.run.runId,
      definition: nodeDefinition,
      encounter,
      party: slot.run.party,
      partyHp: slot.run.partyHp,
      playerCost: slot.run.playerCost,
      actorResources: slot.run.actorResources,
      teamResources: slot.run.teamResources,
    });
  } catch (error) {
    throw new MapRunError([error instanceof Error ? error.message : String(error)]);
  }
  if (encounter.round >= Number.MAX_SAFE_INTEGER) {
    throw new MapRunError(['the Encounter round is exhausted']);
  }
  for (const prepared of preview.preparedActions) {
    if (prepared.targetSelectionRequired) throw new MapRunError([`Character "${prepared.characterId}" still requires a target selection`]);
    if (prepared.additionalTargetSelectionRequired) throw new MapRunError([`Character "${prepared.characterId}" still requires an additional target selection`]);
  }
  const partyCardChoices: MapCardActionChoice[] = preview.preparedActions.map(row => ({ characterId: row.characterId,
    actionId: row.skipReason === 'noLegalTarget' ? null : row.preparedActionId,
    overrideKind: row.overrideKind, targetCard: row.targetCard }));
  const activeCardChoices: MapCardActionChoice[] = [
    ...partyCardChoices,
    ...preview.preparedEnemyActions.map(row => ({
      enemyId: row.enemyId,
      actionId: row.skipReason === 'noLegalTarget' ? null : row.naturalActionId,
      overrideKind: null,
      targetCard: row.targetCard,
    })),
  ];
  let cardPlan: ReturnType<typeof resolveMapCardEffects>;
  try {
    cardPlan = resolveMapCardEffects(slot.definition, { runId: slot.run.runId, mapId: slot.run.mapId,
      nodeId: encounter.nodeId, activityId: encounter.activityId ?? null, round: encounter.round },
    partyCardChoices, activeCardChoices, encounter.candidateSourceSnapshot);
  } catch (error) { throw new MapRunError([error instanceof Error ? error.message : String(error)]); }

  const trace = createGroupedTrace(slot, encounter, activeCardChoices, cardPlan);
  const ledger = createGroupedResourceLedger(slot, encounter, trace.recordProgramResourceSettlement);
  const program = createGroupedProgramProjection(slot, encounter, encounterDef, nodeDefinition, preview, trace);
  const {partyHpAfter, enemyHpAfter, enemyDefinitions} = program;
  const {actorBalances, teamBalances, enemyActorBalances, enemyTeamBalances} = ledger;
  const {effectScope, programVisits, programTrace} = trace;
  const party = planGroupedParty(slot, encounter, preview, cardPlan, program, trace, ledger);
  const sources = planGroupedActorless(slot, encounter, encounterDef, program, trace, ledger);
  const { settlements } = party;
  const playerCostRequired = party.playerCostRequired + sources.playerCostRequired;
  ledger.settleParty(playerCostRequired, settlements, sources.ability, sources.item);
  const {ability, item} = applyActorlessHp(sources, program);
  let terminal: MapRunEncounterCommitPlan['terminal'] = 'none';
  const isDefeated = () => slot.run.party.every(member => (partyHpAfter.get(member.characterId) ?? 0) === 0);
  const hasBattle = enemyDefinitions.length > 0;
  const rounds = encounterRounds(encounterDef);
  const allEnemiesDefeated = () => hasBattle
    && enemyDefinitions.every(enemy => (enemyHpAfter.get(enemy.id) ?? 0) === 0);
  if (isDefeated()) {
    terminal = 'failure';
  } else if (allEnemiesDefeated()) {
    terminal = 'victory';
  }

  const enemies = planGroupedEnemies(slot, encounter, preview, cardPlan, activeCardChoices, program, trace, ledger, terminal, isDefeated, allEnemiesDefeated);
  terminal = program.finish(enemies.terminal, isDefeated, allEnemiesDefeated, hasBattle, rounds);
  const {enemyActions} = enemies;
  const {plannedLocals, plannedStatuses, statusTrace} = program;
  return {
    settlements,
    enemyActions,
    ability,
    item,
    playerCostRequired,
    actorBalancesAfter: actorBalances,
    teamBalancesAfter: teamBalances,
    enemyActorBalancesAfter: enemyActorBalances,
    enemyTeamBalancesAfter: enemyTeamBalances,
    partyHpAfter,
    enemyHpAfter,
    terminal,executionContractId:'E1-GROUPED-1' as const,
    ...((slot.definition.statuses?.length ?? 0) === 0 ? {} : {
      statusReceiptVersion: 1 as const,
      plannedStatuses: Object.freeze([...plannedStatuses]),
      statusTrace: Object.freeze([...statusTrace]),
    }),
    ...(!hasProgramActions ? {} : {
      programReceiptVersion: 1 as const,
      effectScope,
      programVisits: Object.freeze([...programVisits]),
      plannedLocals: copyMapEncounterLocalsState(plannedLocals, encounterDef.locals),
      effectTrace: Object.freeze(programTrace.map(freezeProgramTraceEntry)),
    }),
  };
}
