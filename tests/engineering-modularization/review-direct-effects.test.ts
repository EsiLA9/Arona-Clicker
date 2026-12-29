import { expect, it, vi } from 'vitest';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { loadAreaMapDemoPack } from '../../src/ui/development/area-map-demo-pack';
import type { Effect } from '../../src/engine/types/expression';

const credit = 'area-map-demo:resource:permit';
const itemId = 'area-map-demo:item:parcel';
const enhId = 'area-map-demo:enhancement:parcel';
const storyId = 'area-map-demo:activestory:arrival';
const effects: Effect[] = [{ op: 'addResource', target: credit, value: 5 }, { op: 'triggerStory', target: storyId, value: 0 }];

async function fixture() {
  const { datapack } = await loadAreaMapDemoPack();
  const game = new GameInstance();
  game.init([{
    ...structuredClone(datapack),
    items: [{ id: itemId, name: '包裹', description: '合并验收测试', maxStack: 5, rarity: 'common', type: 'consumable',
      useEffects: effects, pickupEffects: effects }],
    enhancements: [...(datapack.enhancements ?? []), {
      id: enhId, attachment: { kind: 'area', areaId: 'area-map-demo:area:a' }, name: '包裹强化', description: '合并验收测试', autoApply: true, effects, price: [
        { resourceId: credit, amount: 10 }, { resourceId: credit, amount: 10 },
      ],
    }],
  }]);
  const commands = createGameCommands(game);
  expect(commands.enterInit('area-map-demo:init:demo')).toBe(true);
  return { game, commands };
}

it.each(['use', 'pickup', 'enhancement'] as const)('T4 %s keeps quantity/payment and necessary effects in the one draft', async kind => {
  const { game, commands } = await fixture();
  try {
    if (kind === 'use') game.mutations.addItem(itemId, 1);
    game.mutations.setResource(credit, 20);
    const before = structuredClone(game.state);
    const events: string[] = [];
    for (const type of ['itemCollected','resourceChanged','enhancementAdded','storyTriggered'] as const) {
      game.eventBus.observe(type, () => { events.push(type); });
    }
    const invoke = () => kind === 'use' ? commands.useItem(itemId)
      : kind === 'pickup' ? game.itemService.giveItem(itemId, 1) : commands.purchaseEnhancement(enhId);
    const fault = vi.spyOn(game.storyService, 'prepareEffectStart').mockReturnValueOnce({ error: 'StoryEffectConditionNotMet' });
    let observed: unknown;
    try {
      observed = invoke();
    } catch (error) {
      observed = { throw: error instanceof Error ? error.message : String(error) };
    }
    expect({ observed, same: JSON.stringify(game.state) === JSON.stringify(before), events }).toMatchObject({
      observed: { status: 'rejected', category: 'rule-fault', diagnostic: { message: 'StoryEffectConditionNotMet' } },
      same: true, events: [],
    });
    expect(fault).toHaveBeenCalledTimes(1);
    expect(invoke()).toMatchObject({ status: 'committed' });
    expect(game.state.resources[credit]).toBe(kind === 'enhancement' ? 5 : 25);
    expect(game.state.inventory[itemId] ?? 0).toBe(kind === 'pickup' ? 1 : 0);
    expect(game.state.unlockedEnhancements.includes(enhId)).toBe(kind === 'enhancement');
    expect(game.state.storyEffectStarts?.map(row => row.entryId)).toEqual([storyId]);
  } finally { game.dispose(); }
});

it('T4 authorization sums same-resource price lines before a reinforcement can be promised', async () => {
  const { game, commands } = await fixture();
  try {
    game.mutations.setResource(credit, 15);
    expect(commands.purchaseEnhancement(enhId)).toMatchObject({ status: 'rejected', reason: 'InsufficientResource' });
    expect(game.state.resources[credit]).toBe(15);
    expect(game.state.unlockedEnhancements).not.toContain(enhId);
  } finally { game.dispose(); }
});
it.each(['loot', 'travelToArea', 'applyAffector', 'setSpotMaxLevel'] as const)(
  'T4 authored ordinary effects, runtime batches and the StateMutation port all reject wrong-domain %s',
  async op => {
    const { datapack } = await loadAreaMapDemoPack();
    const invalid: Effect = { op, target: '', value: 0 };
    const item = { id: itemId, name: '包裹', description: '', maxStack: 5, rarity: 'common' as const,
      type: 'consumable' as const, useEffects: [invalid] };
    const game = new GameInstance();
    const invalidPack = new GameInstance();
    try {
      expect(() => invalidPack.init([{ ...structuredClone(datapack), items: [item] }]))
        .toThrow(/Item .*useEffects\[0\].*requires a different domain owner/);
      game.init([datapack]);
      const before = structuredClone(game.state);
      expect(() => game.effectEngine.applyEffects([
        { op: 'addResource', target: credit, value: 1 }, invalid,
      ])).toThrow();
      expect(() => game.mutations.applyEffect(invalid)).toThrow('EffectRequiresDomainOwner');
      expect(game.state).toEqual(before);
    } finally { invalidPack.dispose(); game.dispose(); }
  },
);

it('T4 a committed item does not get refunded if its presentation observer fails', async () => {
  const { game, commands } = await fixture();
  try {
    game.mutations.addItem(itemId, 1);
    const second = vi.fn();
    game.eventBus.observe('itemCollected', () => { throw new Error('test observer unavailable'); }, 'faulty inventory observer');
    game.eventBus.observe('itemCollected', second, 'other inventory observer');
    const status = commands.useItem(itemId);
    expect(status).toMatchObject({ status: 'committed', notificationWarnings: [{ message: 'test observer unavailable' }] });
    expect(second).toHaveBeenCalledTimes(1);
    expect(game.state.inventory[itemId] ?? 0).toBe(0);
    expect(commands.useItem(itemId)).toMatchObject({ status: 'rejected', reason: 'NotOwned' });
  } finally { game.dispose(); }
});


it('settles once per actual pickup, not quantity or chained reward products, and consumes the last item', async () => {
  const { datapack } = await loadAreaMapDemoPack();
  const game = new GameInstance();
  const second = 'area-map-demo:item:second';
  const grant = (id: string, n: number): Effect => ({ op: 'addItem', target: id, value: n });
  const reward = (n: number): Effect => ({ op: 'addResource', target: credit, value: n });
  try {
    game.init([{ ...structuredClone(datapack), items: [
      { id: itemId, name: 'A', description: '', type: 'consumable', rarity: 'common', maxStack: 3,
        pickupEffects: [reward(10), grant(second, 1)], useEffects: [reward(4)] },
      { id: second, name: 'B', description: '', type: 'material', rarity: 'common', maxStack: 3,
        pickupEffects: [reward(999), grant(itemId, 1)] },
    ] }]);
    const commands = createGameCommands(game);
    expect(commands.enterInit('area-map-demo:init:demo')).toBe(true);
    game.mutations.setResource(credit, 0);
    expect(game.itemService.giveItem(itemId, 2)).toMatchObject({ status: 'committed', result: { count: 2 } });
    expect(game.state.resources[credit]).toBe(10);
    expect(game.state.inventory[second]).toBe(1);
    expect(game.itemService.giveItem(itemId, 20)).toMatchObject({ status: 'committed', result: { count: 1 } });
    expect(game.itemService.giveItem(itemId, 1)).toMatchObject({ status: 'committed', result: { count: 0 } });
    expect(game.state.resources[credit]).toBe(20);
    expect(game.state.inventory[second]).toBe(2);
    for (let i = 0; i < 3; i++) expect(commands.useItem(itemId)).toMatchObject({ status: 'committed' });
    expect(game.state.inventory[itemId] ?? 0).toBe(0);
    expect(game.state.resources[credit]).toBe(32);
    const receipt = game.mutations.commandCommit.execute('test.story-grant', () => ({
      kind: 'ready', result: game.effectEngine.applyEffectsWithReceipts([grant(itemId, 2)]),
    }));
    expect(receipt).toMatchObject({status:'committed', result:[{op:'addItem',delta:2}]});
    expect(game.state.resources[credit]).toBe(42);
    expect(game.state.inventory[second]).toBe(3);
  } finally { game.dispose(); }
});
