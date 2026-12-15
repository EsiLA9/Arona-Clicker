import type { ColorEquipmentDef } from '../../../data-services/contracts/color';
import { describeAffectorPack } from '../../../engine/effect/affector-text';
import type { UIContext } from '../../runtime/context';

/** Content preview only. Worn state and ownership are rendered by the slot/collection caller. */
export function describeWearableBenefits(ctx: UIContext, def: ColorEquipmentDef): string {
  const hints = (def.whileEquipped ?? []).flatMap(({ rule }) => {
    const pack = ctx.game.affectorEngine.getPack(rule);
    return pack ? describeAffectorPack(pack, ctx.nameOf) : ['未找到穿戴规则'];
  });
  return hints.length ? `穿戴时：${hints.join(' / ')}` : '无穿戴加成';
}
