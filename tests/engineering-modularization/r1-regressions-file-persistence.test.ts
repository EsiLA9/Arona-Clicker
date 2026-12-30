import { entityFilePath } from '../../src/data-services/datapack/entity-file-layout';
// @vitest-environment happy-dom
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { projectStoryDefinition } from '../../src/data-services/authoring/story-definition-projection';
import { storedPackContentDigest, type PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';
import { PackWorkingCopies, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { UIController } from '../../src/ui/controller/controller';
import { openPackWorkingDefinitions } from '../../src/ui/workspace/pack-working-definitions';
import './r1-regressions-fixture';

it('auto-saves real World and Story fields, explicitly adopts and returns and boots the exact applied version', async () => {
  let snapshot: PackManagerSnapshot | null = null;
  let failNextSnapshot = false;
  let failWorkingSave = false;
  const working = new Map<string, PackWorkingCopy>();
  const store = {
    load: async () => snapshot && structuredClone(snapshot),
    save: async (next: PackManagerSnapshot) => {
      if (failNextSnapshot) { failNextSnapshot = false; throw new Error('本机应用记录写入失败'); }
      snapshot = structuredClone(next);
    },
    clear: async () => { snapshot = null; },
    loadWorkingCopies: async () => structuredClone([...working.values()]),
    saveWorkingCopy: async (copy: PackWorkingCopy) => {
      if (failWorkingSave) throw new Error('工作文件存储不可用');
      working.set(copy.originalId, structuredClone(copy));
    },
  };
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('div'));
  await library.restore(store);
  await game.workingCopies.restore(store);
  const current = library.configuration();
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'dev').pack;
  const baseFileInput = storedPackContentDigest(base);
  const editingBaseline = storedPackContentDigest(edit);
  const configured = game.applyPackConfiguration({
    enabledIds: current.enabledIds.map(id => id === base.id ? edit.id : id),
    order: library.configuration().order,
  });
  expect(configured.ok).toBe(true);
  await configured.persistence;
  // This fixture deliberately tests the session-only legacy store's failure
  // receipts. Prepare its file source independently of the retired chooser UI.
  const workingSource=await game.openPackWorkingCopy(edit.id);
  expect(workingSource.recordId).toBe(edit.id);
  const ctrl = new UIController(game, root, undefined, configuration);
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull();
    button!.click();
  };
  const adoptAndReturn = async (action = 'apply-datapack') => {
    ctrl.openWorkspaceAdoption(true);
    const selector = '[data-modal-action="' + action + '"]';
    await vi.waitFor(() => expect(document.querySelector<HTMLButtonElement>(selector)?.disabled,
      document.body.textContent?.slice(-2500)).toBe(false));
    click(selector, document);
  };
  const spot = [...game.registry.spots.values()][0];
  const spotPath=entityFilePath('spots',spot.id);
  const story = [...game.registry.stories.values()].find(row => row.nodes.some(node => node.type === 'talklet')
    && row.nodes.some(node => node.type === 'click' && node.interaction.kind === 'button'))!;
  const storyNode = story.nodes.find(node => node.type === 'talklet')!;
  const buttonNode = story.nodes.find(node => node.type === 'click' && node.interaction.kind === 'button')!;
  const name = '文件工作版本验收';
  let restarted: ReturnType<typeof createAppRuntimeWithLibrary> | undefined;
  try {
    ctrl.enterInit('base:init:schale_office');
    expect(game.state.activeInit).toBe('base:init:schale_office');
    game.tick();
    const beforeTesting = game.state.totalFrames;
    expect(ctrl.editor.openWorldResource({ kind: 'spot', id: spot.id }, true)).toBe(true);
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(root.querySelector<HTMLInputElement>('[data-ias-working-field="name"]')?.disabled).toBe(false);});
    const field = root.querySelector<HTMLInputElement>('[data-ias-working-field="name"]')!;
    expect(field).not.toBeNull();
    field.value = name;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(game.workingCopies.savedRevision(edit.id)).toBe(1));
    expect(game.registry.spots.get(spot.id)?.name).toBe(spot.name);
    expect(game.openEditingPack(edit.id).ok).toBe(false);
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`),
      JSON.stringify({ active: ctrl.editor.browseInstances.active?.providerKey, storyTarget: ctrl.editor.storyEditor.state.target,
        source: ctrl.editor.storyEditor.state.sourceSelection, warning: ctrl.editor.storyEditor.state.sourceWarning })).toBe(true);
    ctrl.flushUIUpdates();
    const storyName = root.querySelector<HTMLInputElement>('[data-story-working-field="name"]')!;
    expect(storyName).not.toBeNull();
    expect(storyName.value).toBe(story.name);
    storyName.value = 'Story 工作版本验收';
    storyName.focus();
    storyName.dispatchEvent(new Event('input', { bubbles: true }));
    expect(game.registry.stories.get(story.id)?.name).toBe(story.name);
    failWorkingSave = true;
    await adoptAndReturn();
    await vi.waitFor(() => expect(document.querySelector('[data-modal-action="use-previous"]')).not.toBeNull());
    expect(document.querySelector('[data-workbench-apply-failure]')?.textContent).toContain('文件没能全部保存');
    expect(document.querySelector('[data-workbench-apply-detail]')?.textContent).toContain('工作文件存储不可用');
    expect(ctrl.editor.workbench.isOpen).toBe(true);
    expect(game.workingCopies.savedRevision(edit.id)).toBe(1);
    expect(game.registry.stories.get(story.id)?.name).toBe(story.name);
    failWorkingSave = false;
    const beforeApply = game.getRunningPackRevision();
    const confirmSaved = '[data-modal-action="apply-datapack"]';
    const review = async () => {
      ctrl.openWorkspaceAdoption(true);
      await vi.waitFor(() => expect(document.querySelector<HTMLButtonElement>(confirmSaved)?.disabled).toBe(false));
    };
    await review();
    const selected = ctrl.packConfiguration.read()!;
    expect(ctrl.packConfiguration.swap(selected.revision, game.getPackCatalog().entries, base.id, edit.id)).toBe('swapped');
    click(confirmSaved, document);
    expect(ctrl.editor.workbench.isOpen).toBe(true);
    expect(game.getRunningPackRevision()).toBe(beforeApply);
    expect(document.body.textContent).toContain('数据包选择或编辑内容刚刚变了');
    ctrl.packConfiguration.reset(game.getPackCatalog().entries, library.configuration());
    await review();
    const extra = library.createEditingPack(base.id, undefined, 'disabled-during-adoption').pack;
    expect(library.configuration().enabledIds).not.toContain(extra.id);
    click(confirmSaved, document);
    await vi.waitFor(() => expect(ctrl.editor.workbench.isOpen,document.querySelector('[data-workbench-apply-detail]')?.textContent??document.querySelector('[data-workbench-apply-failure]')?.textContent??'').toBe(false));
    expect(library.configuration().order).toContain(extra.id);
    expect(library.configuration().enabledIds).not.toContain(extra.id);
    expect((await game.readPackWorkStates([edit.id]))[0]).toMatchObject({ savedRevision: 2, runningRevision: 2 });
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(game.getAppliedWorkingRevision(edit.id)).toBe(2);
    expect(game.registry.stories.get(story.id)?.name).toBe(storyName.value);
    expect(game.getRunningPackRevision()).toBe(beforeApply + 1);
    expect(game.state.activeInit).toBe('base:init:schale_office');
    expect(game.state.totalFrames).toBe(beforeTesting);
    const unchanged = game.getRunningPackRevision();

    ctrl.editor.openWorldBrowser(true);
    click('[data-editor-work-type="pack-management"]');
    click(`[data-pack-select="${edit.id}"]`);
    click('[data-pack-working-files]');
    await vi.waitFor(() => expect(document.querySelector('[data-working-text]')).not.toBeNull());
    const text = document.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
    const selectedFile = document.querySelector<HTMLSelectElement>('[data-working-file]')!;
    selectedFile.value = spotPath;
    selectedFile.dispatchEvent(new Event('change',{bubbles:true}));
    const content = JSON.parse(text.value);
    expect(content.spots.find((row: { id: string }) => row.id === spot.id).name).toBe(name);
    ctrl.modal.close();
    ctrl.closeEditorWorkspace();
    expect(game.getRunningPackRevision()).toBe(unchanged);

    const second = game.workingCopies.edit(edit.id, spotPath, JSON.stringify({
      ...content, spots: content.spots.map((row: { id: string; name: string }) => row.id === spot.id
        ? { ...row, name: '应用落盘失败时不生效' } : row),
    }));
    await game.workingCopies.flush(second);
    failNextSnapshot = true;
    const rejected = await game.applyWorkspaceConfiguration(library.configuration());
    expect(rejected).toMatchObject({ ok: false, message: '本机应用记录写入失败' });
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(game.getAppliedWorkingRevision(edit.id)).toBe(2);

    const invalid = game.workingCopies.edit(edit.id, spotPath, '{');
    await game.workingCopies.flush(invalid);
    ctrl.editor.openWorldBrowser(true);
    await adoptAndReturn();
    await vi.waitFor(() => expect(document.querySelector('[data-modal-action="use-previous"]')).not.toBeNull());
    expect(document.querySelector('[data-workbench-apply-failure]')?.textContent).toContain('没通过内容检查');
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    click('[data-modal-action="use-previous"]', document);

    restarted = createAppRuntimeWithLibrary();
    await restarted.library.restore(store);
    await restarted.game.workingCopies.restore(store);
    loadDefaultDatapack(restarted.game);
    expect(restarted.game.getRunningPackId('base')).toBe(edit.id);
    expect(restarted.game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(restarted.game.workingCopies.get(edit.id)?.changes[spotPath]).toBe('{');
    expect(restarted.game.getAppliedWorkingRevision(edit.id)).toBe(2);
    expect(restarted.game.registry.stories.get(story.id)?.name).toBe(storyName.value);
    const pinned = restarted.library.getLastApplied()!;
    const corrupt = vi.spyOn(restarted.library, 'getLastApplied').mockReturnValue({ ...pinned,
      packs: pinned.packs.map(pack => pack.id === edit.id ? { ...pack, contentDigest: 'damaged' } : pack) });
    expect(() => loadDefaultDatapack(restarted!.game)).toThrow('无法恢复上次应用的数据包');
    expect(restarted.game.registry.spots.get(spot.id)?.name).toBe(name);
    corrupt.mockRestore();
    restarted.game.workingCopies.edit(edit.id, spotPath, '{{');
    const undone = restarted.game.workingCopies.undo(edit.id)!;
    await restarted.game.workingCopies.flush(undone.copy);
    expect(undone.copy.changes[spotPath]).toBe('{');

    const newTestCopy = game.workingCopies.edit(edit.id, spotPath, second.changes[spotPath]);
    await game.workingCopies.flush(newTestCopy);
    const load = vi.spyOn(GameInstance.prototype, 'load').mockImplementationOnce(() => { throw new Error('测试会话回执不可恢复'); });
    ctrl.editor.openWorldBrowser(true);
    await adoptAndReturn();
    await vi.waitFor(() => expect(document.querySelector('[data-workbench-apply-failure]')?.textContent).toContain('不能接着当前进度'));
    expect(document.querySelector('[data-workbench-apply-detail]')?.textContent).toContain('测试会话回执不可恢复');
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(game.state.activeInit).toBe('base:init:schale_office');
    const priorLoads = load.mock.calls.length;
    expect(await game.applyWorkspaceConfiguration(library.configuration(), true)).toMatchObject({ ok: true });
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(ctrl.editor.workbench.isOpen,document.querySelector('[data-workbench-apply-detail]')?.textContent??document.querySelector('[data-workbench-apply-failure]')?.textContent??'').toBe(false));
    expect(load).toHaveBeenCalledTimes(priorLoads);
    load.mockRestore();
    expect(game.getAppliedWorkingRevision(edit.id)).toBe(newTestCopy.revision);
    expect(game.registry.spots.get(spot.id)?.name).toBe('应用落盘失败时不生效');
    expect(game.state.activeInit).toBeFalsy();
    const resultWithGameplay = game.devLog.getEntries().find(entry => entry.message.includes('准备及校验'))?.message;
    expect(resultWithGameplay).toContain('2 个包');
    ctrl.enterInit('base:init:schale_office');
    const withGameplay = library.configuration();
    expect(await game.applyWorkspaceConfiguration({ ...withGameplay,
      enabledIds: withGameplay.enabledIds.filter(id => !id.startsWith('gameplay-b@')) })).toMatchObject({ ok: true });
    expect(game.state.activeInit).toBe('base:init:schale_office');
    const resultBaseOnly = game.devLog.getEntries().find(entry => entry.message.includes('准备及校验'))?.message;
    expect(resultBaseOnly).toContain('1 个包');
    if (process.env.ACPROGRAM_WORKBENCH_TIMINGS) console.info('Workbench timing samples', { resultWithGameplay, resultBaseOnly });

    ctrl.editor.openWorldBrowser(true);
    expect(ctrl.editor.openStoryDirectoryResource({ sourceKey: `pack:${edit.id}`, initId: 'base:init:schale_office', logicalDirectoryKey: '' })).toBe(true);
    click('[data-directory-create="new"]');
    click('[data-modal-action="pack:0"]', document);
    const directoryId = root.querySelector<HTMLInputElement>('[data-directory-field="id"]')!;
    expect(directoryId).not.toBeNull();
    expect(root.querySelector('[data-directory-field="title"]')).toBeNull();
    directoryId.value = 'working_directory';
    directoryId.dispatchEvent(new Event('input', { bubbles: true }));
    click('[data-directory-action="save"]');
    const workingDirectoryId = 'base:story-directory:working_directory';
    const directoryTitle = root.querySelector<HTMLInputElement>('[data-directory-field="title"]')!;
    expect(directoryTitle?.value).toBe(directoryId.value);
    directoryTitle.value = '工作文件目录';
    directoryTitle.dispatchEvent(new Event('input', { bubbles: true }));
    const directoryCopy = game.workingCopies.get(edit.id)!;
    expect(workingDefinitionFiles(directoryCopy, ['storyDirectories']).flatMap(file => file.rows))
      .toContainEqual(expect.objectContaining({ id: workingDirectoryId, value: expect.objectContaining({ title: '工作文件目录' }) }));
    const directoryDescription = root.querySelector<HTMLTextAreaElement>('[data-directory-field="description"]')!;
    expect(directoryDescription).not.toBeNull();
    directoryDescription.value = '目录资料自动保存';
    directoryDescription.dispatchEvent(new Event('input', { bubbles: true }));
    const updatedDirectory = game.workingCopies.get(edit.id)!;
    await vi.waitFor(() => expect(game.workingCopies.savedRevision(edit.id)).toBe(updatedDirectory.revision));
    expect(workingDefinitionFiles(updatedDirectory, ['storyDirectories']).flatMap(file => file.rows))
      .toContainEqual(expect.objectContaining({ id: workingDirectoryId, value: expect.objectContaining({ description: directoryDescription.value }) }));
    expect(game.getPackRecord(edit.id)?.datapack.storyDirectories?.some(row => row.id === workingDirectoryId)).not.toBe(true);
    expect(game.registry.storyDirectories.has(workingDirectoryId)).toBe(false);
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true));
    const canvasNode = `[data-neo-node="${storyNode.id}"]`;
    click(canvasNode);
    ctrl.flushUIUpdates();
    const storyCopy = game.workingCopies.get(edit.id)!;
    const storyFile = workingDefinitionFiles(storyCopy, ['stories']).find(file => file.rows.some(row => row.id === story.id))!;
    const nodeField = { kind: 'field', table: 'stories', path: storyFile.path, id: story.id, field: 'nodes' } as const;
    const pendingStory = changeWorkingDefinitions(game.workingCopies, edit.id, storyCopy.revision, [{ ...nodeField, raw: '[' }]);
    ctrl.flushUIUpdates();
    expect(root.querySelector<HTMLTextAreaElement>('[data-neo-field="body"]')?.readOnly,
      JSON.stringify({ target: ctrl.editor.storyEditor.state.target, selection: ctrl.editor.storyEditor.state.sourceSelection,
        warning: ctrl.editor.storyEditor.state.sourceWarning, readonly: ctrl.editor.storyEditor.state.readOnlyReason })).toBe(true);
    expect(root.querySelector('[data-neo-field="body"]:not([readonly])')).toBeNull();
    expect(pendingStory.fieldInputs).toContainEqual(expect.objectContaining({ field: 'nodes', raw: '[' }));
    changeWorkingDefinitions(game.workingCopies, edit.id, pendingStory.revision, [
      { ...nodeField, raw: JSON.stringify(storyFile.rows.find(row => row.id === story.id)?.value.nodes) },
    ]);
    ctrl.flushUIUpdates();
    const body = root.querySelector<HTMLTextAreaElement>('[data-neo-field="body"]')!;
    expect(body?.value).toBe(storyNode.content.text);
    body.value = 'Canvas 正文工作版本验收';
    body.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    expect(root.querySelector(canvasNode)?.textContent).toContain(body.value);
    expect(game.registry.stories.get(story.id)?.nodes.find(node => node.id === storyNode.id)).toEqual(storyNode);
    const file = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories'])
      .flatMap(file => file.rows).find(row => row.id === story.id)!;
    expect(file.value.nodes).toContainEqual({ ...storyNode, content: { ...storyNode.content, text: body.value } });
    const workingStory = () => workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories'])
      .flatMap(item => item.rows).find(row => row.id === story.id)!.value;
    const position = story.nodes.findIndex(node => node.id === storyNode.id);
    const sourceNode = root.querySelector<HTMLElement>(canvasNode)!;
    const transfer = new DataTransfer();
    const drag = (target: HTMLElement, type: string) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'dataTransfer', { value: transfer });
      target.dispatchEvent(event);
    };
    const anchor = position === story.nodes.length - 1
      ? root.querySelector<HTMLElement>('[data-neo-gap]:not([data-neo-gap=""])')!
      : root.querySelector<HTMLElement>('[data-neo-gap=""]')!;
    expect(sourceNode.getAttribute('draggable')).toBe('true');
    drag(sourceNode, 'dragstart');
    drag(anchor, 'dragover');
    drag(anchor, 'drop');
    drag(sourceNode, 'dragend');
    const dragDestination = position === story.nodes.length - 1 ? 0 : story.nodes.length - 1;
    expect((workingStory().nodes as { id: string }[])[dragDestination].id).toBe(storyNode.id);
    expect(game.workingCopies.undo(edit.id)).toBeDefined();
    ctrl.flushUIUpdates();
    const destination = position === 0 ? 1 : position - 1;
    click(canvasNode + ` [data-neo-row-action="${position === 0 ? 'down' : 'up'}"]`);
    ctrl.flushUIUpdates();
    expect((workingStory().nodes as { id: string }[])[destination].id).toBe(storyNode.id);
    click(canvasNode + ' [data-neo-row-action="delete"]');
    ctrl.flushUIUpdates();
    expect(root.querySelector(canvasNode)).toBeNull();
    expect(workingStory().nodes).not.toContainEqual(expect.objectContaining({ id: storyNode.id }));
    expect(game.registry.stories.get(story.id)?.nodes[position]).toEqual(storyNode);
    expect(game.workingCopies.undo(edit.id)).toBeDefined();
    expect(game.workingCopies.undo(edit.id)).toBeDefined();
    ctrl.flushUIUpdates();
    expect(root.querySelector(canvasNode)?.textContent).toContain(body.value);
    click(`[data-neo-node="${buttonNode.id}"]`);
    ctrl.flushUIUpdates();
    const buttonText = root.querySelector<HTMLInputElement>('[data-neo-field="body"]')!;
    const originalButtonText = buttonText.value;
    const beforeInvalidButton = game.workingCopies.get(edit.id)!;
    buttonText.value = '';
    buttonText.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    expect(root.querySelector<HTMLInputElement>('[data-neo-field="body"]')?.value).toBe('');
    expect(root.querySelector('[data-neo-field="body"]')?.getAttribute('aria-invalid')).toBe('true');
    expect(game.workingCopies.get(edit.id)).toBe(beforeInvalidButton);
    expect(game.registry.stories.get(story.id)?.nodes.find(node => node.id === buttonNode.id)).toEqual(buttonNode);
    buttonText.value = originalButtonText;
    buttonText.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    expect(root.querySelector('[data-neo-field="body"]')?.getAttribute('aria-invalid')).toBe('false');
    click('[data-neo-gap=""]');
    const workingSender = root.querySelector<HTMLSelectElement>('.neo-composer select')!;
    workingSender.value = 'teacher';
    workingSender.dispatchEvent(new Event('change', { bubbles: true }));
    const send = (text: string) => {
      const field = root.querySelector<HTMLTextAreaElement>('.neo-composer textarea')!;
      field.value=text;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      click('.neo-composer button');ctrl.flushUIUpdates();
    };
    send('在工作文件新建的正文');
    const newTalklet = (workingStory().nodes as typeof story.nodes).at(-1)!;
    expect(newTalklet).toMatchObject({ type: 'talklet', content: { kind: 'talk', speaker: 'base:npc:teacher', text: '在工作文件新建的正文' } });
    const newText = root.querySelector<HTMLTextAreaElement>('[data-neo-field="body"]')!;
    expect(newText.value).toBe('在工作文件新建的正文');
    click('[data-neo-gap=""]');
    send('继续');
    click('[data-column-action="neo-node-type:click"]');ctrl.flushUIUpdates();
    const interactionField=root.querySelector<HTMLSelectElement>('[data-neo-field="interaction"]')!;
    interactionField.value='button';interactionField.dispatchEvent(new Event('change',{bubbles:true}));ctrl.flushUIUpdates();
    const clickInitialText=root.querySelector<HTMLInputElement>('[data-neo-field="body"]')!;
    clickInitialText.value='继续';clickInitialText.dispatchEvent(new Event('input',{bubbles:true}));ctrl.flushUIUpdates();
    const newClick = (workingStory().nodes as typeof story.nodes).at(-1)!;
    expect(newClick).toMatchObject({ type: 'click', interaction: { kind: 'button', text: '继续' } });
    expect(newClick).not.toHaveProperty('stageId');
    click(`[data-neo-node="${newClick.id}"]`);
    ctrl.flushUIUpdates();
    const newClickText = root.querySelector<HTMLInputElement>('[data-neo-field="body"]')!;
    const beforeInvalidClick=game.workingCopies.get(edit.id)!;
    newClickText.value = '';
    newClickText.dispatchEvent(new Event('input', { bubbles: true }));
    expect(game.workingCopies.get(edit.id)).toBe(beforeInvalidClick);
    expect(newClickText.getAttribute('aria-invalid')).toBe('true');
    newClickText.value = '修正后的新按钮';
    newClickText.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    const archive = ctrl.editor.storyEditor.directoryTools.directoryArchiveRequest();
    expect(archive?.target.targetPackId).toBe(edit.id);
    expect(ctrl.editor.openStoryDirectoryResource(archive!.resource, archive!.target)).toBe(true);
    const hierarchy = root.querySelector<HTMLInputElement>('[data-directory-field="placement-hierarchy"]')!;
    expect(hierarchy).not.toBeNull();
    hierarchy.value = '工作目录/归档测试';
    hierarchy.dispatchEvent(new Event('input', { bubbles: true }));
    const archiveRevision = game.workingCopies.get(edit.id)!.revision;
    click('[data-directory-action="place-path"]');
    expect(game.workingCopies.get(edit.id)!.revision).toBe(archiveRevision);
    expect(root.textContent).toContain('新位置：工作目录/归档测试');
    const itemFile = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['items']).find(file => file.rows.length)!;
    const item = itemFile.rows[0];
    changeWorkingDefinitions(game.workingCopies, edit.id, archiveRevision, [{
      kind:'field', path:itemFile.path, table:'items', id:item.id, field:'name', raw:'不影响归档的物品改动', asText:true,
    }]);
    ctrl.flushUIUpdates();
    click('[data-directory-action="confirm-archive"]');
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['items']).flatMap(file => file.rows))
      .toContainEqual(expect.objectContaining({ id: item.id, value: expect.objectContaining({ name: '不影响归档的物品改动' }) }));
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows))
      .toContainEqual(expect.objectContaining({ id: story.id, value: expect.objectContaining({ hierarchyString: '工作目录/归档测试' }) }));
    expect(game.registry.stories.get(story.id)?.hierarchyString).not.toBe('工作目录/归档测试');
    const secondPlacement = root.querySelector<HTMLInputElement>('[data-directory-field="placement-hierarchy"]')!;
    secondPlacement.value = '不应确认/旧位置';
    secondPlacement.dispatchEvent(new Event('input', { bubbles: true }));
    click('[data-directory-action="place-path"]');
    const afterPlacement = game.workingCopies.get(edit.id)!;
    const movedStoryFile = workingDefinitionFiles(afterPlacement, ['stories']).find(file => file.rows.some(row => row.id === story.id))!;
    changeWorkingDefinitions(game.workingCopies, edit.id, afterPlacement.revision, [{
      kind:'field', path:movedStoryFile.path, table:'stories', id:story.id, field:'hierarchyString', raw:'同一故事/刚被移动', asText:true,
    }]);
    ctrl.flushUIUpdates();
    expect(root.querySelector('[data-directory-action="confirm-archive"]')).toBeNull();
    click('[data-directory-action="cancel-stale-preview"]');
    expect(workingStory().hierarchyString).toBe('同一故事/刚被移动');
    const revisedPlacement = root.querySelector<HTMLInputElement>('[data-directory-field="placement-hierarchy"]')!;
    expect(revisedPlacement.value).toBe('不应确认/旧位置');
    revisedPlacement.value = '工作目录/归档测试';
    revisedPlacement.dispatchEvent(new Event('input', { bubbles: true }));
    click('[data-directory-action="place-path"]');
    click('[data-directory-action="confirm-archive"]');
    const entry = [...game.registry.storyEntries.values()].find(row => row.storyId.startsWith('base:'))!;
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    const title = root.querySelector<HTMLInputElement>('[data-story-working-field="openingTitle"]')!;
    expect(title).not.toBeNull();
    title.value = '入口工作版本验收';
    title.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    expect(root.querySelector('.story-editor-center')?.textContent).toContain(title.value);
    click('[data-story-working-entry-default]');
    ctrl.flushUIUpdates();
    const entryFile = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['activeStories', 'passiveStories'])
      .flatMap(file => file.rows).find(row => row.id === entry.id)!;
    expect(entryFile.value).not.toHaveProperty('openingTitle');
    title.value = '入口工作版本验收';
    title.dispatchEvent(new Event('input', { bubbles: true }));
    expect(game.registry.storyEntries.get(entry.id)?.openingTitle).toBe(entry.openingTitle);
    await adoptAndReturn();
    await vi.waitFor(() => expect(ctrl.editor.workbench.isOpen,document.querySelector('[data-workbench-apply-detail]')?.textContent??document.querySelector('[data-workbench-apply-failure]')?.textContent??'').toBe(false));
    expect(game.registry.storyDirectories.get(workingDirectoryId)?.definition.description).toBe(directoryDescription.value);
    expect(game.registry.stories.get(story.id)?.hierarchyString).toBe('工作目录/归档测试');
    expect(game.registry.stories.get(story.id)?.nodes.find(node => node.id === storyNode.id))
      .toEqual({ ...storyNode, content: { ...storyNode.content, text: body.value } });
    expect(game.registry.storyEntries.get(entry.id)?.openingTitle).toBe(title.value);

    expect(ctrl.editor.openWorldResource({ kind: 'spot', id: spot.id }, true)).toBe(true);
    click('[data-column-action="world-editor-page:purchase"]');ctrl.flushUIUpdates();
    const maxLevel = root.querySelector<HTMLInputElement>('[data-ias-working-field="maxLevel"]')!;
    const originalLevel = game.registry.spots.get(spot.id)?.maxLevel;
    expect(maxLevel).not.toBeNull();
    maxLevel.value = '-';
    maxLevel.dispatchEvent(new Event('input', { bubbles: true }));
    click('[data-column-action="world-editor-page:basic"]');ctrl.flushUIUpdates();
    const tagFields = () => [...root.querySelectorAll<HTMLInputElement>('[data-runtime-collection="tag-list"] [data-runtime-collection-input]')];
    const readAuthoredSpot=()=>workingDefinitionFiles(game.workingCopies.get(edit.id)!,['spots']).flatMap(file=>file.rows).find(row=>row.id===spot.id)!.value;
    const beforeOtherField=structuredClone(readAuthoredSpot());
    const priorTagRows=tagFields().length;
    click('[data-runtime-collection="tag-list"] [data-runtime-collection-add]');
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(tagFields().length).toBe(priorTagRows+1);expect(game.workingCopies.get(edit.id)?.fieldInputs).toContainEqual(expect.objectContaining({id:spot.id,field:'tags'}));});
    const tag=tagFields().at(-1)!;
    tag.value='editor/';tag.dispatchEvent(new Event('input',{bubbles:true}));
    await vi.waitFor(()=>{ctrl.flushUIUpdates();const raw=game.workingCopies.get(edit.id)?.fieldInputs?.find(input=>input.id===spot.id&&input.field==='tags')?.raw;expect(JSON.parse(raw??'[]')).toContain('editor/');});
    expect(readAuthoredSpot()).toEqual(beforeOtherField);
    const partial = game.workingCopies.get(edit.id)!;
    await vi.waitFor(() => expect(working.get(base.id)?.revision).toBe(partial.revision));
    expect(working.get(base.id)?.fieldInputs).toContainEqual(expect.objectContaining({ id: spot.id, field: 'maxLevel', raw: '-' }));
    const retainedTags=working.get(base.id)?.fieldInputs?.find(input=>input.id===spot.id&&input.field==='tags');
    expect(JSON.parse(retainedTags?.raw??'[]')).toContain('editor/');
    await adoptAndReturn();
    await vi.waitFor(() => expect(document.querySelector('[data-modal-action="use-previous"]')).not.toBeNull());
    expect(ctrl.editor.workbench.isOpen).toBe(true);
    expect(game.registry.spots.get(spot.id)?.maxLevel).toBe(originalLevel);
    click('[data-modal-action="use-previous"]', document);
    expect(ctrl.editor.openWorldResource({ kind: 'spot', id: spot.id }, true)).toBe(true);
    click('[data-column-action="world-editor-page:purchase"]');ctrl.flushUIUpdates();
    const restoredLevel = root.querySelector<HTMLInputElement>('[data-ias-working-field="maxLevel"]')!;
    expect(restoredLevel.value).toBe('-');
    restoredLevel.value = '99';
    restoredLevel.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    await vi.waitFor(()=>expect(game.workingCopies.get(edit.id)?.fieldInputs??[]).not.toContainEqual(expect.objectContaining({id:spot.id,field:'maxLevel'})));
    click('[data-column-action="world-editor-page:basic"]');ctrl.flushUIUpdates();
    const authoredTags=()=>readAuthoredSpot().tags;
    expect(authoredTags()).toEqual(beforeOtherField.tags);
    expect(tagFields().at(-1)?.value).toBe('editor/');
    expect(JSON.parse(game.workingCopies.get(edit.id)?.fieldInputs?.find(input=>input.id===spot.id&&input.field==='tags')?.raw??'[]')).toContain('editor/');
    ctrl.flushUIUpdates();
    const repairedTag=tagFields().at(-1)!;repairedTag.value='editor/workbench';repairedTag.dispatchEvent(new Event('input',{bubbles:true}));repairedTag.dispatchEvent(new Event('change',{bubbles:true}));
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(authoredTags(),JSON.stringify({fields:game.workingCopies.get(edit.id)?.fieldInputs,local:root.querySelector('[data-world-local-status]')?.textContent,status:root.querySelector('[data-ias-save-status]')?.textContent,inputs:tagFields().map(t=>({value:t.value,index:t.closest<HTMLElement>('[data-runtime-collection-row]')?.dataset.runtimeCollectionIndex}))})).toContainEqual(['editor','workbench']);});
    await adoptAndReturn();
    await vi.waitFor(() => expect(ctrl.editor.workbench.isOpen,document.querySelector('[data-workbench-apply-detail]')?.textContent??document.querySelector('[data-workbench-apply-failure]')?.textContent??'').toBe(false));
    expect(game.registry.spots.get(spot.id)?.maxLevel).toBe(99);
    expect(game.registry.spots.get(spot.id)?.tags).toContainEqual(['editor', 'workbench']);

    const area = [...game.registry.areas.values()].find(item => item.defaultSpots.length > 1)!;
    const [firstDefault, ...otherDefaults] = area.defaultSpots;
    expect(ctrl.editor.openWorldResource({ kind: 'area', id: area.id }, true)).toBe(true);
    click('[data-column-action="world-editor-page:defaults"]');ctrl.flushUIUpdates();
    click('[data-ias-remove-default="0"]');
    const workingArea = () => workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['areas'])
      .flatMap(item => item.rows).find(row => row.id === area.id)!.value;
    expect(workingArea().defaultSpots).toEqual(otherDefaults);
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(root.querySelector<HTMLButtonElement>('[data-neo-world-default-add]')?.disabled).toBe(false);});
    click('[data-neo-world-default-add]');
    click(`[data-nv-value="${firstDefault}"]`,document);
    click('[data-modal-action="apply"]',document);ctrl.flushUIUpdates();
    expect(workingArea().defaultSpots).toEqual([...otherDefaults, firstDefault]);
    expect(game.registry.areas.get(area.id)?.defaultSpots).toEqual(area.defaultSpots);
    await adoptAndReturn();
    await vi.waitFor(() => expect(ctrl.editor.workbench.isOpen,document.querySelector('[data-workbench-apply-detail]')?.textContent??document.querySelector('[data-workbench-apply-failure]')?.textContent??'').toBe(false));
    expect(game.registry.areas.get(area.id)?.defaultSpots).toEqual([...otherDefaults, firstDefault]);
    expect(storedPackContentDigest(library.getPack(base.id)!)).toBe(baseFileInput);
    expect(storedPackContentDigest(library.getPack(edit.id)!)).toBe(editingBaseline);

    const latestBoot = createAppRuntimeWithLibrary();
    try {
      await latestBoot.library.restore(store);
      await latestBoot.game.workingCopies.restore(store);
      loadDefaultDatapack(latestBoot.game);
      expect(latestBoot.game.getAppliedWorkingRevision(edit.id)).toBe(game.getAppliedWorkingRevision(edit.id));
      expect(latestBoot.game.registry.storyEntries.get(entry.id)?.openingTitle).toBe(title.value);
      expect(latestBoot.game.registry.stories.get(story.id)?.nodes.find(node => node.id === newTalklet.id))
        .toMatchObject({ content: { text: newText.value } });
      expect(latestBoot.game.registry.stories.get(story.id)?.nodes.at(-1)).toMatchObject({
        id: newClick.id, interaction: { kind: 'button', text: '修正后的新按钮' },
      });
      expect(latestBoot.game.registry.storyDirectories.get(workingDirectoryId)?.definition.description).toBe(directoryDescription.value);
      expect(latestBoot.game.registry.spots.get(spot.id)?.maxLevel).toBe(99);
      expect(latestBoot.game.registry.spots.get(spot.id)?.tags).toContainEqual(['editor', 'workbench']);
      expect(latestBoot.game.registry.areas.get(area.id)?.defaultSpots).toEqual([...otherDefaults, firstDefault]);
    } finally { latestBoot.game.dispose(); }
  } finally {
    ctrl.destroy();
    game.dispose();
    restarted?.game.dispose();
  }
}, 30_000);

it('writes split package definitions to their owning files in one revision', async () => {
  const copy: PackWorkingCopy = { originalId: 'pack', recordId: 'editing', source: 'zip', changes: {}, revision: 0, baseline: [
    { path: 'datapack.json', content: JSON.stringify({formatVersion:2,modName:'example',name:'Example',version:'1',definitions:['world/ias.json','story/content.json'],order:{}}) },
    { path: 'world/ias.json', content: JSON.stringify({ inits: [{ id: 'example:init:one' }], areas: [{ id: 'example:area:one' }], spots: [{ id: 'example:spot:one' }] }) },
    { path: 'story/content.json', content: JSON.stringify({ stories: [{ id: 'example:story:one' }],
      storyDirectories: [{ id: 'example:directory:one' }], activeStories: [{ id: 'example:activestory:one', activation: { kind: 'active' } }],
      passiveStories: [{ id: 'example:passivestory:one', activation: { kind: 'random', weight: 1, repeatable: false } }] }) },
  ] };
  const copies = new PackWorkingCopies();
  const persisted: PackWorkingCopy[] = [];
  let failNextSave = false;
  await copies.restore({ loadWorkingCopies: async () => [copy], saveWorkingCopy: async value => {
    if (failNextSave) { failNextSave = false; throw new Error('store unavailable'); }
    persisted.push(structuredClone(value));
  } });
  const files = workingDefinitionFiles(copy, ['inits', 'areas', 'spots', 'stories', 'storyDirectories', 'activeStories', 'passiveStories']);
  const edits = files.flatMap(file => file.rows.map(row => ({ path: file.path, table: row.table, id: row.id,
    kind: 'field' as const, field: 'name', asText: true, raw: row.table })));
  expect(edits).toHaveLength(7);
  expect(() => changeWorkingDefinitions(copies, copy.recordId, 0, [...edits, { ...edits[0], path: 'wrong.json' }])).toThrow('找不到工作文件');
  expect(() => changeWorkingDefinitions(copies, copy.recordId, 0, [edits[0], { ...edits[1], pointer: '/areas/99' }]))
    .toThrow('无法在 world/ias.json 唯一定位');
  expect(copies.get(copy.recordId)).toBe(copy);
  const updated = changeWorkingDefinitions(copies, copy.recordId, 0, edits);
  expect(updated.revision).toBe(1);
  expect(JSON.parse(updated.changes['world/ias.json']).areas[0].name).toBe('areas');
  expect(JSON.parse(updated.changes['story/content.json']).storyDirectories[0].name).toBe('storyDirectories');
  failNextSave = true;
  await expect(copies.flush(updated)).rejects.toThrow('store unavailable');
  expect(copies.get(copy.recordId)).toBe(updated);
  expect(copies.savedRevision(copy.recordId)).toBe(0);
  await copies.flush(updated);
  expect(copies.savedRevision(copy.recordId)).toBe(1);
  expect(persisted).toHaveLength(1);
  expect(persisted[0].changes).toEqual(updated.changes);
  const undone = copies.undo(copy.recordId)!.copy;
  expect(undone.changes).toEqual({});
  expect(undone.revision).toBe(2);
  const mixed = changeWorkingDefinitions(copies, copy.recordId, undone.revision, [
    { kind: 'field', path: 'world/ias.json', table: 'areas', id: 'example:area:one', field: 'name', raw: 'Area r3', asText: true },
    { kind: 'field', path: 'world/ias.json', table: 'spots', id: 'example:spot:one', field: 'maxLevel', raw: '-', asText: false },
    { kind: 'field', path: 'story/content.json', table: 'stories', id: 'example:story:one', field: 'name', raw: 'Story r3', asText: true },
  ]);
  expect(mixed.revision).toBe(3);
  expect(mixed.fieldInputs).toContainEqual(expect.objectContaining({ path: 'world/ias.json', field: 'maxLevel', raw: '-' }));
  expect(JSON.parse(mixed.changes['world/ias.json']).areas[0].name).toBe('Area r3');
  expect(JSON.parse(mixed.changes['story/content.json']).stories[0].name).toBe('Story r3');
});

it('saves the Directory sibling order across two source files as one revision and one undo', async () => {
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  const snapshots: PackWorkingCopy[] = [];
  const storage = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async (copy: PackWorkingCopy) => { snapshots.push(structuredClone(copy)); } };
  await library.restore(storage);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'split-directories').pack;
  const configurationResult = game.applyPackConfiguration({ enabledIds: library.configuration().enabledIds
    .map(id => id === base.id ? edit.id : id), order: library.configuration().order });
  expect(configurationResult.ok).toBe(true);
  await configurationResult.persistence;
  const initId = 'base:init:schale_office';
  const first = { id: 'base:story-directory:split_a', initId, title: '目录 A', order: 0 };
  const second = { id: 'base:story-directory:split_b', initId, title: '目录 B', order: 100 };
  const copy: PackWorkingCopy = { originalId: base.id, recordId: edit.id, source: 'zip', changes: {}, revision: 0,
    baseline: [
      { path: 'datapack.json', content: JSON.stringify({ ...edit.manifest, definitions: ['story/directories-a.json', 'story/directories-b.json'], order: { storyDirectories: [first.id, second.id] } }) },
      { path: 'story/directories-a.json', content: JSON.stringify({ storyDirectories: [first] }) },
      { path: 'story/directories-b.json', content: JSON.stringify({ storyDirectories: [second] }) },
    ] };
  await game.workingCopies.restore({ loadWorkingCopies: async () => [copy], saveWorkingCopy: storage.saveWorkingCopy });
  const root = document.body.appendChild(document.createElement('div'));
  let ctrl = new UIController(game, root, undefined, configuration);
  const openDirectory = () => {
    ctrl.editor.openWorldBrowser(true);
    const runtimeStory = [...game.registry.stories.values()][0];
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: runtimeStory.id }, '')).toBe(true);
    expect(ctrl.editor.openStoryDirectoryResource({ sourceKey: `pack:${edit.id}`, initId, logicalDirectoryKey: '', ownerModName: 'base' })).toBe(true);
  };
  const click = async (selector: string) => {
    await vi.waitFor(() => expect(root.querySelector(selector), selector).not.toBeNull());
    root.querySelector<HTMLButtonElement>(selector)!.click();
    ctrl.flushUIUpdates();
  };
  try {
    openDirectory();
    const sort = '[data-directory-action="sort"]';
    const moveSecondUp = '[data-editor-placement-key="base:story-directory:split_b"] [data-editor-explorer-action="up"]';
    await click(sort);
    await click(moveSecondUp);
    expect(game.workingCopies.get(edit.id)!.revision).toBe(0);
    ctrl.destroy();
    ctrl = new UIController(game, root, undefined, configuration);
    openDirectory();
    await click('[data-directory-action="cancel-order"]');
    expect(game.workingCopies.get(edit.id)!.revision).toBe(0);
    await click(sort);
    await click(moveSecondUp);
    changeWorkingDefinitions(game.workingCopies, edit.id, 0, [
      { kind: 'field', table: 'storyDirectories', path: 'story/directories-a.json', id: first.id, field: 'order', raw: '5' },
    ]);
    ctrl.flushUIUpdates();
    await click('[data-directory-action="cancel-stale-preview"]');
    expect(game.workingCopies.get(edit.id)!.revision).toBe(1);
    game.workingCopies.undo(edit.id);
    ctrl.flushUIUpdates();
    await click(sort);
    await click(moveSecondUp);
    const before = game.workingCopies.get(edit.id)!;
    changeWorkingDefinitions(game.workingCopies, edit.id, before.revision, [
      { kind: 'field', table: 'storyDirectories', path: 'story/directories-a.json', id: first.id, field: 'description', raw: '保留另一标签描述', asText: true },
    ]);
    ctrl.flushUIUpdates();
    await click('[data-directory-action="save-order"]');
    const updated = game.workingCopies.get(edit.id)!;
    expect(updated.revision).toBe(4);
    expect(JSON.parse(updated.changes['story/directories-a.json']).storyDirectories[0].order).toBe(100);
    expect(JSON.parse(updated.changes['story/directories-b.json']).storyDirectories[0].order).toBe(0);
    expect(JSON.parse(updated.changes['story/directories-a.json']).storyDirectories[0].description).toBe('保留另一标签描述');
    expect(game.registry.storyDirectories.has(first.id)).toBe(false);
    await vi.waitFor(() => expect(snapshots.at(-1)?.revision).toBe(4));
    expect(snapshots.filter(snapshot => snapshot.revision === 4)).toHaveLength(1);
    const undone = game.workingCopies.undo(edit.id)!.copy;
    expect(undone.revision).toBe(5);
    expect(JSON.parse(undone.changes['story/directories-a.json']).storyDirectories[0].description).toBe('保留另一标签描述');
    expect(workingDefinitionFiles(undone, ['storyDirectories']).flatMap(file => file.rows)
      .find(row => row.id === first.id)?.value.order).toBe(0);
    expect(workingDefinitionFiles(undone, ['storyDirectories']).flatMap(file => file.rows)
      .find(row => row.id === second.id)?.value.order).toBe(100);
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);

it('keeps generic definition add, remove, and ID edits bound to their selected working file', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'definition-actions').pack;
  const configured = game.applyPackConfiguration({ enabledIds: library.configuration().enabledIds.map(id => id === base.id ? edit.id : id),
    order: library.configuration().order });
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const copy = await game.openPackWorkingCopy(edit.id);
  const file = workingDefinitionFiles(copy, ['spots']).find(item => item.rows.length)!;
  const spot = file.rows[0];
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const renamedId = spot.id + ':renamed';
  const addedId = spot.id + ':added';
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  try {
    openPackWorkingDefinitions(ctrl.editor.createAuthorFileActions(), game, edit.id, 'spots', spot.id);
    await vi.waitFor(() => expect(document.querySelector<HTMLOptionElement>(`[data-working-definition-list] option[data-id="${spot.id}"]`)).not.toBeNull());
    const idField = document.querySelector<HTMLInputElement>('[data-working-field="id"]')!;
    idField.value = renamedId;
    idField.dispatchEvent(new Event('input', { bubbles: true }));
    idField.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector<HTMLOptionElement>(`[data-working-definition-list] option[data-id="${renamedId}"]`)).not.toBeNull());
    const current = game.workingCopies.get(edit.id)!;
    const definition = { ...spot.value, id: addedId, name: '新增工作 Spot' };
    document.querySelector<HTMLSelectElement>('[data-working-new-path]')!.value = file.path;
    document.querySelector<HTMLSelectElement>('[data-working-new-table]')!.value = 'spots';
    document.querySelector<HTMLTextAreaElement>('[data-working-new-value]')!.value = JSON.stringify(definition);
    document.querySelector<HTMLButtonElement>('[data-working-add]')!.click();
    await vi.waitFor(() => expect(document.querySelector<HTMLOptionElement>(`[data-working-definition-list] option[data-id="${addedId}"]`)).not.toBeNull());
    const added = game.workingCopies.get(edit.id)!;
    expect(added.revision).toBe(current.revision + 1);
    expect(workingDefinitionFiles(added, ['spots']).flatMap(item => item.rows).find(row => row.id === addedId)?.value.name).toBe(definition.name);
    const list = document.querySelector<HTMLSelectElement>('[data-working-definition-list]')!;
    const addedOption = [...list.options].find(option => option.dataset.id === addedId)!;
    list.value = addedOption.value;
    list.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector('[data-working-remove]')).not.toBeNull());
    document.querySelector<HTMLButtonElement>('[data-working-remove]')!.click();
    await vi.waitFor(() => expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['spots']).flatMap(item => item.rows)
      .some(row => row.id === addedId)).toBe(false));
    expect(confirm).toHaveBeenCalledOnce();
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['spots']).flatMap(item => item.rows)
      .some(row => row.id === renamedId)).toBe(true);
    expect(game.registry.spots.has(renamedId)).toBe(false);
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);
