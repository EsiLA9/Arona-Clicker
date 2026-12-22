// ============================================================
// ui/selector-theme.ts — Init / GlobalEnh 选择页主题只读投影
//
// 选择页的聚焦只是表现状态，不进入 RuntimeThemeManager 的场景栈。
// 本模块把实体主题、Init 快照阶段和当前 Area 合成为局部 ThemeTree /
// BackgroundView，供 selector-page 渲染与轻量过渡使用。
// ============================================================

import type { EnhancementDef } from '../../data-services/contracts/enhancement';
import { nextTheme, nextVars, surfaceInk, withGroup } from './next-surface';
import type { BackgroundLayerDef, ThemeDef, ThemeNodeName } from '../../engine/types/theme';
import { composeThemeBackground, type ResolvedTheme } from '../../engine/core/theme-runtime';
import { SYSTEM_DEFAULT_PRIMARY } from '../../engine/core/theme-defaults';
import { deriveThemeTokens, entityKeyOf } from '../../arona-clicker/services/progression/color-system';
import { INK_ON_DARK, rgbTriplet } from '../../engine/core/color';
import { getEnhancementReveal } from '../components/tooltip/tooltip-reveal';
import { createUIContext, type UIContext } from '../runtime/context';
import { buildBackgroundView, renderBackground, type BackgroundView } from './background-service';
import { backgroundInkService } from './background-color';
import { buildThemeTree, themeTreeToInlineStyle, type ThemeTree } from './theme-tree';
import { buildPresentationView, type PresentationView } from './presentation-service';

/** 选择页节点类型：世界线或全局强化。两种节点共用一张画布，但详情与命令各走各的边界。 */
export type SelectorNodeKind = 'init' | 'global-enh';

/** 节点呈现态：仅由只读揭示 / 拥有 / 可购买结果投影，不写回存档。 */
export type SelectorNodeState = 'owned' | 'active' | 'buyable' | 'locked' | 'fog';

export type SelectorVariantId = 'new' | 'active' | 'advanced' | 'completed' | 'warning' | 'locked' | 'available';

export interface SelectorBackgroundContext {
  sceneId: string;
  variantId: SelectorVariantId;
  kind: SelectorNodeKind;
  focusedEntityId: string | null;
  activeInitId: string | null;
  currentAreaId: string | null;
  transitionKey: string;
}

export interface SelectorThemeProjection {
  context: SelectorBackgroundContext;
  resolvedTheme: ResolvedTheme;
  theme?: ThemeDef;
  tree: ThemeTree;
  inlineStyle: string;
  background: BackgroundView;
  /** 当前聚焦主题提供的顶栏宿主视图；没有声明时回退运行时顶栏表现。 */
  presentation: PresentationView;
}

const FALLBACK_PRIMARYS = [
  '#3b82f6', '#0ea5e9', '#6366f1', '#8b5cf6', '#db2777', '#e11d48',
  '#ea580c', '#ca8a04', '#059669', '#0f766e',
] as const;

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** 无声明主题时按实体 ID 稳定选取一个回退主色，不使用随机数。 */
export function selectorFallbackPrimary(kind: SelectorNodeKind, id: string | null): string {
  const seed = `${kind}:${id ?? 'empty'}`;
  return FALLBACK_PRIMARYS[stableHash(seed) % FALLBACK_PRIMARYS.length];
}

function activeInitId(ctx: UIContext): string | null {
  const active = ctx.view.activeInit || ctx.game.state.activeInit;
  if (active) return active;
  const visited = ctx.game.state.visitedInits ?? [];
  for (let index = visited.length - 1; index >= 0; index -= 1) {
    if (ctx.world.inits.has(visited[index])) return visited[index];
  }
  return null;
}

/** 选择页无显式选中项时，优先恢复最近访问过的 Init。 */
export function preferredInitId(ctx: UIContext): string | null {
  return activeInitId(ctx);
}

function progressData(ctx: UIContext, initId: string): {
  visitedAreas: readonly string[];
  totalFrames: number;
  storyCount: number;
  spotLevels: Readonly<Record<string, number>>;
  currentAreaId: string | null;
} {
  const active = (ctx.view.activeInit || ctx.game.state.activeInit) === initId;
  const snapshot = ctx.game.state.initSnapshots?.[initId];
  if (active) {
    return {
      visitedAreas: ctx.view.visitedAreas,
      totalFrames: ctx.view.totalFrames,
      storyCount: ctx.view.storyLog.length,
      spotLevels: ctx.view.spotLevels,
      currentAreaId: ctx.view.currentAreaId,
    };
  }
  return {
    visitedAreas: snapshot?.visitedAreas ?? [],
    totalFrames: snapshot?.totalFrames ?? 0,
    storyCount: snapshot?.storyLog.length ?? 0,
    spotLevels: snapshot?.spotLevels ?? {},
    currentAreaId: snapshot?.currentAreaId ?? null,
  };
}

/** Init 的状态只按快照/当前运行快照离散化，避免随单个资源或 Tick 换色。 */
export function selectorInitVariant(ctx: UIContext, initId: string): Extract<SelectorVariantId, 'new' | 'active' | 'advanced' | 'completed' | 'warning'> {
  const entered = (ctx.game.state.visitedInits ?? []).includes(initId)
    || (ctx.view.activeInit || ctx.game.state.activeInit) === initId
    || !!ctx.game.state.initSnapshots?.[initId];
  if (!entered) return 'new';

  const data = progressData(ctx, initId);
  const areaIds = ctx.world.areasOfInit(initId);
  const spotIds = areaIds.flatMap(areaId => ctx.world.spotsOfArea(areaId));
  const allAreasVisited = areaIds.length > 0 && areaIds.every(areaId => data.visitedAreas.includes(areaId));
  const allSpotsMaxed = spotIds.length > 0 && spotIds.every(spotId => {
    const def = ctx.world.spots.get(spotId);
    return (data.spotLevels[spotId] ?? 0) >= (def?.maxLevel ?? 1);
  });
  if (allAreasVisited && allSpotsMaxed) return 'completed';

  // 选择页也可能从仍在播放剧情的游戏中打开；这是需要提醒玩家的离散状态。
  if ((ctx.view.activeInit || ctx.game.state.activeInit) === initId && ctx.view.currentStory) return 'warning';
  const advanced = data.totalFrames > 0
    || data.storyCount > 0
    || data.visitedAreas.length > 1
    || Object.values(data.spotLevels).some(level => level > 1);
  return advanced ? 'advanced' : 'active';
}

function selectorEnhancementVariant(ctx: UIContext, enhancement: EnhancementDef): Extract<SelectorVariantId, 'locked' | 'available' | 'active'> {
  const stage = getEnhancementReveal(ctx, enhancement).stage;
  if (stage === 'owned') return 'active';
  if (stage === 'purchaseable') return 'available';
  return 'locked';
}

function declaredTheme(ctx: UIContext, kind: SelectorNodeKind, id: string | null): { theme?: ThemeDef; kind: 'init' | 'enhancement' } {
  if (kind === 'init') {
    const init = id ? ctx.world.inits.get(id) : undefined;
    return { theme: init?.theme, kind: 'init' };
  }
  const enhancement = id ? ctx.game.registry.enhancements.get(id) : undefined;
  return { theme: enhancement?.theme, kind: 'enhancement' };
}

function selectedTheme(ctx: UIContext, kind: SelectorNodeKind, id: string | null): { theme?: ThemeDef; kind: 'init' | 'enhancement' } {
  const declared = declaredTheme(ctx, kind, id);
  if (!id) return declared;
  const override = ctx.game.colorSystem.entityThemeOverride(ctx.game.state, entityKeyOf(declared.kind, id));
  return { theme: override ?? declared.theme, kind: declared.kind };
}

function areaTheme(ctx: UIContext, areaId: string | null): ThemeDef | undefined {
  if (!areaId) return undefined;
  const area = ctx.world.areas.get(areaId);
  if (!area) return undefined;
  return ctx.game.colorSystem.entityThemeOverride(ctx.game.state, entityKeyOf('area', areaId)) ?? area.theme;
}

function themePrimary(ctx: UIContext, theme: ThemeDef | undefined, contribution: Record<string, string>, fallback: string): string {
  if (contribution.primary) return contribution.primary;
  if (theme?.palette?.[0]) return theme.palette[0];
  if (theme?.colorGroupId) {
    const group = ctx.game.colorSystem.getGroup(theme.colorGroupId);
    const primary = group?.theme?.primary ?? group?.slots.find(slot => slot.role === 'primary')?.color ?? group?.slots[0]?.color;
    if (primary) return primary;
  }
  return fallback;
}

function themeTokens(ctx: UIContext, theme: ThemeDef | undefined, fallback: string): { tokens: Record<string, string>; primary: string; palette: string[] } {
  const contribution = ctx.game.colorSystem.themeFromThemeDef(theme);
  const primary = themePrimary(ctx, theme, contribution, fallback);
  const tokens = { ...deriveThemeTokens(primary), ...contribution };
  const groupPalette = theme?.colorGroupId
    ? ctx.game.colorSystem.getGroup(theme.colorGroupId)?.slots.map(slot => slot.color)
    : undefined;
  const palette = theme?.palette?.length
    ? [...theme.palette]
    : groupPalette?.length
      ? groupPalette
      : [primary];
  return { tokens, primary, palette };
}

function colorThemePresent(theme: ThemeDef | undefined, contribution: Record<string, string>): boolean {
  return !!theme && (!!theme.colorGroupId || !!theme.palette?.length || Object.keys(contribution).length > 0 || Object.keys(theme.nodes ?? {}).length > 0);
}

function backgroundLayers(theme: ThemeDef | undefined, variantId: SelectorVariantId): readonly BackgroundLayerDef[] {
  const variant = theme?.backgroundVariants?.find(candidate => candidate.id === variantId);
  if (variant) return variant.layers;
  return theme?.background ?? [];
}

/** 与 RuntimeThemeManager 相同的“有 id 替换、匿名追加”合并规则。 */
export function mergeSelectorBackgrounds<T extends { id?: string }>(...views: readonly { layers: readonly T[] }[]): { layers: T[] } {
  const layers: T[] = [];
  const byId = new Map<string, number>();
  for (const view of views) {
    for (const layer of view.layers) {
      if (layer.id) {
        const index = byId.get(layer.id);
        if (index !== undefined) {
          layers[index] = layer;
          continue;
        }
        byId.set(layer.id, layers.length);
      }
      layers.push(layer);
    }
  }
  return { layers };
}

function localTreeStyle(tree: ThemeTree): string {
  return themeTreeToInlineStyle(tree);
}

/**
 * 给投影背景附上「选择页投影作用域」的真值：
 * tree 就是写进顶栏/视口/圆盘的局部变量表，合成色与宿主文字色都以它为准。
 */
function withScopeVars(view: BackgroundView, vars: ThemeTree): BackgroundView {
  return {
    layers: view.layers,
    themeVars: vars,
    systemColorLayerIgnored: view.systemColorLayerIgnored,
    get ink() {
      return backgroundInkService.ink(view.layers, {
        lookup: vars,
        ignoreLayerIds: view.systemColorLayerIgnored ? ['system-color-background'] : [],
      });
    },
  };
}

export function projectSelectorTheme(ctx: UIContext, kind: SelectorNodeKind, focusedEntityId: string | null): SelectorThemeProjection {
  const resumeId = activeInitId(ctx);
  const focusId = focusedEntityId ?? (kind === 'init' ? resumeId : null);
  const initVariant = kind === 'init' && focusId ? selectorInitVariant(ctx, focusId) : null;
  const enhancement = kind === 'global-enh' && focusId ? ctx.game.registry.enhancements.get(focusId) : undefined;
  const variantId: SelectorVariantId = initVariant ?? (enhancement ? selectorEnhancementVariant(ctx, enhancement) : 'new');
  const selected = selectedTheme(ctx, kind, focusId);
  const runtime = ctx.game.colorSystem.selectorBaseTheme();
  const runtimePrimary = runtime.tokens.primary ?? runtime.palette[0] ?? SYSTEM_DEFAULT_PRIMARY;
  const baseTokens = { ...deriveThemeTokens(runtimePrimary), ...runtime.tokens };
  const fallbackPrimary = selectorFallbackPrimary(kind, focusId);
  const focus = themeTokens(ctx, selected.theme, selected.theme ? runtimePrimary : fallbackPrimary);
  // 未声明主题的实体只覆盖强调色；页面底色 / 正文 / 面板继续沿用选择页基底，
  // 避免在图上切换节点时整页被派生出的深色 token 覆盖。
  const tokens = { ...baseTokens };
  if (selected.theme) {
    Object.assign(tokens, focus.tokens);
  } else {
    tokens.primary = fallbackPrimary;
    tokens.accent = fallbackPrimary;
    if (focus.tokens.primaryDim) tokens.primaryDim = focus.tokens.primaryDim;
  }
  let palette = selected.theme ? focus.palette : [fallbackPrimary];
  const nodeOverrides = new Map(Object.entries(runtime.nodeOverrides) as [ThemeNodeName, string][]);
  for (const [node, value] of Object.entries(selected.theme?.nodes ?? {})) nodeOverrides.set(node as ThemeNodeName, value);

  const data = focusId && kind === 'init' ? progressData(ctx, focusId) : undefined;
  const includeResumedArea = ctx.selectorThemePolicy?.includeResumedArea !== false;
  const currentAreaId = includeResumedArea && resumeId && data && focusId === resumeId
    ? data.currentAreaId
    : null;
  const currentArea = currentAreaId && kind === 'init' ? areaTheme(ctx, currentAreaId) : undefined;
  const areaContribution = ctx.game.colorSystem.themeFromThemeDef(currentArea);
  if (currentArea && colorThemePresent(currentArea, areaContribution)) {
    const area = themeTokens(ctx, currentArea, tokens.primary ?? runtimePrimary);
    Object.assign(tokens, area.tokens);
    palette = area.palette;
  }
  for (const [node, value] of Object.entries(currentArea?.nodes ?? {})) nodeOverrides.set(node as ThemeNodeName, value);

  const themeColorBackgroundIgnored = (theme: ThemeDef | undefined): boolean | undefined => {
    if (!theme) return undefined;
    return theme.systemColorLayerIgnored
      ?? (theme.colorGroupId ? ctx.game.colorSystem.getGroup(theme.colorGroupId)?.systemColorLayerIgnored : undefined);
  };
  const systemColorLayerIgnored = themeColorBackgroundIgnored(currentArea)
    ?? themeColorBackgroundIgnored(selected.theme)
    ?? runtime.systemColorLayerIgnored;

  const adapt=(t:ThemeDef)=>withGroup(t,t.colorGroupId?ctx.game.colorSystem.getGroup(t.colorGroupId as import('../../engine/types/character').ColorGroupId):undefined);
  if(ctx.background.next && selected.theme) {
    const local=adapt(selected.theme);
    const resolved=currentArea ? nextTheme(adapt(currentArea),local) : nextTheme(local);
    Object.assign(tokens,resolved.tokens);
    palette=[resolved.nodes.primary,resolved.nodes.active];
    nodeOverrides.clear();
    for(const [key,value] of Object.entries(resolved.nodes)) nodeOverrides.set(key as ThemeNodeName,value);
  }
  const primary = tokens.primary ?? focus.primary ?? runtimePrimary;
  const tree = buildThemeTree(tokens, primary, palette, nodeOverrides);
  const focusPresentation = buildPresentationView(selected.theme?.presentation, ctx.game.pics, {
    evaluateCondition: condition => ctx.game.conditionSystem.evaluateExpr(condition, ctx.game.state),
  });
  // 选择页只覆盖当前聚焦主题实际声明的顶栏宿主；未声明时保留玩家/运行时主题的顶栏配置。
  const presentation = focusPresentation.hasHost('header.button') || focusPresentation.hasHost('header')
    ? focusPresentation
    : ctx.presentation;
  const baseBackground = ctx.background.layers.length > 0
    ? ctx.background
    : buildBackgroundView(runtime.background, ctx.game.pics, baseTokens);
  const focusDefs = backgroundLayers(selected.theme, variantId);
  const focusBackground = focusDefs.length > 0
    ? buildBackgroundView(focusDefs, ctx.game.pics, tokens)
    : { layers: [] };
  const areaDefs = currentArea?.background ?? [];
  const areaBackground = areaDefs.length > 0
    ? buildBackgroundView(areaDefs, ctx.game.pics, tokens)
    : { layers: [] };
  const sceneId = focusId
    ? `${kind === 'init' ? 'init' : 'enhancement'}:${focusId}`
    : `selector:${kind}`;
  const transitionKey = [sceneId, variantId, resumeId ?? '', currentAreaId ?? ''].join('|');
  const context: SelectorBackgroundContext = {
    sceneId,
    variantId,
    kind,
    focusedEntityId: focusId,
    activeInitId: resumeId,
    currentAreaId,
    transitionKey,
  };
  const background = withScopeVars({
    layers: composeThemeBackground(mergeSelectorBackgrounds(baseBackground, focusBackground, areaBackground).layers),
    systemColorLayerIgnored,
  }, tree);
  if(ctx.background.next) {
    background.next=true;
    if(selected.theme) Object.assign(tree,nextVars(Object.fromEntries(nodeOverrides) as Record<ThemeNodeName,string>));
  }
  const canvasInk = ctx.background.next ? surfaceInk(background,tree).text : background.ink?.text ?? INK_ON_DARK;
  tree['--ink-on-canvas'] = canvasInk;
  tree['--muted-on-canvas'] = `color-mix(in srgb, ${canvasInk} 58%, transparent)`;
  return {
    context,
    resolvedTheme: {
      ...runtime, tokens, palette, nodeOverrides: Object.fromEntries(nodeOverrides),
      background: composeThemeBackground(mergeSelectorBackgrounds(
        { layers: runtime.background }, { layers: focusDefs }, { layers: areaDefs },
      ).layers),
      systemColorLayerIgnored,
      presentation: presentation === focusPresentation ? selected.theme?.presentation ?? {} : runtime.presentation,
    },
    theme: selected.theme,
    tree,
    inlineStyle: localTreeStyle(tree),
    background,
    presentation,
  };
}

/** 为选择页顶栏建立局部只读上下文，不把聚焦主题写回运行时场景栈。 */
export function createSelectorPresentationContext(ctx: UIContext, projection: SelectorThemeProjection): UIContext {
  // 必须用「选择页投影背景」而非 ctx.background（游戏页运行时背景）：
  // 顶栏变量表是 projection.tree，按钮底色（--ui-button-bg → --theme-node-panel-light）
  // 在这个局部作用域求值；拿运行时 token 判深浅会得出与渲染相反的文字色。
  return createUIContext(ctx.game, projection.background, projection.presentation);
}

/** 选择页专用超级背景内的双缓冲 HTML 外壳；背景层仍由 background-service 统一安全渲染。 */
export function renderSelectorSceneLayer(
  ctx: UIContext,
  projection: SelectorThemeProjection | null,
  slot: 'current' | 'next',
): string {
  if (!projection) {
    return `<div class="selector-scene-background selector-scene-background-${slot}" data-selector-scene-slot="${slot}" data-selector-transition-key="" aria-hidden="true"></div>`;
  }
  return `<div class="selector-scene-background selector-scene-background-${slot}" data-selector-scene-slot="${slot}" data-selector-transition-key="${ctx.escapeHtml(projection.context.transitionKey)}" style="${ctx.escapeHtml(projection.inlineStyle)}" aria-hidden="true">${renderBackground(projection.background, 'selector-background')}</div>`;
}

export function selectorThemeStyle(projection: SelectorThemeProjection): string {
  return projection.inlineStyle;
}

export function selectorPrimaryRgb(primary: string): string {
  return rgbTriplet(primary);
}
