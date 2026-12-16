// @vitest-environment happy-dom
import { createAppRuntime, createAppRuntimeWithLibrary, DEFAULT_INIT_ID, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import type { PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';
import { IDBFactory } from 'fake-indexeddb';
import { UIController } from '../../src/ui/controller/controller';
import { mountGameplayBQuickTestConsole } from '../../src/ui/development/gameplay-b-quick-test-console';
import { afterEach, expect, it, vi } from 'vitest';

const cleanup: Array<() => void> = [];
afterEach(() => {
  while (cleanup.length) cleanup.pop()!();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function createUi(game: ReturnType<typeof createAppRuntime>) {
  cleanup.push(() => game.dispose());
  const root = document.createElement('main');
  document.body.append(root);
  const ctrl = new UIController(game, root);
  cleanup.push(() => ctrl.destroy());
  return ctrl;
}

it('gives the actual controller neither game service methods nor aliases of nested game data', () => {
  const game = createAppRuntime();
  loadDefaultDatapack(game);
  const ctrl = createUi(game);
  expect(ctrl.commands.resumeInit(DEFAULT_INIT_ID)).toBe(true);
  expect(ctrl.game.state.activeInit).toBe(DEFAULT_INIT_ID);
  expect(ctrl.game.hasRuntimeDefinition('inits', DEFAULT_INIT_ID)).toBe(true);
  expect(ctrl.game.hasRuntimeDefinition('maps', 'not-a-map')).toBe(false);
  const sources = ctrl.host.packs.getRunningPackSources?.();
  expect(sources).toHaveLength(2);
  expect(sources).toBe(ctrl.host.packs.getRunningPackSources?.());
  expect(Object.isFrozen(sources?.[0]?.stories)).toBe(true);
  expect(ctrl.game).not.toBe(game);
  expect(ctrl.game).not.toHaveProperty('mutations');
  expect(ctrl.game).not.toHaveProperty('openDevelopmentCommands');
  expect(ctrl.game).not.toHaveProperty('eventBus.emit');
  expect(ctrl.game.operationEntry).not.toHaveProperty('start');
  expect(ctrl.game.colorSystem).not.toHaveProperty('pushEphemeralTheme');
  expect(ctrl.game.story).not.toHaveProperty('startActiveStory');
  expect(ctrl.game.userThemeService).not.toHaveProperty('apply');
  expect(ctrl.host.events).not.toHaveProperty('emit');
  expect(ctrl.host.author?.workingCopies).not.toHaveProperty('restore');
  const resources = ctrl.game.state.resources;
  const stored = game.state.resources['base:resource:credit'];
  resources['base:resource:credit'] = 835;
  expect(game.state.resources['base:resource:credit']).toBe(stored);
  const resourceView = ctrl.game.getView().resources;
  resourceView['base:resource:credit'] = 836;
  expect(game.state.resources['base:resource:credit']).toBe(stored);
  const table = ctrl.game.registry.inits;
  expect(table).not.toHaveProperty('set');
  const heard = table.get(DEFAULT_INIT_ID)!;
  const original = game.registry.inits.get(DEFAULT_INIT_ID)!.name;
  heard.name = 'UI 修改的副本';
  for (const [id, record] of table.entries()) if (id === DEFAULT_INIT_ID) record.name = '迭代时取到的副本';
  table.forEach((record, id) => { if (id === DEFAULT_INIT_ID) record.name = 'forEach 取到的副本'; });
  expect(game.registry.inits.get(DEFAULT_INIT_ID)!.name).toBe(original);
  expect(ctrl.game.registry.inits.get(DEFAULT_INIT_ID)!.name).toBe(original);
  expect(Reflect.set(ctrl.game.state, 'activeInit', '无权更改')).toBe(false);
});

it('executes the real playground control through its own issued commands and refuses the formal persistent host', () => {
  const game = createAppRuntime();
  loadDefaultDatapack(game);
  const ctrl = createUi(game);
  expect(ctrl.commands.resumeInit(DEFAULT_INIT_ID)).toBe(true);
  const credit = 'base:resource:credit';
  const initial = game.state.resources[credit] ?? 0;
  const issued = vi.spyOn(game, 'openDevelopmentCommands');
  mountGameplayBQuickTestConsole(() => game.openDevelopmentCommands(), ctrl.game.mapRun);
  const input = document.querySelector<HTMLTextAreaElement>('#gameplay-b-test-console-command')!;
  input.value = 'getValue base:resource:credit 17';
  document.querySelector<HTMLButtonElement>('[data-test-console-run]')!.click();
  expect(document.querySelector('[data-test-console-result]')!.textContent).toContain('本次投送');
  expect(issued).toHaveBeenCalled();
  expect(game.state.resources[credit]).toBe(initial + 17);
  expect(ctrl.game.state.resources[credit]).toBe(initial + 17);
  const formal = createAppRuntime();
  cleanup.push(() => formal.dispose());
  formal.attachAdoptionStorage(IndexedDbPackSnapshotStore.openGameLibrary('formal-w2-only', new IDBFactory() as unknown as globalThis.IDBFactory));
  expect(() => formal.openDevelopmentCommands()).toThrow('正式存档会话');
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}

it('keeps old development and nested formal commands tied to their issuing owner across a completed handover', async () => {
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  const gate = deferred(), entered = deferred();
  let saved: PackManagerSnapshot | null = null;
  let hold = false;
  await library.restore({
    load: async () => saved, clear: async () => { saved = null; },
    save: async next => {
      if (hold && next.lastApplied) { entered.resolve(); await gate.promise; }
      saved = structuredClone(next);
    },
  });
  loadDefaultDatapack(game);
  await library.persist();
  const root = document.createElement('main');
  const ctrl = new UIController(game, root, undefined, configuration);
  cleanup.push(() => game.dispose(), () => ctrl.destroy());
  expect(ctrl.commands.resumeInit(DEFAULT_INIT_ID)).toBe(true);
  const training = ctrl.commands.variantTraining;
  const unboundNested = training.preview;
  const dev = game.openDevelopmentCommands();
  const grant = dev.grantResource;
  const credit = 'base:resource:credit';
  const before = grant(credit, 3);
  const oldRead = ctrl.game.state;
  hold = true;
  const next = game.applyWorkspaceConfiguration(library.configuration(), true);
  try {
    await entered.promise;
    expect(() => grant(credit, 7)).toThrow();
    expect(() => unboundNested('normal')).toThrow();
    expect(oldRead.resources[credit]).toBe(before);
  } finally { gate.resolve(); }
  expect(await next).toMatchObject({ ok: true });
  expect(() => grant(credit, 7)).toThrow();
  expect(() => unboundNested('normal')).toThrow();
  expect(oldRead.resources[credit]).toBe(before);
  expect(ctrl.game.state.activeInit).toBe('');
  expect(ctrl.commands.resumeInit(DEFAULT_INIT_ID)).toBe(true);
  const newDevelopment = game.openDevelopmentCommands();
  const starting = ctrl.game.state.resources[credit] ?? 0;
  expect(newDevelopment.grantResource(credit, 2)).toBe(starting + 2);
  expect(ctrl.game.state.resources[credit]).toBe(starting + 2);
});
