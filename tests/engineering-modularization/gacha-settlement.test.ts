import beforeTrace from '../../ai/initiatives/runtime-composition/baseline/gacha-prefix.json';
import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { Resource } from '../../src/arona-clicker/types/ids';
import { gachaRandomWord, readGachaUnit } from '../../src/arona-clicker/services/economy/gacha-random';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import type { GachaConfirmation } from '../../src/arona-clicker/contracts/economy/gacha-query';

const games: GameInstance[] = [];
afterEach(() => { for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks(); });
const pool = defaultDatapack.gachaPools![0];
const basis = {
  ruleVersion:'gacha-rules',effectiveDigest:'gacha-content',assetDigest:'gacha-assets',materialDigest:'gacha-material',
} satisfies SaveBasis;
const clock = {mode:'paused',savedAt:100,offlineEligible:false} as const;
const binding = () => null;

function start(random?: NonNullable<ConstructorParameters<typeof GameInstance>[0]>['gachaRandomUnit'], enterDefaultInit = true) {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const game = new GameInstance({ gachaRandomUnit: random });
  game.init([defaultDatapack], { enterDefaultInit: false });
  games.push(game);
  if (enterDefaultInit) expect(createGameCommands(game).startNewGame('base:init:schale_office')).toBe(true);
  return game;
}
function offer(game: GameInstance, count: number, poolId = pool.id): GachaConfirmation {
  const quote = game.gachaService.quotePull({ poolId, count, via: { kind:'general' } });
  if (quote.status !== 'ready') throw Error(quote.reason);
  return { accepted: quote.terms };
}

it('uses the exact counter-addressed SplitMix64 sequence', () => {
  expect([0, 1, 2].map(cursor => gachaRandomWord(0, cursor))).toEqual([
    0xe220a8397b1dcdafn, 0x6e789e6aa1b965f4n, 0x06c45d188009454fn,
  ]);
  expect(readGachaUnit(0, 0)).toBeCloseTo(0.8833108082136426, 14);
});

it('quotes without consuming entropy and saves only the completed prefix on a third-pull fault', () => {
  const unit = vi.fn((_seed: number, cursor: number) => {
    if (cursor === 4) throw Error('third pull');
    return 0;
  });
  const game = start(unit);
  const commands = createGameCommands(game);
  game.mutations.changeResource(Resource.Pyroxene, 360);
  game.eventBus.on('characterAcquired',event=>{
    if (event.via === 'gacha') game.mutations.changeResource(Resource.Credit,2);
  });
  const confirmation = offer(game, 3);
  for (let i = 0; i < 5; i++) expect(offer(game, 3)).toEqual(confirmation);
  expect(unit).not.toHaveBeenCalled();
  expect(game.state.gachaState?.[pool.id]).toBeUndefined();
  const result = commands.pullGacha(confirmation);
  expect(result).toMatchObject({ status: 'committed', result: { completed: 2, stop: {at:3,reason:'CommandPreparationFailed'} } });
  if (result.status !== 'committed') throw Error('Expected committed prefix');
  const [one, two] = result.result.results;
  expect(one?.duplicate).toBe(false);
  expect(two).toMatchObject({ duplicate: true, shards: 5, bonusResources: {[Resource.Credit]:200},
    before: { random:{cursor:2} }, after: { random:{cursor:4} } });
  expect(one.ledger).toEqual(expect.arrayContaining([expect.objectContaining({
    account:{kind:'resource',scope:'init',id:Resource.Credit},delivered:{units:'0',scale:6},
    reactions:[expect.objectContaining({signed:{units:'2000000',scale:6},fact:expect.objectContaining({type:'characterAcquired'})})],
  })]));
  expect(two.ledger).toEqual(expect.arrayContaining([expect.objectContaining({
    account:{kind:'resource',scope:'init',id:Resource.Credit},delivered:{units:'200000000',scale:6},
    reactions:[expect.objectContaining({signed:{units:'2000000',scale:6},fact:expect.objectContaining({type:'characterAcquired'})})],
  })]));
  expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(120);
  expect(game.state.gachaState?.[pool.id]?.random.cursor).toBe(4);
  expect(commands.lookupCommand(result.operationId)).toMatchObject({ state:'committed', result:result.result });
  expect(commands.pullGacha(confirmation)).toMatchObject({ status:'committed', replayed:true, result:result.result });
  expect(unit.mock.calls.map(([, cursor]) => cursor)).toEqual([0,1,2,3,4]);

  // Compare actual ledger/order, not just success. Only replace the per-run transaction UUID.
  const stop=result.result.stop;
  expect({
    status:result.status, completed:result.result.completed,
    stop:stop && {...stop,diagnostic:stop.diagnostic?.replace(/^operation:[0-9a-f-]{36}:/i,'operation:<id>:')},
    cursors:unit.mock.calls.map(([,cursor])=>cursor), balance:game.state.globalResources?.[Resource.Pyroxene],
    afterCursor:game.state.gachaState?.[pool.id]?.random.cursor,
    draws:result.result.results.map(draw=>({
      duplicate:draw.duplicate, shards:draw.shards, cursor:[draw.before.random.cursor,draw.after.random.cursor],
      ledger:draw.ledger.map(row=>({
        account:[row.account.kind,'scope' in row.account ? row.account.scope : null,'id' in row.account ? row.account.id : null],
        delivered:row.delivered, reactions:row.reactions.map(item=>({amount:item.signed,type:item.fact.type})),
      })),
    })),
  }).toEqual({
    ...beforeTrace,
    // The historical receipt predates qualified CharacterVariant identities.
    draws:beforeTrace.draws.map(draw=>({...draw,ledger:draw.ledger.map(row=>({
      ...row,account:row.account[2]==='Serika' ? [...row.account.slice(0,2),'base:variant:serika'] : row.account,
    }))})),
  });
  const saved = game.captureCurrentCheckpoint(basis,clock,binding);
  if (saved.status !== 'captured') throw Error(JSON.stringify(saved));
  const history = game.getRecentCommerce();
  expect(history).toMatchObject([{operationId:result.operationId,display:{
    kind:'gacha.pull',poolId:pool.id,requested:3,
    pulls:[{operationId:one.operationId,pullsBefore:0,pullsAfter:1,cursorBefore:0,cursorAfter:2},
      {operationId:two.operationId,pullsBefore:1,pullsAfter:2,cursorBefore:2,cursorAfter:4,duplicate:true,shards:5}],
  }}]);
  expect(saved.checkpoint.global.recentCommerce).toEqual(history);
  const resumed = start(() => 0, false);
  const event = vi.fn();
  resumed.eventBus.observeAny(event);
  const broken = structuredClone(saved.checkpoint);
  const entry = { ...history[0], quote: confirmation };
  expect(resumed.prepareCurrentRestore({
    ...broken, global:{...broken.global,recentCommerce:[entry]},
  },basis,{kind:'manual-import'},binding)).toMatchObject({
    status:'rejected',issue:{code:'unknown-field',path:'$["global"]["recentCommerce"][0]["quote"]'},
  });
  const checked = resumed.prepareCurrentRestore(JSON.stringify(saved.checkpoint),basis,{kind:'startup',sampledNow:100},binding);
  if (checked.status !== 'ready') throw Error(JSON.stringify(checked));
  expect(event).not.toHaveBeenCalled(); // read-only candidate preparation
  resumed.installCurrentRestore(checked.plan);
  event.mockClear(); // private installation may notify maintenance, not stale confirmation
  const cold = createGameCommands(resumed);
  expect(resumed.getRecentCommerce()).toEqual(history);
  expect(resumed.state.gachaState?.[pool.id]?.random.cursor).toBe(4);
  expect(cold.pullGacha(confirmation)).toMatchObject({status:'rejected',reason:'StaleCommerceBinding'});
  expect(event).not.toHaveBeenCalled();
  expect(resumed.state.globalResources?.[Resource.Pyroxene]).toBe(120);
  expect(cold.pullGacha(offer(resumed,1))).toMatchObject({status:'committed',result:{
    completed:1,results:[{before:{random:{cursor:4}},after:{random:{cursor:6}}}],
  }});
  expect(resumed.getRecentCommerce()).toMatchObject([{display:{kind:'gacha.pull',requested:1,pulls:[{cursorBefore:4,cursorAfter:6}]}}]);
});

it('reads the prepared persisted cursor after load and rejects the old UI offer', () => {
  const unit = vi.fn(() => 0);
  const game = start(unit);
  const commands = createGameCommands(game);
  game.mutations.changeResource(Resource.Pyroxene, 360);
  const first = offer(game, 1);
  expect(commands.pullGacha(first).status).toBe('committed');
  const saved = game.save();
  const prior = game.state.gachaState?.[pool.id];
  const oldProgress = game.state.progressId;
  const loaded = start(unit);
  loaded.load(saved);
  const afterLoad = createGameCommands(loaded);
  expect(loaded.state.progressId).toBe(oldProgress);
  expect(loaded.state.gachaState?.[pool.id]).toEqual(prior);
  expect(afterLoad.pullGacha(first)).toMatchObject({ status:'rejected', reason:'StaleCommerceBinding' });
  expect(afterLoad.pullGacha(offer(loaded, 1))).toMatchObject({
    status:'committed',
    result:{results:[{before:{random:{cursor:2}}, after:{random:{cursor:4}}}]},
  });
});

it('keeps world identities across parking, and gives an explicitly reset world a new identity', async () => {
  const game = start();
  const commands = createGameCommands(game);
  const worldA = game.state.activeInit;
  const idA = game.state.worldProgressId;
  const root = game.state.progressId;
  expect(idA).toBeTruthy();
  commands.unlockInit('base:init:abydos');
  expect(commands.enterInit('base:init:abydos')).toBe(true);
  const idB = game.state.worldProgressId;
  expect(idB).toBeTruthy();
  expect(idB).not.toEqual(idA);
  expect(commands.enterInit(worldA)).toBe(true);
  expect(game.state.worldProgressId).toBe(idA);
  expect(await commands.confirmRetireInitRun(commands.previewRetireInitRun(worldA))).toMatchObject({ status: 'retired' });
  expect(game.state.worldProgressId).toBeUndefined();
  expect(commands.enterInit(worldA)).toBe(true);
  expect(game.state.worldProgressId).not.toBe(idA);
  expect(game.state.progressId).toBe(root);
});
