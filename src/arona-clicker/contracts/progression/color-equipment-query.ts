import type { ColorEquipmentDef, ColorGroupDef } from '../../../data-services/contracts/color';
import type { ColorGroupId, EquipmentId, VariantId } from '../../types/character';
import type { PlayerState } from '../../types/state';

export interface ColorEquipmentQueryPort {
  getDef(equipmentId: EquipmentId): ColorEquipmentDef | undefined;
  getAll(): ColorEquipmentDef[];
  isOwned(state: PlayerState, equipmentId: EquipmentId): boolean;
  ownedEquipments(state: PlayerState): ColorEquipmentDef[];
  groupOf(equipmentId: EquipmentId): ColorGroupDef | undefined;
  avatarColorsForGroup(groupId: ColorGroupId): string[];
  avatarColors(equipmentId: EquipmentId): string[];
  passivesOf(state: PlayerState, variantId: VariantId): {
    equipmentId: EquipmentId; active: boolean; reason: 'equipped' | 'not-owned-in-world' | 'definition-missing';
    grants: Readonly<NonNullable<ColorEquipmentDef['whileEquipped']>>;
  } | undefined;
}
