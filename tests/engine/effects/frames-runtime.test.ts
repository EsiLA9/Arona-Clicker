import { afterEach, describe, expect, test } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import type { Datapack } from '../../../src/data-services/contracts/datapack';
import type { TimedAffectorRequest } from '../../../src/engine/contracts/timed-affector';
import { Expr, value } from '../../../src/engine/types';

const CREDIT = 'base:resource:credit';
const OFFICE = 'base:init:schale_office';
const TOKEN = 'base:item:energy_drink';
const RULE_ID = 'base:trigger:timed-credit';
const RULE = {label:'timed-credit',entries:[{label:'yield',effects:[],flows:[{target:{kind:'root' as const},resource:CREDIT,value:5}]}]};
const X = 'bl:resource:x';
const Y = 'bl:resource:y';

function request(): TimedAffectorRequest {
  return {
    source: { ownerScope: { kind: 'init', initId: OFFICE }, family: 'trigger', owner: ['global',RULE_ID], grantKey: '0' },
    rule: RULE, host: { kind: 'item', id: TOKEN }, target: { kind: 'root' },
    terms: {
      grantKey: '0', stackGroup: 'timed-credit', policy: 'independent',
      duration: { kind: 'frames', count: 3 }, binding: 'independentOfOwner',
    },
  };
}

describe('one authoritative frame in the production runtime', () => {
  const games: GameInstance[] = [];
  const fresh = (mutate?: (pack: Datapack) => void): GameInstance => {
    const pack = structuredClone(defaultDatapack);
    const {grantKey,...terms}=request().terms;
    pack.triggerDefs!.push({id:RULE_ID,on:{kind:'tick',every:99999},once:true,
      effects:[{op:'applyAffector',target:'',value:{rule:RULE,host:{kind:'item',id:TOKEN},target:{kind:'root'},...terms}}]});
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
      const display = pack.resourceDefinitions![0];
      pack.resourceDefinitions!.push({ ...display, resourceId: X }, { ...display, resourceId: Y });
      pack.items!.find(item => item.id === TOKEN)!.affectors = [{ label: 'xy', entries: [{
        label: 'xy', effects: [], flows: [
          { resource: X, value: 1 },
          { resource: Y, value: Expr.val(value('res', { resource: X })) },
        ],
      }] }];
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

  test('parking a world freezes its own frame, including the expiring grant and next serial', () => {
    const game = baseTen();
    game.inits.unlockInit('base:init:millennium');
    expect(game.queueTimedAffector(request()).status).toBe('committed');
    for (let frame = 1; frame <= 2; frame += 1) expect(game.tick().status).toBe('committed');
    expect(game.inits.enterInit('base:init:millennium')).toBe(true);
    expect(game.tick()).toMatchObject({ status: 'committed', result: { frame: 1 } });
    expect(game.state.initSnapshots?.[OFFICE]?.timedEffects?.rows[0]).toMatchObject({ serial: 1, remainingFrames: 1 });
    expect(game.inits.enterInit(OFFICE)).toBe(true);
    expect(game.state.totalFrames).toBe(2);
    expect(game.tick()).toMatchObject({ status: 'committed', result: { frame: 3 } });
    expect(game.inits.getResourceAmount(CREDIT)).toBe(45);
    expect(game.tick()).toMatchObject({ status: 'committed', result: { frame: 4, grants: { expired: [1] } } });
    expect(game.inits.getResourceAmount(CREDIT)).toBe(55);
    expect(game.queueTimedAffector(request())).toMatchObject({ status: 'committed', result: { serial: 2 } });
  });

  test('pending request survives save/restore, a corrupt grant rejects before touching active state', async () => {
    const source = baseTen();
    expect(source.queueTimedAffector(request()).status).toBe('committed');
    const saved = source.save();
    expect(saved.timedEffects?.pending[0]).toMatchObject({ serial: 1, rule: RULE });
    const target = baseTen();
    target.load(saved);
    expect(target.state.totalFrames).toBe(0);
    expect(target.gameNumSystem.evaluateResourceGain(CREDIT, target.state)).toBe(10);
    expect((await target.advance(6)).totals).toEqual([{ resource: CREDIT, actual: 75 }]);
    const published = target.state;
    const broken = { ...saved, timedEffects: {
      ...saved.timedEffects!, pending: [{ ...saved.timedEffects!.pending[0], ruleSignature: 'not-the-bound-rule' }],
    } };
    expect(() => target.load(broken)).toThrow('MissingOrChangedTimedRule');
    expect(target.state).toBe(published);
    expect(target.inits.getResourceAmount(CREDIT)).toBe(75);
    expect(target.state.totalFrames).toBe(6);
  });

  test('a display error after frame publication neither rewinds nor silently repeats it', () => {
    const game = baseTen();
    const seen: number[] = [];
    game.eventBus.observe('frameSettled', event => {
      expect(game.inits.getResourceAmount(CREDIT)).toBe(10);
      seen.push(event.result.frame);
      throw new Error('display render failed');
    }, 'bad-frame-summary');
    game.eventBus.observe('frameSettled', event => { seen.push(event.result.frame); }, 'next-frame-summary');
    const outcome = game.tick();
    expect(outcome).toMatchObject({ status: 'committed', result: { frame: 1 },
      notificationWarnings: [{ observer: 'bad-frame-summary' }] });
    expect(game.state.totalFrames).toBe(1);
    expect(seen).toEqual([1, 1]);
  });
});

describe('authored rule replies run on the authoritative frame', () => {
  const SPOT = 'base:spot:credit_printer';
  const RULE_ID = 'bl:trigger:ink-voucher';
  const AFF = {label:'authored-ink',entries:[{label:'yield',effects:[],flows:[{target:{kind:'root' as const},resource:CREDIT,value:5}]}]};

  function makeGame(effects?: import('../../../src/engine/types').Effect[]): GameInstance {
    const pack = structuredClone(defaultDatapack);
    pack.triggerDefs!.push({ id: RULE_ID, on: { kind: 'tick' }, once: true, effects: effects ?? [{
      op: 'applyAffector', target: '', value: {rule:AFF,
        host: { kind: 'spot', id: SPOT }, target: { kind: 'root' },
        stackGroup: 'paper-night-shift', policy: 'refresh', duration: { kind: 'frames', count: 3 },
        binding: 'independentOfOwner',
      },
    }] });
    const game = new GameInstance();
    game.init([pack], { enterDefaultInit: false });
    expect(game.inits.startNewGame(OFFICE)).toBe(true);
    game.mutations.setSpotLevel('base:spot:data_wiper', 0);
    return game;
  }

  test('an authored grant is rejected with a late frame fault, then weighs exactly the next three frames', async () => {
    const game = makeGame();
    try {
      let seen = 0;
      game.eventBus.observe('frameSettled', () => { seen++; });
      const off = game.eventBus.on('frameSettled', () => { throw new Error('late production rule rejected'); });
      expect(game.tick()).toMatchObject({ status: 'rejected', category: 'rule-fault' });
      expect(seen).toBe(0);
      expect(game.state.totalFrames).toBe(0);
      expect(game.inits.getResourceAmount(CREDIT)).toBe(0);
      expect((game.state.triggersCompleted ?? []).some(key => key.includes(RULE_ID))).toBe(false);
      expect(game.affectorEngine.captureTimedEffects(0)).toEqual({ nextSerial: 1, rows: [], pending: [] });
      off();

      expect(game.tick()).toMatchObject({ status: 'committed', result: { frame: 1, productions: [{resource: CREDIT, amount: 10}] } });
      expect(game.affectorEngine.captureTimedEffects(1)).toMatchObject({ nextSerial: 2, rows: [],
        pending: [{ serial: 1, source: { family: 'trigger', owner: ['global', RULE_ID] } }],
      });
      expect((game.state.triggersCompleted ?? []).filter(key => key.includes(RULE_ID))).toHaveLength(1);
      expect((await game.advance(4)).totals).toEqual([{ resource: CREDIT, actual: 55 }]);
      expect(game.inits.getResourceAmount(CREDIT)).toBe(65);
      expect(game.affectorEngine.captureTimedEffects(5)).toEqual({ nextSerial: 2, rows: [], pending: [] });
      expect(seen).toBe(5);
    } finally { game.dispose(); }
  });

  test('one numeric read snapshot and interleaved writes, with no event on an identical flag', () => {
    const flag = 'bl:flag:batch';
    const game = makeGame([
      { op: 'addResource', target: CREDIT, value: 2 },
      { op: 'setFlag', target: flag, value: 'done' },
      { op: 'addResource', target: CREDIT, value: Expr.val(value('res', { resource: CREDIT })) },
      { op: 'setFlag', target: flag, value: 'done' },
    ]);
    const seen: Array<number | string> = [];
    try {
      game.eventBus.observe('resourceChanged', event => { if (event.resource === CREDIT) seen.push(event.newValue); });
      game.eventBus.observe('flagChanged', event => { if (event.flag === flag) seen.push(event.value); });
      expect(game.tick().status).toBe('committed');
      expect(seen).toEqual([10, 12, 'done', 22]);
      expect(game.inits.getResourceAmount(CREDIT)).toBe(22);
    } finally { game.dispose(); }
  });

  test('an invalid later numeric input prevents every effect write even inside the draft', () => {
    const game = makeGame([
      { op: 'addResource', target: CREDIT, value: 2 },
      { op: 'addResource', target: CREDIT, value: '3' },
    ]);
    const decided: number[] = [];
    try {
      game.eventBus.on('resourceChanged', event => { if (event.resource === CREDIT) decided.push(event.newValue); });
      expect(game.tick()).toMatchObject({ status: 'rejected', category: 'rule-fault', diagnostic: { message: 'EffectNumberRequired' } });
      expect(decided).toEqual([10]); // production preparation, not the effect prefix
      expect(game.inits.getResourceAmount(CREDIT)).toBe(0);
      expect((game.state.triggersCompleted ?? []).some(key => key.includes(RULE_ID))).toBe(false);
    } finally { game.dispose(); }
  });
});
