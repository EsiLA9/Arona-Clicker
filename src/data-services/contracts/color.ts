import type { PaletteSpecV2, PaintColor, Role } from '../../engine/theme-next/types';
import type { Condition, ConditionGroup } from '../../engine/types/expression';
import type { WearableAffectorDeclaration } from '../../engine/contracts/affector';
import type { ThemeDef, ThemeToken } from '../../engine/types/theme';
import type { ColorGroupId, EquipmentId } from '../../engine/types/character';

/** A reusable authored ThemeDef, not a player-owned ThemeDesign. */
export interface ThemeDeclaration {
  id: string;
  theme?: ThemeDef;
  /** @ref themes */
  baseThemeId?: string;
  /** @ref colorGroups */
  colorId?: string;
}
export type ResolvedThemeDeclaration=ThemeDeclaration & {theme:ThemeDef};

export interface ThemeDesignDef {
  id: string;
  name: string;
  description?: string;
  entityKey?: string;
  theme: ThemeDef;
  unlock?: Condition | ConditionGroup;
}

export type CompositionType = 'solid' | 'gradient' | 'duotone' | 'pie' | 'radial';
export type ColorGroupRole = 'primary' | 'secondary' | 'accent' | 'highlight' | 'shadow' | 'edge';

export interface ColorGroupSlot {
  role: ColorGroupRole;
  color: string;
}

export interface ColorGroupDef {
  id: ColorGroupId;
  name: string;
  description?: string;
  compositionType: CompositionType;
  slots: ColorGroupSlot[];
  /** @label 新版色板（具稳定 ID 的色槽） */
  paletteV2?: PaletteSpecV2;
  /** @label 新版语义色覆盖，支持色槽引用 */
  roleColors?: Partial<Record<Role, PaintColor>>;
  /** @label 忽略主题派生画布底层；显式背景图层仍参与显示 */
  systemColorLayerIgnored?: boolean;
  theme?: Partial<Record<ThemeToken, string>>;
  unlock?: Condition | ConditionGroup;
}

export interface ColorEquipmentDef {
  id: EquipmentId;
  name: string;
  description?: string;
  colorGroupId: ColorGroupId;
  /** Reversible continuous grants, never an activation-time reward. */
  whileEquipped?: WearableAffectorDeclaration[];
  themeId?: string;
  theme?: ThemeDef;
  unlock?: Condition | ConditionGroup;
  category?: 'common' | 'rare' | 'epic';
}
