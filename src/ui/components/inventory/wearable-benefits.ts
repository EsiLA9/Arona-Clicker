import { normalizeWearableAffectorRules } from '../../../engine/contracts/affector-normalize';
import type { ColorEquipmentDef } from '../../../data-services/contracts/color';
import { describeAffectorBundle } from '../../../engine/effect/affector-text';
import type { UIContext } from '../../runtime/context';

/** Content preview only. Worn state and ownership are rendered by the slot/collection caller. */
export function describeWearableBenefits(ctx: UIContext, def: ColorEquipmentDef): string {
  const hints = normalizeWearableAffectorRules(def.whileEquipped).flatMap(row => describeAffectorBundle(row.rule, ctx.nameOf));
  return hints.length ? `穿戴时：${hints.join(' / ')}` : '无穿戴加成';
}
