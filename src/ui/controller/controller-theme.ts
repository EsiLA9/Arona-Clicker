// ============================================================
// ui/controller-theme.ts — UI 控制器：主题运行时注入
// 从 controller.ts 拆出：applyTheme / restoreThemeFloat
//   （theme-tree.ts 是纯色彩树/静态映射；本模块负责场景栈合并 +
//    CSS 变量注入的运行时逻辑）
// ============================================================

import { nextTheme, nextVars, surfaceInk, withGroup } from '../presentation/next-surface';
import { THEME_NODES, buildThemeTree, buildThemeVars, heroGradient, type ThemeTree, type ThemeVarName } from '../presentation/theme-tree';
import { INK_ON_DARK, rgbTriplet } from '../../engine/core/color';
import type { UIController } from './controller';
import { buildBackgroundView, renderBackground } from '../presentation/background-service';
import type { ResolvedTheme } from '../../engine/core/theme-runtime';
import { buildPresentationView, renderPresentationHostBackground } from '../presentation/presentation-service';
import { createThemeScopeCascade } from '../presentation/theme-cascade-service';
import { DEFAULT_PANEL_OPACITY } from '../presentation/presentation-config';
import { createUIContext, type UIContext } from '../runtime/context';
import { buildScopedThemeCompatibilityVars, buildScopedThemeNodeVars, buildThemeNodeVars, resolveThemeNodes, type ThemeNodeName } from '../presentation/theme-palette';
import { SYSTEM_DEFAULT_PRIMARY } from '../../engine/core/theme-defaults';
import { syncOuterBackground } from '../presentation/outer-background';
import { isReplayPresentationActive } from '../workspace/foreground-interaction';

/**
 * 主题浮窗跨 render 重建 #app 的存活：render 全量重建会销毁浮窗 DOM，
 * 这里在重建后依据持久化的开关键与位置重新打开并归位，使其不被其它 DOM 刷新干掉。
 */
export function restoreThemeFloat(ctrl: UIController): void {
  const float = ctrl.root.querySelector<HTMLElement>('[data-theme-float]');
  if (!float) return;
  float.classList.toggle('open', ctrl.themeFloatOpen);
  for (const button of ctrl.root.querySelectorAll<HTMLButtonElement>('#theme-palette-btn, [data-editor-workspace-action="theme"]')) {
    button.classList.toggle('is-active', ctrl.themeFloatOpen);
    button.dataset.themeState = ctrl.themeFloatOpen ? 'active' : 'inactive';
    button.setAttribute('aria-expanded', String(ctrl.themeFloatOpen));
  }
  if (ctrl.themeFloatOpen && ctrl.themeFloatPos) {
    float.style.left = `${ctrl.themeFloatPos.x}px`;
    float.style.top = `${ctrl.themeFloatPos.y}px`;
    float.style.right = 'auto';
  }
}

/**
 * 重建普通游戏页的单一主题选择：玩家选择优先；选择场景默认时使用当前 Area 的主题。
 * Init 主题只投影到外部 Init 选择页；通讯录学生对话会临时完整替代普通界面选择。
 */
export function syncRuntimeTheme(ctrl: UIController): void {
  if (ctrl.activeEditorTheme()) return;
  const channel = ctrl.panelState.storyReplay;
  ctrl.commands.activateStoryPresentation(channel?.owner === ctrl.panelState.conversationVariantId && !channel.completed
    ? channel.replayId ?? channel.owner : ctrl.panelState.conversationVariantId);
  const replayContext = isReplayPresentationActive(ctrl.panelState) ? ctrl.panelState.storyReplay?.context : undefined;
  const area = replayContext?.type === 'area' ? ctrl.game.registry.areas.get(replayContext.areaId) : undefined;
  const state = area
    ? { ...ctrl.game.state, activeInit: area.initId, currentAreaId: area.id }
    : ctrl.game.state;
  const conversationVariantId = replayContext?.type === 'chara'
    ? replayContext.characterId
    : ctrl.panelState.workspace?.type === 'contacts'
      ? ctrl.panelState.workspace.conversationVariantId
      : undefined;
  ctrl.commands.syncSelectedTheme(
    state,
    ctrl.game.userThemeService.capability().active,
    conversationVariantId,
  );
}

export function clearInjectedThemeVars(style: CSSStyleDeclaration): void {
  const prefixes = ['--ac-', '--ink-on-', '--muted-on-', '--theme-node-', '--theme-palette-', '--ui-'];
  // 从后向前删除，避免 CSSStyleDeclaration 删除后索引前移而跳过相邻变量。
  for (let i = style.length - 1; i >= 0; i--) {
    const key = style.item(i);
    if (prefixes.some(prefix => key.startsWith(prefix))) style.removeProperty(key);
  }
  for (const name of Object.keys(THEME_NODES) as ThemeVarName[]) style.removeProperty(`--${name}`);
  style.removeProperty('--hero-gradient');
  style.removeProperty('--theme-bg-gradient');
}

/**
 * 激活主题 → CSS 变量注入。
 * 运行时主题：当前唯一选中的主题完整提供界面内容。
 */
export function applyTheme(ctrl: UIController, syncRuntime = true): void {
  const style = document.documentElement.style;
  const writeRoot = !ctrl.nextTheme || !document.documentElement.hasAttribute('data-theme-next');
  if (writeRoot) clearInjectedThemeVars(style);
  if (syncRuntime) syncRuntimeTheme(ctrl);
  const { theme: resolved, background, presentation } = themeProjection(ctrl);
  const tokens = resolved.tokens;
  const pending:Record<string,string>={};
  const put=(key:string,value:string)=>{pending[key]=value;};
  // 引擎强制设色层：合并后的 token 注入为 --ac-*
  for (const [key, value] of Object.entries(tokens)) {
    put(`--ac-${key}`, value);
  }
  put('--ac-primary-rgb', rgbTriplet(tokens['primary'] ?? SYSTEM_DEFAULT_PRIMARY));
  // 界面语义层：由色彩树展开，引擎 --ac-* 优先、否则自动衍生；
  // 传入真实 tokens 使背景节点上的文字色（--ink-on-*）按背景明暗正确选白/黑
  const vars = buildThemeVars(tokens['primary'] ?? SYSTEM_DEFAULT_PRIMARY, {}, tokens);
  for (const [key, value] of Object.entries(vars)) {
    put(`--${key}`, value);
  }
  const palette = resolved.palette.length > 0 ? resolved.palette : [tokens['primary'] ?? SYSTEM_DEFAULT_PRIMARY];
  // 画布文字色按当前主题自身背景图层的合成色判定，而非只看 tokens.bg。
  if(!ctrl.nextTheme) ctrl.themeSource='Legacy';
  const ink = ctrl.nextTheme ? undefined : background.ink;
  put('--theme-palette-1', palette[0] ?? tokens['primary'] ?? SYSTEM_DEFAULT_PRIMARY);
  put('--theme-palette-2', palette[1] ?? palette[0] ?? tokens['primary'] ?? SYSTEM_DEFAULT_PRIMARY);
  const nodeOverrides = new Map(Object.entries(resolved.nodeOverrides) as [import('../presentation/theme-palette').ThemeNodeName, string][]);
  for (const [key, value] of Object.entries(buildThemeNodeVars({ colors: palette }, tokens, nodeOverrides))) {
    put(key, value);
  }
  const semantic = {
    '--ui-button-bg': 'var(--theme-node-panel-light)',
    '--ui-button-bg-active': 'var(--theme-node-active)',
    '--ui-button-text': 'var(--theme-node-text)',
    '--ui-button-text-active': 'var(--ink-on-active)',
    '--ui-warning': 'var(--theme-node-warning)',
    '--ui-danger': 'var(--theme-node-danger)',
    '--ui-success': 'var(--theme-node-success)',
  };
  for (const [key, value] of Object.entries(semantic)) put(key, value);
  const rootNodes = resolveThemeNodes({ colors: palette }, tokens, nodeOverrides);
  for (const [key, value] of Object.entries(buildScopedThemeCompatibilityVars(rootNodes))) put(key, value);
  const nextInk = ctrl.nextTheme ? surfaceInk(background,background.themeVars ?? {}) : undefined;
  if (ctrl.nextTheme) {
    for (const [key,value] of Object.entries(nextVars(rootNodes))) put(key,value);
  }
  document.documentElement.toggleAttribute('data-theme-protect',!!nextInk?.protect);
  document.documentElement.toggleAttribute('data-theme-next',ctrl.nextTheme);
  const canvasInk = nextInk?.protect ? '#ffffff' : nextInk?.text ?? ink?.text ?? INK_ON_DARK;
  put('--ink-on-canvas', canvasInk);
  put('--muted-on-canvas', `color-mix(in srgb, ${canvasInk} 58%, transparent)`);
  if (ctrl.nextTheme) put('--muted-on-canvas',canvasInk);
  for(const [key,value] of Object.entries(pending)) {
    if(style.getPropertyValue(key)!==value) style.setProperty(key,value);
  }
  applyThemeScopes(ctrl, tokens, palette, nodeOverrides, resolved.scopeNodeOverrides, resolved.presentation);
  // area-hero 横幅渐变（跟随主题 primary 的光晕）
  const hero=heroGradient(tokens['primary'] ?? SYSTEM_DEFAULT_PRIMARY, tokens);
  if(style.getPropertyValue('--hero-gradient')!==hero) style.setProperty('--hero-gradient',hero);
  // 主题变量重算后同步表现目标状态与文字颜色模式，避免状态属性滞留在默认态。
  const context = createUIContext(ctrl.game, background, presentation);
  refreshPresentationHostElementsIn(ctrl.root, context);
  refreshBackgroundElements(ctrl, context);
  const editor = ctrl.activeEditorTheme();
  if (editor) {
    const label = ctrl.root.querySelector('[data-story-editor-theme-label]');
    if (label) label.textContent = editor.label;
    ctrl.root.querySelectorAll<HTMLButtonElement>('[data-activate-group], [data-activate-custom-theme]').forEach(button => {
      const custom = button.hasAttribute('data-activate-custom-theme');
      const id = button.dataset.activateGroup;
      const active = custom ? editor.selection === 'custom' : id ? editor.selection === 'color-group' && editor.groupId === id : editor.selection === 'initial';
      button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active));
      if (custom) button.disabled = !editor.custom;
    });
  }
  ctrl.themeTool.publish(ctrl.nextTheme, ctrl.nextTheme ? ctrl.themeSource : resolved.layers.join(' · '),
    tokens.primary ?? SYSTEM_DEFAULT_PRIMARY);
}

/** UI-only theme selection; the gameplay theme remains owned by ColorSystem. */
export function uiTheme(ctrl: UIController): ResolvedTheme {
  const editor = ctrl.activeEditorTheme();
  if (editor) return editor.resolve();
  const runtime = ctrl.game.colorSystem.runtimeTheme();
  return (runtime.layers.includes('user-theme-preview') ? runtime : undefined)
    ?? ctrl.serviceThemeOverride
    ?? runtime;
}

function applyThemeScopes(ctrl: UIController, tokens: Record<string, string>, palette: string[], rootOverrides: ReadonlyMap<import('../presentation/theme-palette').ThemeNodeName, string>, scopeOverrides: Record<string, Partial<Record<import('../presentation/theme-palette').ThemeNodeName, string>>>, presentation: import('../../engine/types/theme').PresentationDef): void {
  const rootNodes = resolveThemeNodes({ colors: palette }, tokens, rootOverrides);
  const themeCascade = createThemeScopeCascade(rootNodes, scopeOverrides);
  ctrl.root.querySelectorAll<HTMLElement>('[data-theme-scope]').forEach(element => {
    const scope = element.dataset.themeScope ?? '';
    const inherited = themeCascade.nodesFor(scope);
    const panelRegion = scope === 'left' || scope.startsWith('left.')
      ? 'leftPanel'
      : scope === 'center' || scope.startsWith('center.')
        ? 'centerPanel'
        : scope === 'right' || scope.startsWith('right.')
          ? 'rightPanel'
          : undefined;
    if (panelRegion) {
      const panelHost = presentation.hosts?.find(host => host.id === panelRegion);
      const configured = panelHost?.opacity
        ?? presentation.panels?.find(panel => panel.region === panelRegion)?.opacity;
      element.style.setProperty('--theme-cluster-opacity', String(Math.max(0, Math.min(1, configured ?? DEFAULT_PANEL_OPACITY))));
      element.style.removeProperty('--theme-cluster-background');
    }
    if(ctrl.nextTheme) {
      for (const [key,value] of Object.entries(nextVars(inherited))) {
        if(element.style.getPropertyValue(key)!==value) element.style.setProperty(key,value);
      }
      return;
    }
    for (const [key, value] of Object.entries(buildScopedThemeNodeVars(inherited))) {
      element.style.setProperty(key, value);
    }
    for (const [key, value] of Object.entries(buildScopedThemeCompatibilityVars(inherited))) element.style.setProperty(key, value);
  });
}

/**
 * :root 实际注入的变量表（与 applyTheme 同一构造路径）。
 * 背景合成色服务用它求值 var()——只有这里才是 :root 作用域的真值。
 */
export function rootThemeVars(resolved: ResolvedTheme): ThemeTree {
  const primary = resolved.tokens['primary'] ?? SYSTEM_DEFAULT_PRIMARY;
  const palette = resolved.palette.length > 0 ? resolved.palette : [primary];
  const nodeOverrides = new Map(Object.entries(resolved.nodeOverrides) as [ThemeNodeName, string][]);
  return buildThemeTree(resolved.tokens, primary, palette, nodeOverrides);
}

function themeProjection(ctrl: UIController) {
  const editor = ctrl.activeEditorTheme();
  if (editor && !ctrl.nextTheme) return editor.projectViews();
  let theme = uiTheme(ctrl);
  if (ctrl.nextTheme) {
    const replay = isReplayPresentationActive(ctrl.panelState) ? ctrl.panelState.storyReplay?.context : undefined;
    const areaId = replay?.type === 'area' ? replay.areaId : ctrl.game.state.currentAreaId;
    const initId = !editor && ((areaId && ctrl.game.registry.areas.get(areaId)?.initId) || ctrl.game.state.activeInit);
    const init = initId ? ctrl.game.world.inits.get(initId)?.theme : undefined;
    const raw = theme.inputLayer;
    const group = theme.groupId ? ctrl.game.colorSystem.getGroup(theme.groupId) : undefined;
    const local = raw ? {tokens:raw.tokens, palette:raw.palette ? [...raw.palette] : undefined, nodes:raw.nodeOverrides}
      : theme.layers.length || editor || ctrl.serviceThemeOverride ? {tokens:theme.tokens,palette:theme.palette,nodes:theme.nodeOverrides} : {};
    const initGroup=init?.colorGroupId ? ctrl.game.colorSystem.getGroup(init.colorGroupId) : undefined;
    const colors = nextTheme(withGroup(local,group),init && withGroup(init,initGroup));
    ctrl.themeSource = [theme.layers.join(', '),initId,colors.sources.primary].filter(Boolean).join(' · ');
    theme = {...theme,tokens:colors.tokens,nodeOverrides:colors.nodes,palette:[colors.nodes.primary,colors.nodes.active]};
  }
  const background = buildBackgroundView(theme.background, ctrl.game.pics, theme.tokens,
    theme.systemColorLayerIgnored, theme.palette, ctrl.nextTheme
      ? {...rootThemeVars(theme),...nextVars(theme.nodeOverrides as Record<ThemeNodeName,string>)}
      : rootThemeVars(theme));
  if (ctrl.nextTheme) background.next=true;
  const presentation = buildPresentationView(theme.presentation, ctrl.game.pics, {
    evaluateCondition: condition => ctrl.game.conditionSystem.evaluate(condition, ctrl.game.state),
  });
  return { theme, background, presentation };
}

export function backgroundView(ctrl: UIController) {
  return themeProjection(ctrl).background;
}

export function presentationView(ctrl: UIController) {
  return themeProjection(ctrl).presentation;
}

export function createThemedUIContext(ctrl: UIController, ...options: [
  selectorThemePolicy?: Parameters<typeof createUIContext>[3], mapFlow?: Parameters<typeof createUIContext>[4],
  viewOverride?: Parameters<typeof createUIContext>[5],
]): UIContext {
  const { background, presentation } = themeProjection(ctrl);
  return createUIContext(ctrl.game, background, presentation, ...options);
}

/** Init / GlobalEnh 选择页共享的全局基底视图，不继承离开前的 Init、Area、Student 或剧情临时层。 */
export function selectorBaseBackgroundView(ctrl: UIController) {
  const theme = ctrl.game.colorSystem.selectorBaseTheme();
  const view = buildBackgroundView(
    theme.background,
    ctrl.game.pics,
    theme.tokens,
    theme.systemColorLayerIgnored,
    theme.palette,
    rootThemeVars(theme),
  );
  if(ctrl.nextTheme) view.next=true;
  return view;
}

export function selectorBasePresentationView(ctrl: UIController) {
  const theme = ctrl.game.colorSystem.selectorBaseTheme();
  return buildPresentationView(theme.presentation, ctrl.game.pics, {
    evaluateCondition: condition => ctrl.game.conditionSystem.evaluate(condition, ctrl.game.state),
  });
}

export function refreshPresentationHostElements(ctrl: UIController, hostIds?: readonly string[]): void {
  const context = createThemedUIContext(ctrl);
  refreshPresentationHostElementsIn(ctrl.root, context, hostIds);
}

/** 在指定只读上下文中刷新表现宿主；选择页用它投影聚焦主题而不污染运行时主题。 */
export function refreshPresentationHostElementsIn(root: ParentNode, context: UIContext, hostIds?: readonly string[]): void {
  const filter = hostIds ? new Set(hostIds) : undefined;
  root.querySelectorAll<HTMLElement>('[data-theme-host-id]').forEach(element => {
    const hostId = element.dataset.themeHostId;
    if (!hostId || (filter && !filter.has(hostId))) return;
    const current = element.querySelector<HTMLElement>(':scope > .presentation-host-background');
    const state = element.dataset.themeState === 'active'
      ? 'active'
      : element.dataset.themeState === 'disabled'
        ? 'disabled'
        : element.dataset.themeState === 'inactive'
          ? 'inactive'
          : 'default';
    const vars = context.background.next ? localSurfaceVars(element,context.background.themeVars) : undefined;
    const resolved = context.presentationHostState(hostId, state,vars);
    element.toggleAttribute('data-protect-ink',!!resolved.protection);
    if(element.dataset.themeTextMode!==resolved.textColorMode) element.dataset.themeTextMode = resolved.textColorMode;
    const hover=state==='inactive' ? context.presentationHostState(hostId,'active',vars) : undefined;
    element.toggleAttribute('data-protect-hover',!!hover?.protection);
    if (hover) {
      if(element.dataset.themeHoverTextMode!==hover.textColorMode) element.dataset.themeHoverTextMode=hover.textColorMode;
    } else delete element.dataset.themeHoverTextMode;
    const next = renderPresentationHostBackground(context, hostId, 'presentation-host-background', state);
    if (next) {
      if (context.background.next && ctrlSameBackground(current,next)) return;
      if (current) current.outerHTML = next;
      else element.insertAdjacentHTML('afterbegin', next);
    } else {
      current?.remove();
    }
  });
}

// Match inline variable inheritance without forcing layout via getComputedStyle.
function localSurfaceVars(element:HTMLElement,base:import('../../engine/core/color').VarLookup={}) {
  const vars:Record<string,string|undefined>={};
  for(let el:HTMLElement|null=element;el && el!==document.documentElement;el=el.parentElement) {
    for(let i=0;i<el.style.length;i++){
      const key=el.style.item(i);
      if(key.startsWith('--') && !(key in vars)) vars[key]=el.style.getPropertyValue(key);
    }
  }
  return {...base,...vars};
}

const renderedBackgrounds = new WeakMap<Element,string>();
function ctrlSameBackground(current:HTMLElement|null,next:string) {
  if(!current) return false;
  if(renderedBackgrounds.get(current)===next) return true;
  const template=document.createElement('template');
  template.innerHTML=next;
  if(!current.isEqualNode(template.content.firstElementChild)) return false;
  renderedBackgrounds.set(current,next);
  return true;
}

/** 仅更新已存在的背景节点，不重建游戏主体 DOM。 */
export function refreshBackgroundElements(ctrl: UIController, context = createThemedUIContext(ctrl)): void {
  syncOuterBackground(context.background);
  ctrl.root.querySelectorAll<HTMLElement>('.ui-cluster > .console-panel-background').forEach(current => {
    const cluster = current.parentElement;
    const scope = cluster?.dataset.themeScope;
    if (!scope) return;
    const [region, tab] = scope.split('.', 2);
    const hostId = region === 'left' ? `leftPanel.${tab ?? 'area'}` : region === 'center' ? `centerPanel.${tab ?? 'chat'}` : region === 'right' ? `rightPanel.${tab ?? 'spot'}` : undefined;
    if (!hostId) return;
    const background = scope === 'center.conversation'
      ? context.background
      : context.backgroundForHost(hostId);
    const html=renderBackground(background, 'console-panel-background');
    if(!ctrl.nextTheme || !ctrlSameBackground(current,html)) current.outerHTML=html;
  });
}
