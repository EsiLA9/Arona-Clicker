import { colorEquipment } from '../def-factory/index';
import { Character, Resource } from '../../types/ids';
import type { ColorEquipmentDef } from '../../../data-services/contracts/color';
import type { AffectorPackDef } from '../../../engine/contracts/affector';

function income(key: string, amount: number): AffectorPackDef {
  return {
    id: `base:affectorpack:wearable-${key}`,
    entries: [{ id: 'credit-income', effects: [], flows: [{ target: { kind: 'root' }, lane: 'extra', resource: Resource.Credit, value: amount }] }],
  };
}

export const baseColorEquipments: ColorEquipmentDef[] = [
  colorEquipment('base:colorequipment:schale-badge').name('夏莱徽章').desc('什亭之匣的标准徽章，穿戴期间每帧信用点 +1。').colorGroup('base:colorgroup:schale-solid').whileEquipped('credit-income', income('schale-badge', 1)).category('common').unlockFlag('momotalk_pink_unlocked').build(),
  colorEquipment('base:colorequipment:hoshino-swim-gear').name('星野泳装装备').desc('夏日泳池的清凉套装，穿戴期间每帧信用点 +2。').colorGroup('base:colorgroup:hoshino-gradient').whileEquipped('credit-income', income('hoshino-swim-gear', 2)).category('rare').unlockCharacterAcquisitions(Character.Hoshino).build(),
  colorEquipment('base:colorequipment:abydos-legacy').name('阿比多斯传承').desc('阿比多斯学园的古老传承，穿戴期间每帧信用点 +3。').colorGroup('base:colorgroup:abydos-duotone').whileEquipped('credit-income', income('abydos-legacy', 3)).category('epic').unlockCharacterAcquisitions(Character.Hoshino, 2).build(),
  colorEquipment('base:colorequipment:prism-set').name('棱镜套装').desc('多彩棱镜的抽象集合，穿戴期间每帧信用点 +1。').colorGroup('base:colorgroup:prism-pie').whileEquipped('credit-income', income('prism-set', 1)).category('rare').unlockCharacterAcquisitions(Character.Mika).build(),
  colorEquipment('base:colorequipment:dawn-aura').name('黎明之气').desc('破晓时分的暖色光晕，穿戴期间每帧信用点 +2。').colorGroup('base:colorgroup:radial-dawn').whileEquipped('credit-income', income('dawn-aura', 2)).category('common').unlockCharacterAcquisitions(Character.Shiroko).build(),
];
