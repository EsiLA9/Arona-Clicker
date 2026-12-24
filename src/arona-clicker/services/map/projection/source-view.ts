import { resolveNodeEncounter } from '../map-run-node';
import type { GameplayMapActionDef } from '../../../../data-services/contracts/gameplay-map';
import { normalizeMapActionEffects } from '../../../../data-services/normalization/gameplay-map-effect-program';
import type { MapRun, MapRunEncounterSourcePreview, MapRunEncounterSourceTarget } from '../../../contracts/map/map-run';
import type { MapRelationScope } from '../../../contracts/map/map-relations';
import type { MapContentResolver } from '../../../contracts/map/map-content-resolver';
import { relationTarget, summarizeProgramAction } from './view-helpers';

export interface SourceItemView {
  name: string;
  description?: string;
  consumable: boolean;
  inventoryCount: number;
  useConditionSatisfied: boolean;
}
function isActorlessSourceOptionAction(action: GameplayMapActionDef): boolean {
  if (action.eligibleCharacterIds.length !== 0
    || (action.target.kind !== 'partyCharacter' && action.target.kind !== 'enemy')
    || (action.costs?.length ?? 0) > 0 || action.effectProgram === undefined) return false;
  try {
    const effects = normalizeMapActionEffects(action);
    if (effects.prepare.length > 0) return false;
    const referencesActorlessSource = (instructions: typeof effects.resolve): boolean => instructions.some(instruction => {
      if (instruction.op === 'hpChange' && instruction.target === 'source') return true;
      if (instruction.op === 'resourceChange' && instruction.account === 'sourceActor') return true;
      return instruction.op === 'when'
        && (referencesActorlessSource(instruction.then) || referencesActorlessSource(instruction.else ?? []));
    });
    return !referencesActorlessSource(effects.resolve);
  } catch {
    return false;
  }
}

export function projectEncounterSources(run: MapRun, definition: ReturnType<MapContentResolver['resolve']>, readItem: (id: string) => SourceItemView | undefined): MapRunEncounterSourcePreview | null {
  const encounter = run?.activeEncounter;
  if (!run || !encounter) return null;
  const node = definition?.nodes.find(candidate => candidate.id === encounter.nodeId);
  const encounterDef = resolveNodeEncounter(node, encounter.activityId);
  if (!definition || !encounterDef) return null;
  const actions = new Map((definition.actions ?? []).map(action => [action.id, action]));
  const livingCharacters = run.partyHp.filter(row => row.currentHp > 0).map(row => row.characterId);
  const livingEnemies = encounter.enemies.filter(row => row.currentHp > 0).map(row => row.enemyId);
  const scope: MapRelationScope = Object.freeze({
    runId: run.runId,
    mapId: definition.id,
    nodeId: encounter.nodeId,
    activityId: encounter.activityId ?? null,
    round: encounter.round,
  });
  const sourceOption = (actionId: string, selectedTarget: MapRunEncounterSourceTarget | null,
    selectedAdditionalTarget: MapRunEncounterSourceTarget | null) => {
    const action = actions.get(actionId);
    if (!action || !isActorlessSourceOptionAction(action)) return null;
    if (action.target.kind !== 'partyCharacter' && action.target.kind !== 'enemy') return null;
    const declaredEffects = summarizeProgramAction(action, {
      scope,
      source: null,
      primary: relationTarget(scope, selectedTarget),
    });
    return Object.freeze({
      actionId,
      name: action.name,
      description: action.description ?? null,
      targetKind: action.target.kind,
      legalTargetCharacterIds: Object.freeze(action.target.kind === 'partyCharacter'
        ? action.target.includeDefeated === true ? run.party.map(member => member.characterId) : [...livingCharacters] : []),
      legalTargetEnemyIds: Object.freeze(action.target.kind === 'enemy' ? [...livingEnemies] : []),
      ...(action.additionalTarget === undefined ? {} : {
        additionalTargetKind: action.additionalTarget,
        legalAdditionalTargetCharacterIds: Object.freeze(action.additionalTarget === 'partyCharacter'
          ? livingCharacters.filter(id => !(selectedTarget?.kind === 'partyCharacter' && selectedTarget.characterId === id)) : []),
        legalAdditionalTargetEnemyIds: Object.freeze(action.additionalTarget === 'enemy'
          ? livingEnemies.filter(id => !(selectedTarget?.kind === 'enemy' && selectedTarget.enemyId === id)) : []),
        additionalTargetSelectionRequired: selectedTarget !== null && selectedAdditionalTarget === null
          && ((action.additionalTarget === 'partyCharacter'
            ? livingCharacters.filter(id => !(selectedTarget.kind === 'partyCharacter' && selectedTarget.characterId === id)).length
            : livingEnemies.filter(id => !(selectedTarget.kind === 'enemy' && selectedTarget.enemyId === id)).length) > 0),
      }),
      ...(declaredEffects === undefined ? {} : { declaredEffects }),
    });
  };
  const abilityOptions = (encounterDef.abilityActionIds ?? []).flatMap(actionId => {
    const selected = encounter.abilityDraft?.actionId === actionId;
    const option = sourceOption(actionId, selected ? encounter.abilityDraft?.target ?? null : null,
      selected ? encounter.abilityDraft?.additionalTarget ?? null : null);
    return option ? [Object.freeze({
      ...option,
      canPayPlayerCost: run.playerCost >= 1,
      selected,
    })] : [];
  });
  const itemOptions = (encounterDef.itemActions ?? []).flatMap(mapping => {
    const selected = encounter.itemDraft?.itemId === mapping.itemId;
    const option = sourceOption(mapping.actionId, selected ? encounter.itemDraft?.target ?? null : null,
      selected ? encounter.itemDraft?.additionalTarget ?? null : null);
    const item = option ? readItem(mapping.itemId) : undefined;
    if (!option || !item) return [];
    const { inventoryCount, useConditionSatisfied } = item;
    return [Object.freeze({
      ...option,
      itemId: mapping.itemId,
      itemName: item.name,
      itemDescription: item.description ?? null,
      inventoryCount,
      useConditionSatisfied,
      canUse: item.consumable && inventoryCount > 0 && useConditionSatisfied,
      selected,
    })];
  });
  return Object.freeze({
    nodeId: encounter.nodeId,
    round: encounter.round,
    draftVersion: encounter.draftVersion,
    selectedAbilityActionId: encounter.abilityDraft?.actionId ?? null,
    selectedAbilityTarget: encounter.abilityDraft?.target ? Object.freeze({ ...encounter.abilityDraft.target }) : null,
    selectedAbilityAdditionalTarget: encounter.abilityDraft?.additionalTarget ? Object.freeze({ ...encounter.abilityDraft.additionalTarget }) : null,
    selectedItemId: encounter.itemDraft?.itemId ?? null,
    selectedItemTarget: encounter.itemDraft?.target ? Object.freeze({ ...encounter.itemDraft.target }) : null,
    selectedItemAdditionalTarget: encounter.itemDraft?.additionalTarget ? Object.freeze({ ...encounter.itemDraft.additionalTarget }) : null,
    abilityOptions: Object.freeze(abilityOptions),
    itemOptions: Object.freeze(itemOptions),
  });
}
