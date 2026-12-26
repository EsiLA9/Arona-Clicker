import {syncEditorThemeControls} from './editor-theme-controls';
// ============================================================
// ui/controller-theme.ts — UI 控制器：主题运行时注入
// 从 controller.ts 拆出：applyTheme / restoreThemeFloat
//   （theme-tree.ts 是纯色彩树/静态映射；本模块负责场景栈合并 +
//    CSS 变量注入的运行时逻辑）
// ============================================================

import { THEME_NODES, buildThemeTree, buildThemeVars, heroGradient, type ThemeTree, type ThemeVarName } from '../presentation/theme-tree';
import { INK_ON_DARK, rgbTriplet } from '../../engine/core/color';
import type { GameReadModel,GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { PanelState } from '../workspace/panel-state';
import type { GamePagePreference } from '../workspace/game-page-contracts';
import type { BackgroundView,PresentationView } from '../presentation/view-contracts';
import type { StoryAuthoringPreviewProjection } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { ThemeInput } from '../../arona-clicker/contracts/presentation/theme-input';
import type { LabSurfaceDiagnostic } from './theme-lab-draft';

type ContextArgs=[selectorThemePolicy?:Parameters<typeof createUIContext>[3],viewOverride?:Parameters<typeof createUIContext>[4]];
interface EditorThemeProjection {
  readonly controlSelection:{readonly selection:'initial'|'scene'|'color-group'|'custom';readonly groupId?:string;readonly label:string;readonly hasCustom:boolean};
  resolve():ResolvedTheme;
  projectViews():{theme:ResolvedTheme;background:BackgroundView;presentation:PresentationView};
}
/** Composition-only reads and publication. Legacy owns actual CSS and host updates. */
export interface ThemeProjectionHost {
  readonly root:HTMLElement;
  readonly game:GameReadModel;
  readonly commands:Pick<GameCommands,'activateStoryPresentation'|'syncSelectedTheme'>;
  readonly panelState:Pick<PanelState,'storyReplay'|'conversationVariantId'|'workspace'>;
  readonly nextTheme:boolean;
  readonly gamePageRenderer:GamePagePreference;
  readonly preferredNextTheme:boolean;
  readonly themeFloatOpen:boolean;
  readonly themeFloatPos:{x:number;y:number}|null;
  readonly serviceThemeOverride:ResolvedTheme|undefined;
  activeEditorTheme():EditorThemeProjection|undefined;
  applyMountedNextPageTheme():void;
  createNextGamePageContext(...args:ContextArgs):UIContext;
  readonly themeSession:{refresh():boolean;context(selector:undefined,...args:ContextArgs):UIContext;readScene():ThemeInput};
  readonly themeTool:{publish(next:boolean,source:string,primary:string,input?:ThemeInput,diagnostics?:readonly LabSurfaceDiagnostic[],preferredNext?:boolean):void};
  setThemeSource(value:string):void;
  previewProjection():StoryAuthoringPreviewProjection|null;
}
import { buildBackgroundView } from '../presentation/background-service';
import type { ResolvedTheme } from '../../engine/core/theme-runtime';
import { buildPresentationView, refreshLegacyHostVisual } from '../presentation/presentation-service';
import { createThemeScopeCascade } from '../presentation/theme-cascade-service';
import { createUIContext, type UIContext } from '../runtime/context';
import { buildScopedThemeCompatibilityVars, buildScopedThemeNodeVars, buildThemeNodeVars, resolveThemeNodes, type ThemeNodeName } from '../presentation/theme-palette';
import { SYSTEM_DEFAULT_PRIMARY } from '../../engine/core/theme-defaults';
import { syncOuterBackground } from '../presentation/outer-background';
import { refreshPreviewLegacyTheme } from '../story-editor/preview-view';
import { isReplayPresentationActive } from '../workspace/foreground-interaction';

/**
 * 主题浮窗跨 render 重建 #app 的存活：render 全量重建会销毁浮窗 DOM，
 * 这里在重建后依据持久化的开关键与位置重新打开并归位，使其不被其它 DOM 刷新干掉。
 */
export function restoreThemeFloat(ctrl: ThemeProjectionHost): void {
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
export function syncRuntimeTheme(ctrl: ThemeProjectionHost,forceLegacy=false): void {
  if (ctrl.activeEditorTheme() || !forceLegacy&&(ctrl.nextTheme||ctrl.gamePageRenderer==='next')) return;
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
export function applyTheme(ctrl: ThemeProjectionHost, syncRuntime = true): void {
  if(ctrl.gamePageRenderer==='next'){ctrl.applyMountedNextPageTheme();return;}
  if(ctrl.nextTheme){ctrl.themeSession.refresh();return;}
  const style=ctrl.root.ownerDocument.documentElement.style;
  clearInjectedThemeVars(style);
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
  const ink=background.ink;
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
  const canvasInk=ink?.text ?? INK_ON_DARK;
  put('--ink-on-canvas',canvasInk);
  put('--muted-on-canvas', `color-mix(in srgb, ${canvasInk} 58%, transparent)`);
  for(const [key,value] of Object.entries(pending)) {
    if(style.getPropertyValue(key)!==value) style.setProperty(key,value);
  }
  applyThemeScopes(ctrl, tokens, palette, nodeOverrides, resolved.scopeNodeOverrides);
  // area-hero 横幅渐变（跟随主题 primary 的光晕）
  const hero=heroGradient(tokens['primary'] ?? SYSTEM_DEFAULT_PRIMARY, tokens);
  if(style.getPropertyValue('--hero-gradient')!==hero) style.setProperty('--hero-gradient',hero);
  // 主题变量重算后同步表现目标状态与文字颜色模式，避免状态属性滞留在默认态。
  const context = createUIContext(ctrl.game, background, presentation);
  refreshPresentationHostElementsIn(ctrl.root, context);
  refreshBackgroundElements(ctrl, context);
  syncEditorThemeControls(ctrl.root, ctrl.activeEditorTheme()?.controlSelection);
  publishLegacyTheme(ctrl, resolved);
}

export function publishLegacyTheme(ctrl: ThemeProjectionHost, resolved: ResolvedTheme): void {
  ctrl.setThemeSource('Legacy');
  const preference=ctrl.preferredNextTheme;
  ctrl.themeTool.publish(false, preference && !ctrl.activeEditorTheme()
    ? 'Legacy · 当前内容使用旧界面（保留 Next 偏好）' : resolved.layers.join(' · '),
    resolved.tokens.primary ?? SYSTEM_DEFAULT_PRIMARY, ctrl.themeSession?.readScene(), [], preference);
}

/** UI-only theme selection; the gameplay theme remains owned by ColorSystem. */
export function uiTheme(ctrl: ThemeProjectionHost): ResolvedTheme {
  const editor = ctrl.activeEditorTheme();
  if (editor) return editor.resolve();
  const runtime = ctrl.game.colorSystem.runtimeTheme();
  return (runtime.layers.includes('user-theme-preview') ? runtime : undefined)
    ?? ctrl.serviceThemeOverride
    ?? runtime;
}

function applyThemeScopes(ctrl: ThemeProjectionHost, tokens: Record<string, string>, palette: string[], rootOverrides: ReadonlyMap<import('../presentation/theme-palette').ThemeNodeName, string>, scopeOverrides: Record<string, Partial<Record<import('../presentation/theme-palette').ThemeNodeName, string>>>): void {
  const rootNodes = resolveThemeNodes({ colors: palette }, tokens, rootOverrides);
  const themeCascade = createThemeScopeCascade(rootNodes, scopeOverrides);
  ctrl.root.querySelectorAll<HTMLElement>('[data-theme-scope]').forEach(element => {
    const scope = element.dataset.themeScope ?? '';
    const inherited = themeCascade.nodesFor(scope);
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

function themeProjection(ctrl: ThemeProjectionHost) {
  const editor = ctrl.activeEditorTheme();
  if(editor) return editor.projectViews();
  const theme=uiTheme(ctrl);
  const background=buildBackgroundView(theme.background,ctrl.game.pics,theme.tokens,theme.systemColorLayerIgnored,theme.palette,rootThemeVars(theme));
  const presentation = buildPresentationView(theme.presentation, ctrl.game.pics, {
    evaluateCondition: condition => ctrl.game.conditionSystem.evaluateExpr(condition, ctrl.game.state),
  });
  return { theme, background, presentation };
}

export function backgroundView(ctrl: ThemeProjectionHost) {
  return themeProjection(ctrl).background;
}

export function presentationView(ctrl: ThemeProjectionHost) {
  return themeProjection(ctrl).presentation;
}

export function createThemedUIContext(ctrl: ThemeProjectionHost, ...options: [
  selectorThemePolicy?: Parameters<typeof createUIContext>[3],
  viewOverride?: Parameters<typeof createUIContext>[4],
]): UIContext {
  // Workbench providers must read its candidate colors before the mounted page flag changes.
  if(ctrl.activeEditorTheme()&&ctrl.preferredNextTheme)return ctrl.themeSession.context(undefined,...options);
  if(ctrl.gamePageRenderer==='next')return ctrl.createNextGamePageContext(...options);
  if(ctrl.nextTheme)return ctrl.themeSession.context(undefined,...options);
  return createLegacyUIContext(ctrl,...options);
}
export function createLegacyUIContext(ctrl:ThemeProjectionHost,...options:[
  selectorThemePolicy?:Parameters<typeof createUIContext>[3],
  viewOverride?:Parameters<typeof createUIContext>[4],
]):UIContext{
  const {background,presentation}=themeProjection(ctrl);
  return createUIContext(ctrl.game,background,presentation,...options);
}

/** Init / GlobalEnh 选择页共享的全局基底视图，不继承离开前的 Init、Area、Student 或剧情临时层。 */
export function selectorBaseBackgroundView(ctrl: ThemeProjectionHost) {
  const theme = ctrl.game.colorSystem.selectorBaseTheme();
  const view = buildBackgroundView(
    theme.background,
    ctrl.game.pics,
    theme.tokens,
    theme.systemColorLayerIgnored,
    theme.palette,
    rootThemeVars(theme),
  );

  return view;
}

export function selectorBasePresentationView(ctrl: ThemeProjectionHost) {
  const theme = ctrl.game.colorSystem.selectorBaseTheme();
  return buildPresentationView(theme.presentation, ctrl.game.pics, {
    evaluateCondition: condition => ctrl.game.conditionSystem.evaluateExpr(condition, ctrl.game.state),
  });
}

export function refreshPresentationHostElements(ctrl: ThemeProjectionHost, hostIds?: readonly string[]): void {
  if(ctrl.gamePageRenderer==='next'){ctrl.applyMountedNextPageTheme();return;}
  if(ctrl.nextTheme){ctrl.themeSession.refresh();return;}
  const context = createThemedUIContext(ctrl);
  refreshPresentationHostElementsIn(ctrl.root, context, hostIds);
}

/** 在指定只读上下文中刷新表现宿主；选择页用它投影聚焦主题而不污染运行时主题。 */
export function refreshPresentationHostElementsIn(root: ParentNode, context: UIContext, hostIds?: readonly string[]): void {
  const filter = hostIds ? new Set(hostIds) : undefined;
  root.querySelectorAll<HTMLElement>('[data-theme-host-id]').forEach(element => {
    const hostId = element.dataset.themeHostId;
    if (!hostId || (filter && !filter.has(hostId))) return;
    refreshLegacyHostVisual(context,element,hostId);
  });
}

/** 仅更新已存在的背景节点，不重建游戏主体 DOM。 */
export function refreshBackgroundElements(ctrl: ThemeProjectionHost, context = createThemedUIContext(ctrl)): void {
  if(ctrl.gamePageRenderer==='next'){ctrl.applyMountedNextPageTheme();return;}
  if(ctrl.nextTheme){ctrl.themeSession.refresh();return;}
  syncOuterBackground(context.background);
  refreshPreviewLegacyTheme(ctrl.root,ctrl.previewProjection(),ctrl.game.pics);
}
