// ============================================================
// ui/controller-core.ts — UI 控制器：刷新策略 / 生命周期
// 从 controller.ts 拆出：reveal 指纹与节流刷新 / refreshLight /
//   destroy / resetSessionPanel / 聊天历史持久化
// ============================================================

import type { SaveData } from '../../arona-clicker/contracts/runtime/save-data';
import { createUIContext } from '../runtime/context';
import type { ChatEntry } from '../flow/flow-entry';
import type { PanelState } from '../workspace/panel-state';
import type { GameReadModel } from '../../arona-clicker/contracts/runtime/runtime';

/** 每个聊天沙盒（含一般聊天）持久化的历史条数上限。 */
export const MAX_CHAT_HISTORY = 60;
import {
  getSpotReveal,
  getEnhancementReveal,
  getInitReveal,
  getAreaReveal,
  getStoryReveal,
} from '../components/tooltip/tooltip';

/** 揭示状态指纹：计算全部实体（Spot / Enhancement / Init / Area / Story）的当前揭示级别。 */
export function computeRevealFingerprint(game: GameReadModel): string {
  const ctx = createUIContext(game);
  let fp = '';
  for (const spot of game.world.spots.values()) {
    const r = getSpotReveal(ctx, spot);
    fp += `${spot.id}:${r.stage}:${r.nameKnown}${r.conditionKnown}${r.utilityKnown};`;
  }
  for (const enh of game.registry.enhancements.values()) {
    fp += `${enh.id}:${getEnhancementReveal(ctx, enh).stage};`;
  }
  for (const init of game.world.inits.values()) {
    fp += `i:${init.id}:${getInitReveal(ctx, init).stage};`;
  }
  for (const area of game.world.areas.values()) {
    fp += `a:${area.id}:${getAreaReveal(ctx, area).stage};`;
  }
  for (const entry of [...game.registry.activeStories.values(), ...game.registry.passiveStories.values()]) {
    fp += `s:${entry.id}:${getStoryReveal(ctx, entry).stage};`;
  }
  return fp;
}

/** 截断聊天历史到上限（保留最近 N 条）。 */
export function trimHistory(entries: ChatEntry[]): ChatEntry[] {
  const n = MAX_CHAT_HISTORY;
  return entries.length > n ? entries.slice(entries.length - n) : entries;
}

/** 保存前：把各聊天沙盒 + 一般聊天历史（限 N 条）写入 SaveData（typing 瞬态条目不入档）。 */
export function withHistories<T extends Pick<SaveData, 'chatHistories'>>(state: Pick<PanelState,'studentChats'|'chatEntries'>, data: T): T {
  const histories: Record<string, unknown[]> = {};
  for (const [variantId, entries] of Object.entries(state.studentChats)) {
    histories[`variant:${variantId}`] = trimHistory(persistableEntries(entries));
  }
  histories['global'] = trimHistory(persistableEntries(state.chatEntries));
  return { ...data, chatHistories: histories };
}

/** 页级打字提示（§4）是瞬态条目：不持久化，读档后由剧情同步重新压入。 */
function persistableEntries(entries: ChatEntry[]): ChatEntry[] {
  return entries.filter(e => e.kind !== 'typing' && !e.storyOutputId);
}

/** 读档后：把持久化的聊天历史恢复到各沙盒（需在 resetSessionPanel 清空之后调用）。 */
export function restoreHistories(state: Pick<PanelState,'studentChats'|'chatEntries'>, data: Pick<SaveData, 'chatHistories'>, restored:()=>void): void {
  const histories = data.chatHistories;
  if (!histories) return;
  state.studentChats = {};
  for (const [key, entries] of Object.entries(histories)) {
    if (!key.startsWith('variant:')) continue;
    const variantId = key.slice('variant:'.length);
    state.studentChats[variantId] = entries as ChatEntry[];
  }
  // 一般聊天历史（非沙盒）仅在有沙盒占用时作为回退保留，恢复后并入 chatEntries
  const globalEntries = histories['global'];
  if (globalEntries && state.chatEntries.length === 0) {
    state.chatEntries = globalEntries as ChatEntry[];
  }
  restored();
}
