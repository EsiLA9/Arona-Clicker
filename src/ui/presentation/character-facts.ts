import type { GameReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import { pictureUrl } from '../../data-services/contracts/pic';
import type { CharacterVariantDef } from '../../data-services/contracts/character-variant';

interface DisclosureRead {
  readonly statsService: Pick<GameReadModel['statsService'], 'characterStatistics'>;
}
export interface CharacterFactsRead extends DisclosureRead {
  readonly state: GameReadModel['state'];
  readonly rosterSystem: Pick<GameReadModel['rosterSystem'], 'getVariant'|'getOwned'>;
  readonly registry: Pick<GameReadModel['registry'], 'characters'|'characterVariants'|'characterVariantOwnerOf'|'colorGroups'>;
  readonly entityPresentation?: Pick<NonNullable<GameReadModel['entityPresentation']>, 'resolve'>;
  readonly pics: Pick<GameReadModel['pics'], 'urlOf'>;
  readonly colorEquipmentSystem: Pick<GameReadModel['colorEquipmentSystem'], 'groupOf'|'avatarColors'|'avatarColorsForGroup'>;
}

type Identity = { kind: 'character' | 'variant'; id: string };
type Audience = 'owned' | 'scene' | 'collected';

export function hasPlayerCharacterDisclosure(game: DisclosureRead, variantId: string): boolean {
  return Boolean(game.statsService.characterStatistics('global',{kind:'variant',id:variantId})?.acquisitions);
}

/** Current effective catalog only. Callers supply an owned contact or an identity disclosed by the scene.
 * No process cache: the game supplies the current world, winning source and presentation on every read.
 */
export function characterFacts(game: CharacterFactsRead, identity: Identity, audience: Audience) {
  let variant: CharacterVariantDef | undefined;
  if (identity.kind === 'variant') variant = game.registry.characterVariants.get(identity.id);
  const character = game.registry.characters.get(identity.kind === 'character' ? identity.id : variant?.proto ?? '');
  if (identity.kind === 'variant' ? !variant : !character) return;
  if (identity.kind === 'character') {
    for (const candidate of game.registry.characterVariants.values()) {
      if (candidate.proto !== character!.id) continue;
      variant ??= candidate;
      if (candidate.isDefault) { variant = candidate; break; }
    }
  }
  const owned = variant ? game.rosterSystem.getOwned(game.state, variant.id) : undefined;
  if (audience === 'owned' && !owned) return;
  if (audience !== 'scene' && (identity.kind !== 'variant' || !variant
    || !hasPlayerCharacterDisclosure(game,variant.id))) return;
  const presentation = variant ? game.entityPresentation?.resolve(game.state, `variant:${variant.id}`) : undefined;
  const baseName = (identity.kind === 'character' ? character?.displayName : variant?.displayName) || variant?.displayName || '学生';
  return {
    characterId: character?.id ?? variant?.proto,
    variantId: variant?.id,
    sourceModName: variant ? game.registry.characterVariantOwnerOf?.(variant.id) : undefined,
    baseName, name: presentation && presentation.source !== 'legacy' ? presentation.name : baseName,
    description: audience === 'owned' ? presentation?.description : undefined,
    get avatarUrl() { return pictureUrl(variant?.avatar,id=>game.pics.urlOf(id),true); },
    get avatarColors() {
      const equipment = owned?.colorEquipment;
      const equipmentGroup = equipment ? game.colorEquipmentSystem.groupOf(equipment) : undefined;
      const equippedColors = equipment ? game.colorEquipmentSystem.avatarColors(equipment) : [];
      const groupId = variant?.colorGroupId;
      const declaredGroup = groupId ? game.registry.colorGroups.get(groupId) : undefined;
      const group = equipmentGroup && equippedColors.length ? equipmentGroup : declaredGroup;
      const colors = equipmentGroup && equippedColors.length ? equippedColors
        : groupId ? game.colorEquipmentSystem.avatarColorsForGroup(groupId) : [];
      return group && colors.length ? { composition: group.compositionType, colors } : undefined;
    },
  };
}
