// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID as a } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { renderOfflineReport } from '../../src/ui/components/world/offline-report';
import { createUIContext } from '../../src/ui/runtime/context';
import { UIController } from '../../src/ui/controller/controller';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.innerHTML = ''; });

it('shows a confirmed actual receipt once, removes it on the next owner, and can reopen its read-only world detail', async () => {
  let now = 1000;
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const app = createAppRuntimeWithLibrary({ offlineNow: () => now });
  const factory = new IDBFactory();
  const store = IndexedDbPackSnapshotStore.openGameLibrary('offline-player-feedback', factory as unknown as globalThis.IDBFactory);
  await app.library.restore(store);
  app.game.attachAdoptionStorage(store, async path =>
    'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + (await readFile('.' + path)).toString('base64'));
  await app.game.bootAdoptedSession();
  document.body.innerHTML = '<div id="app"></div>';
  const controller = new UIController(app.game, document.querySelector('#app')!);
  try {
    controller.mount();
    await controller.enterInit(a);
    controller.commands.stop();
    now = 1200;
    controller.parkInit();
    now = 4500;
    await controller.enterInit(a);
    controller.commands.stop();
    const toast = () => Array.from(document.querySelectorAll('.toast-message'))
      .filter(row => row.textContent?.includes('离线结算'));
    expect(toast()).toHaveLength(1);
    expect(toast()[0]?.textContent).toContain('36');
    controller.render();
    expect(toast()).toHaveLength(1);
    controller.renderInitOverview(a);
    expect(document.querySelector('[data-offline-report]')?.textContent).toContain('实际 +36');
    const committed = app.game.state.offline!.lastReceipt!;
    const detail = renderOfflineReport(createUIContext(controller.game), { ...committed, clipped: true, elapsedMs: 90_000, effectiveMs: 60_000,
      rows: [
        { resourceId: 'base:resource:credit', wallet: 'InitRun', planned: 20, actual: 3 },
        { resourceId: 'base:resource:pyroxene', wallet: 'Global', planned: 10, actual: 0 },
      ] }, { kind: 'none', reason: 'changed-content' });
    expect(detail).toContain('超过离线计时上限');
    expect(detail).toContain('（本轮）：计划 +20，实际 +3');
    expect(detail).toContain('（全局）：计划 +10，实际 +0');
    expect(detail).toContain('此段离线时间暂未结算');
    await controller.enterInit('base:init:millennium');
    expect(toast()).toHaveLength(0);
    expect(document.querySelector('[data-offline-report]')).toBeNull();
    expect(app.game.state.initSnapshots?.[a]?.offline?.lastReceipt?.rows[0]?.actual).toBe(36);
  } finally { controller.destroy(); app.game.dispose(); await store.close(); }
}, 60_000);
