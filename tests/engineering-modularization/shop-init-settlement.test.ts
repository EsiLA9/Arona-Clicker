import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { Expr, value } from '../../src/engine/types';
import { Resource } from '../../src/arona-clicker/types/ids';

let game: GameInstance;
const shopId = 'base:shop:abydos-cafe';
const spotId = 'base:spot:abydos_cafe';
const drink = 'base:item:energy_drink';
const order = (...lines: [string, number][]) => ({
  shopId, spotId, lines: lines.map(([entryId, quantity]) => ({ entryId, quantity })),
});

beforeEach(() => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const pack = structuredClone(defaultDatapack);
  pack.shops![0].entries.push({
    id: 'test-offer', name: 'dynamic', price: { unitCosts: [
      { type: 'resource', resourceId: Resource.Credit, amount: Expr.val(value('res', { resource: 'test:price' })) },
      { type: 'item', itemId: drink, amount: Expr.const(1) },
    ] },
    offer: { type: 'resource', resourceId: Resource.Credit, amount: Expr.const(7) },
  });
  game = new GameInstance();
  game.init([pack]);
  const commands = createGameCommands(game);
  commands.unlockInit('base:init:abydos');
  expect(commands.startNewGame('base:init:abydos')).toBe(true);
  game.mutations.setSpotLevel(spotId, 1);
  game.mutations.setResource(Resource.Credit, 25);
});
afterEach(() => { game.dispose(); vi.restoreAllMocks(); });

function confirm(...lines: [string, number][]) {
  const quote = game.shopService.quote(order(...lines));
  if (quote.status !== 'ready') throw Error(quote.reason);
  return { accepted: quote.terms };
}

it('cannot buy the input for another line inside the same shopping cart', () => {
  const commands = createGameCommands(game);
  const cart = order(['energy-drink', 1], ['field-note-exchange', 1]);
  const unaffordable = game.shopService.quote(cart);
  expect(unaffordable).toMatchObject({ status: 'blocked', reason: 'InsufficientFunds', payment: {
    accounts: expect.arrayContaining([expect.objectContaining({ account: { id: drink, kind: 'item', scope: 'init' },
      debit: { units: '1', scale: 0 }, credit: { units: '1', scale: 0 }, missing: { units: '1', scale: 0 } })]),
  } });
  expect(game.state.inventory[drink]).toBeUndefined();
  expect(game.state.resources[Resource.Credit]).toBe(25);

  game.mutations.addItem(drink, 1, 5);
  const quote = game.shopService.quote(cart);
  if (quote.status !== 'ready') throw Error(quote.reason);
  const prior = game.statsService.getSnapshot().global;
  const first = commands.checkoutShop({ accepted: quote.terms });
  expect(first.status).toBe('committed');
  expect(game.state.resources[Resource.Credit]).toBe(0);
  expect(game.state.inventory[drink]).toBe(1);
  expect(game.state.inventory['base:item:field_note']).toBe(1);
  const after = game.statsService.getSnapshot().global;
  expect(after.itemsUsed[drink]).toBe((prior.itemsUsed[drink] ?? 0) + 1);
  expect(after.itemsCollected[drink]).toBe((prior.itemsCollected[drink] ?? 0) + 1);
  expect(commands.checkoutShop({ accepted: quote.terms })).toMatchObject({ status:'committed', replayed:true });
  expect(game.statsService.getSnapshot().global).toEqual(after);
});

it('compares dynamic unit terms rather than current funds, and tracks mixed costs', () => {
  const commands = createGameCommands(game);
  game.mutations.addItem(drink, 2, 5);
  game.mutations.setResource('test:price', 5);
  const old = confirm(['test-offer', 1]);
  expect(old.accepted.price.rows.filter(r => r.flow === 'debit')).toHaveLength(2);
  game.mutations.setResource('test:price', 9);
  expect(commands.checkoutShop(old)).toMatchObject({ status: 'rejected', category: 'conflict', reason: 'TermsChanged' });
  expect(game.state.resources[Resource.Credit]).toBe(25);
  expect(game.state.inventory[drink]).toBe(2);
  const newQuote = confirm(['test-offer', 1]);
  game.mutations.changeResource(Resource.Credit, 1);
  expect(commands.checkoutShop(newQuote)).toMatchObject({ status: 'committed', replayed: false });
  expect(game.state.resources[Resource.Credit]).toBe(24);
  expect(game.state.inventory[drink]).toBe(1);
  expect(game.statsService.getSnapshot().global.consumed[Resource.Credit]).toBeGreaterThanOrEqual(9);
});

it('rejects negative raw lines and a second different order at the same commerce base', () => {
  const commands = createGameCommands(game);
  expect(game.shopService.quote(order(['energy-drink', -1], ['energy-drink', 2]))).toMatchObject({ status: 'blocked', reason: 'InvalidQuantity' });
  game.mutations.addItem(drink, 1, 5);
  const a = confirm(['energy-drink', 1]), b = confirm(['field-note-exchange', 1]);
  expect(commands.checkoutShop(a).status).toBe('committed');
  expect(commands.checkoutShop(b)).toMatchObject({ status: 'rejected', reason: 'CommerceDecisionConflict' });
  expect(game.state.inventory['base:item:field_note']).toBeUndefined();
  expect(game.state.inventory[drink]).toBe(2);
});
