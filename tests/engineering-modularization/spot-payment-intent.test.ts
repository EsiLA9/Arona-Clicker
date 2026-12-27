// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { Expr, value } from '../../src/engine/types';
import { UIController } from '../../src/ui/controller/controller';
import { COLLECTOR, FACILITY, NEXT, WATER, WORLD, growthPack } from './spot-growth-fixture';

const fixtures: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of fixtures.splice(0)) cleanup();
  vi.restoreAllMocks();
});

function setup({ changing = false, multiple = true, unlock = false }: {
  changing?: boolean; multiple?: boolean; unlock?: boolean;
} = {}) {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const game = new GameInstance();
  const pack = growthPack(true);
  const spot = pack.spots[1];
  spot.maxLevel = 3;
  const liveCost = Expr.add(Expr.const(8.25), Expr.mul(Expr.val(value('res', {resource: WATER})), Expr.const(0.025)));
  const fixedCost = Expr.const(8);
  const grow = { id:'grow', label:'选定方式', costs:[{type:'resource' as const,resourceId:WATER,amount:changing ? liveCost : fixedCost}] };
  const alternate = { id:'alternative', label:'其余方式', costs:[{type:'resource' as const,resourceId:WATER,amount:liveCost}] };
  spot.levelUpgrades = [{ level:2, effects:[], paymentOptions:multiple ? [grow, alternate] : [grow] },
    { level:3, effects:[], paymentOptions:[grow, alternate] }];
  if (unlock) spot.purchaseOptions = [grow, alternate];
  pack.spots[0].purchaseOptions = [{id:'drain',costs:[{type:'resource',resourceId:WATER,amount:Expr.const(10)}]}];
  delete pack.areas[1].enterCondition;
  game.init([pack], { enterDefaultInit:false });
  const commands = createGameCommands(game);
  expect(commands.startNewGame(WORLD)).toBe(true);
  if (!unlock) expect(commands.unlockSpot(FACILITY,'first').status).toBe('committed');
  for (let i = 0; i < 8; i++) expect(commands.collectSpotResource(COLLECTOR,'collect').status).toBe('committed');
  const root = document.body.appendChild(document.createElement('main'));
  const ui = new UIController(game,root);
  ui.started = true;
  ui.bindEvents();
  ui.render();
  ui.flushUIUpdates();
  fixtures.push(() => { ui.destroy(); root.remove(); game.dispose(); });
  const button = () => document.body.querySelector<HTMLButtonElement>('.app-modal.is-open [data-spot-payment-option="grow"]')!;
  return { game, commands, ui, root, button,
    funds: () => game.state.resources[WATER] ?? 0,
    level: () => game.state.spotLevels[FACILITY] ?? 0,
    open: () => root.querySelector<HTMLButtonElement>('[data-upgrade="' + FACILITY + '"]')!.click() };
}

it('accepts the selected unchanged amount after real production and an in-place render, even when a different quote changes', () => {
  const f = setup();
  f.open();
  const shown = f.button();
  expect(shown.textContent).toContain('8 水滴');
  const surface = f.ui.getCurrentSurfaceToken();
  const payable = f.game.spot.getPaymentOptions(FACILITY,'upgrade')[1].costs[0].required;
  expect(f.commands.tick().status).toBe('committed');
  expect(f.funds()).toBe(20);
  expect(f.game.spot.getPaymentOptions(FACILITY,'upgrade')[1].costs[0].required).not.toBe(payable);
  f.ui.render();
  expect(f.ui.getCurrentSurfaceToken()).toMatchObject({ key:surface.key });
  // Next retains the current surface during an in-place Play render.
  expect(f.ui.isSurfaceCurrent(surface)).toBe(true);
  expect(shown.isConnected).toBe(true);
  shown.click();
  expect(f.level()).toBe(2);
  expect(f.funds()).toBe(12);
  shown.click();
  expect(f.level()).toBe(2);
  expect(f.funds()).toBe(12);
});

it('shows the new selected fractional quote without collecting it until a second explicit choice', () => {
  const f = setup({changing:true});
  f.open();
  const first = f.button();
  expect(f.commands.tick().status).toBe('committed');
  first.click();
  expect(f.level()).toBe(1);
  expect(f.funds()).toBe(20);
  expect(f.button()).not.toBe(first);
  expect(f.button().textContent).toContain('8.75 水滴');
  expect(document.querySelector('.app-modal.is-open')?.textContent).toContain('费用已变化');
  first.click();
  expect(f.funds()).toBe(20);
  f.button().click();
  expect(f.level()).toBe(2);
  expect(f.funds()).toBe(11.25);
});

it('does not use an old level selection to acquire a different upgrade', () => {
  const f = setup();
  f.open();
  const shown = f.button();
  expect(f.commands.upgradeSpot(FACILITY,'grow').status).toBe('committed');
  expect(f.commands.tick().status).toBe('committed');
  const before = f.funds();
  shown.click();
  expect(f.level()).toBe(2);
  expect(f.funds()).toBe(before);
  expect(f.ui.modal.isOpen()).toBe(false);
});

it('lets the live Spot command refuse a genuine shortage and preserves single-option instant actions', () => {
  const f = setup();
  f.open();
  expect(f.commands.unlockSpot(COLLECTOR,'drain').status).toBe('committed');
  expect(f.funds()).toBe(6);
  f.button().click();
  expect(f.funds()).toBe(6);
  expect(f.level()).toBe(1);
  expect(document.body.textContent).toContain('支付材料不足');
  const single = setup({ multiple:false });
  single.open();
  expect(single.level()).toBe(2);
  expect(single.funds()).toBe(8);
  expect(single.ui.modal.isOpen()).toBe(false);
});

it('rejects detached, wrong-area and quit modal actions without a debit', () => {
  const f = setup({unlock:true});
  f.open();
  const wrongArea = f.button();
  expect(f.commands.travelToArea(NEXT).status).toBe('committed');
  wrongArea.click();
  expect(f.level()).toBe(0);
  expect(f.funds()).toBe(16);
  expect(f.ui.modal.isOpen()).toBe(false);
  const closing = setup();
  closing.open();
  const button = closing.button();
  closing.ui.destroy();
  expect(button.isConnected).toBe(false);
  button.click();
  expect(closing.funds()).toBe(16);
  expect(closing.level()).toBe(1);
});

it('does not spend a past Spot confirmation when navigation leaves and returns to the same page', () => {
  const f = setup();
  f.open();
  const shown = f.button();
  const page = f.ui.getCurrentSurfaceToken().key;
  f.ui.navigateToService('settings');
  f.ui.render();
  f.ui.navigateToService('game');
  f.ui.render();
  expect(f.ui.getCurrentSurfaceToken().key).toBe(page);
  expect(shown.isConnected).toBe(false);
  shown.click();
  expect(f.level()).toBe(1);
  expect(f.funds()).toBe(16);
});
