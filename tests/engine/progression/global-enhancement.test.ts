import { enhancementAtArea } from '../../../src/arona-clicker/services/progression/enhancement-location';
// ============================================================
// engine/global-enhancement.test.ts — GlobalEnhancement（global 挂靠强化）
// 购买/热插拔/不可撤回 语义
// ============================================================
import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { baseDatapack } from '../../../src/data/test-datapack';

const CREDIT = 'base:resource:credit';
const PYROXENE = 'base:resource:pyroxene';
const OFFICE = 'base:init:schale_office';
const PRINTER = 'base:spot:credit_printer';
const FOUNDATION = 'base:enhancement:foundation';
const UNIFIED = 'base:enhancement:unified_logistics';
const ETERNAL = 'base:enhancement:eternal_contract';
const USER_THEME = 'base:enhancement:user-theme-editor';

describe('GlobalEnhancement（global 挂靠强化）', () => {
  let game: GameInstance;

  beforeEach(() => {
    game = new GameInstance();
    game.init([baseDatapack]);
    game.inits.startNewGame(OFFICE);
  });

  test('拒绝跨地点购买，星图与区域不互通，失败不扣费', () => {
    game.mutations.changeResource(PYROXENE, 200);
    game.mutations.changeResource(CREDIT, 1000);
    const before = { ...game.state.resources };
    for (const id of [FOUNDATION, 'base:enhancement:research_grant']) {
      expect(game.enhancements.purchaseEnhancement(id)).toMatchObject({ status: 'rejected', reason: 'NotVisible' });
    }
    expect(game.enhancements.purchaseEnhancement('base:enhancement:credit_system', 'atlas')).toMatchObject({ status: 'rejected', reason: 'NotVisible' });
    expect(game.state.resources).toEqual(before);
  });

  test('Spot 归属要求设施在当前区域且可见', () => {
    const id = 'base:enhancement:combat_drone';
    const spot = 'base:spot:tactical_desk';
    game.mutations.changeResource(CREDIT, 1000);
    expect(game.registry.enhancements.get(id)?.attachment).toEqual({ kind: 'spot', spotId: spot });
    expect(enhancementAtArea({ kind: 'spot', spotId: spot }, game.state.currentAreaId, game.registry.spots, {})).toBe(false);
    expect(enhancementAtArea({ kind: 'spot', spotId: spot }, 'base:area:schale_library', game.registry.spots, { [spot]: true })).toBe(false);
    expect(game.enhancements.purchaseEnhancement(id).status).toBe('committed');
  });

  afterEach(() => {
    game.stop();
  });

  test('global 强化经全局乘区作用（可购买、全局生效）', () => {
    game.mutations.changeResource(PYROXENE, 100);
    expect(game.enhancements.purchaseEnhancement(FOUNDATION, 'atlas').status).toBe('committed');

    // credit_printer：5 × 2.0（foundation）+ 功能 2
    for (const key of Object.keys(game.state.spotLevels)) game.mutations.setSpotLevel(key, 0);
    game.mutations.setSpotLevel(PRINTER, 1);
    game.mutations.setResource(CREDIT, 0);
    game.tick();
    expect(game.state.resources[CREDIT]).toBe(5 * 2.0 + 2);
  });

  test('可热插拔的 global 强化可移除并重新购买', () => {
    game.mutations.changeResource(PYROXENE, 100);
    expect(game.enhancements.purchaseEnhancement(FOUNDATION, 'atlas').status).toBe('committed');
    expect(game.enhancements.removeEnhancement(FOUNDATION)).toBe(true);
    expect(game.state.unlockedEnhancements).not.toContain(FOUNDATION);
    game.mutations.changeResource(PYROXENE, 100);
    expect(game.enhancements.purchaseEnhancement(FOUNDATION, 'atlas').status).toBe('committed');
  });

  test('irreversible 的 global 强化获得后不可撤回（移除被拒）', () => {
    game.mutations.changeResource(PYROXENE, 200);
    game.state.resources[CREDIT] = 500;
    expect(game.enhancements.purchaseEnhancement(ETERNAL, 'atlas').status).toBe('committed');
    expect(game.enhancements.removeEnhancement(ETERNAL)).toBe(false);
    expect(game.state.unlockedEnhancements).toContain(ETERNAL);
    // 非 irreversible 的 global 强化不受影响，仍可移除
    expect(game.enhancements.purchaseEnhancement(UNIFIED, 'atlas').status).toBe('committed');
    expect(game.enhancements.removeEnhancement(UNIFIED)).toBe(true);
  });

  test('global 强化的 id 与 attachment 元数据可在注册表中解析', () => {
    const def = game.registry.enhancements.get(FOUNDATION)!;
    expect(def.attachment?.kind).toBe('global');
    expect(game.registry.enhancements.get(ETERNAL)!.irreversible).toBe(true);
  });

  test('选择大厅购买的 GlobalEnh 在首次进入 Init 后保留', () => {
    game.reset();
    game.visibilityEngine.recomputeAll(game.state);
    expect(game.enhancements.purchaseEnhancement(USER_THEME, 'atlas').status).toBe('committed');

    expect(game.inits.startNewGame(OFFICE)).toBe(true);
    expect(game.state.unlockedEnhancements).toContain(USER_THEME);
    expect(game.userThemeService.capability().active).toBe(true);
  });
});
