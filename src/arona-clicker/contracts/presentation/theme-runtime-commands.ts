import type { ThemeLayer } from '../../../engine/core/theme-runtime';
import type { PresentationDef, ThemeDef, ThemeToken } from '../../../engine/types/theme';
import type { PlayerState } from '../../types/state';
import type { UserThemeDraft } from '../../types/user-theme';
import type { RawThemeSource } from './theme-input';
import type { ColorGroupDef } from '../../../data-services/contracts/color';

/** Player-facing runtime commands, independent of the ColorSystem implementation. */
export interface ThemePreviewDraft {
  reach?: ThemeDef['reach']; palette?: string[]; paletteV2?: ThemeDef['paletteV2'];
  roleColors?: ThemeDef['roleColors']; paletteUiEnabled?: boolean[];
  systemColorLayerIgnored?: boolean; backgroundLayerOrder?: string[];
  tokens?: Partial<Record<ThemeToken, string>>; nodes?: ThemeDef['nodes'];
  scopes?: UserThemeDraft['scopes']; background?: ThemeDef['background']; presentation?: PresentationDef;
}
export interface ThemeRuntimeCommands {
  syncSelectedTheme(state: PlayerState, customThemeAvailable?: boolean, conversationVariantId?: string | null): void;
  pushEphemeralTheme(layer: ThemeLayer): string;
  popEphemeralTheme(id: string): void;
  setUserThemePreview(draft: ThemePreviewDraft | null): void;
}
/** Author editor supplies a raw Next source and lazy Legacy materializer; no runtime manager leaks out. */
export interface ThemeSourceEditorPort {
  getGroup(id: string): ColorGroupDef | undefined;
  setExclusiveThemePreview(layer: ThemeLayer | null, raw?: RawThemeSource, legacyFactory?: () => ThemeLayer): void;
}
