import { type GameplayBActionPreview } from './gameplay-b-action-preview-resolver';
import { mapCardActorKey } from './map-card-effects';
import type { MapRunEncounterHpChange } from '../../contracts/map/map-run';
import type { MapEffectProgramSourceIdentity, MapEffectActorIdentity, MapEncounterStatusInstance, MapEffectStatusTickTraceEntry } from '../../contracts/map/map-effects';

import type { GameplayMapActionDef } from '../../../data-services/contracts/gameplay-map';
import { planMapEffectSource } from './map-effect-planner';
import { copyMapEncounterLocalsState } from './map-encounter-locals';

import { applyMapEncounterStatusRoundEnd } from './map-encounter-statuses';
import { MapRunError, type MapRunSlot, type MapRunEncounterCommitPlan } from './map-run-model';
import { getMapDefinitionAtNode, resolveNodeEncounter, encounterCompletionSatisfied } from './map-run-node';
import { freezeProgramTraceEntry } from './map-run-snapshot';
import { partyHpCaps } from './map-run-resources';
import { normalizeMapRunActionEffects } from './map-encounter-settlement';

type Encounter = NonNullable<MapRunSlot['run']['activeEncounter']>;
type EncounterDefinition = NonNullable<ReturnType<typeof resolveNodeEncounter>>;
import type { GroupedTrace } from './map-grouped-encounter-trace';
export function createGroupedProgramProjection(slot: MapRunSlot, encounter: Encounter, encounterDef: EncounterDefinition,
  nodeDefinition: ReturnType<typeof getMapDefinitionAtNode>, preview: GameplayBActionPreview, trace: GroupedTrace) {
  const {recordProgramVisit, programTrace} = trace;
  const actionById = new Map((slot.definition.actions ?? []).map(action => [action.id, action]));
  const preparedPartyTagSources = Object.freeze(preview.preparedActions.flatMap(prepared => {
    if (prepared.preparedActionId === null) return [];
    const action = actionById.get(prepared.preparedActionId);
    if (!action) throw new MapRunError([`Prepared Action "${prepared.preparedActionId}" is no longer defined`]);
    return [Object.freeze({
      characterId: prepared.characterId,
      actionId: action.id,
      origin: prepared.overrideKind === 'playerCommand' ? 'playerCommand' as const : 'hand' as const,
      tags: Object.freeze([...(action.tags ?? [])]),
    })];
  }));
  const partyHpAfter = new Map(slot.run.partyHp.map(row => [row.characterId, row.currentHp]));
  const enemyHpAfter = new Map(encounter.enemies.map(row => [row.enemyId, row.currentHp]));
  const partyCaps = partyHpCaps(nodeDefinition, slot.run.party);
  const enemyDefinitions = encounterDef.enemies ?? [];
  const enemyCaps = new Map(enemyDefinitions.map(enemy => [enemy.id, enemy.maxHp]));
  let plannedLocals = copyMapEncounterLocalsState(
    encounter.locals ?? { counters: {}, flags: {} }, encounterDef.locals,
  );
  let plannedStatuses: readonly MapEncounterStatusInstance[] = encounter.statuses ?? [];
  let statusTrace: readonly MapEffectStatusTickTraceEntry[] = [];
  const programSourceKey = (source: MapEffectProgramSourceIdentity): string => source.kind === 'partyCharacter' || source.kind === 'enemy'
    ? mapCardActorKey(source.kind, source.id)
    : source.kind === 'ability' ? JSON.stringify(['ability', source.actionId])
      : JSON.stringify(['item', source.itemId, source.actionId]);
  const planProgramSource = (
    action: GameplayMapActionDef,
    source: MapEffectProgramSourceIdentity,
    primary: MapEffectActorIdentity | null,
    teamSide: 'party' | 'enemy',
  ): ReturnType<typeof planMapEffectSource> => {
    const effects = normalizeMapRunActionEffects(action);
    const sourceKey = programSourceKey(source);
    const hp: Record<string, { current: number; cap: number }> = {};
    for (const [id, current] of partyHpAfter) {
      const cap = partyCaps.get(id);
      if (cap !== undefined) hp[`partyCharacter:${id}`] = { current, cap };
    }
    for (const [id, current] of enemyHpAfter) {
      const cap = enemyCaps.get(id);
      if (cap !== undefined) hp[`enemy:${id}`] = { current, cap };
    }
    let plan: ReturnType<typeof planMapEffectSource>;
    try {
      plan = planMapEffectSource({
        input: {
          sourceKey,
          actionId: action.id,
          source: source.kind === 'partyCharacter' || source.kind === 'enemy' ? source : null,
          primary,
          sourceTeam: { kind: 'team', side: teamSide },
          preparedPartyTagSources,
          sourceIdentity: source,
          statusDefinitions: slot.definition.statuses ?? [],
          statuses: plannedStatuses,
          hp,
          locals: plannedLocals,
          round: encounter.round,
          targetOrder: {
            party: slot.run.party.map(member => member.characterId),
            enemy: enemyDefinitions.map(enemy => enemy.id),
          },
        },
        effects,
        visit: access => recordProgramVisit(source, sourceKey, action.id, access.path, access.kind),
      });
    } catch (error) {
      throw new MapRunError([error instanceof Error ? error.message : String(error)]);
    }
    for (const [key, value] of Object.entries(plan.hp)) {
      const separator = key.indexOf(':');
      const kind = key.slice(0, separator);
      const id = key.slice(separator + 1);
      if (kind === 'partyCharacter') partyHpAfter.set(id, value.current);
      else if (kind === 'enemy') enemyHpAfter.set(id, value.current);
    }
    try {
      plannedLocals = copyMapEncounterLocalsState(plan.locals, encounterDef.locals);
    } catch (error) {
      throw new MapRunError([error instanceof Error ? error.message : String(error)]);
    }
    plannedStatuses = plan.plannedStatuses;
    for (const entry of plan.trace) {
      if (entry.op === 'resourceChange') continue;
      programTrace.push(freezeProgramTraceEntry({ ...entry, source, mode: 'program' }));
    }
    return plan;
  };

  const programHpChanges = (
    action: GameplayMapActionDef,
    programPlan?: ReturnType<typeof planMapEffectSource>,
  ): MapRunEncounterHpChange[] | undefined => {
    if (!programPlan) {
      if (action.effectProgram === undefined) return undefined;
      throw new MapRunError([`Action "${action.id}" has no detached effectProgram source plan`]);
    }
    const changes: MapRunEncounterHpChange[] = [];
    for (const trace of programPlan.trace) {
      if ((trace.op !== 'hpChange' && trace.op !== 'damage' && trace.op !== 'heal') || !trace.identity
        || (trace.identity.kind !== 'enemy' && trace.identity.kind !== 'partyCharacter')) continue;
      changes.push(trace.identity.kind === 'enemy'
        ? { scope: 'enemy', enemyId: trace.identity.id, delta: trace.delta }
        : { scope: 'party', characterId: trace.identity.id, delta: trace.delta });
    }
    return changes.length > 0 ? changes : undefined;
  };

  function finish(terminal: MapRunEncounterCommitPlan['terminal'], isDefeated: () => boolean, allEnemiesDefeated: () => boolean, hasBattle: boolean, rounds: number | undefined) {
    if (terminal === 'none' && isDefeated()) terminal = 'failure';
    else if (terminal === 'none' && allEnemiesDefeated()) terminal = 'victory';
    if (terminal !== 'none') plannedStatuses = [];
    if (terminal === 'none' && (slot.definition.statuses?.length ?? 0) > 0) {
      try {
        const tick = applyMapEncounterStatusRoundEnd({
          round: encounter.round,
          definitions: slot.definition.statuses ?? [],
          statuses: plannedStatuses,
          partyOrder: slot.run.party.map(member => member.characterId),
          enemyOrder: enemyDefinitions.map(enemy => enemy.id),
          hp: Object.fromEntries([
            ...[...partyHpAfter].map(([id, current]) => [`partyCharacter:${id}`, {
              current, cap: partyCaps.get(id)!,
            }] as const),
            ...[...enemyHpAfter].map(([id, current]) => [`enemy:${id}`, {
              current, cap: enemyCaps.get(id)!,
            }] as const),
          ]),
        });
        plannedStatuses = tick.statuses;
        statusTrace = tick.trace;
        for (const [key, state] of Object.entries(tick.hp)) {
          const separator = key.indexOf(':');
          const kind = key.slice(0, separator);
          const id = key.slice(separator + 1);
          if (kind === 'partyCharacter') partyHpAfter.set(id, state.current);
          else if (kind === 'enemy') enemyHpAfter.set(id, state.current);
        }
      } catch (error) {
        throw new MapRunError([error instanceof Error ? error.message : String(error)]);
      }
    }
    if (terminal === 'none' && isDefeated()) terminal = 'failure';
    else if (terminal === 'none' && allEnemiesDefeated()) terminal = 'victory';
    else if (terminal === 'none' && !hasBattle && rounds !== undefined && encounter.round >= rounds) {
      // A Rest ends on its declared finite round count after Status tick.
      terminal = 'victory';
    } else if (terminal === 'none' && !hasBattle && encounterDef.completion?.kind === 'condition'
      && encounterCompletionSatisfied(encounterDef.completion.condition, plannedLocals)) {
      terminal = 'victory';
    }
    return terminal;
  }
  return { actionById, partyHpAfter, enemyHpAfter, partyCaps, enemyDefinitions, enemyCaps, planProgramSource, programHpChanges, finish,
    get plannedLocals() { return plannedLocals; }, get plannedStatuses() { return plannedStatuses; }, get statusTrace() { return statusTrace; } };
}
export type GroupedProgramProjection = ReturnType<typeof createGroupedProgramProjection>;
