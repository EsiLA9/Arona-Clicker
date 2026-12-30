// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { emptyStoryAuthoring } from '../../src/data-services/authoring/story-authoring';
import { UIController } from '../../src/ui/controller/controller';
import { captureRuntimeForm, runtimeEditorRecoveryItems, syncRuntimeEditorPanel } from '../../src/ui/runtime-editor/actions';
import { createRuntimeDatapackEditorState, snapshotRuntimeEditor } from '../../src/ui/runtime-editor/state';
const RUNTIME_EDITOR_DRAFT_STORAGE_KEY='acprogram_runtime_editor_draft';
const STORY_EDITOR_STORAGE_KEY='acprogram_story_editor_drafts';

it('preserves old drafts, package records and Registry when a working copy takes ownership', async () => {
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const editing = library.createEditingPack(base.id, undefined, 'guard').pack;
  const other = library.createEditingPack(base.id, 'editing:guard-other', 'guard-other').pack;
  expect(other.id).not.toBe(editing.id);
  const draft = library.configuration();
  const plan = { ...draft, enabledIds: draft.enabledIds.map(id => id === base.id ? editing.id : id) };
  expect(game.openEditingPack(editing.id)).toMatchObject({ ok: false });
  expect(await game.applyWorkspaceConfiguration(plan,true)).toMatchObject({ok:true});
  expect(game.openEditingPack(editing.id)).toMatchObject({ ok: true });
  const root = document.body.appendChild(document.createElement('div'));
  const runtimeDraft = createRuntimeDatapackEditorState(null, 'guard-runtime', editing.id);
  const story = editing.datapack.stories[0];
  const savedStoryRow = { draftId: 'guard-story', sourceId: story.id, targetPackId: editing.id, document: story, savedAt: 12 };
  const savedStoryEnvelope = { version: 1, currentId: savedStoryRow.draftId, drafts: [savedStoryRow] };
  const originalRuntimeDraft=JSON.stringify({schemaVersion:1,sourceId:runtimeDraft.draftSourceId,savedAt:12,payload:snapshotRuntimeEditor(runtimeDraft)});
  const originals=new Map([[STORY_EDITOR_STORAGE_KEY,JSON.stringify(savedStoryEnvelope)],[RUNTIME_EDITOR_DRAFT_STORAGE_KEY,originalRuntimeDraft]]);
  for(const [key,value] of originals)localStorage.setItem(key,value);
  const spies=[vi.spyOn(Storage.prototype,'getItem'),vi.spyOn(Storage.prototype,'setItem'),vi.spyOn(Storage.prototype,'removeItem')];
  const controller=new UIController(game,root,undefined,configuration);
  try {
    expect(controller.panelState.runtimeDatapackEditor).toBeUndefined();
    expect(runtimeEditorRecoveryItems(controller.runtimeEditor)).toEqual([]);
    const activeBefore = controller.editor.browseInstances.activeId;
    const sourceKey = 'runtime-draft:' + runtimeDraft.draftSourceId;
    const oldSpot = editing.datapack.spots[0].id;
    expect(controller.editor.dispatchEditorResource({ origin: 'instance-link', sourceKey,
      resource: { providerKey: 'runtime-draft', kind: 'spot', id: oldSpot, resourceKey: sourceKey + ':' + oldSpot, ownerModName: 'base' },
    })).toBe(false);
    expect(controller.editor.browseInstances.activeId).toBe(activeBefore);
    expect(controller.editor.storyEditor.recoveryItems()).toEqual([]);
    expect(controller.editor.storyEditor.state.drafts).toHaveLength(0);
    controller.panelState.runtimeDatapackEditor = runtimeDraft;
    const panel=document.createElement('div');panel.dataset.runtimeEditorPanelHost='';
    panel.innerHTML='<input data-runtime-editor-mod-field="displayName" value="tentative in-memory runtime edit">';
    root.append(panel);
    captureRuntimeForm(controller.runtimeEditor);
    expect(runtimeDraft.displayName).toBe('tentative in-memory runtime edit');
    panel.remove();
    const copy = await game.openPackWorkingCopy(editing.id);
    controller.runtimeEditor.runtimeEditorPanelOpen = true;
    syncRuntimeEditorPanel(controller.runtimeEditor);
    expect(document.querySelector('[data-runtime-editor-create], [data-runtime-editor-apply]')).toBeNull();
    const openFiles = document.querySelector<HTMLButtonElement>('[data-runtime-editor-open-working-files]');
    expect(openFiles).not.toBeNull();
    openFiles!.click();
    expect(document.querySelector('[data-working-file]')).not.toBeNull();
    controller.modal.close();

    expect(controller.editor.storyEditor.state.drafts).toHaveLength(0);

    const patch = { ...emptyStoryAuthoring(), stories: [{ ...story, name: 'legacy content' }] };
    const blocked = { ok: false, message: expect.stringContaining('统一工作副本') };
    expect(controller.commands.saveStoryAuthoringToPack?.(editing.id, patch)).toMatchObject(blocked);
    expect(game.saveStoryDirectoryToPack(editing.id, [])).toMatchObject(blocked);
    expect(controller.commands.applyStoryAuthoring(patch, editing.id)).toMatchObject(blocked);
    expect(controller.commands.saveStoryDefinition(patch.stories[0], editing.id)).toMatchObject(blocked);
    expect(controller.commands.applyRuntimeWorldDraft?.({ targetPackRecordId: other.id,
      modName: editing.manifest.modName, inits: [], areas: [] })).toMatchObject(blocked);
    expect(game.runtimeDefinitionEditor.deleteSpot('ignored', 'retain')).toMatchObject(blocked);
    expect(game.applyRuntimeMod({ ...game.getRuntimeMod()!, targetPackRecordId: other.id })).toMatchObject(blocked);
    expect(game.workingCopies.get(editing.id)).toBe(copy);
    expect(library.getPack(editing.id)?.datapack.stories[0].name).toBe(story.name);
    expect(game.registry.stories.get(story.id)?.name).toBe(story.name);
    expect(await game.applyWorkspaceConfiguration(plan)).toMatchObject({ ok: true });
    expect(game.getAppliedWorkingRevision(editing.id)).toBe(copy.revision);
  } finally {
    try {
      controller.destroy();
      expect(spies.flatMap(spy=>spy.mock.calls.filter(([key])=>originals.has(key)))).toEqual([]);
    } finally {
      for(const spy of spies)spy.mockRestore();
      game.dispose();root.remove();
    }
    for(const [key,value] of originals)expect(localStorage.getItem(key)).toBe(value);
  }
});

it('establishes Directory working files before exposing the package authoring commands', async () => {
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const editing = library.createEditingPack(base.id, undefined, 'directory-no-direct-write').pack;
  const root = document.body.appendChild(document.createElement('div'));
  const controller = new UIController(game, root, undefined, configuration);
  const initId = 'base:init:schale_office';
  try {
    const plan = game.getPackConfiguration();
    expect(await game.applyWorkspaceConfiguration({ ...plan, enabledIds: plan.enabledIds.map(id => id === base.id ? editing.id : id) }, true))
      .toMatchObject({ ok: true });
    expect(game.getRunningPackId('base')).toBe(editing.id);
    controller.editor.openWorldBrowser(true);
    expect(controller.editor.openStoryDirectoryResource({ sourceKey: `pack:${editing.id}`, initId,
      logicalDirectoryKey: '', ownerModName: 'base' })).toBe(true);
    const setup = root.querySelector<HTMLButtonElement>('[data-directory-setup-pack]');
    expect(setup?.dataset.directorySetupPack).toBe(editing.id);
    expect(root.querySelector('[data-directory-action="edit-design"], [data-directory-action="save"]')).toBeNull();
    expect(game.workingCopies.owns(editing.id)).toBe(false);
    setup!.click();
    document.querySelector<HTMLButtonElement>('[data-modal-action="generated"]')!.click();
    await vi.waitFor(() => {
      controller.flushUIUpdates();
      expect(game.workingCopies.get(editing.id)?.revision).toBe(0);
      expect(root.querySelector('[data-directory-setup-pack]')).toBeNull();
    });
    expect(library.getPack(editing.id)?.datapack.storyDirectories).toEqual(editing.datapack.storyDirectories);
  } finally {
    controller.destroy();
    game.dispose();
    root.remove();
  }
});
