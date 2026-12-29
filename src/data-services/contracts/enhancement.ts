import type { TagPath } from '../../engine/core/tag';
import type { ExtraCompound } from '../../engine/types/extra';
import type { Condition, ConditionGroup, Effect } from '../../engine/types/expression';
import type { ThemeDef } from '../../engine/types/theme';
import type { AreaId, EnhancementId, SpotId } from '../../engine/types/ids';
import type { RevealTarget, RevealTrigger } from '../../engine/types/reveal';
import type { ResourceAmount } from './common';
import type { AffectorDeclaration, AffectorGroup } from '../../engine/types/trigger';
import type { SpotFunctionalityDef } from './world';
import type { EntityPresentationDef } from './entity-presentation';

export type EnhancementAttachment =
  | { kind: 'area'; areaId: AreaId }
  | { kind: 'spot'; spotId: SpotId }
  /** Explicit atlas node with account-wide ownership. */
  | { kind: 'global' };

export interface EnhancementDef {
  id: EnhancementId;
  /** @ref pics */
  iconPicId?: string;
  name: string;
  description: string;
  effects: Effect[];
  autoApply: boolean;
  maxStacks?: number;
  price?: ResourceAmount[];
  tags?: TagPath[];
  attachment: EnhancementAttachment;
  irreversible?: boolean;
  /** @label 选择页主题 */
  themeId?: string;
  theme?: ThemeDef;
  /** @label 实体表现内容 */
  presentation?: EntityPresentationDef;
  addsFunctionalities?: SpotFunctionalityDef[];
  affectors?: AffectorDeclaration[];
  affectorBundles?: AffectorGroup[];
  revealTriggers?: RevealTrigger[];
  extra?: ExtraCompound;
}

export type EnhancementRevealCondition = Condition | ConditionGroup;
