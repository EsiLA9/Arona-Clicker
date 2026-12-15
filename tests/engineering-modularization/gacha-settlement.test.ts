import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { Resource } from '../../src/arona-clicker/types/ids';
import { gachaRandomWord, readGachaUnit } from '../../src/arona-clicker/services/economy/gacha-random';
import type { GachaConfirmation } from '../../src/arona-clicker/contracts/economy/gacha-query';

const games: GameInstance[] = [];
afterEach(() => { for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks(); });
const pool = defaultDatapack.gachaPools![0];

function start(random?: NonNullable<ConstructorParameters<typeof GameInstance>[0]>['gachaRandomUnit']) {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const game = new GameInstance({ gachaRandomUnit: random });
  game.init([defaultDatapack]);
  games.push(game);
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
  expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(120);
  expect(game.state.gachaState?.[pool.id]?.random.cursor).toBe(4);
  expect(commands.lookupCommand(result.operationId)).toMatchObject({ state:'committed', result:result.result });
  expect(commands.pullGacha(confirmation)).toMatchObject({ status:'committed', replayed:true, result:result.result });
  expect(unit.mock.calls.map(([, cursor]) => cursor)).toEqual([0,1,2,3,4]);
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

it('keeps world identities across parking, and gives an explicitly reset world a new identity', () => {
  const game = start();
  const commands = createGameCommands(game);
  const worldA = game.state.activeInit;
  const idA = game.state.worldProgressId;
  const root = game.state.progressId;
  expect(idA).toBeTruthy();
  commands.unlockInit('base:init:abydos');
  expect(commands.resumeInit('base:init:abydos')).toBe(true);
  const idB = game.state.worldProgressId;
  expect(idB).toBeTruthy();
  expect(idB).not.toEqual(idA);
  expect(commands.resumeInit(worldA)).toBe(true);
  expect(game.state.worldProgressId).toBe(idA);
  commands.hardRestartInit();
  expect(game.state.worldProgressId).toBeUndefined();
  expect(commands.resumeInit(worldA)).toBe(true);
  expect(game.state.worldProgressId).not.toBe(idA);
  expect(game.state.progressId).toBe(root);
});
