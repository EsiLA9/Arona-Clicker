/** Shared authored content materialization; rendering policies retain their own source selection. */
import type { Registry } from '../../../data-services/registry/registry';
import type { ThemeDef } from '../../../engine/types/theme';
import type { StoredCustomTheme } from '../../types/user-theme';

export function storedThemeDef(theme: StoredCustomTheme, base?: ThemeDef): ThemeDef {
  return {
    ...base,
    palette: theme.palette ?? base?.palette,
    paletteV2:theme.paletteV2??base?.paletteV2,
    roleColors:{...base?.roleColors,...theme.roleColors},
    tokens: { ...(base?.tokens ?? {}), ...(theme.tokens ?? {}) },
    nodes: { ...(base?.nodes ?? {}), ...(theme.nodes ?? {}) },
    background: theme.background ?? base?.background,
    systemColorLayerIgnored: theme.systemColorLayerIgnored ?? base?.systemColorLayerIgnored,
    presentation: theme.presentation ?? base?.presentation,
  };
}

export function customThemeBase(registry: Pick<Registry,'themeDesigns'>, theme: StoredCustomTheme): ThemeDef | undefined {
  if (theme.baseThemeRef?.kind === 'color-group' && theme.baseThemeRef.id) {
    return { colorGroupId: theme.baseThemeRef.id };
  }
  if (theme.baseThemeRef?.kind === 'theme-design' && theme.baseThemeRef.id) {
    return registry.themeDesigns.get(theme.baseThemeRef.id)?.theme;
  }
  return undefined;
}
