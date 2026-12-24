import { selectGameplayBUnitTarget, requiresPartyHpSnapshot } from './gameplay-b-target-selection';
import { fail, type GameplayBActionPreviewInput, type GameplayBPreparedActionPreview, type GameplayBPlayerCommandOptionPreview } from './gameplay-b-action-preview-contract';
import { actionCostsArePayable, type PartyActionPreviewFacts } from './gameplay-b-preview-input';

/** Project fixed-party Hands, overrides, target choices and PlayerCommand availability. */
export function projectPartyActions(input: Pick<GameplayBActionPreviewInput, 'party' | 'partyHp' | 'playerCost'>, facts: PartyActionPreviewFacts) {
  const { party } = input;
  const { livingPartyIds, handsByCharacter, overrideByCharacter, actionsById, targetSelections, partyHp, partyHpCaps,
    livingEnemyIds, enemyIds, enemyHpById, enemyMaxHpById, participantActions, balances,
    commandOverrideCount, abilityPlayerCost } = facts;
  const preparedActions: GameplayBPreparedActionPreview[] = [];
  const commandOptions: GameplayBPlayerCommandOptionPreview[] = [];
  for (const member of party) {
    const isLiving = livingPartyIds.has(member.characterId);
    const handActionIds = handsByCharacter.get(member.characterId) ?? [];
    if (!isLiving && handActionIds.length > 0) fail(`Downed Character "${member.characterId}" has a non-empty Hand`);
    const naturalActionId = handActionIds[0] ?? null;
    const actionOverride = overrideByCharacter.get(member.characterId) ?? null;
    const preparedActionId = isLiving ? (actionOverride?.actionId ?? naturalActionId) : null;
    if (isLiving && actionOverride !== null && preparedActionId === naturalActionId) {
      fail(`Override for "${member.characterId}" must change the Prepared Action`);
    }
    const action = preparedActionId === null ? null : actionsById.get(preparedActionId) ?? null;
    if (preparedActionId !== null && !action) fail(`Prepared Action "${preparedActionId}" is missing from the Map`);

    let targetKind: GameplayBPreparedActionPreview['targetKind'] = null;
    let legalTargetCharacterIds: string[] = [];
    let targetCharacterId: string | null = null;
    let targetEnemyId: string | null | undefined;
    let targetSelectionRequired = false;
    let additionalTargetKind: GameplayBPreparedActionPreview['additionalTargetKind'];
    let legalAdditionalTargetCharacterIds: string[] = [];
    let legalAdditionalTargetEnemyIds: string[] = [];
    let additionalTargetCharacterId: string | null | undefined;
    let additionalTargetEnemyId: string | null | undefined;
    let additionalTargetSelectionRequired = false;
    let skipReason: GameplayBPreparedActionPreview['skipReason'];
    if (action) {
      targetKind = action.target.kind;
      if (action.target.kind === 'self') {
        if (targetSelections.has(member.characterId)) {
          fail(`Action "${action.id}" does not accept an explicit target selection`);
        }
        legalTargetCharacterIds = [member.characterId];
        targetCharacterId = member.characterId;
      } else if (action.target.kind === 'partyCharacter') {
        legalTargetCharacterIds = action.target.includeDefeated === true
          ? party.map(partyMember => partyMember.characterId)
          : party.map(partyMember => partyMember.characterId).filter(id => livingPartyIds.has(id));
        const selected = targetSelections.get(member.characterId);
        if (selected !== undefined) {
          if (selected.kind !== 'partyCharacter' || !legalTargetCharacterIds.includes(selected.id)) {
            fail(`Target selection is not a legal party target for "${member.characterId}"`);
          }
          targetCharacterId = selected.id;
        } else if (legalTargetCharacterIds.length > 0) {
          const preference = action.target.preference ?? 'stableOrder';
          if (requiresPartyHpSnapshot(preference) && input.partyHp === undefined) {
            fail(`Action "${action.id}" requires a MapRun HP snapshot for its target preference`);
          }
          targetCharacterId = selectGameplayBUnitTarget(legalTargetCharacterIds.map(id => ({
            id,
            currentHp: partyHp.get(id)!,
            maxHp: partyHpCaps.get(id)!,
          })), preference);
        }
      } else if (action.target.kind === 'enemy') {
        if (livingEnemyIds.length === 0) fail(`Enemy-target Action "${action.id}" has no living Enemy target`);
        targetEnemyId = null;
        const selected = targetSelections.get(member.characterId);
        // The reused / natural card is stateless: a target choice carried over from a
        // previous round is honored only while it still maps to a living Enemy. Once it
        // is stale (the Enemy fell), it is dropped and the target is decided anew for
        // this round instead of failing, so a Character never silently loses its target.
        if (selected !== undefined && selected.kind === 'enemy' && enemyIds.has(selected.id) && livingEnemyIds.includes(selected.id)) {
          targetEnemyId = selected.id;
        } else {
          const preference = action.target.preference ?? 'stableOrder';
          targetEnemyId = selectGameplayBUnitTarget(livingEnemyIds.map(id => ({
            id,
            currentHp: enemyHpById.get(id)!,
            maxHp: enemyMaxHpById.get(id)!,
          })), preference);
        }
      } else if (action.target.kind === 'card') {
        targetSelectionRequired = true; // Resolve against all real cards after every preparation is known.
      } else if (targetSelections.has(member.characterId)) {
        fail(`Action "${action.id}" does not accept a target selection`);
      }
    } else if (targetSelections.has(member.characterId)) {
      fail(`Wait cannot have a target selection for "${member.characterId}"`);
    }

    const selection = targetSelections.get(member.characterId);
    if (action?.additionalTarget) {
      if (action.target.kind !== 'partyCharacter' && action.target.kind !== 'enemy') {
        fail(`Action "${action.id}" requires a unit primary target for its additional target`);
      }
      additionalTargetKind = action.additionalTarget;
      if (action.additionalTarget === 'partyCharacter') {
        legalAdditionalTargetCharacterIds = party.map(row => row.characterId).filter(id => livingPartyIds.has(id)
          && id !== targetCharacterId && id !== member.characterId);
      } else {
        legalAdditionalTargetEnemyIds = [...livingEnemyIds].filter(id => id !== targetEnemyId);
      }
      const selectedAdditional = selection?.kind === 'card' ? undefined : selection?.additional;
      if (selectedAdditional) {
        const selectedId = selectedAdditional.kind === 'partyCharacter' ? selectedAdditional.characterId : selectedAdditional.enemyId;
        const candidates = selectedAdditional.kind === 'partyCharacter' ? legalAdditionalTargetCharacterIds : legalAdditionalTargetEnemyIds;
        if (selectedAdditional.kind !== action.additionalTarget || !candidates.includes(selectedId)) {
          fail(`Additional target selection is not legal for "${member.characterId}"`);
        }
        if (selectedAdditional.kind === 'partyCharacter') additionalTargetCharacterId = selectedId;
        else additionalTargetEnemyId = selectedId;
      } else if (legalAdditionalTargetCharacterIds.length + legalAdditionalTargetEnemyIds.length > 0) {
        additionalTargetSelectionRequired = true;
      } else {
        skipReason = 'noLegalTarget';
      }
    } else if (selection && selection.kind !== 'card' && selection.additional) {
      fail(`Action "${action?.id ?? 'Wait'}" does not accept an additional target`);
    }

    preparedActions.push(Object.freeze({
      characterId: member.characterId,
      handActionIds: Object.freeze([...handActionIds]),
      naturalActionId,
      preparedActionId,
      actionName: action?.name ?? null,
      actionDescription: action?.description ?? null,
      targetKind,
      legalTargetCharacterIds: Object.freeze(legalTargetCharacterIds),
      ...(action?.target.kind === 'enemy' ? { legalTargetEnemyIds: Object.freeze([...livingEnemyIds]), targetEnemyId } : {}),
      targetCharacterId,
      targetSelectionRequired,
      ...(additionalTargetKind === undefined ? {} : { additionalTargetKind }),
      ...(additionalTargetKind === 'partyCharacter' ? { legalAdditionalTargetCharacterIds: Object.freeze(legalAdditionalTargetCharacterIds), additionalTargetCharacterId: additionalTargetCharacterId ?? null } : {}),
      ...(additionalTargetKind === 'enemy' ? { legalAdditionalTargetEnemyIds: Object.freeze(legalAdditionalTargetEnemyIds), additionalTargetEnemyId: additionalTargetEnemyId ?? null } : {}),
      ...(additionalTargetKind === undefined ? {} : { additionalTargetSelectionRequired }),
      ...(skipReason === undefined ? {} : { skipReason }),
      overrideKind: actionOverride?.kind ?? null,
      playerCost: actionOverride?.kind === 'playerCommand' ? 1 : 0,
    }));

    const candidates = participantActions.get(member.characterId) ?? new Set<string>();
    if (!isLiving) continue;
    for (const actionId of candidates) {
      if (handActionIds.includes(actionId)) continue;
      const commandAction = actionsById.get(actionId)!;
      commandOptions.push(Object.freeze({
        characterId: member.characterId,
        actionId,
        actionName: commandAction.name,
        actionDescription: commandAction.description ?? null,
        playerCost: 1,
        canPayPlayerCost: input.playerCost >= abilityPlayerCost + commandOverrideCount
          - (actionOverride?.kind === 'playerCommand' ? 1 : 0) + 1,
        canPayActionCosts: actionCostsArePayable(commandAction, member.characterId, balances.actor, balances.team),
      }));
    }
  }

  return { preparedActions, commandOptions };
}
