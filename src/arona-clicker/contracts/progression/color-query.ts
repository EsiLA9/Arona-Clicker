import type { ThemeDisplayContext, ThemeSelection, ThemeInput } from '../presentation/theme-input';
import type { ColorGroupDef, ThemeDesignDef } from '../../../data-services/contracts/color';
import type { ColorGroupId } from '../../types/character';
import type { ThemeDef } from '../../../engine/types/theme';
import type { StoredCustomTheme } from '../../types/user-theme';
import type { PlayerState } from '../../types/state';
import type { ResolvedTheme, ThemeLayer, ThemeRuntimeDiagnostics, ThemeTokens } from '../../../engine/core/theme-runtime';

/** Stable entity address shared by color-slot queries and selection controls. */
export function entityKeyOf(kind: 'area'|'variant'|'init'|'enhancement',id:string):string {
  return `${kind}:${id}`;
}

/** Entity presentation consumes just selected raw declaration + swatch (no runtime layer owner). */
export interface EntityThemeReadPort {
  resolveEntityTheme(state: Readonly<PlayerState>, entityKey: string,
    opts?: { declaredTheme?: ThemeDef; equippedEquipmentId?: string | null }): {
    theme: ThemeDef | null; sourceKind: 'custom' | 'design' | 'equipment' | 'declared-default' | 'none';
    sourceId?: string; baseThemeRef?: StoredCustomTheme['baseThemeRef'];
  };
  themeSwatchColor(theme: ThemeDef): string | undefined;
}

export interface ColorEntityThemeOption {
  kind: 'default' | 'equipment' | 'design' | 'custom';
  id?: string;
  name: string;
  theme?: ThemeDef;
  swatch?: string;
  owned: boolean;
  active: boolean;
}

export interface ColorGroupDescription {
  autoConstructed: boolean;
  tokens: { key: string; value: string; source: 'defined' | 'derived' }[];
}

export interface ColorQueryPort {
  selectThemeInput(display:ThemeDisplayContext, selection?:ThemeSelection):ThemeInput;
  runtimeTheme(): ResolvedTheme;
  /** 选择页的全局基底：排除活动场景与剧情临时层，保留玩家/用户主题。 */
  selectorBaseTheme(): ResolvedTheme;
  runtimeThemeDiagnostics(target?: string): ThemeRuntimeDiagnostics;
  getGroup(groupId: ColorGroupId): ColorGroupDef | undefined;
  getAllGroups(): ColorGroupDef[];
  isGroupOwned(state: PlayerState, groupId: string): boolean;
  ownedGroups(state: PlayerState): ColorGroupDef[];
  describeGroup(def: ColorGroupDef): ColorGroupDescription;
  themeSwatchColor(theme: ThemeDef): string | undefined;
  scopeThemeTokens(scope: ThemeLayer['scope']): ThemeTokens;
  entityThemeOptions(state: PlayerState, entityKey: string, opts: { declaredTheme?: ThemeDef; equippedEquipmentId?: string | null }): ColorEntityThemeOption[];
  ownedDesigns(state: PlayerState, entityKey: string): ThemeDesignDef[];
  isDesignOwned(state: PlayerState, entityKey: string, designId: string): boolean;
  entityThemeOverride(state: PlayerState, entityKey: string, equippedEquipmentId?: string | null): ThemeDef | null;
  themeFromThemeDef(theme: ThemeDef | undefined): ThemeTokens;
}
