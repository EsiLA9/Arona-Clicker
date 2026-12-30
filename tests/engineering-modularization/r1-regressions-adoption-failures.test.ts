import { entityFilePath } from '../../src/data-services/datapack/entity-file-layout';
// @vitest-environment happy-dom
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { storedPackContentDigest, type PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';
import { type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { UIController } from '../../src/ui/controller/controller';

it('reports candidate resume failure without reloading the old runtime', async () => {
  const { game, library } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  expect(game.inits.enterInit('base:init:schale_office')).toBe(true);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'rollback-stage').pack;
  const configuration = { enabledIds: [edit.id], order: library.configuration().order };
  const configured = game.applyPackConfiguration(configuration);
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const copy = await game.openPackWorkingCopy(edit.id);
  const spot = workingDefinitionFiles(copy, ['spots']).flatMap(file=>file.rows)[0];
  changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [{ kind: 'field', path: entityFilePath('spots',spot.id), table: 'spots',
    id: spot.id, field: 'name', raw: 'candidate', asText: true }]);
  const oldRegistry = game.registry;
  const oldState = game.state;
  const load = vi.spyOn(GameInstance.prototype, 'load').mockImplementation(function(this: GameInstance) {
    expect(this.registry).not.toBe(oldRegistry);
    throw new Error('load failure injected');
  });
  try {
    const result = await game.applyWorkspaceConfiguration(configuration);
    expect(result).toMatchObject({ ok: false, phase: 'resume-current-test', resumeIncompatible: true });
    expect(result.message).toContain('load failure injected');
    expect(load).toHaveBeenCalledTimes(1);
    expect(game.registry).toBe(oldRegistry);
    expect(game.state).toBe(oldState);
    expect(game.getAppliedWorkingRevision(edit.id)).toBeUndefined();
  } finally { load.mockRestore(); game.dispose(); }
}, 20_000);

it('pins both enabled packs before saving and boots the last whole combination after a failed application', async () => {
  let snapshot: PackManagerSnapshot | null = null;
  const working = new Map<string, PackWorkingCopy>();
  const saveWorkingCopy = vi.fn(async (copy: PackWorkingCopy) => { working.set(copy.recordId, structuredClone(copy)); });
  const save = vi.fn(async (next: PackManagerSnapshot) => { snapshot = structuredClone(next); });
  const store = { load: async () => snapshot && structuredClone(snapshot), save, clear: async () => {},
    loadWorkingCopies: async () => structuredClone([...working.values()]), saveWorkingCopy };
  const { game, library } = createAppRuntimeWithLibrary();
  const restarted = createAppRuntimeWithLibrary();
  try {
    await library.restore(store);
    await game.workingCopies.restore(store);
    loadDefaultDatapack(game);
    expect(game.inits.enterInit('base:init:schale_office')).toBe(true);
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const gameplay = library.listPacks().find(pack => pack.manifest.modName === 'gameplay-b')!;
    const originalDigests = [storedPackContentDigest(base), storedPackContentDigest(gameplay)];
    const baseEdit = library.createEditingPack(base.id, undefined, 'dev').pack;
    const gameplayEdit = library.createEditingPack(gameplay.id, undefined, 'dev').pack;
    const enabledIds = [baseEdit.id, gameplayEdit.id];
    const configuration = { enabledIds, order: library.configuration().order };
    const initial=game.applyPackConfiguration(configuration);
    expect(initial.ok,initial.message).toBe(true);
    await initial.persistence;
    const baseCopy = await game.openPackWorkingCopy(baseEdit.id);
    const gameplayCopy = await game.openPackWorkingCopy(gameplayEdit.id);
    const spot = workingDefinitionFiles(baseCopy, ['spots']).flatMap(file=>file.rows)[0];
    const gameplaySpot = workingDefinitionFiles(gameplayCopy, ['spots']).flatMap(file=>file.rows)[0];
    const changeSpot = (recordId: string, spotId: string, name: string) => changeWorkingDefinitions(game.workingCopies, recordId,
      game.workingCopies.get(recordId)!.revision, [{ kind: 'field', table: 'spots', path: entityFilePath('spots',spotId),
        id: spotId, field: 'name', raw: JSON.stringify(name) }]);
    const frozen = changeSpot(baseEdit.id, spot.id, '本次固定的版本');
    const gameplayRevision = changeSpot(gameplayEdit.id, gameplaySpot.id, '本次组合的依赖包');
    let release!: () => void;
    saveWorkingCopy.mockImplementationOnce(copy => new Promise(resolve => {
      release = () => { working.set(copy.recordId, structuredClone(copy)); resolve(); };
    }));
    const releaseAuthoring = game.acquireWorkspaceAuthoring();
    const applying = game.applyWorkspaceConfiguration(configuration);
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    const next = changeSpot(baseEdit.id, spot.id, '只留在工作文件的新版本');
    const nextGameplay = changeSpot(gameplayEdit.id, gameplaySpot.id, '依赖包的下次应用版本');
    const savedNext = game.workingCopies.flush(next);
    const savedNextGameplay = game.workingCopies.flush(nextGameplay);
    enabledIds.splice(1, 1);
    release();
    const result = await applying;
    expect(result.ok, result.message).toBe(true);
    await Promise.all([savedNext, savedNextGameplay]);
    releaseAuthoring();
    const applied = library.getLastApplied()!;
    expect(applied.packs.map(pack => pack.id)).toEqual([baseEdit.id, gameplayEdit.id]);
    expect(applied.packs[1].manifest.dependencies).toEqual(['base']);
    expect(applied.packs.every(pack => pack.contentDigest === storedPackContentDigest(pack))).toBe(true);
    expect(applied.workingRevisions).toEqual({ [baseEdit.id]: frozen.revision, [gameplayEdit.id]: gameplayRevision.revision });
    expect(game.registry.spots.get(spot.id)?.name).toBe('本次固定的版本');
    expect(game.registry.spots.get(gameplaySpot.id)?.name).toBe('本次组合的依赖包');
    expect(game.workingCopies.savedRevision(baseEdit.id)).toBe(next.revision);

    const publishedRevision = game.getRunningPackRevision();
    const publishedSources = game.getRunningPackSources();
    let rejectPublication!: (error: Error) => void;
    save.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectPublication = reject; }));
    const failedPublication = game.applyWorkspaceConfiguration({ enabledIds: [base.id], order: library.configuration().order });
    await vi.waitFor(() => expect(rejectPublication).toBeTypeOf('function'));
    expect(game.isPackInteractionBlocked()).toBe(true);
    expect(game.getRunningPackRevision()).toBe(publishedRevision);
    expect(game.getRunningPackSources()).toBe(publishedSources);
    expect(game.getRunningPackId('base')).toBe(baseEdit.id);
    expect(game.getRunningPackId('gameplay-b')).toBe(gameplayEdit.id);
    rejectPublication(new Error('应用记录写入失败'));
    expect(await failedPublication).toMatchObject({ ok: false,
      phase: 'record-applied-version', message: '应用记录写入失败' });
    expect(game.isPackInteractionBlocked()).toBe(false);
    expect(game.getRunningPackRevision()).toBe(publishedRevision);
    expect(library.getLastApplied()).toBe(applied);
    expect(game.registry.spots.get(spot.id)?.name).toBe('本次固定的版本');
    expect(game.registry.spots.get(gameplaySpot.id)?.name).toBe('本次组合的依赖包');
    expect(game.getRunningPackId('gameplay-b')).toBe(gameplayEdit.id);
    expect([storedPackContentDigest(base), storedPackContentDigest(gameplay)]).toEqual(originalDigests);

    await restarted.library.restore(store);
    await restarted.game.workingCopies.restore(store);
    loadDefaultDatapack(restarted.game);
    expect(restarted.game.registry.spots.get(spot.id)?.name).toBe('本次固定的版本');
    expect(restarted.game.registry.spots.get(gameplaySpot.id)?.name).toBe('本次组合的依赖包');
    expect(restarted.game.getRunningPackId('gameplay-b')).toBe(gameplayEdit.id);
    expect(restarted.game.workingCopies.get(baseEdit.id)?.changes).toEqual(next.changes);
    expect(restarted.game.workingCopies.get(gameplayEdit.id)?.changes).toEqual(nextGameplay.changes);
  } finally {
    restarted.game.dispose();
    game.dispose();
  }
}, 20_000);


it('leaves an unselected working draft available without opening a save or adoption transaction on return', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('div'));
  const controller = new UIController(game, root, undefined, configuration);
  const store = { load: async () => null, save: vi.fn(async () => {}), clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: vi.fn(async (_copy: PackWorkingCopy) => {}) };
  try {
    await library.restore(store);
    await game.workingCopies.restore(store);
    loadDefaultDatapack(game);
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const edit = library.createEditingPack(base.id, undefined, 'dev').pack;
    await expect(game.openPackWorkingCopy(edit.id)).rejects.toThrow(/未正式采用/);
    // An existing stored draft may predate this adoption. Keep it in the storage fixture,
    // without granting the current editor access to the unadopted pack.
    const opened = await game.workingCopies.create(edit,await library.workCopyAuthorMaterial(edit.id));
    const spotPath = workingDefinitionFiles(opened,['spots'])[0].path;
    controller.editor.openWorldBrowser(true);
    store.saveWorkingCopy.mockClear();
    store.saveWorkingCopy.mockRejectedValue(new Error('存储暂不可用'));
    const latest = game.workingCopies.edit(edit.id, spotPath, '{');
    const adopt = vi.spyOn(game, 'applyWorkspaceConfiguration');
    controller.closeEditorWorkspace();
    expect(controller.editor.workbench.isOpen).toBe(true);
    document.querySelector<HTMLButtonElement>('[data-modal-action="return-current-workspace"]')!.click();
    expect(controller.editor.workbench.isOpen).toBe(false);
    expect(adopt).not.toHaveBeenCalled();
    expect(store.saveWorkingCopy).not.toHaveBeenCalled();
    expect(game.getRunningPackId('base')).toBe(base.id);
    expect(game.workingCopies.savedRevision(edit.id)).toBe(0);
    controller.editor.openWorldBrowser(true);
    expect(game.workingCopies.get(edit.id)).toBe(latest);
    store.saveWorkingCopy.mockResolvedValue(undefined);
    await game.workingCopies.flush(latest);
    expect(game.workingCopies.savedRevision(edit.id)).toBe(latest.revision);
  } finally { controller.destroy(); game.dispose(); root.remove(); }
}, 20_000);
