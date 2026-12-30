// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { emptyStoryAuthoring } from '../../src/data-services/authoring/story-authoring';
import { UIController } from '../../src/ui/controller/controller';
import { scheduleRuntimeEditorDraft, syncRuntimeEditorPanel } from '../../src/ui/runtime-editor/actions';
import { RUNTIME_EDITOR_DRAFT_STORAGE_KEY } from '../../src/ui/runtime-editor/persistence';
import { createRuntimeDatapackEditorState } from '../../src/ui/runtime-editor/state';
import { STORY_EDITOR_STORAGE_KEY } from '../../src/ui/story-editor/persistence';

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
  const controller = new UIController(game, root, undefined, configuration);
  const runtimeDraft = createRuntimeDatapackEditorState(null, 'guard-runtime', editing.id);
  const story = editing.datapack.stories[0];
  const savedStoryRow = { draftId: 'guard-story', sourceId: story.id, targetPackId: editing.id, document: story, savedAt: 12 };
  const savedStoryEnvelope = { version: 1, currentId: savedStoryRow.draftId, drafts: [savedStoryRow] };
  try {
    localStorage.setItem(STORY_EDITOR_STORAGE_KEY, JSON.stringify(savedStoryEnvelope));
    controller.editor.storyEditor.recoveryItems();
    const storyDraft = controller.editor.storyEditor.state.drafts[0];
    expect(storyDraft).toBeDefined();
    controller.panelState.runtimeDatapackEditor = runtimeDraft;
    expect(controller.runtimeEditor.runtimeEditorPersistence.flush(runtimeDraft).ok).toBe(true);
    const originalRuntimeDraft = localStorage.getItem(RUNTIME_EDITOR_DRAFT_STORAGE_KEY);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    runtimeDraft.displayName = 'tentative legacy runtime edit';
    scheduleRuntimeEditorDraft(controller.runtimeEditor);
    const copy = await game.openPackWorkingCopy(editing.id);
    vi.advanceTimersByTime(200);
    vi.useRealTimers();
    expect(localStorage.getItem(RUNTIME_EDITOR_DRAFT_STORAGE_KEY)).toBe(originalRuntimeDraft);
    controller.runtimeEditor.runtimeEditorPanelOpen = true;
    syncRuntimeEditorPanel(controller.runtimeEditor);
    expect(document.querySelector('[data-runtime-editor-create], [data-runtime-editor-apply]')).toBeNull();
    const openFiles = document.querySelector<HTMLButtonElement>('[data-runtime-editor-open-working-files]');
    expect(openFiles).not.toBeNull();
    openFiles!.click();
    expect(document.querySelector('[data-working-file]')).not.toBeNull();
    controller.modal.close();

    storyDraft.document = { ...storyDraft.document, name: 'tentative legacy Story edit' };
    storyDraft.dirty = true;
    expect(controller.editor.storyEditor.save(true, false)).toBe(false);
    const envelope = JSON.parse(localStorage.getItem(STORY_EDITOR_STORAGE_KEY)!);
    expect(envelope.drafts).toEqual([savedStoryRow]);
    expect(envelope.recoveryDrafts).toBeUndefined();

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
    vi.useRealTimers();
    controller.destroy();
    game.dispose();
    root.remove();
    localStorage.clear();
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
