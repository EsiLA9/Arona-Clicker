import { expect, test } from 'vitest';
import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID, loadDefaultDatapack } from '../../../src/app/runtime-bootstrap';
import type { PackManagerSnapshot } from '../../../src/data-services/datapack/pack-manager';

test('a hosted asynchronous advance cannot continue on a superseded game', async () => {
  const { game, library } = createAppRuntimeWithLibrary();
  let snapshot: PackManagerSnapshot | null = null;
  await library.restore({
    load: async () => snapshot,
    save: async next => { snapshot = structuredClone(next); },
    clear: async () => { snapshot = null; },
  });
  loadDefaultDatapack(game);
  await library.persist();
  try {
    expect(game.inits.resumeInit(DEFAULT_INIT_ID)).toBe(true);
    const old = game.instanceId;
    let yielded = 0;
    const report = await game.advance(4, {
      yieldEvery: 1,
      yieldControl: async () => {
        yielded += 1;
        if (yielded === 1) expect(await game.applyWorkspaceConfiguration(library.configuration(), true)).toMatchObject({ ok: true });
      },
    });
    expect(yielded).toBe(1);
    expect(report).toMatchObject({ requested: 4, completed: 1, throughF: 1, stop: 'interrupted' });
    expect(game.instanceId).not.toBe(old);
    expect(game.state.totalFrames).toBe(0);
  } finally { game.dispose(); }
});
