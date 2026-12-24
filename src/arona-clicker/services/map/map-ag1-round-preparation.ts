import type { GameplayMapActionDef } from '../../../data-services/contracts/gameplay-map';
import { validateGameplayMapEffectContext } from '../../../data-services/validation/gameplay-map-effect-context';
import { type GameplayBActionPreview, resolveGameplayBActionPreview } from './gameplay-b-action-preview-resolver';
import { type MapCardActionChoice, resolveMapCardEffects } from './map-card-effects';
import type { MapRunEncounterSourcePreview } from '../../contracts/map/map-run';
import { buildGameplayBAg1ExecutionSources } from './gameplay-b-ag1-source-adapter';
import { catalogMapRunCards } from './map-card-catalog';
import { MapRunError, type MapRunSlot } from './map-run-model';
import { getMapDefinitionAtNode, resolveNodeEncounter, encounterHasProgramActions } from './map-run-node';
import { schedulerStartSnapshotOf } from './map-run-snapshot';
import { partyHpCaps } from './map-run-resources';

/** Validate once and preserve the exact draft/candidate source order used by AG-1. */
export function prepareAg1Round(slot: MapRunSlot) {
  const encounter = slot.run.activeEncounter;
  if (!encounter) throw new MapRunError(['there is no active Encounter to commit']);
  const nodeDefinition = getMapDefinitionAtNode(slot.definition, encounter.nodeId);
  const schedulerStartSnapshot = schedulerStartSnapshotOf(slot);
  const node = slot.definition.nodes.find(candidate => candidate.id === encounter.nodeId);
  const encounterDef = resolveNodeEncounter(node, encounter.activityId);
  if (!encounterDef) throw new MapRunError([`Encounter "${encounter.nodeId}" is not declared by the current Map`]);
  if (encounter.round >= Number.MAX_SAFE_INTEGER) throw new MapRunError(['the Encounter round is exhausted']);
  const hasBattle = (encounterDef.enemies?.length ?? 0) > 0;
  if (encounterDef.completion?.kind === 'condition' && hasBattle) {
    throw new MapRunError(['E1 condition completion is not available in Battle Encounters']);
  }
  const hasProgramActions = encounterHasProgramActions(slot);
  if (hasProgramActions || encounterDef.completion?.kind === 'condition') {
    // The Effect context validator predates the U01 scheduler-only Action agility field.
    // Validate an otherwise identical projection so that field does not appear as an unknown Effect field.
    const contextDefinition = {
      ...slot.definition,
      actions: (slot.definition.actions ?? []).map(action => Object.fromEntries(
        Object.entries(action).filter(([key]) => key !== 'agility')) as unknown as GameplayMapActionDef),
    };
    const contextIssues = validateGameplayMapEffectContext(contextDefinition);
    if (contextIssues.length > 0) throw new MapRunError(contextIssues.map(issue => `${issue.path}: ${issue.message}`));
  }
  let preview: GameplayBActionPreview;
  try {
    preview = resolveGameplayBActionPreview({ runId: slot.run.runId, definition: nodeDefinition, encounter,
      party: slot.run.party, partyHp: slot.run.partyHp, playerCost: slot.run.playerCost,
      actorResources: slot.run.actorResources, teamResources: slot.run.teamResources });
  } catch (error) { throw new MapRunError([error instanceof Error ? error.message : String(error)]); }
  for (const prepared of preview.preparedActions) {
    if (prepared.targetSelectionRequired) throw new MapRunError([`Character "${prepared.characterId}" still requires a target selection`]);
    if (prepared.additionalTargetSelectionRequired) throw new MapRunError([`Character "${prepared.characterId}" still requires an additional target selection`]);
  }
  const partyChoices: MapCardActionChoice[] = preview.preparedActions.map(row => ({ characterId: row.characterId,
    actionId: row.skipReason === 'noLegalTarget' ? null : row.preparedActionId,
    overrideKind: row.overrideKind, targetCard: row.targetCard }));
  const enemyChoices: MapCardActionChoice[] = preview.preparedEnemyActions.map(row => ({ enemyId: row.enemyId,
    actionId: row.skipReason === 'noLegalTarget' ? null : row.naturalActionId,
    overrideKind: null, targetCard: row.targetCard }));
  const activeChoices = [...partyChoices, ...enemyChoices];
  const scope = { runId: slot.run.runId, mapId: slot.run.mapId, nodeId: encounter.nodeId,
    activityId: encounter.activityId ?? null, round: encounter.round };
  const cardDefinition = {
    ...slot.definition,
    actions: (slot.definition.actions ?? []).map(action => Object.fromEntries(
      Object.entries(action).filter(([key]) => key !== 'agility')) as unknown as GameplayMapActionDef),
  };
  let cardPlan: ReturnType<typeof resolveMapCardEffects>;
  try { cardPlan = resolveMapCardEffects(cardDefinition, scope, activeChoices, activeChoices, encounter.candidateSourceSnapshot); }
  catch (error) { throw new MapRunError([error instanceof Error ? error.message : String(error)]); }
  const sourcePreview: MapRunEncounterSourcePreview = {
    nodeId: encounter.nodeId, round: encounter.round, draftVersion: encounter.draftVersion,
    selectedAbilityActionId: encounter.abilityDraft?.actionId ?? null,
    selectedAbilityTarget: encounter.abilityDraft?.target ?? null,
    selectedAbilityAdditionalTarget: encounter.abilityDraft?.additionalTarget ?? null,
    selectedItemId: encounter.itemDraft?.itemId ?? null,
    selectedItemTarget: encounter.itemDraft?.target ?? null,
    selectedItemAdditionalTarget: encounter.itemDraft?.additionalTarget ?? null,
    abilityOptions: (encounterDef.abilityActionIds ?? []).map(actionId => ({ actionId, selected: encounter.abilityDraft?.actionId === actionId })) as unknown as MapRunEncounterSourcePreview['abilityOptions'],
    itemOptions: (encounterDef.itemActions ?? []).map(mapping => ({ ...mapping, selected: encounter.itemDraft?.itemId === mapping.itemId })) as unknown as MapRunEncounterSourcePreview['itemOptions'],
  };
  let sources: ReturnType<typeof buildGameplayBAg1ExecutionSources>;
  try {
    sources = buildGameplayBAg1ExecutionSources({
      scope, definition: nodeDefinition, partyIds: slot.run.party.map(member => member.characterId),
      enemyIds: encounter.enemies.map(enemy => enemy.enemyId),
      partyAgility: slot.run.partyAgility ?? [], enemyAgility: encounter.enemyAgility ?? [],
      actionPreview: preview, sourcePreview,
      cards: catalogMapRunCards({ ...slot.run, status: slot.run.status, activeEncounter: encounter }, preview),
    });
  } catch (error) { throw new MapRunError([error instanceof Error ? error.message : String(error)]); }

  const actions = new Map((slot.definition.actions ?? []).map(action => [action.id, action]));
  const enemyDefinitions = encounterDef.enemies ?? [];
  const partyCaps = partyHpCaps(nodeDefinition, slot.run.party);
  const enemyCaps = new Map(enemyDefinitions.map(enemy => [enemy.id, enemy.maxHp]));
  return { encounter, nodeDefinition, schedulerStartSnapshot, encounterDef, hasBattle, hasProgramActions,
    preview, scope, cardPlan, sources, actions, enemyDefinitions, partyCaps, enemyCaps } as const;
}
export type Ag1RoundPreparation = ReturnType<typeof prepareAg1Round>;
