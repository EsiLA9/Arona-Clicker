// @vitest-environment happy-dom
import * as publicGame from '../../src/arona-clicker';
import * as publicApp from '../../src/app';
import { createAppRuntime, createAppRuntimeWithLibrary, DEFAULT_INIT_ID, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import type { PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';
import { IDBFactory } from 'fake-indexeddb';
import { UIController } from '../../src/ui/controller/controller';
import { createAreaMapSession } from '../../src/ui/workspace/area-map-session';
import { createWorkspaceNavigation } from '../../src/ui/workspace/workspace-router';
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
  expect(ctrl.commands.enterInit(DEFAULT_INIT_ID)).toBe(true);
  expect(ctrl.game.state.activeInit).toBe(DEFAULT_INIT_ID);
  expect(ctrl.game.hasRuntimeDefinition('inits', DEFAULT_INIT_ID)).toBe(true);
  expect(ctrl.game.hasRuntimeDefinition('maps', 'not-a-map')).toBe(false);
  const sources = ctrl.host.packs.getRunningPackSources?.();
  expect(sources).toHaveLength(2);
  expect(sources).toBe(ctrl.host.packs.getRunningPackSources?.());
  expect(Object.isFrozen(sources?.[0]?.stories)).toBe(true);
  expect(ctrl.game).not.toBe(game);
  for (const exported of [publicGame, publicApp]) {
    expect(exported).not.toHaveProperty('AronaClickerRuntime');
    expect(exported).not.toHaveProperty('createAppRuntime');
    expect(exported).not.toHaveProperty('createGameCommands');
    expect(exported).not.toHaveProperty('StoryService');
  }
  expect(ctrl.game).not.toHaveProperty('mutations');
  expect(ctrl.game).not.toHaveProperty('openDevelopmentCommands');
  expect(ctrl.game).not.toHaveProperty('eventBus.emit');
  expect(ctrl.game.mapRun).not.toHaveProperty('prepareFieldTripStart');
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
  expect(ctrl.commands.enterInit(DEFAULT_INIT_ID)).toBe(true);
  const credit = 'base:resource:credit';
  const initial = game.state.resources[credit] ?? 0;
  const issued = vi.spyOn(game, 'openDevelopmentCommands');
  mountGameplayBQuickTestConsole(() => game.openDevelopmentCommands());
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
  const base = library.listPacks().find(row => row.manifest.modName === 'base')!;
  const editing = library.createEditingPack(base.id, undefined, 'edit-owner-w2').pack;
  const plan=library.configuration();
  expect(await game.applyWorkspaceConfiguration({...plan,enabledIds:plan.enabledIds.map(id=>id===base.id?editing.id:id)},true)).toMatchObject({ok:true});
  const root = document.createElement('main');
  const ctrl = new UIController(game, root, undefined, configuration);
  cleanup.push(() => game.dispose(), () => ctrl.destroy());
  expect(ctrl.commands.enterInit(DEFAULT_INIT_ID)).toBe(true);
  const oldMapGeneration = ctrl.game.getWorldGeneration();
  const previousArea = ctrl.game.state.currentAreaId!;
  const oldUserEdit = ctrl.commands.beginUserThemeEdit();
  if (!('id' in oldUserEdit)) throw new Error(oldUserEdit.message);
  const target = { kind: 'color-group', packRecordId: editing.id, contentId: editing.datapack.colorGroups![0].id } as const;
  const oldThemeEditor = ctrl.commands.themeContentEditor!;
  const oldThemeEdit = oldThemeEditor.beginEdit(target);
  expect(oldThemeEdit.ok).toBe(true);
  if (!oldThemeEdit.ok) throw new Error(oldThemeEdit.message);
  const originalVersion = oldThemeEdit.value.source.version;
  const unboundNested = oldThemeEditor.preview;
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
    expect(() => unboundNested(oldThemeEdit.value.sessionId)).toThrow();
    expect(oldRead.resources[credit]).toBe(before);
  } finally { gate.resolve(); }
  expect(await next).toMatchObject({ ok: true });
  expect(() => grant(credit, 7)).toThrow();
  expect(() => unboundNested(oldThemeEdit.value.sessionId)).toThrow();
  expect(oldRead.resources[credit]).toBe(before);
  expect(ctrl.game.state.activeInit).toBe('');
  expect(ctrl.commands.enterInit(DEFAULT_INIT_ID)).toBe(true);
  expect(ctrl.game.state.currentAreaId).toBe(previousArea);
  expect(ctrl.game.getWorldGeneration()).not.toBe(oldMapGeneration);
  ctrl.started = true;
  ctrl.panelState.service = 'game';
  const staleMap = createAreaMapSession('old-map-session', DEFAULT_INIT_ID, previousArea, {
    id: 'old-map', name: 'Old route', existenceKnown: true, nameKnown: true, utilityKnown: true,
    conditionKnown: true, nodes: [], edges: [], revision: 'same-authored-layout',
  }, oldMapGeneration);
  ctrl.panelState.workspaceNavigation = createWorkspaceNavigation({ kind: 'area-map', sessionId: staleMap.sessionId });
  ctrl.panelState.areaMapSession = staleMap;
  const closeCurrent = vi.spyOn(game, 'closeAreaMapSession');
  ctrl.areaMaps.beforeRender();
  expect(ctrl.panelState.areaMapSession).toBeUndefined();
  expect(closeCurrent).not.toHaveBeenCalled();
  const newUserEdit = ctrl.commands.beginUserThemeEdit();
  if (!('id' in newUserEdit)) throw new Error(newUserEdit.message);
  expect(newUserEdit.id).not.toBe(oldUserEdit.id);
  expect(ctrl.commands.discardUserThemeEdit(oldUserEdit.id)).toBe(false);
  expect(ctrl.commands.discardUserThemeEdit(newUserEdit.id)).toBe(true);
  const newThemeEditor = ctrl.commands.themeContentEditor!;
  const newThemeEdit = newThemeEditor.beginEdit(target);
  expect(newThemeEdit.ok).toBe(true);
  if (!newThemeEdit.ok) throw new Error(newThemeEdit.message);
  expect(newThemeEdit.value.sessionId).not.toBe(oldThemeEdit.value.sessionId);
  expect(() => oldThemeEditor.save(oldThemeEdit.value.sessionId)).toThrow();
  expect(await newThemeEditor.save(oldThemeEdit.value.sessionId)).toMatchObject({ ok: false });
  expect(newThemeEdit.value.source.version).toBe(originalVersion);
  // Changing the returned edit target cannot change the owner's receipt.
  Reflect.set(newThemeEdit.value.target, 'packRecordId', 'no-such-record');
  expect(newThemeEdit.value.target.packRecordId).toBe('no-such-record');
  expect(newThemeEditor.preview(newThemeEdit.value.sessionId)).toMatchObject({ ok: true });
  newThemeEditor.cancel(newThemeEdit.value.sessionId);
  const newDevelopment = game.openDevelopmentCommands();
  const starting = ctrl.game.state.resources[credit] ?? 0;
  expect(newDevelopment.grantResource(credit, 2)).toBe(starting + 2);
  expect(ctrl.game.state.resources[credit]).toBe(starting + 2);
});

it('keeps the normal facility upgrade receipt and observation on the application surface after retiring the old Operation game',()=>{
  const runtime=createAppRuntime();loadDefaultDatapack(runtime);
  const ctrl=createUi(runtime);expect(ctrl.commands.enterInit(DEFAULT_INIT_ID)).toBe(true);
  const spotId='base:spot:credit_printer';
  const result=ctrl.commands.upgradeSpot(spotId);
  expect(['committed','rejected']).toContain(result.status);
  const seen=runtime.getOperationObservations({limit:1})[0];
  expect(seen?.operation).toMatchObject({kind:'spot-upgrade',spotId});
  expect(seen?.result.success).toBe(result.status==='committed' && result.result.success);
});
