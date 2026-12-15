import { expect, test } from 'vitest';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { ready } from '../../src/arona-clicker/runtime/command-commit';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';

const credit = 'base:resource:credit';
const swim = 'base:colorequipment:hoshino-swim-gear';

test('a required rule failing after an owned-affector mount restores both the owner and the computed contribution', () => {
  const game = new AronaClickerRuntime();
  try {
    game.init([defaultDatapack], { enterDefaultInit: false });
    const commands = createGameCommands(game);
    expect(commands.startNewGame('base:init:schale_office')).toBe(true);
    const variant = [...game.registry.characterVariants.keys()][0];
    game.mutations.acquireCharacter(variant, 'story');
    game.mutations.collectEquipment(swim);
    const gain = () => game.gameNumSystem.evaluateResourceGain(credit, game.state);
    const before = game.affectorEngine.getActiveInstances().map(m => m.instanceId);
    expect(gain()).toBe(12);
    let sawDraft = false;
    let observed = 0;
    game.eventBus.observe('equipmentEquipped', () => { observed++; });
    const unsubscribe = game.eventBus.on('equipmentEquipped', () => {
      sawDraft = game.affectorEngine.getActiveInstances().some(m => m.host.kind === 'character' && m.host.id === variant)
        && game.gameNumSystem.evaluateResourceGain(credit, game.mutations.stateForRules()) === 14;
      throw new Error('rejected by required rule after allocation');
    });
    const equip = () => game.mutations.commandCommit.execute('test-equipped', () =>
      ready(game.mutations.equipEquipment(variant, swim)));
    expect(equip()).toMatchObject({ status: 'rejected', category: 'rule-fault' });
    unsubscribe();
    expect(sawDraft).toBe(true);
    expect(observed).toBe(0);
    expect(gain()).toBe(12);
    expect(game.affectorEngine.getActiveInstances().map(m => m.instanceId)).toEqual(before);
    expect(equip()).toMatchObject({ status: 'committed', result: { ok: true } });
    expect(gain()).toBe(14);
    expect(observed).toBe(1);
  } finally {
    game.dispose();
  }
});
