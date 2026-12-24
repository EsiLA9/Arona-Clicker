import { createPaletteSlot, withUserPaletteView, paintFromLabel } from '../../engine/theme-next/palette-document';
import { serialize } from '../../engine/theme-next/color';
import { checked } from '../../engine/theme-next/types';
// ============================================================
// ui/controller-modals.ts — UI 控制器：弹层弹窗管理
// 从 controller.ts 拆出：openGachaModal / openSpotGachaModal /
//   bindGachaButtons / openEnhancementManager
// ============================================================

import { actualCharges, commerceReason, commerceRejected, commerceUnknown } from './commerce-feedback';
import { createUIContext, escapeHtml } from '../runtime/context';
import { renderGachaBody, renderSpotGachaBody } from '../components/character/contacts';
import { ShopSession } from './shop-session';
import type { ShopWorkspaceState } from '../components/shared/app-shell';
import { renderEnhancementManager } from '../components/inventory/enhancements';
import { nodeSource, renderPresentationHostTarget, renderPresentationTargetOptions, renderUserThemeEditor, scopeNodesFor, scopeSource, setPresentationHostState, tokenSource } from '../components/settings/user-theme-editor';
import type { UIController } from './controller';
import { nextSpotPortalOrigin } from './next-spot-portal-origin';
import type { BackgroundLayerDef, ComponentPlacementDef, PresentationHostState, PresentationHostStateDef, PresentationRegion, PresentationTextColorMode } from '../../engine/types/theme';
import { getPresentationTargets } from '../presentation/presentation-targets';
import { refreshPresentationHostElements, createThemedUIContext, uiTheme } from './controller-theme';
import type { UserThemeDraft } from '../../arona-clicker/types/user-theme';
import { CORNER_RADIUS_MAX, CORNER_RADIUS_MIN, SKEW_X_DEG_MAX, SKEW_X_DEG_MIN } from '../presentation/presentation-config';
import {
  addTargetLayer,
  clearTargetOverride,
  getTargetLayers,
  hasLocalTarget,
  materializeTargetLayers,
  moveTargetLayer,
  removeTargetLayer,
  setTargetLayerEnabled,
  targetRefKey,
  updateTargetLayer,
  withPreviewLayer,
  type ThemeLayerTargetRef,
} from '../../arona-clicker/services/presentation/user-theme-layer-service';
import { colorInputValue, renderLayerEditorForm, renderLayerManagerList, themeLayerTargetLabel } from '../components/settings/user-theme-layer-manager';
import { cleanupUserThemeLayerOverlay, ensureUserThemeLayerOverlay } from '../development/editor-overlay-host';
import {
  LAYER_ATTACHMENT_PATTERN,
  LAYER_BLEND_PATTERN,
  LAYER_POSITION_PATTERN,
  LAYER_REPEAT_PATTERN,
  LAYER_SIZE_PATTERN,
  isRenderableLayerValue,
  isUsableLayerId,
} from '../utilities/layer-css-safety';
import { bindOverlayDrag } from '../interaction/overlay-drag';
import {
  addGradientStop,
  convertGradientType,
  isGradientCenterToken,
  isGradientColorToken,
  isGradientDirection,
  isGradientStopPosition,
  parseGradient,
  removeGradientStop,
  updateGradient,
  type GradientFunction,
} from '../presentation/theme-layer-value';

/** 招募补给弹窗：卡池列表 + 抽取按钮（结果经 chat/toast 反馈）。 */
export function openGachaModal(ctrl: UIController): void {
  const modal = ctrl.modal.open({
    title: '招募补给 · Gacha',
    body: renderGachaBody(modalContext(ctrl)),
    width: 560,
  });
  // 弹窗挂在 body 级 .app-modal，不在 #app 内——bindActions 覆盖不到，
  // 需在每次 open 后对弹窗 DOM 单独绑定抽取按钮
  bindGachaButtons(ctrl, modal.querySelectorAll('[data-gacha]'));
}

/** Spot 招募弹窗：专有卡池 / 通用卡池 经 Switch 切换。 */
export function openSpotGachaModal(ctrl: UIController, spotId: string, scope: 'own' | 'global' = 'own',opener?:HTMLElement|null): void {
  const spot = ctrl.game.world.spots.get(spotId);
  if (!spot || !ctrl.game.spotFunctionalitySystem.hasFunctionality(spot, ctrl.game.state, 'gacha')) return;
  const origin=opener;
  if(!origin){ctrl.modal.closeIfOriginLost();ctrl.toast.show('招募入口已关闭，请从设施重新进入。','error');return;}
  const originColumn=origin.closest<HTMLElement>('[data-column-instance]')?.dataset.columnInstance;
  const actionMatch=(button:HTMLElement)=>button.dataset.openSpotGacha===spotId&&button.closest<HTMLElement>('[data-column-instance]')?.dataset.columnInstance===originColumn;
  const nextOrigin=nextSpotPortalOrigin(ctrl.root,origin,spotId,'data-open-spot-gacha');
  const decorate=nextOrigin?ctrl.gamePagePortalDecorator({kind:'spot',id:spotId,opener:origin}):undefined;
  const presentationOpener=nextOrigin??(()=>{
    if(ctrl.root.contains(origin)&&actionMatch(origin))return origin;
    const matches=[...ctrl.root.querySelectorAll<HTMLElement>('[data-open-spot-gacha]')].filter(actionMatch);
    return matches.length===1?matches[0]:null;
  });
  try{ctrl.modal.open({
    template:'spot-gacha',presentationOpener,returnFocus:presentationOpener,
    mount:decorate?({panel,publish})=>{decorate(panel);publish();}:ctrl.nextTheme?candidate=>ctrl.themeSession.mountPortal(candidate):undefined,
    title: `招募 · ${spot.name}`,
    body: renderSpotGachaBody(modalContext(ctrl), spotId),
    width: 560,
    bind:modalEl=>{
  // 监听器在首次发布前就绪。
  modalEl.querySelectorAll<HTMLButtonElement>('[data-gacha-scope-switch] .switch-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const scope = tab.dataset.scope!;
      modalEl.querySelectorAll<HTMLElement>('[data-gacha-scope-switch] .switch-tab').forEach(t => {
        const selected=t===tab;t.classList.toggle('active',selected);
        t.dataset.themeState=selected?'active':'inactive';t.setAttribute('aria-pressed',String(selected));
      });
      modalEl.querySelectorAll<HTMLElement>('[data-scope-panel]').forEach(panel => {
        panel.hidden = panel.dataset.scopePanel !== scope;
      });
    });
  });
  if (scope === 'global') modalEl.querySelector<HTMLButtonElement>('[data-gacha-scope-switch] [data-scope="global"]')?.click();
  bindGachaButtons(ctrl, modalEl.querySelectorAll<HTMLButtonElement>('[data-gacha]'), spotId,presentationOpener);
  }});}catch(error){ctrl.toast.show(escapeHtml('招募窗口未打开：'+(error instanceof Error?error.message:String(error))),'error');}
}

/** 绑定抽取按钮（root 内与弹窗内共用）。 */
export function bindGachaButtons(ctrl: UIController, buttons: NodeListOf<HTMLButtonElement>, spotId?: string,origin?:()=>HTMLElement|null|undefined): void {
  if (!buttons.length) return;
  const surface = ctrl.getCurrentSurfaceToken();
  const ctx = modalContext(ctrl);
  buttons.forEach(button => {
    const host = button.closest('.app-modal');
    const current = () => ctrl.isSurfaceCurrent(surface) && (host ? ctrl.modal.owns(button) : ctrl.root.contains(button));
    const poolId = button.dataset.gacha!;
    const count = Number(button.dataset.gachaCount);
    const own = !!button.closest('[data-scope-panel="own"]');
    const offered = ctrl.game.gachaService.quotePull({ poolId, count, via: spotId
      ? { kind:'spot', spotId, tab: own ? 'own' : 'global' }
      : { kind:'general' },
    });
    const actionLabel = count === 1 ? '单抽' : count + ' 连';
    if (offered.status === 'ready') button.textContent = actionLabel + '（每抽实时报价 ' + actualCharges(ctx, offered.payment.accounts) + '）';
    let submitted = false;
    button.addEventListener('click', () => {
      if (!button.isConnected || !current() || button.disabled || submitted) return;
      if(spotId&&host?.hasAttribute('data-next-page-portal')&&origin&&!origin()){ctrl.modal.close();return;}
      if (spotId) {
        const spot = ctrl.game.world.spots.get(spotId);
        if (!spot || !ctrl.game.spotFunctionalitySystem.hasFunctionality(spot, ctrl.game.state, 'gacha')) return;
      }
      if (offered.status !== 'ready') {
        ctrl.toast.show(escapeHtml(commerceRejected(ctx, '抽取', offered.reason, offered.payment)), 'error');
        return;
      }
      submitted = true;
      const outcome = ctrl.commands.pullGacha({ accepted: offered.terms });
      if (!current()) return;
      if (outcome.status === 'rejected') {
        ctrl.toast.show(escapeHtml(commerceRejected(ctx, '抽取', outcome.reason, outcome.detail?.quote.payment)), 'error');
        if (host) {
          if (spotId) openSpotGachaModal(ctrl, spotId, own ? 'own' : 'global',origin?.()??undefined);
          else openGachaModal(ctrl);
        } else ctrl.refreshPanels(['right']);
        return;
      }
      if (outcome.status === 'committed' && outcome.replayed) return;
      const summary = outcome.status === 'committed' ? outcome.result : outcome.knownPrefix;
      for (const r of summary?.results ?? []) {
        const v = ctrl.game.rosterSystem.getVariant(r.variantId);
        const member = r.duplicate ? `招募重复 · ${v?.displayName ?? r.variantId} → 碎片 +${r.shards}`
          : `招募成功 · ${v?.displayName ?? r.variantId} 加入通讯录！`;
        const bonuses = Object.entries(r.bonusResources).filter(([, amount]) => amount !== 0)
          .map(([resource, amount]) => ctx.nameOf('resource', resource) + ' ' + (amount > 0 ? '+' : '') + amount);
        ctrl.pushChat({ kind: 'reward', text: member + (bonuses.length ? ' · ' + bonuses.join('、') : '') });
      }
      const spent = actualCharges(ctx, summary?.results.flatMap(pull =>
        pull.ledger.map(row => ({ account:row.account, debit:row.charged }))) ?? []);
      const countLabel = `已确认 ${summary?.completed ?? 0}/${summary?.requested ?? count} 抽 · 实付 ${spent}`;
      const stop = summary?.stop;
      const message = outcome.status === 'indeterminate' ? countLabel + ' · ' + commerceUnknown(outcome)
        : stop ? countLabel + ` · 第 ${stop.at} 抽停止：` + commerceReason(stop.reason)
        : countLabel + (outcome.notificationWarnings.length ? ' · 部分表现未送达，招募已入账' : '');
      ctrl.toast.show(escapeHtml(message), outcome.status === 'indeterminate' || stop ? 'info' : 'success');
      if (host && ctrl.modal.owns(button) && !spotId) ctrl.modal.close();
      ctrl.refreshPanels(['left', 'center', 'right']);
      ctrl.refreshLight();
      if(host&&spotId&&ctrl.modal.owns(button))openSpotGachaModal(ctrl,spotId,own?'own':'global',origin?.()??undefined);
    });
  });
}

/** 打开"当前游戏 · 强化管理"弹窗：查看 + 移除已购买的 Enhancement。 */
export function openEnhancementManager(ctrl: UIController): void {
  const render = () => {
    const modal = ctrl.modal.open({
      title: '当前游戏 · 强化管理',
      body: renderEnhancementManager(modalContext(ctrl)),
      footer: `<button class="primary-button modal-close">关闭</button>`,
      onClose: reason => { if (reason === 'close') ctrl.render(); },
    });
    // 弹窗位于 body（不在 #app 内），此处动态绑定移除按钮
    modal.querySelectorAll<HTMLButtonElement>('[data-remove-enh]').forEach(btn => {
      btn.addEventListener('click', () => {
        if(btn.disabled||!btn.isConnected)return;
        const enhId = btn.dataset.removeEnh!;
        const removed = ctrl.commands.removeEnhancement(enhId);
        if (removed) {
          if(ctrl.panelState.nextAreaEnhancementFeedback?.id===enhId)ctrl.panelState.nextAreaEnhancementFeedback=undefined;
          const enh = ctrl.game.registry.enhancements.get(enhId);
          ctrl.toast.show(`已移除强化 <b>${enh?.name ?? enhId}</b>`, 'info');
        }
        else ctrl.toast.show('无法移除该强化（不可撤回或当前状态已变化）','error');
        render(); // 刷新弹窗内容
      });
    });
  };
  render();
}

/** Spot Shop：进入三栏 workspace；Session 与主题由 controller 状态管理。 */
export function openSpotShopModal(ctrl: UIController, spotId: string): void {
  const spot = ctrl.game.world.spots.get(spotId);
  const functionality = spot && ctrl.game.spotFunctionalitySystem.functionalitiesOf(spot, ctrl.game.state)
    .find(fn => fn.kind === 'shop' && fn.shopId);
  if (!spot || spot.areaId!==ctrl.game.getView().currentAreaId || !functionality?.shopId) return;
  const shop = ctrl.game.shopService.getShop(functionality.shopId);
  if(!shop||shop.condition&&!ctrl.game.conditionSystem.evaluateGroup(shop.condition,ctrl.game.state))return;
  if (ctrl.panelState.workspace?.type === 'shop') ctrl.disposeShopWorkspace();
  const returnContext = ctrl.workspaceLocation();
  const sessionId = `${spotId}:${functionality.shopId}`;
  ctrl.enterWorkspaceRoute({ kind: 'shop', sessionId });
  const themeId = `shop-workspace:${spotId}:${functionality.shopId}`;
  if (shop?.theme) {
    ctrl.commands.pushEphemeralTheme({
      id: themeId,
      owner: `workspace:shop:${spotId}:${functionality.shopId}`,
      scope: 'ephemeral',
      groupId: shop.theme.colorGroupId,
      palette: shop.theme.palette,
      tokens: shop.theme.tokens,
      nodeOverrides: shop.theme.nodes,
      background: shop.theme.background,
      presentation: shop.theme.presentation,
    });
    // A native page transition captures the existing picture before painting the shop.
    if(ctrl.gamePageRenderer!=='next')ctrl.refreshTheme();
  }
  const workspace: ShopWorkspaceState = {
    type: 'shop', spotId, shopId: functionality.shopId!, session: new ShopSession(),
    feed: [{ kind: 'enter', text: `进入 ${shop?.name ?? '商店'}。` }],
    returnContext,
    themeId,
  };
  ctrl.panelState.workspace = workspace;
  ctrl.render();
}

function modalContext(ctrl:UIController) {
  return ctrl.nextTheme?createThemedUIContext(ctrl):createUIContext(ctrl.game);
}

const releaseThemeLayers = new WeakMap<Element, () => void>();
function releaseThemeSession(modal: HTMLElement | undefined, id: string): void {
  if (modal) {
    releaseThemeLayers.get(modal)?.();
    releaseThemeLayers.delete(modal);
  }
  cleanupUserThemeLayerOverlay(id);
}

function previewUserTheme(ctrl: UIController, modal: Element, sessionId: string, draft: UserThemeDraft | null): void {
  if (!ctrl.modal.owns(modal) || modal.getAttribute('data-user-theme-session') !== sessionId) return;
  if (modal.hasAttribute('data-editor-workspace-theme')) ctrl.activeEditorTheme()?.preview(draft,sessionId);
  else ctrl.commands.setUserThemePreview(draft);
}

/** Header rendering can replace an otherwise valid trigger while a theme is previewed. */
function themeReturnFocus(ctrl: UIController): () => HTMLElement | null {
  const active = ctrl.root.ownerDocument.activeElement;
  const selector = active?.matches('[data-open-user-theme]') ? '[data-open-user-theme]'
    : active?.matches('[data-editor-workspace-action="theme"]') ? '[data-editor-workspace-action="theme"]' : '#theme-palette-btn';
  return () => ctrl.root.querySelector<HTMLElement>(selector);
}

function openEditorWorkspaceTheme(ctrl: UIController): void {
  const theme = ctrl.activeEditorTheme();
  if (!theme) return;
  const session = theme.beginEdit();
  let modal: HTMLElement | undefined;
  modal = ctrl.modal.open({ title: '编辑器主题', body: renderUserThemeEditor(modalContext(ctrl), session, true, ['编辑器工作区']),
    width: 420, panelClass: 'user-theme-modal', returnFocus: themeReturnFocus(ctrl),
    footer: '<button class="modal-close">取消</button><button class="primary-button" data-user-theme-save>应用到编辑器</button>',
    onClose: reason => {
      releaseThemeSession(modal, session.id);
      theme.discard(session.id);
      if (reason !== 'dispose') ctrl.refreshTheme();
    },
  });
  if (!ctrl.modal.owns(modal)) return;
  const panel = modal;
  panel.setAttribute('data-editor-workspace-theme', '');
  panel.dataset.userThemeSession = session.id;
  theme.preview(session.draft,session.id);
  ctrl.refreshTheme();
  bindUserThemeDrag(panel);
  bindUserThemeEditor(ctrl, panel, session, true);
  panel.querySelector('[data-user-theme-save]')?.addEventListener('click', () => {
    if (!ctrl.modal.owns(panel) || ctrl.activeEditorTheme() !== theme || panel.dataset.userThemeSession !== session.id) return;
    const issues = theme.apply(session.draft,session.id);
    if (issues.length) { showUserThemeError(panel, issues.join('；')); return; }
    ctrl.modal.close();
  });
}

export function openUserThemeEditor(ctrl: UIController): void {
  if (ctrl.activeEditorTheme()) { openEditorWorkspaceTheme(ctrl); return; }
  // 编辑器从主题浮窗打开时，保留浮窗在顶部重绘后的展开状态。
  const themeFloatWasOpen = ctrl.themeFloatOpen || Boolean(ctrl.root.querySelector('[data-theme-float].open'));
  if (themeFloatWasOpen) ctrl.themeFloatOpen = true;
  const next=ctrl.nextTheme?createThemedUIContext(ctrl).next:undefined;
  let initialPalette:string[];
  if(next) {
    initialPalette=[...next.root.slots.values.values()].map(c=>checked(serialize(c)));
    if(!initialPalette.length)initialPalette=[checked(serialize(next.root.roles.primary.value))];
  } else {
    const runtimeTheme = uiTheme(ctrl);
    initialPalette=runtimeTheme.palette.length?runtimeTheme.palette:[runtimeTheme.tokens.primary??'#6b8cff'];
  }
  const session = ctrl.commands.beginUserThemeEdit(initialPalette);
  if ('ok' in session && !session.ok) {
    ctrl.modal.open({ title: '用户自定主题', body: `<p class="modal-empty">${ctrl.game.userThemeService.capability().active ? '编辑服务暂不可用' : '需要 Active Affector 开放主题编辑能力。'}</p>` });
    return;
  }
  const capability = ctrl.game.userThemeService.capability();
  const current = session as import('../../arona-clicker/services/presentation/user-theme-service').UserThemeEditSession;
  let modal: HTMLElement | undefined;
  modal = ctrl.modal.open({
    title: '用户自定主题', body: renderUserThemeEditor(modalContext(ctrl), current, capability.active, capability.sources),
    width: 420, panelClass: 'user-theme-modal', returnFocus: themeReturnFocus(ctrl),
    footer: `<button class="modal-close">取消</button><button class="primary-button" data-user-theme-save ${capability.active ? '' : 'disabled'}>保存并应用</button>`,
    onClose: reason => {
      releaseThemeSession(modal, current.id);
      ctrl.commands.setUserThemePreview(null);
      ctrl.commands.discardUserThemeEdit(current.id);
      if (reason !== 'dispose') ctrl.render();
    },
  });
  if (!ctrl.modal.owns(modal)) return;
  const panel = modal;
  panel.dataset.userThemeSession = current.id;
  if (capability.active) {
    ctrl.commands.setUserThemePreview(current.draft);
    ctrl.render();
    if (themeFloatWasOpen) {
      const button = ctrl.root.querySelector<HTMLButtonElement>('#theme-palette-btn');
      button?.classList.add('is-active');
      if (button) {
        button.dataset.themeState = 'active';
        button.setAttribute('aria-expanded', 'true');
      }
      ctrl.root.querySelector<HTMLElement>('[data-theme-float]')?.classList.add('open');
      refreshPresentationHostElements(ctrl, ['header.button']);
    }
  }
  if (!ctrl.modal.owns(panel)) return;
  bindUserThemeDrag(panel);
  bindUserThemeEditor(ctrl, panel, current, capability.active);
  panel.querySelector<HTMLButtonElement>('[data-user-theme-save]')?.addEventListener('click', () => {
    if (!ctrl.modal.owns(panel)) return;
    const result = ctrl.commands.applyUserTheme(current.id, { ...current.draft, version: 1, tokens: current.draft.tokens });
    if (!result.ok) { showUserThemeError(panel, result.issues?.join('；') ?? result.message); return; }
    ctrl.serviceThemeOverride = undefined;
    ctrl.modal.close(); ctrl.toast.show('用户主题已保存并应用', 'success');
  });
}

/** 数值字段：空串或非数字返回 undefined，由调用方保留原值并提示，不静默改写。 */
function readNumberField(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : undefined;
}

/** 判断渐变参数字段当前是否写了会被解析器拒绝的内容；只用于标红提示，不写入 draft。 */
function invalidGradientField(key: string | undefined, raw: string): boolean {
  const trimmed = raw.trim();
  switch (key) {
    case 'gradientStart':
    case 'gradientEnd':
    case 'gradientStopColor':
      return !isGradientColorToken(raw);
    case 'gradientStopPosition':
      return Boolean(trimmed) && !isGradientStopPosition(raw);
    case 'gradientAngle':
      return Boolean(trimmed) && !isGradientDirection(/^-?\d+(?:\.\d+)?$/.test(trimmed) ? `${trimmed}deg` : trimmed);
    case 'gradientCenterX':
    case 'gradientCenterY':
      return Boolean(trimmed) && !isGradientCenterToken(raw);
    default:
      return false;
  }
}

function reorderHostLayerOrder(host: import('../../engine/types/theme').PresentationHostDef, id: string, direction: 'up' | 'down'): void {
  const layers = host.layers ?? [];
  const ids = layers.map((layer, index) => layer.id ?? `${host.id}-layer-${index}`);
  const current = host.layerOrder?.filter(layerId => ids.includes(layerId)) ?? [];
  for (const layerId of ids) if (!current.includes(layerId)) current.push(layerId);
  const index = current.indexOf(id);
  const target = index + (direction === 'up' ? 1 : -1);
  if (index < 0 || target < 0 || target >= current.length) return;
  [current[index], current[target]] = [current[target], current[index]];
  host.layerOrder = current;
}

function bindUserThemeEditor(ctrl: UIController, modal: HTMLElement, session: import('../../arona-clicker/services/presentation/user-theme-service').UserThemeEditSession, active: boolean): void {
  const draft = session.draft;
  const presentation = draft.presentation ?? (draft.presentation = { layers: [], components: [], hosts: [] });
  const components = () => presentation.components ?? (presentation.components = []);
  const editor = modal.querySelector<HTMLElement>('.user-theme-editor');
  const applyFilter = (section: string, filter: string): void => {
    const groups = modal.querySelectorAll<HTMLElement>('[data-theme-editor-filter-group]');
    groups.forEach(group => { group.hidden = group.dataset.themeEditorFilterGroup !== section; });
    modal.querySelectorAll<HTMLElement>('[data-theme-editor-filter]').forEach(item => item.classList.toggle('is-active', item.dataset.themeEditorFilter === filter));
    modal.querySelectorAll<HTMLElement>('[data-theme-editor-content-group]').forEach(item => {
      const group = item.dataset.themeEditorContentGroup;
      const visible = filter === 'all' || group === filter || (filter === 'semantic' && group === 'semantic') || (filter === 'cluster' && (group === 'cluster' || group === 'region'));
      item.hidden = !visible;
    });
    modal.querySelectorAll<HTMLElement>('[data-theme-editor-target-level]').forEach(item => {
      const level = item.dataset.themeEditorTargetLevel;
      const matchesFilter = filter === 'all'
        || level === filter
        || (filter === 'cluster' && level === 'region');
      item.hidden = section !== 'layers' || !matchesFilter;
    });
  };
  const paletteGrid = modal.querySelector<HTMLElement>('.user-theme-palette-grid');
  paletteGrid?.setAttribute('data-theme-editor-content-group', 'palette');
  const semanticGrids = modal.querySelectorAll<HTMLElement>('.user-theme-token-grid:not(.user-theme-panel-opacity-grid)');
  semanticGrids.forEach(grid => grid.setAttribute('data-theme-editor-content-group', 'semantic'));
  modal.querySelectorAll<HTMLElement>('.user-theme-panel-opacity-grid, .user-theme-scope').forEach(item => item.setAttribute('data-theme-editor-content-group', 'scope'));
  modal.querySelectorAll<HTMLElement>('.user-theme-scope').forEach(scopeElement => {
    const scope = scopeElement.querySelector<HTMLInputElement>('[data-user-theme-scope-node]')?.dataset.userThemeScopeNode ?? '';
    const allowed = new Set(scopeNodesFor(scope));
    scopeElement.querySelectorAll<HTMLInputElement>('[data-user-theme-scope-node]').forEach(input => {
      const node = input.dataset.userThemeScopeNodeName;
      if (!node || allowed.has(node as import('../../engine/types/theme').ThemeNodeName)) return;
      input.closest('.user-theme-token')?.remove();
    });
    if (!scopeElement.querySelector('[data-user-theme-scope-node]')) scopeElement.remove();
  });
  modal.querySelector<HTMLElement>('.user-theme-global-card')?.setAttribute('data-theme-editor-target-level', 'background');
  modal.querySelectorAll<HTMLElement>('[data-user-theme-host-card]').forEach(card => {
    const target = getPresentationTargets().find(item => item.id === card.dataset.userThemeHostCard);
    card.setAttribute('data-theme-editor-target-level', target?.level ?? 'control');
  });
  modal.querySelectorAll<HTMLInputElement>('[data-user-theme-system-color-ignore]').forEach(input => input.addEventListener('change', event => {
    if (!active) return;
    draft.systemColorLayerIgnored = !(event.currentTarget as HTMLInputElement).checked;
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-theme-editor-section]').forEach(button => button.addEventListener('click', () => {
    const section = button.dataset.themeEditorSection;
    modal.querySelector<HTMLElement>('.user-theme-editor')?.setAttribute('data-theme-editor-current-section', section ?? 'colors');
    modal.querySelector<HTMLElement>('.user-theme-editor')?.setAttribute('data-theme-editor-current-filter', 'all');
    modal.querySelectorAll<HTMLElement>('[data-theme-editor-panel]').forEach(panel => { panel.hidden = panel.dataset.themeEditorPanel !== section; });
    modal.querySelectorAll<HTMLElement>('[data-theme-editor-section]').forEach(item => { item.classList.toggle('is-active', item.dataset.themeEditorSection === section); item.setAttribute('aria-selected', String(item.dataset.themeEditorSection === section)); });
    applyFilter(section ?? 'colors', 'all');
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-theme-editor-filter]').forEach(button => button.addEventListener('click', () => {
    const section = editor?.dataset.themeEditorCurrentSection ?? 'colors';
    editor?.setAttribute('data-theme-editor-current-filter', button.dataset.themeEditorFilter ?? 'all');
    modal.querySelectorAll<HTMLElement>('[data-theme-editor-filter]').forEach(item => item.classList.toggle('is-active', item === button));
    applyFilter(section, button.dataset.themeEditorFilter ?? 'all');
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-theme-editor-overview-filter]').forEach(button => button.addEventListener('click', () => {
    const filter = button.dataset.themeEditorOverviewFilter ?? 'all';
    const section = filter === 'layers' ? 'layers' : filter === 'placement' ? 'components' : 'colors';
    modal.querySelector<HTMLButtonElement>(`[data-theme-editor-section="${section}"]`)?.click();
    if (filter !== 'layers') modal.querySelector<HTMLButtonElement>(`[data-theme-editor-filter="${filter}"]`)?.click();
  }));
  applyFilter(editor?.dataset.themeEditorCurrentSection ?? 'colors', editor?.dataset.themeEditorCurrentFilter ?? 'all');
  modal.querySelectorAll<HTMLInputElement>('[data-user-theme-token]').forEach(input => input.addEventListener('input', () => {
    if (!active) return;
    draft.tokens = { ...(draft.tokens ?? {}), [input.dataset.userThemeToken!]: input.value };
    if (input.dataset.userThemeToken) {
      previewUserTheme(ctrl, modal, session.id, draft);
      ctrl.refreshTheme();
    }
    const code = input.parentElement?.querySelector('code'); if (code) code.textContent = input.value;
  }));
  const syncPaletteWorkingView=()=>{
    const view=withUserPaletteView(draft);
    draft.palette=view.palette?[...view.palette]:undefined;draft.paletteUiEnabled=view.paletteUiEnabled?[...view.paletteUiEnabled]:undefined;
    modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-palette-enable]').forEach(button=>{
      const index=Number(button.dataset.userThemePaletteEnable),slot=draft.paletteV2?.entries[index],color=draft.palette?.[index];
      const container=button.parentElement,input=container?.querySelector<HTMLInputElement>('[data-user-theme-palette]');
      const clear=container?.querySelector<HTMLButtonElement>('[data-user-theme-palette-clear]'),code=container?.querySelector('code');
      if(input){if(color)input.value=colorInputValue(color,'#6b8cff');input.disabled=!active||!slot;}
      if(clear)clear.disabled=!active||!slot;
      if(code)code.textContent=color||'无色';
      button.disabled=!active||index>(draft.paletteV2?.entries.length??0);
      button.textContent=slot?(slot.enabled===false?'仅头像':'参与 UI'):'添加颜色';
    });
  };
  const replacePalette=(entries:readonly import('../../engine/theme-next/types').Slot[])=>{
    draft.paletteV2={version:2,entries};syncPaletteWorkingView();
    previewUserTheme(ctrl,modal,session.id,draft);ctrl.refreshTheme();
  };
  modal.querySelectorAll<HTMLInputElement>('[data-user-theme-palette]').forEach(input=>input.addEventListener('input',()=>{
    if(!active)return;
    const entries=[...(draft.paletteV2?.entries??[])],index=Number(input.dataset.userThemePalette);
    if(!entries[index])return;
    entries[index]={...entries[index],color:paintFromLabel(input.value)};replacePalette(entries);
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-palette-clear]').forEach(button=>button.addEventListener('click',()=>{
    if(!active)return;
    const entries=[...(draft.paletteV2?.entries??[])],index=Number(button.dataset.userThemePaletteClear);
    if(!entries[index])return;
    entries.splice(index,1);replacePalette(entries);
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-token-clear]').forEach(button => button.addEventListener('click', () => {
    if (!active) return;
    const token = button.dataset.userThemeTokenClear as import('../../arona-clicker/types/user-theme').UserThemeToken;
    if (draft.tokens) {
      delete draft.tokens[token];
      if (Object.keys(draft.tokens).length === 0) delete draft.tokens;
    }
    const input = modal.querySelector<HTMLInputElement>(`[data-user-theme-token="${token}"]`);
    if (input) input.value = '#6b8cff';
    const code = button.parentElement?.querySelector('code');
    if (code) code.textContent = tokenSource(token, draft);
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-palette-enable]').forEach(button=>button.addEventListener('click',()=>{
    if(!active)return;
    const entries=[...(draft.paletteV2?.entries??[])],index=Number(button.dataset.userThemePaletteEnable);
    if(index>entries.length)return;
    if(index===entries.length)entries.push(createPaletteSlot('#6b8cff'));
    else entries[index]={...entries[index],enabled:entries[index].enabled===false};
    replacePalette(entries);
  }));
  syncPaletteWorkingView();
  modal.querySelectorAll<HTMLInputElement>('[data-user-theme-node]').forEach(input => input.addEventListener('input', () => {
    if (!active) return;
    const node = input.dataset.userThemeNode as import('../../engine/types/theme').ThemeNodeName;
    draft.nodes = { ...(draft.nodes ?? {}), [node]: input.value };
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
    const code = input.parentElement?.querySelector('code'); if (code) code.textContent = input.value;
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-node-clear]').forEach(button => button.addEventListener('click', () => {
    if (!active) return;
    const node = button.dataset.userThemeNodeClear as import('../../engine/types/theme').ThemeNodeName;
    if (draft.nodes) {
      delete draft.nodes[node];
      if (Object.keys(draft.nodes).length === 0) delete draft.nodes;
    }
    const input = modal.querySelector<HTMLInputElement>(`[data-user-theme-node="${node}"]`);
    if (input) input.value = '#6b8cff';
    const code = button.parentElement?.querySelector('code'); if (code) code.textContent = nodeSource(node, draft);
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
  }));
  modal.querySelectorAll<HTMLInputElement>('[data-user-theme-scope-node]').forEach(input => input.addEventListener('input', () => {
    if (!active) return;
    const scope = input.dataset.userThemeScopeNode!;
    const node = input.dataset.userThemeScopeNodeName as import('../../engine/types/theme').ThemeNodeName;
    draft.scopes = { ...(draft.scopes ?? {}), [scope]: { ...(draft.scopes?.[scope] ?? {}), [node]: input.value } };
    previewUserTheme(ctrl, modal, session.id, draft); ctrl.refreshTheme();
    const code = input.parentElement?.querySelector('code'); if (code) code.textContent = input.value;
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-scope-clear]').forEach(button => button.addEventListener('click', () => {
    if (!active) return;
    const scope = button.dataset.userThemeScopeClear!;
    const node = button.dataset.userThemeScopeNodeName as import('../../engine/types/theme').ThemeNodeName;
    if (draft.scopes?.[scope]) { delete draft.scopes[scope][node]; if (Object.keys(draft.scopes[scope]).length === 0) delete draft.scopes[scope]; }
    if (draft.scopes && Object.keys(draft.scopes).length === 0) delete draft.scopes;
    const input = button.parentElement?.querySelector('input'); if (input) input.value = '#6b8cff';
    const code = button.parentElement?.querySelector('code'); if (code) code.textContent = scopeSource(scope, node, draft);
    previewUserTheme(ctrl, modal, session.id, draft); ctrl.refreshTheme();
  }));
  const targetPicker = modal.querySelector<HTMLElement>('[data-user-theme-target-picker]');
  const targetOptions = modal.querySelector<HTMLElement>('[data-user-theme-target-options]');
  if (targetPicker) bindOverlayDrag(targetPicker, targetPicker.querySelector<HTMLElement>('.user-theme-target-picker-head'));
  const renderTargetOptions = (level: import('../presentation/presentation-targets').PresentationTargetLevel) => {
    if (targetOptions) targetOptions.innerHTML = renderPresentationTargetOptions(modalContext(ctrl), draft, level);
  };
  targetOptions?.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-user-theme-target-option]');
    if (!button || !active) return;
    const target = getPresentationTargets().find(item => item.id === button.dataset.userThemeTargetOption);
    if (!target) return;
    const hosts = presentation.hosts ?? (presentation.hosts = []);
    if (!hosts.some(host => host.id === target.id)) hosts.push({ id: target.id, parent: target.parent });
    if (targetPicker) targetPicker.hidden = true;
    previewUserTheme(ctrl, modal, session.id, draft); ctrl.refreshTheme(); refreshUserThemeEditor(ctrl, modal, session, active, target.id);
  });
  modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-target-add]').forEach(button => button.addEventListener('click', () => {
    if (!active || !targetPicker) return;
    targetPicker.hidden = false;
    renderTargetOptions('global');
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-target-picker-close]').forEach(button => button.addEventListener('click', () => {
    if (targetPicker) targetPicker.hidden = true;
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-target-level]').forEach(button => button.addEventListener('click', () => {
    if (!active) return;
    modal.querySelectorAll('[data-user-theme-target-level]').forEach(item => item.classList.toggle('is-active', item === button));
    renderTargetOptions(button.dataset.userThemeTargetLevel as import('../presentation/presentation-targets').PresentationTargetLevel);
  }));
  modal.querySelectorAll<HTMLInputElement>('[data-user-theme-panel-opacity]').forEach(input => input.addEventListener('input', () => {
    if (!active) return;
    const region = input.dataset.userThemePanelOpacity as PresentationRegion;
    const hosts = presentation.hosts ?? (presentation.hosts = []);
    const host = hosts.find(item => item.id === region) ?? { id: region, parent: undefined, layers: [] };
    if (!hosts.includes(host)) hosts.push(host);
    host.opacity = Math.max(0, Math.min(1, Number(input.value) || 0));
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
  }));
  modal.querySelectorAll<HTMLSelectElement>('[data-user-theme-component-parent]').forEach(select => select.addEventListener('change', () => {
    if (!active) return;
    const component = components().find(item => item.id === select.dataset.userThemeComponentParent); if (component) { component.parent = select.value; previewUserTheme(ctrl, modal, session.id, draft); ctrl.render(); }
  }));
  modal.querySelectorAll<HTMLButtonElement>('[data-user-theme-component-anchor]').forEach(button => button.addEventListener('click', () => {
    if (!active) return;
    const component = components().find(item => item.id === button.dataset.userThemeComponentAnchor); if (!component) return;
    component.anchor = button.dataset.anchor as ComponentPlacementDef['anchor'];
    button.parentElement?.querySelectorAll('[data-user-theme-component-anchor]').forEach(item => item.classList.toggle('active', item === button));
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.render();
  }));
  for (const axis of ['x', 'y'] as const) modal.querySelectorAll<HTMLInputElement>(`[data-user-theme-component-${axis}]`).forEach(input => input.addEventListener('input', () => {
    if (!active) return;
    const component = components().find(item => item.id === input.dataset[`userThemeComponent${axis.toUpperCase()}`]); if (!component) return;
    component.offset = { x: component.offset?.x ?? 0, y: component.offset?.y ?? 0, unit: component.offset?.unit ?? 'percent', [axis]: Number(input.value) || 0 };
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.render();
  }));
  modal.querySelectorAll<HTMLElement>('[data-user-theme-host-card]').forEach(card => bindPresentationHostCard(ctrl, modal, session, active, card));
  bindUserThemeLayerManager(ctrl, modal, session, active);
}

function resolvedLayersForTarget(ctrl: UIController, target: ThemeLayerTargetRef): readonly BackgroundLayerDef[] {
  const runtime = ctrl.nextTheme
    ? ctrl.activeEditorTheme()?.rawTheme(false) ?? createThemedUIContext(ctrl).next?.input.definition ?? {}
    : ctrl.activeEditorTheme()
      ? ctrl.activeEditorTheme()?.resolve(false) ?? ctrl.game.colorSystem.selectorBaseTheme()
      : uiTheme(ctrl);
  const hostId = target.kind === 'global' ? 'global' : target.hostId;
  const globalHost = runtime.presentation?.hosts?.find(item => item.id === 'global');
  if (hostId === 'global') {
    return globalHost?.layers !== undefined ? globalHost.layers : runtime.background??[];
  }
  let effectiveHostId = hostId;
  let host = runtime.presentation?.hosts?.find(item => item.id === effectiveHostId);
  while (!host && effectiveHostId) {
    const separator = effectiveHostId.lastIndexOf('.');
    effectiveHostId = separator >= 0 ? effectiveHostId.slice(0, separator) : '';
    host = effectiveHostId ? runtime.presentation?.hosts?.find(item => item.id === effectiveHostId) : undefined;
  }
  if (!host) return [];
  const state = target.state ?? 'default';
  if (state === 'default') return host.layers?.length ? host.layers : runtime.background??[];
  const stateLayers = host.states?.[state]?.layers;
  if (!stateLayers?.length) return host.layers?.length ? host.layers : runtime.background??[];
  const stateIds = new Set(stateLayers.map(layer => layer.id).filter((id): id is string => Boolean(id)));
  return [...(host.layers ?? []).filter(layer => !layer.id || !stateIds.has(layer.id)), ...stateLayers];
}

function readTargetFromElement(element: HTMLElement): ThemeLayerTargetRef | null {
  const kind = element.dataset.themeLayerManagerTargetKind;
  if (kind === 'global') return { kind: 'global' };
  if (kind === 'host' && element.dataset.themeLayerManagerTargetHost) {
    const state = element.dataset.themeLayerManagerTargetState;
    return { kind: 'host', hostId: element.dataset.themeLayerManagerTargetHost, state: state === 'active' || state === 'inactive' || state === 'disabled' ? state : 'default' };
  }
  return null;
}

interface LayerManagerState {
  target: ThemeLayerTargetRef | null;
  dialogTarget: ThemeLayerTargetRef | null;
  dialogLayerId: string | null;
  dialogDraft: BackgroundLayerDef | null;
  dirty: boolean;
  baselineLayers: Map<string, readonly BackgroundLayerDef[]>;
}

const layerManagerStates = new WeakMap<HTMLElement, LayerManagerState>();

function layerManagerStateFor(overlay: HTMLElement, initialTarget: ThemeLayerTargetRef | null): LayerManagerState {
  const existing = layerManagerStates.get(overlay);
  if (existing) return existing;
  const created: LayerManagerState = { target: initialTarget, dialogTarget: null, dialogLayerId: null, dialogDraft: null, dirty: false, baselineLayers: new Map() };
  layerManagerStates.set(overlay, created);
  return created;
}

function layerManagerSourceLabel(draft: import('../../arona-clicker/types/user-theme').UserThemeDraft, target: ThemeLayerTargetRef): string {
  if (!hasLocalTarget(draft, target)) return '继承当前有效回退；编辑后建立本地覆盖';
  if (target.kind === 'global' && getTargetLayers(draft, target).length === 0) return '本地空覆盖：只保留系统颜色层';
  return '当前目标的本地覆盖';
}

function bindUserThemeLayerManager(ctrl: UIController, modal: HTMLElement, session: import('../../arona-clicker/services/presentation/user-theme-service').UserThemeEditSession, active: boolean): void {
  const firstHost = session.draft.presentation?.hosts?.[0];
  const initialTarget: ThemeLayerTargetRef | null = firstHost
    ? (firstHost.id === 'global' ? { kind: 'global' } : { kind: 'host', hostId: firstHost.id, state: 'default' })
    : null;
  const overlay = ensureUserThemeLayerOverlay(modalContext(ctrl), session.id, session.draft, active, initialTarget, initialTarget ? resolvedLayersForTarget(ctrl, initialTarget) : []);
  const shell = overlay.querySelector<HTMLElement>('[data-theme-layer-manager-shell]');
  if (!shell) return;
  ctrl.modal.include(modal, overlay);
  const ui = layerManagerStateFor(overlay, initialTarget);
  const baselineFor = (target: ThemeLayerTargetRef): readonly BackgroundLayerDef[] => {
    const key = targetRefKey(target);
    const existing = ui.baselineLayers.get(key);
    if (existing) return existing;
    const resolved = resolvedLayersForTarget(ctrl, target).map(layer => structuredClone(layer));
    ui.baselineLayers.set(key, resolved);
    return resolved;
  };
  if (initialTarget) baselineFor(initialTarget);
  const list = shell.querySelector<HTMLElement>('[data-theme-layer-manager-list]');
  const dialog = overlay.querySelector<HTMLElement>('[data-theme-layer-editor-dialog]');
  const form = overlay.querySelector<HTMLElement>('[data-theme-layer-editor-form]');
  const title = shell.querySelector<HTMLElement>('[data-theme-layer-manager-title]');
  const source = shell.querySelector<HTMLElement>('[data-theme-layer-manager-source]');
  const reconcileList = (html: string): void => {
    if (!list) return;
    const template = document.createElement('div');
    template.innerHTML = html;
    const nextNodes = [...template.children] as HTMLElement[];
    const existing = new Map<string, HTMLElement>();
    list.querySelectorAll<HTMLElement>('[data-theme-layer-row][data-theme-layer-key]').forEach(row => existing.set(row.dataset.themeLayerKey!, row));
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    const focusedRow = focused?.closest<HTMLElement>('[data-theme-layer-row]');
    const focusedKey = focusedRow?.dataset.themeLayerKey;
    const focusedAction = focused?.dataset.themeLayerEdit ? 'edit' : focused?.dataset.themeLayerToggle ? 'toggle' : focused?.dataset.themeLayerMove ? 'move' : focused?.dataset.themeLayerRemove ? 'remove' : undefined;
    nextNodes.forEach((next, index) => {
      const key = next.dataset.themeLayerKey;
      const node = key ? existing.get(key) ?? next : next;
      const current = list.children[index];
      if (current !== node) list.insertBefore(node, current ?? null);
      if (node !== next) {
        if (node.className !== next.className) node.className = next.className;
        if (node.innerHTML !== next.innerHTML) node.innerHTML = next.innerHTML;
      }
    });
    while (list.children.length > nextNodes.length) list.lastElementChild?.remove();
    if (focusedKey && focusedAction) {
      const focusedRow = [...list.querySelectorAll<HTMLElement>('[data-theme-layer-row]')].find(row => row.dataset.themeLayerKey === focusedKey);
      focusedRow?.querySelector<HTMLElement>(`[data-theme-layer-${focusedAction}]`)?.focus();
    }
  };
  const refreshList = (): void => {
    if (source && ui.target) source.textContent = layerManagerSourceLabel(session.draft, ui.target);
    if (!list) return;
    reconcileList(renderLayerManagerList(modalContext(ctrl), session.draft, ui.target, active, ui.target ? baselineFor(ui.target) : []));
  };
  const openManager = (target: ThemeLayerTargetRef): void => {
    if (ui.dialogDraft && ui.dirty) {
      if (!window.confirm('当前图层有未保存修改，放弃并切换吗？')) return;
      closeDialog(true);
    }
    ui.target = target;
    baselineFor(target);
    shell.hidden = false;
    if (title) title.textContent = themeLayerTargetLabel(target);
    if (source) source.textContent = layerManagerSourceLabel(session.draft, target);
    refreshList();
  };
  const closeDialog = (skipConfirm = false): void => {
    if (!skipConfirm && ui.dialogDraft && ui.dirty && !window.confirm('放弃当前图层修改吗？')) return;
    cancelDialogPreview();
    ui.dialogTarget = null; ui.dialogLayerId = null; ui.dialogDraft = null; ui.dirty = false;
    if (dialog) dialog.hidden = true;
    if (form) form.innerHTML = '';
    preview();
    shell.querySelector<HTMLButtonElement>('[data-theme-layer-manager-close]')?.focus();
  };
  const defaultLayer = (): BackgroundLayerDef => ({ kind: 'solid', value: '#6b8cff', opacity: 1, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'fixed' });
  /** 写入图层草稿：目标还没有本地覆盖时先固化继承层，避免本地覆盖只剩新层。 */
  const commitLayer = (layer: BackgroundLayerDef, layerId: string | null): void => {
    const target = ui.target;
    if (!target) return;
    if (!hasLocalTarget(session.draft, target)) materializeTargetLayers(session.draft, target, baselineFor(target));
    if (layerId) updateTargetLayer(session.draft, target, layerId, layer);
    else addTargetLayer(session.draft, target, layer);
  };
  const openDialog = (target: ThemeLayerTargetRef, layerId: string): void => {
    const sourceLayers = hasLocalTarget(session.draft, target) ? getTargetLayers(session.draft, target) : baselineFor(target);
    const existing = sourceLayers.find(layer => layer.id === layerId);
    if (!existing) return;
    ui.dialogTarget = target; ui.dialogLayerId = layerId; ui.dialogDraft = structuredClone(existing); ui.dirty = false;
    if (dialog) dialog.hidden = false;
    if (form) form.innerHTML = renderLayerEditorForm(modalContext(ctrl), ui.dialogDraft, active);
    form?.querySelector<HTMLElement>('[data-theme-layer-dialog-field="id"]')?.focus();
  };
  const preview = (): void => { previewUserTheme(ctrl, modal, session.id, session.draft); ctrl.refreshTheme(); if (ui.target?.kind === 'host' && ui.target.hostId) refreshPresentationHostElements(ctrl, [ui.target.hostId]); else refreshPresentationHostElements(ctrl); };
  let dialogPreviewFrame = 0;
  const dialogPreview = (): void => {
    if (!ui.dialogTarget || !ui.dialogDraft) return;
    previewUserTheme(ctrl, modal, session.id, withPreviewLayer(
      session.draft,
      ui.dialogTarget,
      ui.dialogLayerId,
      ui.dialogDraft,
      baselineFor(ui.dialogTarget),
    ));
    ctrl.refreshTheme();
    if (ui.dialogTarget.kind === 'host' && ui.dialogTarget.hostId) refreshPresentationHostElements(ctrl, [ui.dialogTarget.hostId]);
    else refreshPresentationHostElements(ctrl);
  };
  const scheduleDialogPreview = (): void => {
    if (dialogPreviewFrame) return;
    dialogPreviewFrame = window.requestAnimationFrame(() => { dialogPreviewFrame = 0; dialogPreview(); });
  };
  const cancelDialogPreview = (): void => {
    if (!dialogPreviewFrame) return;
    window.cancelAnimationFrame(dialogPreviewFrame);
    dialogPreviewFrame = 0;
  };
  modal.querySelectorAll<HTMLElement>('[data-theme-layer-manager-target-kind]').forEach(button => button.addEventListener('click', event => {
    event.preventDefault();
    const target = readTargetFromElement(button);
    if (target) openManager(target);
  }));
  if (shell.dataset.layerManagerBound === 'true') return;
  shell.dataset.layerManagerBound = 'true';
  bindOverlayDrag(shell, shell.querySelector<HTMLElement>('[data-theme-layer-manager-header]'));
  const dialogPanel = overlay.querySelector<HTMLElement>('[data-theme-layer-editor-dialog]');
  if (dialogPanel) bindOverlayDrag(dialogPanel, dialogPanel.querySelector<HTMLElement>('[data-theme-layer-dialog-handle]'));
  shell.querySelector<HTMLButtonElement>('[data-theme-layer-manager-close]')?.addEventListener('click', () => { if (!ui.dialogDraft || !ui.dirty) shell.hidden = true; else if (window.confirm('放弃当前图层修改并关闭管理器吗？')) { closeDialog(true); shell.hidden = true; } });
  shell.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button || !ui.target || !active) return;
    const id = button.dataset.themeLayerEdit ?? button.dataset.themeLayerToggle ?? button.dataset.themeLayerMove ?? button.dataset.themeLayerRemove;
    if (button.dataset.themeLayerSystemToggle) { session.draft.systemColorLayerIgnored = !session.draft.systemColorLayerIgnored; preview(); refreshList(); return; }
    if (!id) return;
    if (ui.dialogDraft && ui.dirty) return;
    const layers = hasLocalTarget(session.draft, ui.target) ? getTargetLayers(session.draft, ui.target) : baselineFor(ui.target);
    if (button.dataset.themeLayerEdit) { openDialog(ui.target, id); return; }
    if (!hasLocalTarget(session.draft, ui.target)) materializeTargetLayers(session.draft, ui.target, layers);
    if (button.dataset.themeLayerToggle) setTargetLayerEnabled(session.draft, ui.target, id, button.dataset.themeLayerNextEnabled === '1');
    else if (button.dataset.themeLayerMove) moveTargetLayer(session.draft, ui.target, id, button.dataset.direction === 'up' ? 'up' : 'down');
    else if (button.dataset.themeLayerRemove) {
      if (!window.confirm('删除这个图层吗？')) return;
      removeTargetLayer(session.draft, ui.target, id);
    }
    preview(); refreshList();
  });
  shell.querySelector<HTMLButtonElement>('[data-theme-layer-add]')?.addEventListener('click', () => {
    if (!ui.target || !active || ui.dialogDraft) return;
    commitLayer(defaultLayer(), null);
    preview();
    refreshList();
  });
  shell.querySelector<HTMLButtonElement>('[data-theme-layer-revert]')?.addEventListener('click', () => {
    if (!ui.target || !active || !hasLocalTarget(session.draft, ui.target) || !window.confirm('丢弃本地覆盖并恢复当前继承图层吗？')) return;
    clearTargetOverride(session.draft, ui.target);
    preview(); refreshList();
  });
  dialog?.querySelector<HTMLButtonElement>('[data-theme-layer-dialog-close]')?.addEventListener('click', () => closeDialog());
  dialog?.querySelector<HTMLButtonElement>('[data-theme-layer-dialog-cancel]')?.addEventListener('click', () => closeDialog());
  const rerenderForm = (): void => {
    if (form && ui.dialogDraft) form.innerHTML = renderLayerEditorForm(modalContext(ctrl), ui.dialogDraft, active);
  };
  const syncValueField = (): void => {
    const input = form?.querySelector<HTMLInputElement>('[data-theme-layer-dialog-field="value"]');
    if (input && ui.dialogDraft) input.value = ui.dialogDraft.value;
  };
  const syncGradientStopRow = (field: HTMLElement): void => {
    const row = field.closest<HTMLElement>('[data-theme-layer-gradient-stop]');
    const index = Number(field.dataset.themeLayerGradientIndex);
    const stop = ui.dialogDraft && Number.isInteger(index) ? parseGradient(ui.dialogDraft.value)?.stops[index] : undefined;
    if (!row || !stop) return;
    const colorText = row.querySelector<HTMLInputElement>('[data-theme-layer-stop-color]');
    const picker = row.querySelector<HTMLInputElement>('[data-theme-layer-stop-pick]');
    const positionText = row.querySelector<HTMLInputElement>('[data-theme-layer-dialog-field="gradientStopPosition"]');
    if (colorText) colorText.value = stop.color;
    if (picker) picker.value = colorInputValue(stop.color, '#6b8cff');
    if (positionText) positionText.value = stop.position ?? '';
  };
  /** 当前目标里除被编辑层之外的图层 ID，用于重名判定。 */
  const siblingLayerIds = (): string[] => {
    if (!ui.dialogTarget) return [];
    const layers = hasLocalTarget(session.draft, ui.dialogTarget)
      ? getTargetLayers(session.draft, ui.dialogTarget)
      : baselineFor(ui.dialogTarget);
    return layers.map(layer => layer.id).filter((id): id is string => Boolean(id) && id !== ui.dialogLayerId);
  };
  const handleLayerField = (event: Event): void => {
    const field = (event.target as HTMLElement).closest<HTMLInputElement | HTMLSelectElement>('[data-theme-layer-dialog-field]');
    if (!field || !ui.dialogDraft) return;
    ui.dirty = true;
    const key = field.dataset.themeLayerDialogField;
    let rerender = false;
    let invalid = false;
    if (key === 'id') {
      const nextId = field.value.trim();
      if (!nextId) ui.dialogDraft.id = undefined;
      else if (isUsableLayerId(nextId, siblingLayerIds())) ui.dialogDraft.id = nextId;
      else invalid = true;
    }
    else if (key === 'kind') {
      const kind = field.value as BackgroundLayerDef['kind'];
      ui.dialogDraft.kind = kind;
      ui.dialogDraft.value = kind === 'empty' ? '' : kind === 'solid' ? '#6b8cff' : kind === 'gradient' ? 'linear-gradient(135deg, #6b8cff, #dbeafe)' : (ctrl.game.pics.list?.()[0]?.id ?? '');
      rerender = true;
    } else if (key === 'enabled') ui.dialogDraft.enabled = (field as HTMLInputElement).checked ? undefined : false;
    else if (key === 'opacity' || key === 'scale' || key === 'rotation') {
      const numeric = readNumberField(field.value);
      if (numeric === undefined) invalid = true;
      else {
        const stored = key === 'opacity' ? Math.max(0, Math.min(1, numeric))
          : key === 'scale' ? Math.max(0.05, Math.min(8, numeric))
            : Math.max(-360, Math.min(360, numeric));
        if (key === 'opacity') ui.dialogDraft.opacity = stored;
        else if (key === 'scale') ui.dialogDraft.scale = stored;
        else ui.dialogDraft.rotation = stored;
        // 提交（change/blur）时把夹紧后的值写回输入框：面板显示的必须是真正保存的值。
        if (event.type === 'change' && field.value.trim() !== String(stored)) field.value = String(stored);
      }
    }
    else if (key === 'color') ui.dialogDraft.value = field.value;
    else if (key === 'value') {
      // 原始 CSS 入口只接受渲染端真正认得的写法：空值或会被整层丢弃的值一律不写入，
      // 要清空请显式切到空层；图片走 Pic 选择，要求是带命名空间的资源引用。
      const kind = ui.dialogDraft.kind;
      const raw = field.value.trim();
      if (!raw || raw.length > 256) invalid = true;
      else if (kind === 'image') {
        if (raw.includes(':')) ui.dialogDraft.value = raw;
        else invalid = true;
      } else if (isRenderableLayerValue({ kind, value: raw })) ui.dialogDraft.value = raw;
      else invalid = true;
    }
    else if (key === 'gradientType') {
      ui.dialogDraft.value = convertGradientType(ui.dialogDraft.value, field.value as GradientFunction);
      rerender = true;
    }
    else if (key === 'gradientStart' || key === 'gradientEnd' || key === 'gradientStopColor' || key === 'gradientStopPick' || key === 'gradientStopPosition' || key === 'gradientAngle' || key === 'gradientShape' || key === 'gradientSize' || key === 'gradientCenterX' || key === 'gradientCenterY') {
      const parsed = parseGradient(ui.dialogDraft.value);
      if (parsed) {
        const stopIndex = Number(field.dataset.themeLayerGradientIndex);
        const indexed = Number.isInteger(stopIndex) ? { stopIndex } : {};
        const rawDirection = field.value.trim();
        const direction = rawDirection && /^-?\d+(?:\.\d+)?$/.test(rawDirection) ? `${rawDirection}deg` : rawDirection;
        const next = key === 'gradientStart' ? updateGradient(ui.dialogDraft.value, { startColor: field.value })
          : key === 'gradientEnd' ? updateGradient(ui.dialogDraft.value, { endColor: field.value })
            : key === 'gradientStopColor' || key === 'gradientStopPick' ? updateGradient(ui.dialogDraft.value, { ...indexed, stopColor: field.value })
              : key === 'gradientStopPosition' ? updateGradient(ui.dialogDraft.value, { ...indexed, stopPosition: field.value })
                : key === 'gradientAngle' ? updateGradient(ui.dialogDraft.value, { direction: direction || undefined })
                  : key === 'gradientShape' ? updateGradient(ui.dialogDraft.value, { shape: field.value })
                    : key === 'gradientSize' ? updateGradient(ui.dialogDraft.value, { size: field.value || undefined })
                      : key === 'gradientCenterX' ? updateGradient(ui.dialogDraft.value, { centerX: field.value })
                        : updateGradient(ui.dialogDraft.value, { centerY: field.value });
        invalid = invalidGradientField(key, field.value);
        if (next !== ui.dialogDraft.value) {
          ui.dialogDraft.value = next;
          if (!invalid && key !== 'gradientAngle' && key !== 'gradientShape' && key !== 'gradientSize' && key !== 'gradientCenterX' && key !== 'gradientCenterY') syncGradientStopRow(field);
        }
      }
    } else if (key === 'position' || key === 'size') {
      // 定位 / 尺寸是自由文本：与渲染端同规则校验，避免「面板显示错值、实际渲染回落到默认」。
      const pattern = key === 'position' ? LAYER_POSITION_PATTERN : LAYER_SIZE_PATTERN;
      const trimmed = field.value.trim();
      if (!trimmed || !pattern.test(trimmed)) invalid = true;
      else ui.dialogDraft[key] = trimmed;
    } else if (key === 'repeat' || key === 'blendMode' || key === 'attachment') {
      // 枚举字段同样只接受渲染端白名单里的值，非白名单（历史数据或人工注入）不写入。
      const pattern = key === 'repeat' ? LAYER_REPEAT_PATTERN : key === 'blendMode' ? LAYER_BLEND_PATTERN : LAYER_ATTACHMENT_PATTERN;
      if (pattern.test(field.value)) ui.dialogDraft[key] = field.value as never;
      else invalid = true;
    }
    if (invalid) {
      field.setAttribute('data-theme-layer-field-invalid', '1');
      field.setAttribute('aria-invalid', 'true');
    } else {
      field.removeAttribute('data-theme-layer-field-invalid');
      field.removeAttribute('aria-invalid');
    }
    if (rerender) rerenderForm();
    syncValueField();
    scheduleDialogPreview();
  };
  form?.addEventListener('input', handleLayerField);
  form?.addEventListener('change', handleLayerField);
  form?.addEventListener('click', event => {
    const target = event.target as HTMLElement;
    if (!ui.dialogDraft || !active) return;
    if (target.closest('[data-theme-layer-stop-add]')) {
      ui.dirty = true;
      ui.dialogDraft.value = addGradientStop(ui.dialogDraft.value);
      rerenderForm();
      syncValueField();
      scheduleDialogPreview();
      return;
    }
    const remove = target.closest<HTMLElement>('[data-theme-layer-stop-remove]');
    const index = Number(remove?.dataset.themeLayerStopRemove);
    if (!remove || !Number.isInteger(index)) return;
    ui.dirty = true;
    ui.dialogDraft.value = removeGradientStop(ui.dialogDraft.value, index);
    rerenderForm();
    syncValueField();
    scheduleDialogPreview();
  });
  dialog?.querySelector<HTMLButtonElement>('[data-theme-layer-dialog-save]')?.addEventListener('click', () => {
    if (!ui.dialogTarget || !ui.dialogDraft || !active) return;
    commitLayer(ui.dialogDraft, ui.dialogLayerId);
    preview(); closeDialog(true); refreshList();
  });
  const lifetime = new AbortController();
  releaseThemeLayers.set(modal, () => {
    lifetime.abort();
    cancelDialogPreview();
  });
  modal.ownerDocument.addEventListener('keydown', event => {
    if (event.key === 'Escape' && ui.dialogDraft && overlay.isConnected && ctrl.modal.isTop(modal, event)) {
      event.preventDefault();
      event.stopPropagation();
      closeDialog();
    }
  }, { capture: true, signal: lifetime.signal });
}

function refreshUserThemeEditor(ctrl: UIController, modal: HTMLElement, session: import('../../arona-clicker/services/presentation/user-theme-service').UserThemeEditSession, active: boolean, openHostId?: string): void {
  const inspector = modal.querySelector<HTMLElement>('.user-theme-inspector');
  const editor = modal.querySelector<HTMLElement>('.user-theme-editor');
  const section = editor?.dataset.themeEditorCurrentSection
    ?? modal.querySelector<HTMLElement>('[data-theme-editor-section].is-active')?.dataset.themeEditorSection
    ?? modal.querySelector<HTMLElement>('[data-theme-editor-panel]:not([hidden])')?.dataset.themeEditorPanel
    ?? 'colors';
  const scrollTop = inspector?.scrollTop ?? 0;
  const openTargets = new Set([...modal.querySelectorAll<HTMLElement>('[data-user-theme-host-card]')].filter(item => (item as HTMLDetailsElement).open).map(item => item.dataset.userThemeHostCard));
  const body = modal.querySelector<HTMLElement>('.modal-body');
  if (!body) return;
  const capability = ctrl.game.userThemeService.capability();
  body.innerHTML = renderUserThemeEditor(modalContext(ctrl), session, active, ctrl.activeEditorTheme() ? ['编辑器工作区'] : capability.sources);
  body.querySelector<HTMLElement>('.user-theme-editor')?.setAttribute('data-theme-editor-current-section', section);
  body.querySelector<HTMLElement>('.user-theme-editor')?.setAttribute('data-theme-editor-current-filter', editor?.dataset.themeEditorCurrentFilter ?? 'all');
  body.querySelector<HTMLElement>(`[data-theme-editor-panel="${section}"]`)?.removeAttribute('hidden');
  body.querySelectorAll<HTMLElement>('[data-theme-editor-panel]').forEach(panel => { if (panel.dataset.themeEditorPanel !== section) panel.hidden = true; });
  body.querySelectorAll<HTMLElement>('[data-theme-editor-section]').forEach(item => item.classList.toggle('is-active', item.dataset.themeEditorSection === section));
  bindUserThemeEditor(ctrl, modal, session, active);
  const nextInspector = modal.querySelector<HTMLElement>('.user-theme-inspector');
  if (nextInspector) nextInspector.scrollTop = scrollTop;
  nextInspector?.querySelectorAll<HTMLDetailsElement>('[data-user-theme-host-card]').forEach(item => {
    item.open = item.dataset.userThemeHostCard === openHostId || openTargets.has(item.dataset.userThemeHostCard);
  });
}

function refreshPresentationHostCard(ctrl: UIController, modal: HTMLElement, session: import('../../arona-clicker/services/presentation/user-theme-service').UserThemeEditSession, active: boolean, hostId: string): void {
  const card = [...modal.querySelectorAll<HTMLElement>('[data-user-theme-host-card]')].find(item => item.dataset.userThemeHostCard === hostId);
  const host = session.draft.presentation?.hosts?.find(item => item.id === hostId);
  if (!card || !host) return;
  const cardOpen = (card as HTMLDetailsElement).open;
  card.outerHTML = renderPresentationHostTarget(modalContext(ctrl), host, active);
  const nextCard = [...modal.querySelectorAll<HTMLElement>('[data-user-theme-host-card]')].find(item => item.dataset.userThemeHostCard === hostId) as HTMLDetailsElement | undefined;
  if (!nextCard) return;
  nextCard.open = cardOpen;
  bindPresentationHostCard(ctrl, modal, session, active, nextCard);
}

function bindPresentationHostCard(ctrl: UIController, modal: HTMLElement, session: import('../../arona-clicker/services/presentation/user-theme-service').UserThemeEditSession, active: boolean, card: HTMLElement): void {
  const draft = session.draft;
  const presentation = draft.presentation ?? (draft.presentation = { layers: [], components: [] });
  const hostId = card.dataset.userThemeHostCard;
  if (!hostId || card.dataset.hostEventsBound === 'true') return;
  card.dataset.hostEventsBound = 'true';
  const hostState = (): PresentationHostState => {
    const state = (card.querySelector<HTMLElement>('[data-user-theme-host-state].is-active')?.dataset.userThemeStateValue ?? 'default') as PresentationHostState;
    return state === 'active' || state === 'inactive' || state === 'disabled' ? state : 'default';
  };
  const stateDef = (host: NonNullable<typeof presentation.hosts>[number], state: PresentationHostState, create = false): PresentationHostStateDef | undefined => {
    if (state === 'default') return host;
    if (!host.states && create) host.states = {};
    if (create && !host.states![state]) host.states![state] = { layers: [] };
    return host.states?.[state];
  };
  card.querySelectorAll<HTMLButtonElement>('[data-user-theme-host-state]').forEach(button => button.addEventListener('click', () => {
    if (!active || !hostId) return;
    const state = (button.dataset.userThemeStateValue ?? 'default') as PresentationHostState;
    setPresentationHostState(hostId, state);
    card.querySelectorAll('[data-user-theme-host-state]').forEach(item => {
      const selected = item === button;
      item.classList.toggle('active', selected);
      item.classList.toggle('is-active', selected);
      item.setAttribute('aria-selected', String(selected));
    });
    refreshPresentationHostCard(ctrl, modal, session, active, hostId);
  }));
  card.querySelectorAll<HTMLSelectElement>('[data-user-theme-host-text-color]').forEach(select => select.addEventListener('change', event => {
    if (!active || !presentation.hosts) return;
    const host = presentation.hosts.find(item => item.id === hostId);
    if (!host) return;
    const state = hostState();
    const target = stateDef(host, state, state !== 'default');
    if (!target) return;
    const mode = (event.currentTarget as HTMLSelectElement).value as PresentationTextColorMode;
    if (state === 'default') host.textColorMode = mode;
    else target.textColorMode = mode;
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
    refreshPresentationHostElements(ctrl, [hostId]);
    refreshPresentationHostCard(ctrl, modal, session, active, hostId);
  }));
  card.querySelectorAll<HTMLSelectElement>('[data-user-theme-host-shape]').forEach(select => select.addEventListener('change', event => {
    if (!active || !presentation.hosts) return;
    const host = presentation.hosts.find(item => item.id === hostId);
    if (!host) return;
    const value = (event.currentTarget as HTMLSelectElement).value;
    host.shape = value === 'rounded-parallelogram' ? 'rounded-parallelogram' : undefined;
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
    refreshPresentationHostElements(ctrl, [hostId]);
     refreshPresentationHostCard(ctrl, modal, session, active, hostId);
   }));
  card.querySelectorAll<HTMLInputElement>('[data-user-theme-host-corner-radius], [data-user-theme-host-skew-x-deg]').forEach(input => input.addEventListener('input', event => {
    if (!active || !presentation.hosts) return;
    const host = presentation.hosts.find(item => item.id === hostId);
    if (!host) return;
    const key = (event.currentTarget as HTMLElement).dataset.userThemeHostCornerRadius !== undefined ? 'cornerRadius' : 'skewXDeg';
    const rawValue = (event.currentTarget as HTMLInputElement).value.trim();
    if (!rawValue) {
      delete host[key];
    } else {
      const value = Number(rawValue);
      if (!Number.isFinite(value)) return;
      const bounded = key === 'cornerRadius'
        ? Math.max(CORNER_RADIUS_MIN, Math.min(CORNER_RADIUS_MAX, value))
        : Math.max(SKEW_X_DEG_MIN, Math.min(SKEW_X_DEG_MAX, value));
      host[key] = bounded;
      (event.currentTarget as HTMLInputElement).value = String(bounded);
    }
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
    refreshPresentationHostElements(ctrl, [hostId]);
  }));
  card.querySelectorAll<HTMLButtonElement>('[data-user-theme-host-geometry-reset]').forEach(button => button.addEventListener('click', () => {
    if (!active || !presentation.hosts) return;
    const host = presentation.hosts.find(item => item.id === hostId);
    if (!host) return;
    delete host.cornerRadius;
    delete host.skewXDeg;
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
    refreshPresentationHostElements(ctrl, [hostId]);
    refreshPresentationHostCard(ctrl, modal, session, active, hostId);
  }));
  card.querySelectorAll<HTMLInputElement>('[data-user-theme-host-decoration-toggle]').forEach(input => input.addEventListener('change', event => {
    if (!active || !presentation.hosts) return;
    const host = presentation.hosts.find(item => item.id === hostId);
    if (!host) return;
    const state = hostState();
    const target = stateDef(host, state, state !== 'default');
    if (!target) return;
    const enabled = (event.currentTarget as HTMLInputElement).checked;
    if (!enabled) {
      if (state === 'default') delete host.decoration;
      else if (target !== host) delete target.decoration;
    } else {
      const inherited = state === 'default' ? undefined : host.decoration;
      const current = state === 'default' ? host.decoration : target.decoration;
      const decoration = { color: 'var(--theme-node-line)', width: 1, inset: 0, opacity: 1, style: 'solid' as const, ...inherited, ...current };
      if (state === 'default') host.decoration = decoration;
      else target.decoration = decoration;
    }
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
    refreshPresentationHostElements(ctrl, [hostId]);
    refreshPresentationHostCard(ctrl, modal, session, active, hostId);
  }));
  card.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-user-theme-host-decoration-field]').forEach(field => field.addEventListener(field instanceof HTMLSelectElement ? 'change' : 'input', event => {
    if (!active || !presentation.hosts) return;
    const host = presentation.hosts.find(item => item.id === hostId);
    if (!host) return;
    const state = hostState();
    const target = stateDef(host, state, state !== 'default');
    if (!target) return;
    const decoration = state === 'default' ? host.decoration : target.decoration;
    if (!decoration) return;
    const key = (event.currentTarget as HTMLElement).dataset.userThemeHostDecorationField;
    const value = (event.currentTarget as HTMLInputElement | HTMLSelectElement).value;
    if (key === 'color') decoration.color = value;
    else if (key === 'width') decoration.width = Math.max(0, Math.min(12, Number(value) || 0));
    else if (key === 'inset') decoration.inset = Math.max(0, Math.min(24, Number(value) || 0));
    else if (key === 'opacity') decoration.opacity = Math.max(0, Math.min(1, Number(value) || 0));
    else if (key === 'style' && (value === 'solid' || value === 'dashed' || value === 'dotted')) decoration.style = value;
    previewUserTheme(ctrl, modal, session.id, draft);
    ctrl.refreshTheme();
    refreshPresentationHostElements(ctrl, [hostId]);
  }));
  card.querySelectorAll<HTMLButtonElement>('[data-user-theme-host-delete]').forEach(button => button.addEventListener('click', () => {
    if (!active || !presentation.hosts) return;
    const index = presentation.hosts.findIndex(item => item.id === hostId);
    if (index < 0) return;
    presentation.hosts.splice(index, 1);
    previewUserTheme(ctrl, modal, session.id, draft); ctrl.refreshTheme(); refreshUserThemeEditor(ctrl, modal, session, active);
  }));
}

function bindUserThemeDrag(modal: Element): void {
  const panel = modal instanceof HTMLElement && modal.matches('.user-theme-modal') ? modal : null;
  const handle = modal.querySelector<HTMLElement>('[data-user-theme-drag]');
  if (!panel || !handle) return;
  let drag: { offsetX: number; offsetY: number } | null = null;
  handle.addEventListener('pointerdown', event => {
    if ((event.target as HTMLElement).closest('button')) return;
    const rect = panel.getBoundingClientRect();
    drag = { offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top };
    handle.setPointerCapture?.(event.pointerId);
    panel.classList.add('is-dragging');
  });
  handle.addEventListener('pointermove', event => {
    if (!drag) return;
    const maxX = Math.max(8, window.innerWidth - panel.offsetWidth - 8);
    const maxY = Math.max(8, window.innerHeight - panel.offsetHeight - 8);
    const left = Math.min(maxX, Math.max(8, event.clientX - drag.offsetX));
    const top = Math.min(maxY, Math.max(8, event.clientY - drag.offsetY));
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
  });
  const end = () => { drag = null; panel.classList.remove('is-dragging'); };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}

function showUserThemeError(modal: Element, message: string): void {
  const error = modal.querySelector<HTMLElement>('[data-user-theme-error]');
  if (error) { error.textContent = message; error.hidden = false; }
}
