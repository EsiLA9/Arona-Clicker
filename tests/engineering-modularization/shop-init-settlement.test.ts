import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createRuntimeUiReadModel } from '../../src/arona-clicker/runtime/runtime-ui-read-model';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { Expr, value } from '../../src/engine/types';
import { Resource } from '../../src/arona-clicker/types/ids';
import { decodeSaveCheckpoint } from '../../src/arona-clicker/runtime/current-save-codec';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';

let game: GameInstance;
const shopId = 'base:shop:abydos-cafe';
const spotId = 'base:spot:abydos_cafe';
const drink = 'base:item:energy_drink';
const proofBasis = {
  ruleVersion:'rules-receipt',effectiveDigest:'content-receipt',assetDigest:'assets-receipt',materialDigest:'material-receipt',
} satisfies SaveBasis;
const order = (...lines: [string, number][]) => ({
  shopId, spotId, lines: lines.map(([entryId, quantity]) => ({ entryId, quantity })),
});

beforeEach(() => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const pack = structuredClone(defaultDatapack);
  pack.inits.push({id:'test:init:commerce-intents',name:'Another Init',description:'',defaultAreas:[],
    purchaseCost:[{resourceId:Resource.Credit, amount:2}]});
  (pack.resourceDefinitions ??= []).push({ resourceId: "test:resource:price", label: "Price source" });
  pack.shops![0].entries.push({
    id: 'test-offer', name: 'dynamic', price: { unitCosts: [
      { type: 'resource', resourceId: Resource.Credit, amount: Expr.val(value('res', { resource: 'test:resource:price' })) },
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
  pack.shops![0].entries.push({
    id:'test-reactive-checkout',name:'reactive',
    price:{unitCosts:[{type:'resource',resourceId:Resource.Credit,amount:Expr.const(20)}]},
    offer:{type:'resource',resourceId:Resource.Credit,amount:Expr.const(5)},
  });
  (pack.triggerDefs ??= []).push({
    id:'base:trigger:shop-reaction-proof',once:false,on:{kind:'shop',shopId,entryId:'test-reactive-checkout'},
    effects:[{op:'addResource',target:Resource.Credit,value:2},{op:'addItem',target:drink,value:1}],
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
  game.mutations.setResource('test:resource:price', 5);
  const old = confirm(['test-offer', 1]);
  expect(old.accepted.price.rows.filter(r => r.flow === 'debit')).toHaveLength(2);
  game.mutations.setResource('test:resource:price', 9);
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

it('keeps each independently displayed checkout actionable and does not replay either purchase twice', () => {
  const commands = createGameCommands(game);
  const read = createRuntimeUiReadModel(game);
  expect(read.shopService.quote(order(['energy-drink', -1], ['energy-drink', 2]))).toMatchObject({status:'blocked',reason:'InvalidQuantity'});
  game.mutations.addItem(drink, 1, 5);
  const first = read.shopService.quote(order(['energy-drink', 1]));
  const second = read.shopService.quote(order(['field-note-exchange', 1]));
  if (first.status !== 'ready' || second.status !== 'ready') throw Error('Missing offers');
  const a = {accepted:first.terms};
  const b = {accepted:second.terms};
  expect(commands.checkoutShop(a)).toMatchObject({status:'committed',replayed:false});
  expect(commands.checkoutShop(b)).toMatchObject({status:'committed',replayed:false});
  expect(game.state.inventory['base:item:field_note']).toBe(1);
  expect(game.state.inventory[drink]).toBe(1);
  expect(commands.checkoutShop(a)).toMatchObject({status:'committed',replayed:true});
  expect(commands.checkoutShop(b)).toMatchObject({status:'committed',replayed:true});
  expect(game.state.inventory['base:item:field_note']).toBe(1);
  expect(game.state.inventory[drink]).toBe(1);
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
    {afterDirect:{units:'22000000',scale:6},after:{units:'22000000',scale:6},reactions:[]},
    {afterDirect:{units:'8000000',scale:6},after:{units:'11000000',scale:6},
      reactions:[{signed:{units:'3000000',scale:6},fact:{type:'resourceChanged'}}]},
  ]}}]);
  const publishedCount = events.mock.calls.length;
  expect(publishedCount).toBeGreaterThan(0);
  expect(commands.checkoutShop(confirmation)).toMatchObject({status:'committed',replayed:true});
  expect(events).toHaveBeenCalledTimes(publishedCount);
  expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(11);
});

it('proves an authored shop credit 20 → 5 → 7 by direct and fact-linked rule writes, including a reaction-only item', () => {
  game.mutations.setResource(Resource.Credit,20);
  const commands = createGameCommands(game);
  const confirmation = confirm(['test-reactive-checkout',1]);
  const settled = commands.checkoutShop(confirmation);
  if (settled.status !== 'committed') throw Error(JSON.stringify(settled));
  expect(game.state.resources[Resource.Credit]).toBe(7);
  expect(game.state.inventory[drink]).toBe(1);
  expect(settled.result.ledger).toEqual([
    {account:{kind:'resource',scope:'init',id:Resource.Credit},
      before:{units:'20000000',scale:6},charged:{units:'20000000',scale:6},delivered:{units:'5000000',scale:6},
      afterDirect:{units:'5000000',scale:6},after:{units:'7000000',scale:6},reactions:[{
        order:0,fact:{type:'shopPurchased',sequence:1,cause:null},
        before:{units:'5000000',scale:6},signed:{units:'2000000',scale:6},after:{units:'7000000',scale:6},
      }]},
    {account:{kind:'item',scope:'init',id:drink},
      before:{units:'0',scale:0},charged:{units:'0',scale:0},delivered:{units:'0',scale:0},
      afterDirect:{units:'0',scale:0},after:{units:'1',scale:0},reactions:[{
        order:1,fact:{type:'shopPurchased',sequence:1,cause:null},
        before:{units:'0',scale:0},signed:{units:'1',scale:0},after:{units:'1',scale:0},
      }]},
  ]);
  expect(commands.checkoutShop(confirmation)).toMatchObject({status:'committed',replayed:true,result:{ledger:settled.result.ledger}});
  expect(game.state.resources[Resource.Credit]).toBe(7);
  const saved = game.captureCurrentCheckpoint(proofBasis,{mode:'paused',savedAt:100,offlineEligible:false},()=>null);
  if (saved.status !== 'captured') throw Error(JSON.stringify(saved));
  expect(saved.checkpoint.global.recentCommerce).toMatchObject([{display:{kind:'shop.checkout',ledger:settled.result.ledger}}]);
  const altered = JSON.parse(JSON.stringify(saved.checkpoint));
  altered.global.recentCommerce[0].display.ledger[0].reactions[0].signed.units = '3000000';
  expect(decodeSaveCheckpoint(altered)).toMatchObject({status:'rejected',issue:{code:'commerce-ledger'}});
});

it('does not invent rule provenance for an out-of-band account write', () => {
  game.mutations.setResource(Resource.Credit,20);
  // Deliberate bypass to verify proof denial; real authored actions use StateMutationService.
  game.eventBus.on('shopPurchased',()=>{ game.mutations.stateForRules().resources[Resource.Credit] += 1; });
  const settled = createGameCommands(game).checkoutShop(confirm(['test-reactive-checkout',1]));
  expect(settled).toMatchObject({
    status:'committed',result:{ledger:[{
      afterDirect:{units:'5000000',scale:6},after:{units:'8000000',scale:6},
      reactions:[{signed:{units:'2000000',scale:6},fact:{type:'shopPurchased'}}],
      diagnostic:'UnattributedAccountChange',
    },{account:{id:drink}}]},
  });
});

it('0610 records the debit and credit of a real checkout separately; grants are not production', () => {
  const amount = (metric: string) => game.statsService.evaluate('$Global' + metric + 'Amount ' + Resource.Credit);
  expect(amount('Inflow')).toBe(0); // the fixture set the opening balance, it earned nothing.
  const before = game.state.resources[Resource.Credit];
  const offer = confirm(['test-reactive-checkout', 1]);
  expect(createGameCommands(game).checkoutShop(offer).status).toBe('committed');
  expect(game.state.resources[Resource.Credit] - before).toBe(-13);
  expect(amount('Inflow')).toBe(7);
  expect(amount('TradeCredit')).toBe(5);
  expect(amount('Rewarded')).toBe(2);
  expect(amount('Produced')).toBe(0);
  expect(amount('Consumed')).toBe(20);
  expect(createGameCommands(game).checkoutShop(offer)).toMatchObject({ status:'committed', replayed:true });
  expect(amount('Inflow')).toBe(7);
});

it('does not retry a settled card after its response is evicted', () => {
  const commands = createGameCommands(game);
  game.mutations.setResource(Resource.Credit, 10_000);
  const first = confirm(['test-reactive-checkout', 1]);
  expect(commands.checkoutShop(first)).toMatchObject({status:'committed',replayed:false});
  for (let i = 0; i < 40; i++) {
    expect(commands.checkoutShop(confirm(['test-reactive-checkout', 1]))).toMatchObject({status:'committed',replayed:false});
  }
  const balance = game.state.resources[Resource.Credit];
  expect(commands.checkoutShop(first)).toMatchObject({status:'rejected',reason:'CommerceDecisionExpired'});
  expect(game.state.resources[Resource.Credit]).toBe(balance);
});

it('a shop checkout, a world unlock, a recruitment and other variants do not invalidate each other', () => {
  const commands = createGameCommands(game);
  const read = createRuntimeUiReadModel(game);
  const initId = 'test:init:commerce-intents';
  const pool = defaultDatapack.gachaPools![0];
  const variants = defaultDatapack.characterVariants!.filter(variant=>variant.curve).slice(0,2);
  expect(variants).toHaveLength(2);
  for (const variant of variants) {
    game.mutations.acquireCharacter(variant.id,'event');
    game.mutations.acquireCharacter(variant.id,'event',{shards:1000});
  }
  game.mutations.setResource(Resource.Credit,1000);
  game.mutations.setResource(Resource.Pyroxene,1000);
  const cart = confirm(['energy-drink',1]);
  const initOffer = commands.quoteInit(initId);
  const gachaOffer = read.gachaService.quotePull({poolId:pool.id,count:1,via:{kind:'general'}});
  const starA = commands.quoteStar(variants[0].id), starB = commands.quoteStar(variants[1].id);
  if (initOffer.status !== 'ready' || gachaOffer.status !== 'ready' || starA.status !== 'ready' || starB.status !== 'ready') {
    throw Error('Missing one of the concurrent offers');
  }
  expect(commands.checkoutShop(cart)).toMatchObject({status:'committed',replayed:false});
  expect(commands.purchaseInit({accepted:initOffer.terms})).toMatchObject({status:'committed',replayed:false});
  expect(commands.breakthroughStar({accepted:starA.terms})).toMatchObject({status:'committed',replayed:false});
  expect(commands.pullGacha({accepted:gachaOffer.terms})).toMatchObject({status:'committed',replayed:false,result:{completed:1}});
  expect(commands.breakthroughStar({accepted:starB.terms})).toMatchObject({status:'committed',replayed:false});
  expect(game.state.unlockedInits.filter(id=>id===initId)).toEqual([initId]);
  expect(game.state.gachaState?.[pool.id]?.pulls).toBe(1);
  expect(variants.map(variant=>game.state.roster?.[variant.id]?.stars)).toEqual([1,1]);
  expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(1000-pool.costPerPull);
});

it('a changed consent or invented decision ID cannot consume the actually displayed quote', () => {
  const commands = createGameCommands(game);
  const offer = confirm(['test-reactive-checkout',1]);
  const fake = structuredClone(offer);
  const wrong = {accepted:{...fake.accepted,stamp:{...fake.accepted.stamp,decisionId:fake.accepted.stamp.decisionId+1}}};
  expect(commands.checkoutShop(wrong)).toMatchObject({status:'rejected',reason:'InvalidCommerceDecision'});
  const another = confirm(['energy-drink',1]);
  expect(commands.checkoutShop({accepted:{...another.accepted,stamp:fake.accepted.stamp}})).toMatchObject({
    status:'rejected',reason:'CommerceDecisionExpired',
  });
  expect(game.state.resources[Resource.Credit]).toBe(25);
  expect(commands.checkoutShop(fake)).toMatchObject({status:'committed',replayed:false});
  expect(commands.checkoutShop(offer)).toMatchObject({status:'committed',replayed:true});
  expect(game.state.resources[Resource.Credit]).toBe(12);
});

it('credits one pickup reward per purchased item type and does not treat the payment ingredient as used', async () => {
  const pack = structuredClone(defaultDatapack);
  // local fresh instance: all effects are authored, validated and run by the real shop path.
  const drinkDef = pack.items!.find(row => row.id === drink)!;
  drinkDef.pickupEffects = [{op:'addResource',target:Resource.Credit,value:10}];
  drinkDef.useEffects = [{op:'addResource',target:Resource.Credit,value:1000}];
  const local = new GameInstance();
  try {
    local.init([pack]);
    const commands = createGameCommands(local);
    commands.unlockInit('base:init:abydos');
    expect(commands.startNewGame('base:init:abydos')).toBe(true);
    local.mutations.setSpotLevel(spotId,1);
    local.mutations.setResource(Resource.Credit,100);
    const quote = local.shopService.quote(order(['energy-drink',1]));
    if (quote.status !== 'ready') throw Error(quote.reason);
    const payment = quote.payment.accounts.find(row => row.account.id === Resource.Credit)!;
    const confirmation = {accepted:quote.terms};
    expect(commands.checkoutShop(confirmation)).toMatchObject({status:'committed'});
    expect(local.state.resources[Resource.Credit]).toBe(payment.rawAfter!+10);
    expect(commands.checkoutShop(confirmation)).toMatchObject({status:'committed',replayed:true});
    expect(local.state.resources[Resource.Credit]).toBe(payment.rawAfter!+10);
    const exchange = local.shopService.quote(order(['field-note-exchange',1]));
    if (exchange.status !== 'ready') throw Error(exchange.reason);
    const prior = local.state.resources[Resource.Credit];
    expect(commands.checkoutShop({accepted:exchange.terms})).toMatchObject({status:'committed'});
    expect(local.state.inventory[drink]??0).toBe(0);
    expect(local.state.resources[Resource.Credit]).toBe(prior);
  } finally { local.dispose(); }
});
