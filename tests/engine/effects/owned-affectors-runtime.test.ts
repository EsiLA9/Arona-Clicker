import { afterEach, describe, expect, test } from 'vitest';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import type { Datapack } from '../../../src/data-services/contracts/datapack';
import type { AffectorBindRequest } from '../../../src/engine/contracts/affector';

const CREDIT = 'base:resource:credit';
const OFFICE = 'base:init:schale_office';
const SPOT = 'base:spot:credit_printer';
const SWIM = 'base:colorequipment:hoshino-swim-gear';
const LEGACY = 'base:colorequipment:abydos-legacy';

describe('source-granted Affector phase on the shipped game data', () => {
  const games: AronaClickerRuntime[] = [];
  function fresh(pack: Datapack = defaultDatapack) {
    const game = new AronaClickerRuntime();
    games.push(game);
    game.init([pack], { enterDefaultInit: false });
    const commands = createGameCommands(game);
    expect(commands.startNewGame(OFFICE)).toBe(true);
    const gain = () => game.gameNumSystem.evaluateResourceGain(CREDIT, game.state);
    const balance = () => game.inits.getResourceAmount(CREDIT);
    return { game, commands, gain, balance };
  }
  afterEach(() => { for (const game of games.splice(0)) game.dispose(); });

  test('Base two real color slots add +2/+3, persist as ownership, detach without refund, and never reuse handles', () => {
    const { game, commands, gain, balance } = fresh();
    const [a, b] = [...game.registry.characterVariants.keys()];
    expect(a && b).toBeTruthy();
    for (const variant of [a, b]) game.mutations.acquireCharacter(variant, 'story');
    game.mutations.collectEquipment(SWIM);
    game.mutations.collectEquipment(LEGACY);
    expect(gain()).toBe(12);
    expect(balance()).toBe(0);

    expect(commands.equipEquipment(a, SWIM).ok).toBe(true);
    expect(gain()).toBe(14);
    expect(commands.equipEquipment(b, LEGACY).ok).toBe(true);
    expect(gain()).toBe(17);
    const aMount = game.affectorEngine.getActiveInstances().find(mount => mount.host.kind === 'character' && mount.host.id === a)!;
    const bMount = game.affectorEngine.getActiveInstances().find(mount => mount.host.kind === 'character' && mount.host.id === b)!;
    commands.tick();
    expect(balance()).toBe(17);
    const saved = game.save();

    expect(commands.unequipEquipment(a)).toBe(true);
    expect(gain()).toBe(15);
    expect(commands.unequipEquipment(a)).toBe(false);
    expect(game.affectorEngine.getInstance(bMount.instanceId)).toBe(bMount);
    expect(commands.unequipEquipment(b)).toBe(true);
    expect(gain()).toBe(12);
    expect(balance()).toBe(17);

    expect(commands.equipEquipment(a, SWIM).ok).toBe(true);
    expect(game.affectorEngine.unmount(aMount.instanceId)).toBe('already-removed');
    expect(gain()).toBe(14);

    commands.load(saved);
    expect(gain()).toBe(17);
    expect(balance()).toBe(17);
    expect(game.affectorEngine.unmount(aMount.instanceId)).toBe('stale-scope');
    commands.tick();
    expect(balance()).toBe(34);
  });

  test('inventory 2→1 keeps the same grant; facility reconcile cannot revoke an independent grant', () => {
    const pack = structuredClone(defaultDatapack);
    const itemId = 'base:item:energy_drink';
    const def = pack.items?.find(item => item.id === itemId);
    expect(def).toBeDefined();
    def!.affectors = [{ entries: [{ effects: [], flows: [{ resource: CREDIT, value: 1 }] }] }];
    const { game, gain } = fresh(pack);
    expect(gain()).toBe(12);
    game.mutations.addItem(itemId, 2);
    const mount = game.affectorEngine.getActiveInstances().find(row => row.source.owner[0] === itemId);
    expect(mount).toBeDefined();
    expect(gain()).toBe(13);
    expect(game.mutations.removeItem(itemId, 1)).toBe(true);
    expect(game.affectorEngine.getInstance(mount!.instanceId)).toBe(mount);
    expect(gain()).toBe(13);
    expect(game.mutations.removeItem(itemId, 1)).toBe(true);
    expect(game.affectorEngine.getInstance(mount!.instanceId)).toBeUndefined();
    expect(gain()).toBe(12);

    const request: AffectorBindRequest = {
      host: { kind: 'spot', id: SPOT },
      source: { ownerScope: { kind: 'init', initId: OFFICE }, family: 'coupon', owner: ['test'], grantKey: 'yield' },
      rule: { label: 'independent-spot-coupon', entries: [{
        effects: [], flows: [{ resource: CREDIT, value: 5, target: { kind: 'spot', id: SPOT } }],
      }] },
    };
    const coupon = game.affectorEngine.mount(request);
    expect(gain()).toBe(17);
    game.mutations.setSpotLevel(SPOT, 0);
    expect(gain()).toBe(10); // terminal 3 + wiper 2 + +5 independent coupon, printer's own 7 gone
    game.affectorEngine.reconcileMounts();
    expect(game.affectorEngine.getInstance(coupon.instanceId)).toBe(coupon);
    expect(gain()).toBe(10);
    expect(game.affectorEngine.revokeSource(request.source)).toBe(1);
    expect(gain()).toBe(5);
  });
});
