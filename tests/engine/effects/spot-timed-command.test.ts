import { expect, test, vi } from 'vitest';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import { Expr, cond } from '../../../src/engine/types';

const CREDIT = 'base:resource:credit';
const SPOT = 'base:spot:credit_printer';
const OFFICE = 'base:init:schale_office';
const RULE = 'bl:trigger:spot-upgrade-voucher';
const PACK = 'bl:affectorpack:spot-upgrade-voucher';
const FLAG = 'bl:flag:written-after-voucher';

test('a paid Spot upgrade, its triggered voucher and once token share one real command boundary', () => {
  const authored = structuredClone(defaultDatapack);
  const spot = authored.spots!.find(x => x.id === SPOT)!;
  spot.levelUpgrades = [{
    level: 2,
    paymentOptions: [{ id: 'paid', costs: [{ type: 'resource', resourceId: CREDIT, amount: Expr.const(5) }] }],
    effects: [{op: 'setFlag', target: FLAG, value: 'upgraded'}],
  }];
  authored.affectorPacks!.push({ id: PACK, entries: [{
    id: 'voucher', effects: [], flows: [{ target: { kind: 'root' }, resource: CREDIT, value: 5 }],
  }] });
  authored.triggerDefs!.push({
    id: RULE, on: { kind: 'spotLevel', spotId: SPOT }, condition: cond('spotLevel', SPOT, '>=', 2), once: true,
    effects: [{ op: 'applyAffector', target: PACK, value: {
      host: { kind: 'spot', id: SPOT }, target: { kind: 'root' }, grantKey: 'upgrade-voucher',
      stackGroup: 'night-credit', duration: { kind: 'frames', count: 3 }, policy: 'independent', binding: 'independentOfOwner',
    } }],
  });

  const game = new GameInstance();
  try {
    game.init([authored], { enterDefaultInit: false });
    const command = createGameCommands(game);
    expect(command.startNewGame(OFFICE)).toBe(true);
    game.mutations.setResource(CREDIT, 20);
    const before = game.mutations.commandCommit.readSaveRevision();
    const initialGain = game.gameNumSystem.evaluateResourceGain(CREDIT, game.state);
    const tokens = () => (game.state.triggersCompleted ?? []).filter(key => key.includes(RULE));
    const level = () => game.state.spotLevels[SPOT];
    const archived = vi.spyOn(game.affectorEngine, 'queueTimedGrant');
    let prepared = false;
    let observed = 0;
    const deny = game.eventBus.on('flagChanged', event => {
      if (event.flag !== FLAG) return;
      const draft = game.mutations.stateForRules();
      prepared = draft.spotLevels[SPOT] === 2 && draft.resources[CREDIT] === 15
        && (draft.triggersCompleted ?? []).some(key => key.includes(RULE))
        && archived.mock.results.at(-1)?.value === 1;
      throw new Error('late required Spot upgrade rule');
    });
    game.eventBus.observe('spotLevelChanged', event => {
      if (event.spotId === SPOT) { observed++; throw new Error('display failed after Spot upgrade'); }
    }, 'spot-observer');
    const outcome = command.upgradeSpot(SPOT, 'paid');
    expect(outcome).toMatchObject({ status: 'rejected', category: 'rule-fault', diagnostic: { message: 'late required Spot upgrade rule' } });
    expect(prepared).toBe(true);
    expect(observed).toBe(0);
    expect(level()).toBe(1);
    expect(game.inits.getResourceAmount(CREDIT)).toBe(20);
    expect(game.gameNumSystem.evaluateResourceGain(CREDIT, game.state)).toBe(initialGain);
    expect(tokens()).toEqual([]);
    expect(game.affectorEngine.captureTimedEffects(0)).toEqual({ nextSerial: 1, rows: [], pending: [] });
    expect(game.mutations.commandCommit.readSaveRevision()).toBe(before);

    deny();
    const done = command.upgradeSpot(SPOT, 'paid');
    expect(done).toMatchObject({ status: 'committed', result: { newLevel: 2 }, notificationWarnings: [
      { eventType: 'spotLevelChanged', observer: 'spot-observer', message: 'display failed after Spot upgrade' },
    ] });
    if (done.status !== 'committed') throw new Error('upgrade did not commit');
    expect(command.lookupCommand(done.operationId)).toMatchObject({ state: 'committed', delivery: 'complete' });
    expect(observed).toBe(1);
    expect(level()).toBe(2);
    expect(tokens()).toHaveLength(1);
    expect(game.inits.getResourceAmount(CREDIT)).toBe(15);
    const queue = game.affectorEngine.captureTimedEffects(0);
    expect(queue).toMatchObject({ nextSerial: 2, rows: [], pending: [{ serial: 1, rule: PACK }] });
    expect(game.tick()).toMatchObject({ status: 'committed', result: { grants: { requests: [{ serial: 1, status: 'attached' }] } } });
  } finally { game.dispose(); }
});
