/** Pure Legacy declaration-to-token policy; no runtime owner or player state dependency. */
import type { ColorGroupDef } from '../../../data-services/contracts/color';
import type { ColorGroupId } from '../../types/character';
import type { ThemeDef } from '../../../engine/types/theme';
import type { ThemeTokens } from '../../../engine/core/theme-runtime';
import { SYSTEM_DEFAULT_PRIMARY } from '../../../engine/core/theme-defaults';
import { MIN_CONTRAST, THEME_LIGHTNESS_THRESHOLD, adjustHsl, contrastRatio, hslCss, themeSurfaceInk, toHsl, type Hsl, type HslAdjust } from '../../../engine/core/color';
import { legacyGroupSlots, legacyRoleColors } from '../../../engine/theme-next/palette-document';

/**
 * 由 primary 派生整套 UI token（确定性：同输入同输出）。
 * 主题面浅/深（HSL 明度 > THEME_LIGHTNESS_THRESHOLD）走框架契约 1：
 * 浅底 → bg/bgAlt 近白 + text 近黑；深底 → 反之。
 * bgAlt 相对主色做 +12° 色相偏移。
 * 聊天气泡左(NPC)/右(Player)底色不同且各带派生文字色，确保对比清晰。
 */
export function deriveThemeTokens(primary: string): Record<string, string> {
  // 非法输入回退系统默认色，而不是假造一组 HSL
  const base: Hsl = toHsl(primary) ?? toHsl(SYSTEM_DEFAULT_PRIMARY)!;
  const light = base.l > THEME_LIGHTNESS_THRESHOLD;
  const derive = (adjust: HslAdjust): string => hslCss(base, adjust) ?? SYSTEM_DEFAULT_PRIMARY;
  const npcHsl = adjustHsl(base, { saturationScale: 0.5, minSaturation: 0.14, lightness: light ? 0.34 : 0.26 })!;
  return {
    primary,
    primaryDim: derive({ saturationScale: 0.7, lightnessScale: light ? 0.85 : 1.15 }),
    bg: derive({ saturationScale: 0.12, lightness: light ? 0.96 : 0.12 }),
    bgAlt: derive({ hueShift: 12, saturationScale: 0.15, lightness: light ? 0.90 : 0.17 }),
    text: derive({ saturationScale: 0.08, lightness: light ? 0.15 : 0.92 }),
    textDim: derive({ saturationScale: 0.08, lightness: light ? 0.40 : 0.65 }),
    border: derive({ saturationScale: 0.20, lightness: light ? 0.82 : 0.28 }),
    accent: primary,
    panel: '#ffffff',
    playerBubble: primary,
    playerBubbleText: themeSurfaceInk(base),
    npcBubble: hslCss(npcHsl) ?? primary,
    npcBubbleText: themeSurfaceInk(npcHsl),
  };
}

/** 色彩组主色位色值（role==='primary'，无则首个 slot；空组返回 undefined）。 */
export function primaryColorOf(group: ColorGroupDef): string | undefined {
  const slots=legacyGroupSlots(group);
  const slot = slots.find(s => s.role === 'primary') ?? slots[0];
  return legacyRoleColors(group).primary??slot?.color;
}

/**
 * 解析色彩组的最终 token 表（唯一主题解析路径）：
 * group.theme 显式覆盖 > primary 派生 > 默认 primary；
 * primary 缺省取主色位色值。
 * CT-04 对比度防呆：text/bg 对不足阈值时翻转 text 深浅。
 */
export function resolveTheme(group: ColorGroupDef): Record<string, string> {
  const explicit={...group.theme,...legacyRoleColors(group)};
  const primary = explicit['primary'] ?? primaryColorOf(group) ?? SYSTEM_DEFAULT_PRIMARY;
  const tokens = { ...deriveThemeTokens(primary) };
  if (explicit) {
    for (const [key, value] of Object.entries(explicit)) {
      if (value != null) tokens[key] = value;
    }
  }
  const fg = tokens['text'];
  const bg = tokens['bg'];
  if (fg && bg && contrastRatio(fg, bg) < MIN_CONTRAST) {
    const bgL = toHsl(bg)?.l ?? 0.5;
    const flipped = bgL > THEME_LIGHTNESS_THRESHOLD ? 'hsl(0 8% 10%)' : 'hsl(0 0% 94%)';
    if (contrastRatio(flipped, bg) > contrastRatio(fg, bg)) tokens['text'] = flipped;
  }
  return tokens;
}

// ============================================================================
// ColorGroup / ThemeDef → theme-tree 快速映射（token 贡献）
//
// 每个实体（角色对话 / Area / Spot / Talklet·Story / 自定义主题）都可把自身
// 解析为一组 token 贡献，填入全局参考 theme-tree（见 theme-runtime 分层合并）。
// ColorGroup 直接 resolveTheme；ThemeDef = 引用组打底 + tokens 局部覆盖。
// ============================================================================

/**
 * ThemeDef（声明式主题：引用 ColorGroup 打底 + 局部覆盖）→ token 贡献。
 * 供 Area / 学生对话 / Spot / 自定义主题统一复用同一条解析路径。
 */
export function themeContributionFromThemeDef(
  theme: ThemeDef | undefined,
  getGroup: (id: ColorGroupId) => ColorGroupDef | undefined,
): ThemeTokens {
  if (!theme) return {};
  const tokens: ThemeTokens = {};
  if (theme.colorGroupId) {
    const group = getGroup(theme.colorGroupId);
    if (group) Object.assign(tokens, resolveTheme(group));
  }
  if (theme.tokens) Object.assign(tokens, theme.tokens);
  Object.assign(tokens,legacyRoleColors(theme,theme.colorGroupId?getGroup(theme.colorGroupId):undefined));
  return tokens;
}
