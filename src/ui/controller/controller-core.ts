// ============================================================
// ui/controller-core.ts — UI 控制器：刷新策略 / 生命周期
// 从 controller.ts 拆出：reveal 指纹与节流刷新 / refreshLight /
//   destroy / resetSessionPanel / 聊天历史持久化
// ============================================================

import type { SaveData } from '../../arona-clicker/contracts/runtime/save-data';
import { createUIContext, formatNumber } from '../runtime/context';
import type { ChatEntry } from '../components/story/story';
import { createWorkspaceNavigation } from '../workspace/workspace-router';

/** 每个聊天沙盒（含一般聊天）持久化的历史条数上限。 */
export const MAX_CHAT_HISTORY = 60;
import {
  getSpotReveal,
  getEnhancementReveal,
  getInitReveal,
  getAreaReveal,
  getStoryReveal,
} from '../components/tooltip/tooltip';
import type { UIController } from './controller';
import { achievementShape, renderAchievementGroups } from '../components/shared/service-workspace';
import { renderNextAchievementGroups } from '../components/shared/next-records-page';
import { patchEditorDOM } from '../workspace/editor-dom';

/** 揭示状态指纹：计算全部实体（Spot / Enhancement / Init / Area / Story）的当前揭示级别。 */
export function computeRevealFingerprint(ctrl: UIController): string {
  const ctx = createUIContext(ctrl.game);
  let fp = '';
  for (const spot of ctrl.game.world.spots.values()) {
    const r = getSpotReveal(ctx, spot);
    fp += `${spot.id}:${r.stage}:${r.nameKnown}${r.conditionKnown}${r.utilityKnown};`;
  }
  for (const enh of ctrl.game.registry.enhancements.values()) {
    fp += `${enh.id}:${getEnhancementReveal(ctx, enh).stage};`;
  }
  for (const init of ctrl.game.world.inits.values()) {
    fp += `i:${init.id}:${getInitReveal(ctx, init).stage};`;
  }
  for (const area of ctrl.game.world.areas.values()) {
    fp += `a:${area.id}:${getAreaReveal(ctx, area).stage};`;
  }
  for (const entry of [...ctrl.game.registry.activeStories.values(), ...ctrl.game.registry.passiveStories.values()]) {
    fp += `s:${entry.id}:${getStoryReveal(ctx, entry).stage};`;
  }
  return fp;
}

/**
 * EventBus 事件驱动的揭示刷新：条件（资源/tag/flag/统计等）变化后，
 * 重算揭示指纹，与上次不同才重建 UI（无需玩家交互）。
 */
export function refreshRevealIfChanged(ctrl: UIController): void {
  ctrl.areaMaps.refresh();
  if (!ctrl.started) return;
  if (ctrl.isContentRefreshBatchActive()) return;
  const now = Date.now();
  if (now - ctrl.lastRevealCheck < 200) return; // 节流：tick 内多次事件只评估一次
  ctrl.lastRevealCheck = now;
  const fp = computeRevealFingerprint(ctrl);
  if (fp !== ctrl.revealFingerprint) {
    ctrl.revealFingerprint = fp;
    // 揭示变化只影响区域/故事列表与右侧设施/强化列表；顶部栏和聊天流保持不动。
    if (ctrl.panelState.workspace?.type === 'shop') {
      ctrl.requestShopWorkspaceRefresh([
        'centerPanel.shop.catalog',
        'rightPanel.shop.settlement',
      ], 'reveal-changed');
    }
    // 左侧区域导航、右侧设施/强化卡片在集合未变化时只替换单元素，
    // 这样其它卡片的 hover / tooltip 不会因揭示状态更新而被打断。
    const gameRoute = ctrl.panelState.service === 'game' && !ctrl.panelState.workspace
      && (ctrl.panelState.workspaceNavigation?.current.kind ?? 'game') === 'game';
    if (!ctrl.refreshCurrentAreaNav('reveal-changed') && gameRoute) ctrl.refreshPanels(['left']);
    const facilitiesUpdated = ctrl.refreshCurrentSpotCards('reveal-changed');
    const enhancementsUpdated = ctrl.refreshCurrentEnhancementCards('reveal-changed');
    if (!facilitiesUpdated && !enhancementsUpdated && gameRoute) ctrl.refreshPanels(['right']);
  }
}

/** Update only the mounted Records group, leaving the service shell and controls in place. */
export function refreshAchievementRows(ctrl: UIController): boolean {
  if (!ctrl.started || ctrl.panelState.service !== 'records') return false;
  const next=ctrl.root.querySelector('[data-game-page-renderer="next"][data-game-page="records"]');
  const groups = ctrl.root.querySelector<HTMLElement>(next?'[data-game-page="records"] [data-achievement-groups]':'[data-workspace-frame="service-records"] [data-achievement-groups]');
  if (!groups?.isConnected) return false;
  const items = ctrl.game.getAchievementView();
  if (groups.dataset.achievementShape !== achievementShape(ctrl.game.registry, items)) {
    const active = groups.ownerDocument.activeElement;
    const template = groups.ownerDocument.createElement('template');
    template.innerHTML = (next?renderNextAchievementGroups:renderAchievementGroups)(createUIContext(ctrl.game),items);
    patchEditorDOM(groups, template.content.firstElementChild as HTMLElement,
      removed => ctrl.popovers.dismissBeforeRootMutation(removed));
    if (active instanceof HTMLElement && active.isConnected && groups.contains(active)
      && groups.ownerDocument.activeElement !== active) active.focus({ preventScroll:true });
    return true;
  }
  const byId = new Map(items.map(item => [item.id, item]));
  const set = (row: HTMLElement, selector: string, value: string) => {
    const text = row.querySelector(selector)?.firstChild;
    if (text?.nodeType === Node.TEXT_NODE && text.nodeValue !== value) text.nodeValue = value;
  };
  for (const row of groups.querySelectorAll<HTMLElement>('[data-achievement-id]')) {
    const item = byId.get(row.dataset.achievementId ?? '');
    if (!item) continue;
    set(row, '[data-achievement-status]', item.completed ? '已完成' : '未完成');
    if(next)row.querySelector('[data-achievement-status]')?.classList.toggle('is-achieved',item.completed);
    if (!item.progress) continue;
    set(row, '[data-achievement-progress-current]', formatNumber(item.progress.current));
    set(row, '[data-achievement-progress-comparison]', item.progress.comparator === '>=' ? '≥' : '>');
    set(row, '[data-achievement-progress-target]', formatNumber(item.progress.target));
  }
  return true;
}

/**
 * 轻量刷新：每 Tick 只更新资源数字节点，不重建 #app DOM。
 * 这样聊天流等区域的滚动位置与交互不受 Tick 干扰。
 */
export function refreshLight(ctrl: UIController): void {
  const areaMapActive = ctrl.areaMaps.refresh();
  // 兜底：奖励/移动通知排队后若没有后续聊天刷新，由下一 Tick 补一次聊天范围刷新
  if (!areaMapActive && (ctrl.pendingRewardChats.length > 0 || ctrl.pendingTravelChats.length > 0)) {
    if (!ctrl.notificationFallbackRendered) {
      ctrl.notificationFallbackRendered = true;
      ctrl.refreshChatPanel();
    }
    return;
  }
  ctrl.notificationFallbackRendered = false;
  // Spot 产出与资源行为都由 dispatcher 统一落到当前 Surface；若工作区刚切换，
  // token/generation 校验会阻止旧 DOM 更新。
  ctrl.applyUIBehavior('spot.yield', '*', 'tick.spot-yield');
  ctrl.applyUIBehavior('resource.value', '*', 'tick.resources');
  ctrl.applyUIBehavior('resource.gain', '*', 'tick.gains');
  ctrl.applyUIBehavior('spot.click', '*', 'tick.click-availability');
}

/**
 * 重置会话 UI：三种进入世界线的方式（新游戏 / 保存式重启 / 不保存式重启 / 读档）
 * 都回到一致的默认页面（左=区域、中=聊天、右=Spot），聊天流清空。
 */
export function resetSessionPanel(ctrl: UIController): void {
  if (ctrl.panelState.storyReplay?.replayId) ctrl.commands.cancelReplayStory(ctrl.panelState.storyReplay.replayId);
  ctrl.areaMaps.release();
  ctrl.endEditorSession();
  ctrl.panelState.workspaceNavigation = createWorkspaceNavigation();
  ctrl.panelState.leftTab = 'area';
  ctrl.panelState.centerTab = 'chat';
  ctrl.panelState.rightTab = 'spot';
  ctrl.panelState.workspace = undefined;
  ctrl.panelState.chatEntries = [];
  ctrl.panelState.chatTexts = [];
  ctrl.panelState.inventoryWorkspace = undefined;
  // 彻底重置会话级 UI 状态：退出对话空间、清空选中差分与各学生聊天流，
  // 避免新游戏 / 读档后残留上一会话的角色聊天记录或对话空间视图。
  ctrl.panelState.conversationVariantId = null;
  ctrl.panelState.selectedVariantId = null;
  ctrl.panelState.studentChats = {};
  ctrl.panelState.studentChatTexts = {};
  ctrl.panelState.storyNavPath = [];
  ctrl.panelState.storyReplay = undefined;
  ctrl.chat.reset();
  ctrl.scroll.reset();
}

/** 截断聊天历史到上限（保留最近 N 条）。 */
export function trimHistory(ctrl: UIController, entries: ChatEntry[]): ChatEntry[] {
  const n = MAX_CHAT_HISTORY;
  return entries.length > n ? entries.slice(entries.length - n) : entries;
}

/** 保存前：把各聊天沙盒 + 一般聊天历史（限 N 条）写入 SaveData（typing 瞬态条目不入档）。 */
export function withHistories<T extends Pick<SaveData, 'chatHistories'>>(ctrl: UIController, data: T): T {
  const histories: Record<string, unknown[]> = {};
  for (const [variantId, entries] of Object.entries(ctrl.panelState.studentChats)) {
    histories[`variant:${variantId}`] = trimHistory(ctrl, persistableEntries(entries));
  }
  histories['global'] = trimHistory(ctrl, persistableEntries(ctrl.panelState.chatEntries));
  return { ...data, chatHistories: histories };
}

/** 页级打字提示（§4）是瞬态条目：不持久化，读档后由剧情同步重新压入。 */
function persistableEntries(entries: ChatEntry[]): ChatEntry[] {
  return entries.filter(e => e.kind !== 'typing' && !e.storyOutputId);
}

/** 读档后：把持久化的聊天历史恢复到各沙盒（需在 resetSessionPanel 清空之后调用）。 */
export function restoreHistories(ctrl: UIController, data: Pick<SaveData, 'chatHistories'>): void {
  const histories = data.chatHistories;
  if (!histories) return;
  ctrl.panelState.studentChats = {};
  for (const [key, entries] of Object.entries(histories)) {
    if (!key.startsWith('variant:')) continue;
    const variantId = key.slice('variant:'.length);
    ctrl.panelState.studentChats[variantId] = entries as ChatEntry[];
  }
  // 一般聊天历史（非沙盒）仅在有沙盒占用时作为回退保留，恢复后并入 chatEntries
  const globalEntries = histories['global'];
  if (globalEntries && ctrl.panelState.chatEntries.length === 0) {
    ctrl.panelState.chatEntries = globalEntries as ChatEntry[];
  }
  ctrl.chat.restoreHistoryState(ctrl.panelState, ctrl.game);
}
