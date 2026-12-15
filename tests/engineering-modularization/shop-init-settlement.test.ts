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
  pack.shops![0].entries.push({
    id:'test-mixed-resources',name:'mixed',price:{unitCosts:[
      {type:'resource',resourceId:Resource.Credit,amount:Expr.const(10)},
      {type:'resource',resourceId:Resource.Pyroxene,amount:Expr.const(2)},
    ]},
    offer:{type:'resource',resourceId:Resource.Credit,amount:Expr.const(7)},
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

it('preflights both accounts, installs both direct flows before rules, and rolls back a late required fault', () => {
  const commands = createGameCommands(game);
  game.mutations.setResource(Resource.Pyroxene,10);
  const confirmation = confirm(['test-mixed-resources',1]);
  const events = vi.fn();
  game.eventBus.observeAny(events);
  const beforeStats = game.statsService.getSnapshot();
  const beforeStock = structuredClone(game.state.shopPurchaseRecords);
  const seenWorking: number[][] = [];
  game.eventBus.on('resourceChanged',e=>{
    if (e.resource !== Resource.Credit || e.delta !== -3) return;
    const work = game.mutations.stateForRules();
    seenWorking.push([work.resources[Resource.Credit],work.globalResources?.[Resource.Pyroxene] ?? 0]);
    game.mutations.changeResource(Resource.Pyroxene,3);
  });
  const removeFault = game.eventBus.on('shopPurchased',()=>{ throw Error('late required contract failure'); });
  expect(commands.checkoutShop(confirmation)).toMatchObject({
    status:'rejected',category:'rule-fault',reason:'CommandPreparationFailed',
    diagnostic:{message:'late required contract failure'},
  });
  expect(seenWorking).toEqual([[22,8]]);
  expect(game.state.resources[Resource.Credit]).toBe(25);
  expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(10);
  expect(game.state.shopPurchaseRecords).toEqual(beforeStock);
  expect(game.statsService.getSnapshot()).toEqual(beforeStats);
  expect(game.getRecentCommerce()).toEqual([]);
  expect(events).not.toHaveBeenCalled();

  removeFault();
  const settled = commands.checkoutShop(confirmation);
  expect(settled).toMatchObject({
    status:'committed',replayed:false,result:{
      accounts:[
        {rawBefore:25,rawAfter:22,debit:{units:'10000000',scale:6},credit:{units:'7000000',scale:6}},
        {rawBefore:10,rawAfter:8,debit:{units:'2000000',scale:6},credit:{units:'0',scale:6}},
      ],
    },
  });
  expect(seenWorking).toEqual([[22,8],[22,8]]);
  expect(game.state.resources[Resource.Credit]).toBe(22);
  expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(11);
  expect(game.getRecentCommerce()).toMatchObject([{display:{kind:'shop.checkout',ledger:[
    {afterDirect:{units:'22000000',scale:6}},{afterDirect:{units:'8000000',scale:6}},
  ]}}]);
  const publishedCount = events.mock.calls.length;
  expect(publishedCount).toBeGreaterThan(0);
  expect(commands.checkoutShop(confirmation)).toMatchObject({status:'committed',replayed:true});
  expect(events).toHaveBeenCalledTimes(publishedCount);
  expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(11);
});
