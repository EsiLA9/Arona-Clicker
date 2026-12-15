import { afterEach, describe, expect, test } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import type { Datapack } from '../../../src/data-services/contracts/datapack';
import type { TimedAffectorRequest } from '../../../src/engine/contracts/timed-affector';
import { Expr, value } from '../../../src/engine/types';

const CREDIT = 'base:resource:credit';
const OFFICE = 'base:init:schale_office';
const TOKEN = 'base:item:energy_drink';
const RULE = 'bl:affectorpack:timed-credit';
const X = 'bl:resource:x';
const Y = 'bl:resource:y';

function request(): TimedAffectorRequest {
  return {
    source: { ownerScope: { kind: 'init', initId: OFFICE }, family: 'inventory', owner: [TOKEN], grantKey: 'timed-credit' },
    rule: RULE, host: { kind: 'item', id: TOKEN }, target: { kind: 'root' },
    terms: {
      grantKey: 'timed-credit', stackGroup: 'timed-credit', policy: 'independent',
      duration: { kind: 'frames', count: 3 }, binding: 'independentOfOwner',
    },
  };
}

describe('one authoritative frame in the production runtime', () => {
  const games: GameInstance[] = [];
  const fresh = (mutate?: (pack: Datapack) => void): GameInstance => {
    const pack = structuredClone(defaultDatapack);
    pack.affectorPacks!.push({ id: RULE, entries: [{
      id: 'yield', effects: [], flows: [{ target: { kind: 'root' }, resource: CREDIT, value: 5 }],
    }] });
    mutate?.(pack);
    const game = new GameInstance();
    games.push(game);
    game.init([pack], { enterDefaultInit: false });
    expect(game.inits.startNewGame(OFFICE)).toBe(true);
    return game;
  };
  afterEach(() => { for (const game of games.splice(0)) game.dispose(); });

  const baseTen = () => {
    const game = fresh();
    game.mutations.setSpotLevel('base:spot:data_wiper', 0);
    expect(game.gameNumSystem.evaluateResourceGain(CREDIT, game.state)).toBe(10);
    return game;
  };

  test('real production results for manual frames and batch match 15,15,15,10,10 (+65)', async () => {
    const direct = baseTen();
    const batch = baseTen();
    for (const g of [direct, batch]) {
      g.mutations.addItem(TOKEN, 1);
      expect(g.queueTimedAffector(request())).toMatchObject({ status: 'committed', result: { serial: 1 } });
      expect(g.gameNumSystem.evaluateResourceGain(CREDIT, g.state)).toBe(10);
    }
    const directFrames = Array.from({ length: 5 }, () => {
      const result = direct.tick();
      if (result.status !== 'committed') throw new Error(result.reason);
      return result.result.productions.find(row => row.resource === CREDIT)?.amount;
    });
    expect(directFrames).toEqual([15, 15, 15, 10, 10]);
    const report = await batch.advance(5);
    expect(report).toMatchObject({ requested: 5, completed: 5, fromF: 0, throughF: 5, stop: 'complete',
      totals: [{ resource: CREDIT, actual: 65 }] });
    expect(batch.state.totalFrames).toBe(direct.state.totalFrames);
    expect(batch.inits.getResourceAmount(CREDIT)).toBe(direct.inits.getResourceAmount(CREDIT));
    expect(batch.inits.getResourceAmount(CREDIT)).toBe(65);
  });

  test('the next resource reads the previous resource committed within the same frame', async () => {
    const game = fresh(pack => {
      const display = pack.resourceDisplays![0];
      pack.resourceDisplays!.push({ ...display, resourceId: X }, { ...display, resourceId: Y });
      pack.affectorPacks!.push({ id: 'bl:affectorpack:xy', entries: [{
        id: 'xy', effects: [], flows: [
          { resource: X, value: 1 },
          { resource: Y, value: Expr.val(value('res', { resource: X })) },
        ],
      }] });
      pack.items!.find(item => item.id === TOKEN)!.affectorPackIds = ['bl:affectorpack:xy'];
    });
    game.mutations.addItem(TOKEN, 1);
    expect(game.gameNumSystem.evaluateResourceGain(Y, game.state)).toBe(0);
    const result = await game.advance(3);
    expect(result.completed).toBe(3);
    expect(game.inits.getResourceAmount(X)).toBe(3);
    expect(game.inits.getResourceAmount(Y)).toBe(6);
  });

  test('the fourth frame abort restores expiration and its previous committed money; retry starts at 4', async () => {
    const game = baseTen();
    expect(game.queueTimedAffector(request()).status).toBe('committed');
    const detach = game.eventBus.on('tick', event => {
      if (event.frame === 4) throw new Error('fault on frame four');
    });
    const result = await game.advance(5);
    expect(result).toMatchObject({ completed: 3, throughF: 3, stop: 'frame-rejected', failedFrame: 4 });
    expect(game.state.totalFrames).toBe(3);
    expect(game.inits.getResourceAmount(CREDIT)).toBe(45);
    expect(game.affectorEngine.captureTimedEffects(3).rows[0].remainingFrames).toBe(0);
    expect(game.gameNumSystem.evaluateResourceGain(CREDIT, game.state)).toBe(15);
    detach();
    expect(game.tick()).toMatchObject({ status: 'committed', result: { frame: 4, grants: { expired: [1] } } });
    expect(game.inits.getResourceAmount(CREDIT)).toBe(55);
  });

  test('empty frames advance and an explicit cancellation is observed between frames', async () => {
    const game = fresh();
    for (const spot of Object.keys(game.state.spotLevels)) game.mutations.setSpotLevel(spot, 0);
    const seen: number[] = [];
    game.eventBus.observe('tick', event => { seen.push(event.frame); });
    const signal = new AbortController();
    const report = await game.advance(6, { signal: signal.signal, yieldEvery: 2, yieldControl: async () => { signal.abort(); } });
    expect(report).toMatchObject({ requested: 6, completed: 2, fromF: 0, throughF: 2, stop: 'cancelled', totals: [] });
    expect(seen).toEqual([1, 2]);
    expect(game.state.totalFrames).toBe(2);
  });
});
