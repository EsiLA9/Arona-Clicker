import { expect, test } from 'vitest';
import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import type { PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';
import { ready } from '../../src/arona-clicker/runtime/command-commit';

const CREDIT = 'base:resource:credit';

test('stable application observers only receive committed command facts, not the retired draft', async () => {
  const { game, library } = createAppRuntimeWithLibrary();
  let saved: PackManagerSnapshot | null = null;
  await library.restore({
    load: async () => saved,
    save: async next => { saved = structuredClone(next); },
    clear: async () => { saved = null; },
  });
  loadDefaultDatapack(game);
  try {
    expect(game.inits.resumeInit(DEFAULT_INIT_ID)).toBe(true);
    const before = game.state.resources[CREDIT] ?? 0;
    const visible: number[] = [];
    game.eventBus.observe('resourceChanged', () => { throw new Error('first presentation listener'); });
    game.eventBus.observe('resourceChanged', () => { visible.push(game.state.resources[CREDIT]); });
    const execute = (fail = false) => game.mutations.commandCommit.execute('integration-change', () => {
      game.mutations.changeResource(CREDIT, 12);
      if (fail) throw new Error('failed required resolution after resource event');
      return ready({ gained: 12 });
    });
    expect(execute(true)).toMatchObject({ status: 'rejected', category: 'rule-fault' });
    expect(game.state.resources[CREDIT] ?? 0).toBe(before);
    expect(visible).toEqual([]);
    expect(execute()).toMatchObject({
      status: 'committed', result: { gained: 12 },
      notificationWarnings: [expect.objectContaining({ code: 'ObserverThrown', eventType: 'resourceChanged' })],
    });
    expect(visible).toEqual([before + 12]);
    expect(game.eventBus.getObservationFailures()).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'ObserverThrown', eventType: 'resourceChanged' }),
    ]));
  } finally {
    game.dispose();
  }
});
