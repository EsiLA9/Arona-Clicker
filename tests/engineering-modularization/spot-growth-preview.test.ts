// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { UIController } from '../../src/ui/controller/controller';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { Expr, and, cond, value } from '../../src/engine/types';
import { createUIContext } from '../../src/ui/runtime/context';
import { getTooltipContent } from '../../src/ui/components/tooltip/tooltip';
import { COLLECTOR, FACILITY, NEXT, WATER, WORLD, growthPack } from './spot-growth-fixture';

const games: GameInstance[] = [];
afterEach(() => { for (const game of games.splice(0)) game.dispose(); vi.useRealTimers(); vi.restoreAllMocks(); });
function create(tweak?: (pack: ReturnType<typeof growthPack>) => void) {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const game = new GameInstance();
  games.push(game);
  const pack = growthPack(true);
  tweak?.(pack);
  game.init([pack], { enterDefaultInit: false });
  const commands = createGameCommands(game);
  expect(commands.startNewGame(WORLD)).toBe(true);
  expect(commands.unlockSpot(FACILITY, 'first')).toMatchObject({ status: 'committed' });
  return { game, commands };
}

it('reads actual available/short/debit facts and a provable fixed-rate delta without simulating a purchase', () => {
  const { game, commands } = create();
  const before = structuredClone(game.state);
  expect(game.spot.getGrowthPreview(FACILITY)).toMatchObject({
    level: 1, targetLevel: 2, blockedBy: null,
    yields: { [WATER]: 4 },
    nextYields: [{ resourceId: WATER, current: 4, next: 8, delta: 4 }],
    options: [{ quote: { status: 'insufficient',
      costs: [{ id: WATER, required: 8, owned: 0, missing: 8 }] },
      estimate: { kind: 'ticks', ticks: 2, milliseconds: 2_000 } }],
  });
  const html = getTooltipContent(createUIContext(game), 'spot:' + FACILITY)!;
  expect(html).toContain('约 2 秒');
  expect(html).toContain('水滴');
  expect(getTooltipContent(createUIContext(game), 'spot:' + FACILITY)).toEqual(html);
  expect(game.state).toEqual(before);
  commands.tick();
  expect(game.spot.getGrowthPreview(FACILITY)?.options[0].estimate).toMatchObject({ kind: 'ticks', ticks: 1 });
  commands.tick();
  expect(game.spot.getGrowthPreview(FACILITY)?.options[0]).toMatchObject({ quote: { status: 'available' }, estimate: { kind: 'ready' } });
  expect(commands.upgradeSpot(FACILITY, 'grow')).toMatchObject({ status: 'committed' });
  expect(game.spot.getGrowthPreview(FACILITY)).toMatchObject({ level: 2, blockedBy: 'cap', yields: { [WATER]: 8 } });
});

it('labels zero rate and dynamic price instead of forecasting a false time, including multiple costs', () => {
  const zero = create(pack => { pack.spots[1].functionalities![0].startLevel = 1; });
  expect(zero.game.spot.getGrowthPreview(FACILITY)?.options[0].estimate).toMatchObject({ kind: 'unknown', reason: 'zero-rate' });

  const changing = create(pack => {
    const row = pack.spots[1].levelUpgrades![0].paymentOptions[0];
    row.costs[0].amount = Expr.add(Expr.val(value('res', { resource: WATER })), Expr.const(1));
  });
  expect(changing.game.spot.getGrowthPreview(FACILITY)?.options[0]).toMatchObject({
    quote: { costs: [{ required: 1, missing: 1 }] }, estimate: { kind: 'unknown', reason: 'variable-price' },
  });
  changing.commands.tick();
  expect(changing.game.spot.getGrowthPreview(FACILITY)?.options[0]).toMatchObject({
    quote: { costs: [{ required: 5, missing: 1 }] }, estimate: { kind: 'unknown', reason: 'variable-price' },
  });
  expect(changing.commands.upgradeSpot(FACILITY, 'grow')).toMatchObject({ status: 'rejected' });
});


it('keeps long fractional costs separate from a missing item and declines a fictitious waiting time', () => {
  const permit = 'growth:item:permit';
  const { game } = create(pack => {
    pack.items.push({ id: permit, name: '许可证', description: '', type: 'key', rarity: 'common', maxStack: 1 });
    pack.spots[1].levelUpgrades![0].paymentOptions[0].costs = [
      { type: 'item', itemId: permit, amount: Expr.const(1) },
      { type: 'resource', resourceId: WATER, amount: Expr.const(1_234_567_890_123.25) },
    ];
  });
  expect(game.spot.getGrowthPreview(FACILITY)?.options[0]).toMatchObject({
    quote: { costs: [{ type: 'item', id: permit, missing: 1 }, { type: 'resource', id: WATER, required: 1_234_567_890_123.25 }] },
    estimate: { kind: 'unknown', reason: 'item-shortage' },
  });
  const content = getTooltipContent(createUIContext(game), 'spot:' + FACILITY);
  expect(content).toContain('1,234,567,890,123.25');
  expect(content).toContain('许可证');
  expect(content).not.toContain('按当前产率约');
});

it('updates only the active tooltip after committed production, keeping its price row and anchor', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  const { game, commands } = create();
  const root = document.createElement('main');
  document.body.append(root);
  const ui = new UIController(game, root);
  ui.started = true;
  ui.bindEvents();
  try {
    ui.render();
    ui.flushUIUpdates();
    const anchor = root.querySelector<HTMLElement>('[data-tooltip="spot:' + FACILITY + '"]')!;
    anchor.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    vi.advanceTimersByTime(90);
    const tooltip = document.body.querySelector<HTMLElement>('.floating-tooltip.is-open')!;
    const row = tooltip.querySelector<HTMLElement>('[data-ui-key="price:grow"]')!;
    expect(row.textContent).toContain('约 2 秒');
    commands.tick();
    await Promise.resolve();
    expect(tooltip.querySelector('[data-ui-key="price:grow"]')).toBe(row);
    expect(row.textContent).toContain('约 1 秒');
    commands.tick();
    await Promise.resolve();
    expect(row.textContent).toContain('现在可支付');
    expect(root.querySelector('[data-tooltip="spot:' + FACILITY + '"]')).toBe(anchor);
  } finally { ui.destroy(); root.remove(); }
});


it('declines a growth projection if a committed level change can trigger another production rule', () => {
  const { game } = create(pack => {
    pack.triggerDefs = [{
      id: 'growth:trigger:level-effect', on: { kind: 'spotLevel', spotId: FACILITY },
      condition: { target: 'spotLevel', key: FACILITY, comparator: '>=', value: 2 },
      effects: [{ op: 'addResource', target: WATER, value: 1 }],
    }];
  });
  const forecast = game.spot.getGrowthPreview(FACILITY)!;
  expect(forecast.yields[WATER]).toBe(4);
  expect(forecast.worldRates[WATER]).toBe(4);
  expect(forecast.nextYields).toBeUndefined();
  expect(forecast.options[0].estimate).toMatchObject({ kind: 'unknown', reason: 'variable-rate' });
});

it('uses the latest of independent wallet shortfalls, rather than adding their waiting times', () => {
  const salt = 'growth:resource:salt';
  const { game } = create(pack => {
    pack.resourceDefinitions!.push({ resourceId: salt, label: '盐', wallet: 'Global' });
    pack.spots[1].functionalities!.push({ id: 'salt', kind: 'flow', resource: salt, amount: 3 });
    pack.spots[1].levelUpgrades![0].paymentOptions[0].costs = [
      { type: 'resource', resourceId: WATER, amount: Expr.const(4) },
      { type: 'resource', resourceId: salt, amount: Expr.const(9) },
    ];
  });
  expect(game.spot.getGrowthPreview(FACILITY)).toMatchObject({
    worldRates: { [WATER]: 4, [salt]: 3 },
    options: [{ quote: { costs: [{ id: WATER, missing: 4 }, { id: salt, missing: 9 }] },
      estimate: { kind: 'ticks', ticks: 3, milliseconds: 3_000 } }],
  });
});


it('rechecks a resource-based Area gate and preserves the travel command after replacing its button', async () => {
  const { game } = create(pack => { pack.areas[1].enterCondition = and(cond('resource', WATER, '>=', 2)); });
  const root = document.createElement('main');
  document.body.append(root);
  const ui = new UIController(game, root);
  ui.started = true;
  ui.bindEvents();
  try {
    ui.render();
    ui.flushUIUpdates();
    const candidate = () => root.querySelector<HTMLButtonElement>('[data-area="' + NEXT + '"]')!;
    expect(candidate().getAttribute('aria-disabled')).toBe('true');
    root.querySelector<HTMLButtonElement>('[data-collect-spot="' + COLLECTOR + '"]')!.click();
    await Promise.resolve();
    expect(candidate().getAttribute('aria-disabled')).toBe('false');
    candidate().click();
    expect(game.state.currentAreaId).toBe(NEXT);
  } finally { ui.destroy(); root.remove(); }
});
