import { type MapRunPartyMember, type MapRunActionOverride, type MapRunPartyHp, type MapRunEncounterTargetSelection, type MapRunEnemyHp, type MapRunEncounterAbilityDraft, type MapRunEncounterItemDraft } from "../../contracts/map/map-run";
import { type GameplayEncounterDef } from "../../../data-services/contracts/gameplay-map";
import { parseMapRunCardRef } from "./map-card-catalog";
import { type ResolvedMap } from "./map-run-model";
import { isRecord, isNonEmptyId } from "./map-run-facts";
import { isActorlessSourceAction, parseSourceTarget } from "./map-encounter-settlement";

/** Parse ordered target selections and pending ability/item/override drafts against the current admitted roster. */
export function restoreEncounterTargetSelections(targetSelectionsSnapshot:readonly unknown[],party:readonly MapRunPartyMember[]){
  const targetSelections: MapRunEncounterTargetSelection[] = [];
  const selectedCharacters = new Set<string>();
  let previousPartyIndex = -1;
  for (const rawSelection of targetSelectionsSnapshot) {
    if (!isRecord(rawSelection)) return null;
    const keys = Object.keys(rawSelection);
    const partyIndex = party.findIndex(member => member.characterId === rawSelection.characterId);
    const partyTarget = keys.length >= 2 && keys.length <= 4
      && keys.every(key => ['characterId', 'targetCharacterId', 'additionalTargetCharacterId', 'additionalTargetEnemyId'].includes(key))
      && isNonEmptyId(rawSelection.targetCharacterId);
    const enemyTarget = keys.length >= 2 && keys.length <= 4
      && keys.every(key => ['characterId', 'targetEnemyId', 'additionalTargetCharacterId', 'additionalTargetEnemyId'].includes(key))
      && isNonEmptyId(rawSelection.targetEnemyId);
    const hasAdditionalCharacter = rawSelection.additionalTargetCharacterId !== undefined;
    const hasAdditionalEnemy = rawSelection.additionalTargetEnemyId !== undefined;
    const hasPartyPrimary = rawSelection.targetCharacterId !== undefined;
    const hasEnemyPrimary = rawSelection.targetEnemyId !== undefined;
    const targetCard = keys.length === 2 && keys.every(key => ['characterId', 'targetCard'].includes(key))
      ? parseMapRunCardRef(rawSelection.targetCard) : null;
    if ((!partyTarget && !enemyTarget && !targetCard)
      || (!targetCard && hasPartyPrimary === hasEnemyPrimary)
      || (partyTarget && enemyTarget)
      || !isNonEmptyId(rawSelection.characterId) || partyIndex < 0
      || partyIndex <= previousPartyIndex || selectedCharacters.has(rawSelection.characterId)) return null;
    previousPartyIndex = partyIndex;
    selectedCharacters.add(rawSelection.characterId);
    if ((hasAdditionalCharacter && !isNonEmptyId(rawSelection.additionalTargetCharacterId))
      || (hasAdditionalEnemy && !isNonEmptyId(rawSelection.additionalTargetEnemyId))
      || (hasAdditionalCharacter && hasAdditionalEnemy)) return null;
    targetSelections.push(targetCard ? { characterId: rawSelection.characterId, targetCard } : partyTarget
      ? { characterId: rawSelection.characterId, targetCharacterId: rawSelection.targetCharacterId as string,
        ...(hasAdditionalCharacter ? { additionalTargetCharacterId: rawSelection.additionalTargetCharacterId as string }
          : hasAdditionalEnemy ? { additionalTargetEnemyId: rawSelection.additionalTargetEnemyId as string } : {}) }
      : { characterId: rawSelection.characterId, targetEnemyId: rawSelection.targetEnemyId as string,
        ...(hasAdditionalCharacter ? { additionalTargetCharacterId: rawSelection.additionalTargetCharacterId as string }
          : hasAdditionalEnemy ? { additionalTargetEnemyId: rawSelection.additionalTargetEnemyId as string } : {}) });
  }

  return targetSelections;
}

export function restoreEncounterActionDrafts(definition:ResolvedMap,encounterDef:GameplayEncounterDef,party:readonly MapRunPartyMember[],
 partyHp:readonly MapRunPartyHp[],enemies:readonly MapRunEnemyHp[],abilityDraftSnapshot:unknown,itemDraftSnapshot:unknown,
 savedHands:readonly {characterId:string;actionIds:string[]}[],overridesSnapshot:readonly unknown[]){
  const actionById = new Map((definition.actions ?? []).map(action => [action.id, action]));
  const abilityActionIds = encounterDef.abilityActionIds ?? [];
  let abilityDraft: MapRunEncounterAbilityDraft | null = null;
  if (abilityDraftSnapshot !== null) {
    if (!isRecord(abilityDraftSnapshot)
      || Object.keys(abilityDraftSnapshot).length !== 3
      || Object.keys(abilityDraftSnapshot).some(key => !['actionId', 'target', 'additionalTarget'].includes(key))
      || !isNonEmptyId(abilityDraftSnapshot.actionId)
      || !abilityActionIds.includes(abilityDraftSnapshot.actionId)) return null;
    const action = actionById.get(abilityDraftSnapshot.actionId);
    const target = parseSourceTarget(abilityDraftSnapshot.target);
    const additionalTarget = parseSourceTarget(abilityDraftSnapshot.additionalTarget);
    if (!isActorlessSourceAction(action) || target === undefined
      || additionalTarget === undefined || (target !== null && target.kind !== action.target.kind)
      || (additionalTarget !== null && target === null)
      || (additionalTarget !== null && (!action.additionalTarget || additionalTarget.kind !== action.additionalTarget))) return null;
    if (target?.kind === 'partyCharacter'
      && (!party.some(member => member.characterId === target.characterId)
        || (partyHp.find(row => row.characterId === target.characterId)?.currentHp ?? 0) <= 0)) return null;
    if (target?.kind === 'enemy' && !enemies.some(enemy => enemy.enemyId === target.enemyId && enemy.currentHp > 0)) return null;
    if (additionalTarget?.kind === 'partyCharacter' && (!party.some(member => member.characterId === additionalTarget.characterId)
      || (partyHp.find(row => row.characterId === additionalTarget.characterId)?.currentHp ?? 0) <= 0
      || (target?.kind === 'partyCharacter' && target.characterId === additionalTarget.characterId))) return null;
    if (additionalTarget?.kind === 'enemy' && (!enemies.some(enemy => enemy.enemyId === additionalTarget.enemyId && enemy.currentHp > 0)
      || (target?.kind === 'enemy' && target.enemyId === additionalTarget.enemyId))) return null;
    abilityDraft = { actionId: abilityDraftSnapshot.actionId, target, additionalTarget };
  }

  const itemMappings = encounterDef.itemActions ?? [];
  let itemDraft: MapRunEncounterItemDraft | null = null;
  if (itemDraftSnapshot !== null) {
    if (!isRecord(itemDraftSnapshot)
      || Object.keys(itemDraftSnapshot).length !== 4
      || Object.keys(itemDraftSnapshot).some(key => !['itemId', 'actionId', 'target', 'additionalTarget'].includes(key))
      || !isNonEmptyId(itemDraftSnapshot.itemId)
      || !isNonEmptyId(itemDraftSnapshot.actionId)) return null;
    const mapping = itemMappings.find(candidate => candidate.itemId === itemDraftSnapshot.itemId);
    const action = actionById.get(itemDraftSnapshot.actionId);
    const target = parseSourceTarget(itemDraftSnapshot.target);
    const additionalTarget = parseSourceTarget(itemDraftSnapshot.additionalTarget);
    if (!mapping || mapping.actionId !== itemDraftSnapshot.actionId
      || !isActorlessSourceAction(action) || target === undefined
      || additionalTarget === undefined || (target !== null && target.kind !== action.target.kind)
      || (additionalTarget !== null && target === null)
      || (additionalTarget !== null && (!action.additionalTarget || additionalTarget.kind !== action.additionalTarget))) return null;
    if (target?.kind === 'partyCharacter'
      && (!party.some(member => member.characterId === target.characterId)
        || (partyHp.find(row => row.characterId === target.characterId)?.currentHp ?? 0) <= 0)) return null;
    if (target?.kind === 'enemy' && !enemies.some(enemy => enemy.enemyId === target.enemyId && enemy.currentHp > 0)) return null;
    if (additionalTarget?.kind === 'partyCharacter' && (!party.some(member => member.characterId === additionalTarget.characterId)
      || (partyHp.find(row => row.characterId === additionalTarget.characterId)?.currentHp ?? 0) <= 0
      || (target?.kind === 'partyCharacter' && target.characterId === additionalTarget.characterId))) return null;
    if (additionalTarget?.kind === 'enemy' && (!enemies.some(enemy => enemy.enemyId === additionalTarget.enemyId && enemy.currentHp > 0)
      || (target?.kind === 'enemy' && target.enemyId === additionalTarget.enemyId))) return null;
    itemDraft = { itemId: itemDraftSnapshot.itemId, actionId: itemDraftSnapshot.actionId, target, additionalTarget };
  }

  const handsByCharacter = new Map(savedHands.map(hand => [hand.characterId, hand.actionIds]));
  const overrides: MapRunActionOverride[] = [];
  const overrideCharacters = new Set<string>();
  let previousOverridePartyIndex = -1;
  for (const rawOverride of overridesSnapshot) {
    if (!isRecord(rawOverride)) return null;
    const keys = Object.keys(rawOverride);
    if (keys.length !== 3 || keys.some(key => !['kind', 'characterId', 'actionId'].includes(key))
      || (rawOverride.kind !== 'swap' && rawOverride.kind !== 'playerCommand')
      || !isNonEmptyId(rawOverride.characterId) || !isNonEmptyId(rawOverride.actionId)) return null;
    const partyIndex = party.findIndex(member => member.characterId === rawOverride.characterId);
    const hand = handsByCharacter.get(rawOverride.characterId) ?? [];
    const action = actionById.get(rawOverride.actionId);
    if (partyIndex < 0 || partyIndex <= previousOverridePartyIndex || overrideCharacters.has(rawOverride.characterId)
      || !action || !action.eligibleCharacterIds.includes(rawOverride.characterId)) return null;
    if (rawOverride.kind === 'swap') {
      if (!hand.includes(rawOverride.actionId) || rawOverride.actionId === hand[0]) return null;
    } else if (hand.includes(rawOverride.actionId)) return null;
    previousOverridePartyIndex = partyIndex;
    overrideCharacters.add(rawOverride.characterId);
    overrides.push({
      kind: rawOverride.kind,
      characterId: rawOverride.characterId,
      actionId: rawOverride.actionId,
    });
  }
  return {abilityDraft,itemDraft,overrides};
}
