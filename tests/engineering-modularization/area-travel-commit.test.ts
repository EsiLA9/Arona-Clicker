import beforeTrace from '../../ai/initiatives/runtime-composition/baseline/travel-fault.json';
import { describe, expect, it } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { loadAreaMapDemoPack } from '../../src/ui/development/area-map-demo-pack';

const a = 'area-map-demo:area:a', b = 'area-map-demo:area:b';
const entry = 'area-map-demo:activestory:arrival';
async function openDemo(adjust?: (pack: import('../../src/data-services/contracts/datapack').Datapack) => void) {
  const parsed = await loadAreaMapDemoPack();
  adjust?.(parsed.datapack);
  const game = new GameInstance();
  game.init([parsed.datapack]);
  return game;
}

describe('atomic arrival through the AreaMap Demo content', () => {
  it('moves on first visit without a raw enqueue error, and publishes only the fully prepared arrival', async () => {
    const game = await openDemo();
    const observed: unknown[] = [];
    try {
      expect(game.state.currentAreaId).toBe(a);
      expect(game.getAreaTravelStatus(b)).toMatchObject({ success: true });
      game.eventBus.observe('areaEntered', event => {
        observed.push({
          from: event.fromAreaId, to: event.areaId, current: game.state.currentAreaId,
          visited: game.state.visitedAreas?.includes(b),
          queued: game.state.storyEffectStarts?.map(row => row.entryId),
          playing: game.storyService.getCurrentStoryId(null),
        });
      });
      expect(() => game.travelToArea(b)).not.toThrow();
      expect(observed).toEqual([{ from: a, to: b, current: b, visited: true, queued: [entry], playing: null }]);
    } finally { game.dispose(); }
  });

  it('discards both the requested entry and earlier movement work on a later rule fault; replaying succeeds once', async () => {
    const game = await openDemo(pack => {
      const target = pack.areas.find(row => row.id === b)!;
      target.enterEffects!.push({ first: true, effects: [
        { op: 'addResource', target: 'area-map-demo:resource:permit', value: 3 },
      ] });
    });
    const before = structuredClone(game.state);
    const beforeStats = structuredClone(game.statsService.getSnapshot());
    const observed: string[] = [];
    try {
      game.eventBus.observe('areaEntered', e => observed.push(e.areaId));
      const stopFault = game.eventBus.on('resourceChanged', () => {
        expect(game.mutations.stateForRules().storyEffectStarts).toHaveLength(1);
        throw new Error('test-required-arrival-rule');
      });
      const failed = game.travelToArea(b);
      expect(failed).toMatchObject({ status: 'rejected', category: 'rule-fault',
        diagnostic: { message: expect.stringContaining('test-required-arrival-rule') } });
      await Promise.resolve();
      expect(game.state).toEqual(before);
      expect(game.statsService.getSnapshot()).toEqual(beforeStats);
      expect(observed).toEqual([]);
      expect(game.storyService.getCurrentStoryId(null)).toBeNull();
      stopFault();
      const committed = game.travelToArea(b);
      expect(committed).toMatchObject({ status: 'committed', result: { areaId: b, firstVisit: true, storyRequestIds: [expect.any(String)] } });
      expect(game.state.resources['area-map-demo:resource:permit']).toBe(3);
      expect(observed).toEqual([b]);
  // Captured on b1796308 before splitting either owner. No early publish or stale arrival.
  if (failed.status !== 'rejected' || committed.status !== 'committed') throw Error('unreachable trace');
  expect({
    failed:[failed.status, failed.category], committed:committed.status, area:committed.result.areaId,
    firstVisit:committed.result.firstVisit, requestCount:committed.result.storyRequestIds.length,
    observed:[...observed], currentStory:game.storyService.getCurrentStoryId(null),
  }).toEqual(beforeTrace);
      await Promise.resolve();
      expect(game.storyService.getCurrentStoryId(null)).toBe(entry);
    } finally { game.dispose(); }
  });

  it('prepares movement in an explicit parent work state, never in another instance or outside that parent', async () => {
    const left = await openDemo();
    const right = await openDemo();
    const published: string[] = [];
    try {
      const prior = left.mutations.commandCommit.readSaveRevision();
      let savedScope: import('../../src/arona-clicker/contracts/runtime/command-outcome').CommandPreparation | undefined;
      left.eventBus.observe('areaEntered', ev => published.push(ev.areaId));
      const disposition = left.mutations.commandCommit.execute('test.parent', context => {
        savedScope = context;
        expect(() => right.initService.prepareTravel(context, b)).toThrow('InvalidCommandPreparation');
        const prepared = left.initService.prepareTravel(context, b);
        expect(prepared).toMatchObject({ kind: 'ready', result: { areaId: b } });
        expect(left.state.currentAreaId).toBe(a);
        expect(left.mutations.stateForRules().currentAreaId).toBe(b);
        expect(published).toEqual([]);
        throw new Error('test-parent-after-travel');
      });
      expect(disposition).toMatchObject({ status: 'rejected', category: 'rule-fault' });
      expect(left.mutations.commandCommit.readSaveRevision()).toBe(prior);
      expect(left.state.currentAreaId).toBe(a);
      expect(right.state.currentAreaId).toBe(a);
      expect(published).toEqual([]);
      expect(() => left.initService.prepareTravel(savedScope!, b)).toThrow('InvalidCommandPreparation');
      const good = left.mutations.commandCommit.execute('test.parent', context => left.initService.prepareTravel(context, b));
      expect(good).toMatchObject({ status: 'committed', result: { areaId: b } });
      expect(left.mutations.commandCommit.readSaveRevision()).toBe(Number(prior) + 1);
      expect(published).toEqual([b]);
    } finally { left.dispose(); right.dispose(); }
  });

  it('an observer exception cannot undo committed business, and the next observer sees the new area', async () => {
    const game = await openDemo();
    const observed: string[] = [];
    try {
      game.eventBus.observe('areaEntered', () => { throw new Error('test-observer'); }, 'test-observer');
      game.eventBus.observe('areaEntered', () => observed.push(game.state.currentAreaId!));
      expect(game.travelToArea(b)).toMatchObject({
        status: 'committed', notificationWarnings: [{ observer: 'test-observer', message: 'test-observer' }],
      });
      expect(observed).toEqual([b]);
      expect(game.state.currentAreaId).toBe(b);
      expect(game.travelToArea(b)).toMatchObject({ status: 'rejected', category: 'denied', reason: 'AlreadyThere' });
    } finally { game.dispose(); }
  });


  it('does not report rejection or publish an arrival if installation itself becomes indeterminate', async () => {
    const game = await openDemo();
    const arrived: string[] = [];
    const descriptor = Object.getOwnPropertyDescriptor(game.state, 'currentAreaId')!;
    try {
      game.eventBus.observe('areaEntered', e => arrived.push(e.areaId));
      Object.defineProperty(game.state, 'currentAreaId', { ...descriptor, writable: false });
      expect(game.travelToArea(b)).toMatchObject({ status: 'indeterminate', reason: 'CannotInstallCommandBucket' });
      expect(game.mutations.commandCommit.readSaveRevision()).toBe('indeterminate');
      expect(game.travelToArea(b)).toMatchObject({ status: 'rejected', reason: 'CommandStateQuarantined' });
      await Promise.resolve();
      expect(arrived).toEqual([]);
    } finally {
      Object.defineProperty(game.state, 'currentAreaId', descriptor);
      game.dispose();
    }
  });

});
