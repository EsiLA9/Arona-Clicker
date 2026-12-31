import type { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';

import type { PackageLibrary } from '../../../src/data-services/datapack/package-library';

import type { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';




import type { createWorkingDefinitionFile } from '../../../src/data-services/datapack/working-definitions';

import type { openPackWorkingFiles } from '../../../src/ui/workspace/pack-working-files';
import type { ModalManager } from '../../../src/ui/interaction/modal';
import type { prepareLibraryImport } from '../../../src/data-services/datapack/pack-editable-archive';


export async function exerciseOrganization(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, openFiles: typeof openPackWorkingFiles, Modal: typeof ModalManager,
  createStory: typeof createWorkingDefinitionFile, readArchive: typeof prepareLibraryImport,
  Controller: typeof import('../../../src/ui/controller/controller').UIController, readOrganization: typeof import('../../../src/data-services/datapack/author-organization').readAuthorOrganization) {
  function check(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
  const open = async (name = 'organization-workfiles') => {
    const store = Store.openGameLibrary(name);
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    const runtime = new Runtime({ packageLibrary: library });
    runtime.attachAdoptionStorage(store);
    await runtime.restorePackManager(store);
    await runtime.workingCopies.restore(store);
    if (!runtime.getPackCatalog().entries.some(row=>row.modName === 'base')) {
      const result=await runtime.createEmptyAuthorEditingPack({modId:'base',versionId:'fixture'}); check(result.ok,result.message);
    }
    if (await store.openAdoption().readHead()) await runtime.bootAdoptedSession();
    return { runtime, store };
  };
  const owner = await open();
  const base = owner.runtime.getPackCatalog().entries.find(row => row.modName === 'base')!;
  const baseId = base.id;
  const windows = [owner];
  const modal = new Modal();
  const controls = { modal, refresh() {}, toast(message: string) { throw new Error(message); },  blocked:()=>false, prepareNavigation:()=>()=>true, editorOpen:()=>false, markdownProvider:()=>undefined, openResource:()=>false, openDeclaration:()=>false } as unknown as Parameters<typeof openFiles>[0];
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
  const wait = async (predicate: () => boolean, message: string) => {
    for (let i = 0; i < 80; i++) {
      if (predicate()) return;
      await new Promise(resolve => setTimeout(resolve, 15));
    }
    throw new Error(message + ' / ' + get('[data-author-group-status]')?.textContent + ' / ' + get('[data-author-organization-status]')?.textContent);
  };
  const choose = (path: string) => {
    const select = get<HTMLSelectElement>('[data-working-file]');
    select.value = path;
    select.dispatchEvent(new Event('change'));
  };
  const feedback = () => get('[data-author-organization-status]')?.textContent ?? '';
  const groupFeedback = () => get('[data-author-group-status]')?.textContent ?? '';
  const input = (selector: string, value: string) => { get<HTMLInputElement>(selector).value = value; };
  const select = (selector: string, value: string) => {
    const control = get<HTMLSelectElement>(selector);
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const groupPath = () => get<HTMLSelectElement>('[data-group-select]').value;
  const groupWrite = async (command: string, message = '已提交') => {
    action(command);
    await wait(() => groupFeedback().includes(message) && !get('[data-author-group-fields]').inert,
      command + ' did not finish: ' + groupFeedback());
  };
  const addMember = async (match: string, expected?: string) => {
    const picker = get<HTMLSelectElement>('[data-group-candidate]');
    const option = [...picker.options].find(item => item.textContent?.includes(match));
    check(option, 'Missing saved candidate ' + match);
    picker.value = option.value;
    await groupWrite('group-add', expected);
  };
  const createGroup = async (name: string, stage: string) => {
    select('[data-group-select]', '');
    input('[data-group-name]', name);
    input('[data-group-stage]', stage);
    await groupWrite('group-save');
    check(groupPath().startsWith('.author/groups/'), 'New group was not selected');
    return groupPath();
  };
  const openMember = async (index: number, path: string) => {
    const button = get('[data-org-action="group-open"][data-org-value="' + index + '"]');
    check(button, 'Group has no openable member ' + index);
    button.click();
    await wait(() => get<HTMLSelectElement>('[data-working-file]').value === path, 'Group opened the wrong file: ' + path);
  };
  const action = (value: string) => get('[data-org-action="' + value + '"]').click();
  const key = (element: HTMLElement, value: string) => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }));
  };
  const json = async (view: Awaited<ReturnType<AronaClickerRuntime['previewAuthorFilePack']>>, path: string) =>
    JSON.parse(await view.files.find(file => file.path === path)!.bytes.text());
  try {
    const unaffected = 'notes/keep.md';
    const companion = await owner.runtime.createEmptyAuthorEditingPack({ modId: 'materials-companion', versionId: '1' });
    check(companion.ok && companion.packRecordId, companion.message);
    const companionId = companion.packRecordId;
    { const adopted = await owner.runtime.applyWorkspaceConfiguration({ enabledIds: [baseId, companionId], order: owner.runtime.getPackConfiguration().order }, true); check(adopted.ok, adopted.message); }
    const companionCopy = await owner.runtime.openAuthoringWorkingView(companionId);
    await owner.runtime.workingCopies.flush(owner.runtime.workingCopies.write(companionId, companionCopy.revision, [
      { path: unaffected, create: true, text: '另一包的同路径资料' },
    ]));
    const manifest = { formatVersion: 2 as const, definitions: ['pics/port.json'], modName: 'story-materials', name: '航线',
      version: '1', dependencies: ['materials-companion'] };
    const asset = 'assets/port.svg';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
    const picId = 'story-materials:item(pic):port';
    const seed = [
      { path: 'datapack.json', kind: 'json' as const, bytes: new Blob([JSON.stringify(manifest)]) },
      { path: 'pics/port.json', kind: 'json' as const, bytes: new Blob([JSON.stringify({ pics: [{ id: picId, src: 'zip:' + asset }] })]) },
      { path: asset, kind: 'asset' as const, bytes: new Blob([svg]) },
    ];
    const id = await owner.runtime.registerEditableArchive({
      manifest, baselineManifest: manifest, files: seed, baseline: seed, recovery: [], sourceRecordId: 'story-materials', sourceRevision: 0,
    }, '1');
    const storyId = 'story-materials:story:arrival';
    const alternativeId = 'story-materials:story:alternative';
    const entryId = 'story-materials:activestory:arrival';
    const itemId = 'story-materials:item:supply';
    const storyPath = 'story/stories/story-materials%3Astory%3Aarrival.json';
    const from = 'notes/航线.md';
    const to = 'assets/notes/航线.md';
    const body = '# 航线\r\n从港口出发。\r\n';
    const assoc = '.author/associations.json';
    const releaseRule = '.author/release.json';
    const annotations = '.author/annotations.json';
    { const adopted = await owner.runtime.applyWorkspaceConfiguration({ enabledIds: [baseId, id, companionId], order: owner.runtime.getPackConfiguration().order }, true); check(adopted.ok, adopted.message); }
    const initial = await owner.runtime.openAuthoringWorkingView(id);
    const initId = 'story-materials:init:route';
    const secondInit = 'story-materials:init:second-route';
    const thirdInit = 'story-materials:init:third-route';
    const areaId = 'story-materials:area:port';
    const init = createStory(owner.runtime.workingCopies, initial, 'inits', { id: initId, name: '航线', description: '资料分组测试航线', defaultAreas: [areaId] });
    const area = createStory(owner.runtime.workingCopies, init, 'areas', { id: areaId, initId, name: '港口', description: '资料分组测试港口', defaultSpots: [] });
    const extraInit = createStory(owner.runtime.workingCopies, area, 'inits', { id: secondInit, name: '二号航线', description: '适用范围测试', defaultAreas: [] });
    const third = createStory(owner.runtime.workingCopies, extraInit, 'inits', { id: thirdInit, name: '三号航线', description: '适用范围测试', defaultAreas: [] });
    const story = createStory(owner.runtime.workingCopies, third, 'stories', {
      id: storyId, name: '抵达', initId, startContext: { type: 'area', areaId }, nodes: [],
    });
    const alternative = createStory(owner.runtime.workingCopies, story, 'stories', {
      id: alternativeId, name: '备选航线', initId, startContext: { type: 'area', areaId }, nodes: [],
    });
    const entry = createStory(owner.runtime.workingCopies, alternative, 'activeStories', {
      id: entryId, storyId, openingTitle: '抵达入口', triggerCondition: { type: 'AND', conditions: [] },
      availableInits: [initId], activation: { kind: 'active' },
    });
    const item = createStory(owner.runtime.workingCopies, entry, 'items', {
      id: itemId, name: '补给', description: '资料分组测试补给', type: 'consumable', rarity: 'common', maxStack: 10, useEffects: [],
    });
    const docs = owner.runtime.workingCopies.write(id, item.revision, [
      { path: from, text: body, create: true }, { path: unaffected, text: '保留', create: true },
    ]);
    await owner.runtime.workingCopies.flush(docs);
    openFiles(controls, owner.runtime, id);
    await wait(() => Boolean(get('[data-working-file]')), 'No file editor');
    choose(from);
    await wait(() => Boolean(get('[data-org-action="associate"]')), 'Saved Markdown did not offer Story association');
    const sourcePicker = get<HTMLSelectElement>('[data-org-story]');
    sourcePicker.value = [...sourcePicker.options].find(option => option.textContent?.includes(storyId))!.value;
    action('associate');
    await wait(() => feedback().includes('已提交') && Boolean(get('[data-org-action="open"]')), 'Association did not save');
    check(get('[data-org-action="open"]').dataset.orgValue === storyPath, 'Markdown could not locate the physical Story');
    action('open');
    await wait(() => get('[data-org-action="open"]')?.dataset.orgValue === from, 'Story could not locate the same Markdown');
    action('open');
    await wait(() => Boolean(get('[data-org-mark]')), 'Markdown did not offer release rule');
    get<HTMLSelectElement>('[data-org-mark]').value = 'exclude';
    action('mark');
    await wait(() => feedback().includes('已提交') && get<HTMLSelectElement>('[data-org-mark]')?.value === 'exclude', 'Release mark did not save');
    const marked = await owner.runtime.previewAuthorFilePack(id);
    const row = (await json(marked, assoc)).entries[0];
    check(row.source.id === storyId && row.source.path === storyPath && row.target.path === from
      && (await json(marked, releaseRule)).files[from] === 'exclude', 'Structured local association or mark was not persisted');
    const excluded = await owner.runtime.exportAuthorArchive(id, 'runtime');
    check(excluded.report?.inputs.find(input => input.recordId === id)?.decisions
      .some(rule => rule.path === from && rule.reason === 'marked' && rule.action === 'exclude'),
      '0495 did not consume the current saved mark');

    await wait(() => Boolean(get('[data-group-select]')), 'No group controls in working files');
    get<HTMLDetailsElement>('[data-author-groups]').open = true;
    const group = await createGroup('抵达准备', ' 起稿 ');
    await addMember(storyId);
    await addMember(from);
    const afterAdd = owner.runtime.workingCopies.authorHead(id);
    await addMember(storyId, '没有需要保存');
    check(owner.runtime.workingCopies.authorHead(id) === afterAdd, 'Duplicate member wrote a revision');
    const reviewGroup = await createGroup('抵达审阅', '校对');
    await addMember(storyId);
    await addMember(unaffected);
    for (const [stage, path, note] of [['起稿', group, from], ['校对', reviewGroup, unaffected]]) {
      select('[data-group-stage-filter]', JSON.stringify(stage));
      check([...get<HTMLSelectElement>('[data-group-select]').options].map(row => row.value).join() === ',' + path,
        'Stage filtering leaked groups from another stage');
      select('[data-group-select]', path);
      await openMember(0, storyPath);
      await openMember(1, note);
    }
    select('[data-group-stage-filter]', '');
    select('[data-group-select]', group);
    const beforeRename = await owner.runtime.previewAuthorFilePack(id);
    input('[data-group-name]', '抵达大纲');
    input('[data-group-stage]', '');
    await groupWrite('group-save');
    const renamed = await owner.runtime.previewAuthorFilePack(id);
    const changed = await owner.store.readAuthorRevision(id, renamed.root!.head);
    const renamedGroup = await json(renamed, group);
    check(changed?.changedPaths.join() === group && renamedGroup.name === '抵达大纲'
      && renamedGroup.stage === undefined && renamedGroup.id === (await json(beforeRename, group)).id
      && await renamed.files.find(file => file.path === storyPath)?.bytes.text() === await beforeRename.files.find(file => file.path === storyPath)?.bytes.text(),
      'Renaming or clearing a stage modified assets or changed the stable group ID');
    select('[data-group-stage-filter]', 'null');
    check([...get<HTMLSelectElement>('[data-group-select]').options].map(row => row.value).join() === ',' + group,
      'Cleared stage did not appear under the unset filter');
    select('[data-group-stage-filter]', '');
    select('[data-group-select]', group);
    choose(from);
    await wait(() => Boolean(get('[data-org-move]')), 'The saved Markdown was not ready');
    const peerStore = Store.openGameLibrary('organization-workfiles');
    const preview = await owner.runtime.previewAuthorFilePack(id);
    const file = (path: string, value: unknown) => ({ path,
      expectedFileRevision: preview.files.find(file => file.path === path)?.fileRevision ?? null,
      file: { path, kind: 'json' as const, bytes: new Blob([JSON.stringify(value)]) } });
    const peerGroup = await json(preview, group);
    const peerRoot = await peerStore.commitAuthorFiles(id, { expected: preview.root!, files: [
      file(assoc, { entries: [{ ...row, label: '另一窗口保留的资料' }] }),
      file(annotations, { entries: [{ id: 'comment', source: { path: from }, text: '注释' }] }),
      file(group, { ...peerGroup, name: '另一窗口的意群', reviewer: '保留' }),
    ] });
    input('[data-group-name]', '旧窗口不应覆盖');
    await groupWrite('group-save', '另一窗口');
    check((await json(await owner.runtime.previewAuthorFilePack(id), group)).name === '另一窗口的意群',
      'A stale group form overwrote the committed group');
    get<HTMLInputElement>('[data-org-move]').value = to;
    action('move');
    await wait(() => feedback().includes('待保存编辑'), 'Earlier unresolved group conflict did not block a dependent move');
    const still = await owner.runtime.previewAuthorFilePack(id);
    check(still.root?.head === peerRoot.head && still.files.some(file => file.path === from)
      && !still.files.some(file => file.path === to) && (await json(still, assoc)).entries[0].target.path === from
      && (await json(still, releaseRule)).files[from] === 'exclude', 'Failed move published a partial revision');
    get('[data-author-reload]').click();
    const preferSaved = '[data-author-conflict-choice="saved"]';
    await wait(() => !get<HTMLButtonElement>(preferSaved)?.hidden, 'Reload did not expose the unresolved local group draft');
    get<HTMLButtonElement>(preferSaved).click();
    await wait(() => owner.runtime.workingCopies.authorHead(id) === peerRoot.head
      && !owner.runtime.workingCopies.isDirty(id) && Boolean(get('[data-org-move]')),
      'Explicitly accepting the saved group did not unblock the move');
    get<HTMLInputElement>('[data-org-move]').value = to;
    action('move');
    await wait(() => get<HTMLSelectElement>('[data-working-file]')?.value === to && feedback().includes('已提交'),
      'Move did not select the new file');
    await peerStore.close();
    const moved = await owner.runtime.previewAuthorFilePack(id);
    const revision = await owner.store.readAuthorRevision(id, moved.root!.head);
    const expectedChanges = [from, to, assoc, releaseRule, annotations, group].sort().join();
    check(moved.root?.head === peerRoot.head + 1 && revision?.changedPaths.slice().sort().join() === expectedChanges,
      'The path, links and rules were not written in one author revision');
    const movedLink = (await json(moved, assoc)).entries[0];
    check(movedLink.id === row.id && movedLink.target.path === to && movedLink.label === '另一窗口保留的资料'
      && (await json(moved, group)).members[1].path === to && (await json(moved, group)).reviewer === '保留'
      && moved.files.find(file => file.path === reviewGroup)?.fileRevision === renamed.files.find(file => file.path === reviewGroup)?.fileRevision
      && (await json(moved, annotations)).entries[0].source.path === to
      && (await json(moved, releaseRule)).files[to] === 'exclude' && !(from in (await json(moved, releaseRule)).files)
      && await moved.files.find(file => file.path === to)?.bytes.text() === body
      && await moved.files.find(file => file.path === unaffected)?.bytes.text() === '保留'
      && moved.files.find(file => file.path === storyPath)?.fileRevision === marked.files.find(file => file.path === storyPath)?.fileRevision,
      'The move changed unrelated content, stale paths or original bytes');

    const release = await owner.runtime.exportAuthorArchive(id, 'runtime');
    check(release.report?.inputs.find(input => input.recordId === id)?.decisions
      .some(rule => rule.path === to && rule.reason === 'marked' && rule.action === 'exclude'),
      'Release used the old annotated path');
    const editable = await owner.runtime.exportAuthorArchive(id, 'editing');
    const archive = await readArchive(new Blob([new Uint8Array(editable.bytes)]));
    check(archive.kind === 'editable', 'Organization did not export as an editing archive');
    const importedId = await owner.runtime.registerEditableArchive(archive.prepared, '2').catch(e=>{throw new Error('archive reimport: '+String(e));});
    { const adopted = await owner.runtime.applyWorkspaceConfiguration({ enabledIds: [baseId, importedId, companionId], order: owner.runtime.getPackConfiguration().order }, true); check(adopted.ok, adopted.message); }
    const imported = await owner.runtime.previewAuthorFilePack(importedId);
    check(importedId !== id && (await json(imported, assoc)).entries[0].target.path === to
      && imported.files.some(file => file.path === to) && (await json(imported, releaseRule)).files[to] === 'exclude',
      'Editing ZIP did not preserve relative links and release marks');
    modal.close();
    openFiles(controls, owner.runtime, importedId);
    await wait(() => Boolean(get('[data-working-file]')), 'Did not reopen the imported package');
    await wait(() => Boolean(get('[data-group-select]')), 'Reimport is missing group controls');
    select('[data-group-stage-filter]', 'null');
    select('[data-group-select]', group);
    await openMember(0, storyPath);
    await openMember(1, to);
    select('[data-group-stage-filter]', JSON.stringify('校对'));
    select('[data-group-select]', reviewGroup);
    await openMember(0, storyPath);
    await openMember(1, unaffected);
    choose(storyPath);
    await wait(() => get('[data-org-action="open"]')?.dataset.orgValue === to, 'Reimported Story did not resolve the local Markdown');
    action('open');
    await wait(() => Boolean(get('[data-org-mark]')), 'Did not open the reimported Markdown');
    get<HTMLSelectElement>('[data-org-mark]').value = 'allow';
    action('mark');
    await wait(() => feedback().includes('已提交') && get<HTMLSelectElement>('[data-org-mark]')?.value === 'allow', 'Allow did not save');
    const allowed = await owner.runtime.exportAuthorArchive(importedId, 'runtime');
    const ordinary = await readArchive(new Blob([new Uint8Array(allowed.bytes)]));
    check(ordinary.kind === 'runtime' && await ordinary.prepared.files.find(file => file.path === to)?.bytes.text() === body
      && !ordinary.prepared.files.some(file => file.path.startsWith('.author/')), 'Release did not use the reimported marked path');

    modal.close();
    const applied = await owner.runtime.applyWorkspaceConfiguration({
      enabledIds: [baseId, importedId, companionId], order: owner.runtime.getPackConfiguration().order,
    }, true);
    check(applied.ok, applied.message);
    const root = document.body.appendChild(document.createElement('main'));
    const controller = new Controller(owner.runtime, root);
    try {
      const savedDescriptionKey = 'arona-clicker.workbench-descriptions';
      const browserBody = body.replace(/\r\n/g, '\n');
      const textSelector = '[data-author-markdown]';
      const launchSelector = '[data-workbench-open-markdown]';
      const updateMarkdown = (value: string) => {
        const target = get<HTMLTextAreaElement>(textSelector);
        target.value = value;
        target.dispatchEvent(new Event('input', { bubbles: true }));
      };
      controller.editor.openWorldBrowser(true);
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(get(launchSelector)), 'Markdown launch was missing from real work files');
      choose(to);
      get<HTMLButtonElement>(launchSelector).click();
      await wait(() => get<HTMLTextAreaElement>(textSelector)?.value === browserBody, 'Markdown source did not open in a real tab');
      const mdTabs = () => controller.editor.browseInstances.snapshot().instances.filter(tab => tab.providerKey === 'author-markdown');
      const first = controller.editor.browseInstances.active!;
      const oldOpen = controller.editor.workbench.tool('author-markdown')!.open!;
      const id = first.resourceKey!;
      const request = { origin: 'instance-link', sourceKey: 'pack:' + importedId, declarationPath: to,
        resource: { providerKey: 'author-markdown', kind: 'markdown', resourceKey: id, id } } as const;
      updateMarkdown(browserBody + '\nTab A');
      check((get<HTMLButtonElement>('[data-editor-workspace-action="duplicate"]').click(), mdTabs().length === 2), 'Cannot duplicate authored Markdown');
      const second = controller.editor.browseInstances.active!;
      check(get<HTMLTextAreaElement>(textSelector).value === browserBody, 'Duplicate reused another view buffer');
      updateMarkdown(browserBody + '\nTab B');
      check(controller.editor.activateEditorBrowseInstance(first.id) && get<HTMLTextAreaElement>(textSelector).value.endsWith('Tab A'),
        'Switching Markdown tabs exchanged unsubmitted input');
      const writes = owner.runtime.workingCopies;
      const originalSaveAction = writes.saveAction.bind(writes);
      let release!: () => void;
      const waitForStorage = new Promise<void>(resolve => { release = resolve; });
      let submissions = 0;
      writes.saveAction = async ticket => { submissions++; await waitForStorage; return originalSaveAction(ticket); };
      try {
        get<HTMLButtonElement>('[data-markdown-save]').click();
        await wait(() => submissions === 1, 'Markdown save never reached its author action');
        check(controller.editor.activateEditorBrowseInstance(second.id) && controller.editor.activateEditorBrowseInstance(first.id),
          'Markdown could not switch away and back during the accepted write');
        get<HTMLButtonElement>('[data-markdown-save]').click();
        check(submissions === 1, 'Returning to Markdown resubmitted the exact accepted write');
        release();
        await wait(() => Boolean(get('[data-markdown-status]')?.textContent?.includes('已保存')), 'Missing Markdown durable save receipt');
      } finally { release(); writes.saveAction = originalSaveAction; }
      const savedMarkdown = await owner.runtime.previewAuthorFilePack(importedId);
      check((await savedMarkdown.files.find(file => file.path === to)?.bytes.text())?.endsWith('Tab A'), 'Markdown did not persist its exact source');
      check(controller.editor.activateEditorBrowseInstance(second.id), 'Cannot return to duplicate Markdown');
      await wait(() => get<HTMLTextAreaElement>(textSelector)?.readOnly, 'Stale Markdown draft was not fenced');
      check(get<HTMLTextAreaElement>(textSelector).value.endsWith('Tab B'), 'Conflict destroyed the original local draft');
      const closeTab = (tab: typeof first) => get<HTMLButtonElement>(
        '[data-editor-workspace-action="close"][data-editor-instance="' + tab.id + '"]').click();
      closeTab(second);
      get<HTMLButtonElement>('[data-modal-action="cancel-close"]').click();
      check(mdTabs().length === 2 && get<HTMLTextAreaElement>(textSelector).value.endsWith('Tab B')
        && !controller.editor.authorMarkdownRegistration.release(), 'Cancel close lost draft or allowed live withdrawal');
      closeTab(second);
      get<HTMLButtonElement>('[data-modal-action="save-view"]').click();
      await wait(() => Boolean(get('[data-author-close-status]')?.textContent?.includes('不能覆盖')), 'Conflicting save-and-close was not visibly rejected');
      get<HTMLButtonElement>('[data-modal-action="discard-view"]').click();
      const descriptionsWithMarkdown = localStorage.getItem(savedDescriptionKey)!;
      check(descriptionsWithMarkdown.includes('author-markdown'), 'Markdown was not saved as a workbench descriptor');
      const restoredRoot = document.body.appendChild(document.createElement('main'));
      const restored = new Controller(owner.runtime, restoredRoot);
      try {
        restored.editor.openWorldBrowser(true);
        await wait(() => restoredRoot.querySelector<HTMLTextAreaElement>(textSelector)?.value?.endsWith('Tab A') === true,
          'Restored Markdown did not open the exact persisted resource');
      } finally { restored.destroy(); restoredRoot.remove(); }
      check(controller.editor.activateEditorBrowseInstance(first.id), 'Cannot return to first Markdown view');
      updateMarkdown(browserBody);
      get<HTMLButtonElement>('[data-markdown-save]').click();
      await wait(() => Boolean(get('[data-markdown-status]')?.textContent?.includes('已保存')), 'Could not restore test fixture content');
      closeTab(first);
      check(!mdTabs().length, 'Closing Markdown did not dispose its instances');
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(get(launchSelector)), 'Could not capture old Markdown launcher');
      choose(to);
      const oldLauncher = get<HTMLButtonElement>(launchSelector);
      check(controller.editor.authorMarkdownRegistration.release(), 'Could not withdraw the closed Markdown Provider');
      oldLauncher.click();
      check(!mdTabs().length && controller.modal.isOpen(), 'Retired launcher reopened the Markdown tool');
      controller.modal.close();
      localStorage.setItem(savedDescriptionKey, descriptionsWithMarkdown);
      const absentRoot = document.body.appendChild(document.createElement('main'));
      const absent = new Controller(owner.runtime, absentRoot);
      try {
        check(absent.editor.authorMarkdownRegistration.release(), 'Cannot configure absent Provider in real host');
        absent.editor.openWorldBrowser(true);
        check(!absent.editor.browseInstances.snapshot().instances.some(tab => tab.providerKey === 'author-markdown')
          && !absent.editor.workbench.openResource(request), 'Withdrawn Provider restored a ghost tab');
        openFiles(absent.editor.createAuthorFileActions(), owner.runtime, importedId);
        await wait(() => Boolean(get('[data-working-file]')), 'Intentional raw recovery stopped after withdrawal');
        choose(to);
        check(!get(launchSelector) && get<HTMLTextAreaElement>('[data-working-text]').value === browserBody,
          'Raw recovery became unavailable or kept a retired shortcut');
        absent.modal.close();
      } finally { absent.destroy(); absentRoot.remove(); }
      const replacement = controller.editor.installAuthorMarkdown();
      check(!oldOpen(request) && !mdTabs().length && replacement.release(), 'Retired scoped callback gained rights after reinstall');

      await wait(() => controller.editor.storyEditor.openFromExplorer({ kind: 'story', id: storyId }, 'pack:' + importedId),
        'Story editor could not open the reimported Story');
      // Current documented owner: the adopted pack's working-file tool.
      // The old Story projection footer is not part of the NEO layout.
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(get('[data-working-file]')), 'Working files did not open from Story');
      choose(storyPath);
      await wait(() => get('[data-org-action="open"]')?.dataset.orgValue === to, 'Story entry did not resolve the saved Markdown');
      const storyTab = controller.editor.browseInstances.active!.id;
      const bookmark = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('[data-author-bookmarks] button')]
        .find(button => button.textContent === label);
      await wait(() => Boolean(bookmark('收藏 抵达')), 'Story did not offer a bookmark');
      bookmark('收藏 抵达')!.click();
      await wait(() => Boolean(bookmark('抵达')), 'Bookmark was not saved');
      bookmark('抵达')!.click();
      await wait(() => !controller.modal.isOpen() && controller.editor.browseInstances.active?.id === storyTab,
        'Bookmark did not reuse the open Story tab');
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(get('[data-group-select]')), 'The opened project did not show its saved groups');
      select('[data-group-stage-filter]', JSON.stringify('校对'));
      action('group-search');
      const groupSearch = get<HTMLDialogElement>('[data-author-navi-dialog][open]');
      await wait(() => groupSearch?.querySelector('select')?.selectedOptions[0]?.textContent === '阶段：校对', 'Group search lost its stage preset');
      const stagePicker = groupSearch.querySelector('select')!;
      stagePicker.value = [...stagePicker.options].find(option => option.textContent === '未设阶段')!.value;
      stagePicker.dispatchEvent(new Event('change', { bubbles: true }));
      const groupQuery = groupSearch.querySelector('input')!;
      groupQuery.focus();
      key(groupQuery, 'ArrowDown');
      const groupResult = document.activeElement as HTMLButtonElement;
      check(groupResult.hasAttribute('data-nv-value') && groupSearch.contains(groupResult),
        'Keyboard focus did not move to the filtered group result');
      groupResult.click();
      groupSearch.querySelector<HTMLButtonElement>('[data-nv-confirm]')!.click();
      await wait(() => groupPath() === group && !groupSearch.open, 'Group search did not choose from the new stage');
      action('group-open');
      await wait(() => !controller.modal.isOpen() && controller.editor.browseInstances.active?.id === storyTab,
        'Group member did not reuse the same Story tab');
      check(controller.editor.openAuthorDeclaration(importedId, 'activeStories', entryId), 'Entry could not open from its record');
      const navi = '[data-nv-key="storyId"]';
      const currentId=()=>JSON.parse(get(navi).dataset.navi!).values[0] as string;
      await wait(() => Boolean(root.querySelector(navi+' [data-nv-input]')), 'Entry lacked its NEO Story picker');
      const input = get<HTMLInputElement>(navi+' [data-nv-input]');
      const originalReference = currentId(), originalLabel = input.value;
      const typeStory = (value: string) => {
        const field = get<HTMLInputElement>(navi+' [data-nv-input]');
        field.focus(); field.value = value; field.dispatchEvent(new InputEvent('input', { bubbles: true }));
        return field;
      };
      const cancelQuery = typeStory('unmatched query');
      check(get('.nv-quick'), 'Typing did not open the quick dropdown');
      key(cancelQuery,'Escape');
      check(!get('.nv-quick') && document.activeElement===input && input.value===originalLabel && currentId()===originalReference,
        'Cancelling the dropdown lost focus or changed the current reference');
      typeStory(alternativeId);
      check(Boolean([...document.querySelectorAll('.nv-quick [role=option]')].find(row=>row.textContent?.includes(alternativeId))), 'Quick results lack alternative Story');
      get<HTMLButtonElement>(navi+' [data-nv-pick]').click();
      const full = get<HTMLElement>('.nv-picker');
      check(full?.querySelector('input[type=search]') instanceof HTMLInputElement && full.querySelector<HTMLInputElement>('input[type=search]')?.value===alternativeId,'Advanced picker lost query');
      const result=[...full.querySelectorAll<HTMLButtonElement>('[data-nv-value]')].find(row=>row.dataset.nvValue===alternativeId);
      check(result&&!result.disabled,'Same-record Story could not be selected');
      const previousRevision=owner.runtime.workingCopies.get(importedId)!.revision;
      result.click();
      check(owner.runtime.workingCopies.get(importedId)!.revision===previousRevision,'Browsing a Story unexpectedly saved Entry');
      full.querySelector<HTMLButtonElement>('[data-modal-action="apply"]')!.click();
      await wait(()=>currentId()===alternativeId,'Story picker did not write through Entry field');
      const entryPath = 'story/entries/active/story-materials%3Aactivestory%3Aarrival.json';
      await wait(() => (owner.runtime.workingCopies.savedRevision(importedId) ?? 0) > previousRevision,
        'Story picker did not save the working revision');
      const editedEntry = await json(await owner.runtime.previewAuthorFilePack(importedId), entryPath);
      check(editedEntry.activeStories[0].storyId === alternativeId, 'The saved entry retained its old Story');
      const initNavi='[data-nv-key="availableInits"]';
      get<HTMLButtonElement>('[data-column-action="story-editor-entry-tab:organize"]').click();
      await wait(()=>Boolean(get(initNavi)),'Entry lacked its Init scope picker');
      const initValues=()=>JSON.parse(get(initNavi).dataset.navi!).values as string[];
      const equalInits=(ids:string[])=>JSON.stringify(initValues())===JSON.stringify(ids);
      const typeInit=(value:string)=>{const field=get<HTMLInputElement>(initNavi+' [data-nv-input]');field.focus();field.value=value;field.dispatchEvent(new InputEvent('input',{bubbles:true}));return field;};
      check(equalInits([initId]),'Original Init scope changed');
      typeInit(secondInit);
      [...document.querySelectorAll<HTMLButtonElement>('.nv-quick [role=option]')].find(row=>row.textContent?.includes(secondInit))!.click();
      await wait(()=>equalInits([initId,secondInit]),'Quick Init append failed');
      typeInit(secondInit);
      check([...document.querySelectorAll<HTMLButtonElement>('.nv-quick [role=option]')].find(row=>row.textContent?.includes(secondInit))?.disabled,'Already-selected Init was not disabled');
      get<HTMLButtonElement>(initNavi+' [data-nv-pick]').click();
      const pick=()=>get<HTMLElement>('.nv-picker');
      const changeSearch=(value:string)=>{const field=pick().querySelector<HTMLInputElement>('input[type=search]')!;field.value=value;field.dispatchEvent(new InputEvent('input',{bubbles:true}));};
      const dropInit=(id:string)=>[...pick().querySelectorAll<HTMLButtonElement>('[data-nv-review] [data-drop]')].find(button=>button.dataset.drop===id)!.click();
      const pickInit=(id:string)=>[...pick().querySelectorAll<HTMLButtonElement>('[data-nv-value]')].find(button=>button.dataset.nvValue===id)!.click();
      dropInit(initId);changeSearch(thirdInit);pickInit(thirdInit);
      pick().querySelector<HTMLButtonElement>('[data-nv-cancel]')!.click();
      check(equalInits([initId,secondInit]),'Cancelling advanced Init selection wrote temporary state');
      get<HTMLButtonElement>(initNavi+' [data-nv-pick]').click();dropInit(initId);changeSearch(thirdInit);pickInit(thirdInit);changeSearch(secondInit);
      const beforeInitRevision=owner.runtime.workingCopies.get(importedId)!.revision;
      pick().querySelector<HTMLButtonElement>('[data-modal-action="apply"]')!.click();
      await wait(()=>equalInits([secondInit,thirdInit]),'Advanced Init scope did not retain the selection across queries');
      await wait(()=>(owner.runtime.workingCopies.savedRevision(importedId)??0)>beforeInitRevision,'Advanced Init scope did not save');
      check(owner.runtime.workingCopies.get(importedId)!.revision===beforeInitRevision+1,'Advanced Init scope committed multiple changes');
      check(JSON.stringify((await json(await owner.runtime.previewAuthorFilePack(importedId),entryPath)).activeStories[0].availableInits)===JSON.stringify([secondInit,thirdInit]),'Saved Init scope did not match selection');
      get<HTMLButtonElement>(initNavi+' [data-nv-pick]').click();dropInit(secondInit);dropInit(thirdInit);
      pick().querySelector<HTMLButtonElement>('[data-modal-action="apply"]')!.click();
      await wait(()=>equalInits([]),'Empty Init scope did not return to all worlds');
      get<HTMLButtonElement>('[data-column-action="story-editor-entry-tab:basic"]').click();
      await wait(()=>Boolean(get(navi)),'Entry did not return to its basic page');
      controller.modal.close();
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, companionId);
      await wait(() => Boolean(get('[data-working-file]')), 'Companion working files did not open');
      choose(unaffected);
      await wait(() => Boolean(bookmark('收藏 ' + unaffected)), 'Companion note did not offer a bookmark');
      bookmark('收藏 ' + unaffected)!.click();
      controller.modal.close();
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(bookmark(unaffected)), 'The other loaded record was not reachable from bookmarks');
      bookmark(unaffected)!.click();
      await wait(() => get<HTMLTextAreaElement>('[data-working-text]')?.value === '另一包的同路径资料',
        'Bookmark resolved the same path in the wrong pack');
      const movedNote = 'notes/moved-keep.md';
      const storageKey = 'acprogram.author-bookmarks.v1';
      const savedBookmarks = localStorage.getItem(storageKey);
      const setItem = Storage.prototype.setItem;
      try {
        Storage.prototype.setItem = function (key, value) {
          if (key === storageKey) throw new DOMException('Bookmark write blocked', 'QuotaExceededError');
          setItem.call(this, key, value);
        };
        await wait(() => Boolean(get('[data-org-move]')), 'Could not move the bookmarked companion note');
        get<HTMLInputElement>('[data-org-move]').value = movedNote;
        action('move');
        await wait(() => feedback().includes('收藏更新失败'), 'The move did not report the local bookmark failure');
        await wait(() => Boolean(get('[data-author-bookmarks]')?.textContent?.includes(unaffected + '（已失效）')),
          'The original bookmark was hidden after the local write failed');
        check(!bookmark(unaffected) && bookmark('抵达'), 'A failed write left a stale bookmark openable or hid another bookmark');
        const moved = await owner.runtime.previewAuthorFilePack(companionId);
        check(!moved.files.some(file => file.path === unaffected)
          && await moved.files.find(file => file.path === movedNote)?.bytes.text() === '另一包的同路径资料',
          'The bookmark failure discarded the committed Markdown move');
        check(localStorage.getItem(storageKey) === savedBookmarks, 'The failed write changed the saved bookmarks');
      } finally { Storage.prototype.setItem = setItem; }
      const movedAgain = 'notes/recreated.md';
      await wait(() => Boolean(bookmark('收藏 ' + movedNote)), 'The moved file could not be bookmarked');
      bookmark('收藏 ' + movedNote)!.click();
      await wait(() => Boolean(bookmark(movedNote)), 'The new bookmark was not saved');
      get<HTMLInputElement>('[data-org-move]').value = movedAgain;
      action('move');
      await wait(() => Boolean(bookmark(movedAgain)), 'The bookmark did not follow a confirmed move');
      controller.modal.close();
      const copies = owner.runtime.workingCopies;
      const saveCompanion = async (change: Parameters<typeof copies.write>[2][number]) =>
        copies.flush(copies.write(companionId, copies.get(companionId)!.revision, [change]));
      await saveCompanion({ path: movedAgain, text: '原资料续写' });
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(bookmark(movedAgain)), 'Editing a note invalidated its bookmark');
      bookmark(movedAgain)!.click();
      await wait(() => get<HTMLTextAreaElement>('[data-working-text]')?.value === '原资料续写',
        'The bookmark did not open the edited note');
      controller.modal.close();
      await saveCompanion({ path: movedAgain, text: null });
      await saveCompanion({ path: movedAgain, create: true, text: '原资料续写' });
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(get('[data-author-bookmarks]')?.textContent?.includes(movedAgain + '（已失效）')),
        'The old bookmark was not marked missing after deletion and same-path recreation');
      check(!bookmark(movedAgain), 'The old bookmark would open the replacement with identical text');
      controller.modal.close();
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, companionId);
      await wait(() => Boolean(get('[data-working-file]')), 'Could not reopen the companion file view');
      choose(movedAgain);
      await wait(() => Boolean(bookmark('收藏 ' + movedAgain)), 'The replacement could not be bookmarked separately');
      bookmark('收藏 ' + movedAgain)!.click();
      await wait(() => Boolean(bookmark(movedAgain)), 'The replacement bookmark did not become usable');
      controller.modal.close();
      const itemPath = 'items/story-materials%3Aitem%3Asupply.json';
      await wait(() => controller.editor.openAuthorDeclaration(importedId, 'items', itemId, itemPath),
        'Saved item could not open from the source-qualified workbench target');
      const itemTab = controller.editor.browseInstances.active!.id;
      check(controller.editor.setActiveEditorExplorer('world') && controller.editor.locateActiveEditorResource('type')
        && controller.editor.workbench.activeExplorerType === 'economy' && controller.editor.browseInstances.active?.id === itemTab,
      'Locating an editable item changed its instance or failed to reveal the economy row');
      const stack = root.querySelector<HTMLInputElement>('[data-neo-entity-field="maxStack"]')!;
      const saveItem = root.querySelector<HTMLButtonElement>('[data-neo-entity-save]')!;
      const beforeInvalidStack = owner.runtime.workingCopies.get(importedId)!;
      stack.value = '-2';
      stack.dispatchEvent(new Event('input', { bubbles: true }));
      saveItem.click();
      check(root.querySelector('[data-neo-entity-status]')?.textContent?.includes('正整数'),
        'Invalid stacks were not rejected at the real editor');
      check(owner.runtime.workingCopies.get(importedId) === beforeInvalidStack && stack.value === '-2',
        'Local validation mutated the working revision or discarded the invalid input');
      const corrected = root.querySelector<HTMLInputElement>('[data-neo-entity-field="maxStack"]')!;
      corrected.value = '12';
      corrected.dispatchEvent(new Event('input', { bubbles: true }));
      root.querySelector<HTMLButtonElement>('[data-neo-entity-save]')!.click();
      await wait(() => (owner.runtime.workingCopies.savedRevision(importedId) ?? 0) > beforeInvalidStack.revision,
        'The item did not commit a newer durable revision').catch(e=>{throw new Error(String(e)+' / '+root.querySelector('[data-neo-entity-status]')?.textContent);});
      const savedItem = await json(await owner.runtime.previewAuthorFilePack(importedId), itemPath);
      check(savedItem.items[0].maxStack === 12, 'The item editor did not persist the corrected stack');
      const createItem = root.querySelector<HTMLButtonElement>('[data-item-create]')!;
      const targetPack = root.querySelector<HTMLSelectElement>('[data-item-pack]')!;
      const itemKey = root.querySelector<HTMLInputElement>('[data-item-key]')!;
      const itemName = root.querySelector<HTMLInputElement>('[data-item-name]')!;
      createItem.closest('details')!.open = true;
      targetPack.value = importedId;
      check(targetPack.value === importedId, 'The item form did not offer the writable source');
      itemKey.value = 'supply';
      itemName.value = '重复新增草稿';
      root.querySelector<HTMLTextAreaElement>('[data-item-description]')!.value = '核对定义 ID';
      const savedItemRevision = owner.runtime.workingCopies.get(importedId)!.revision;
      createItem.click();
      check(root.querySelector('[data-item-create-error]')?.textContent?.includes('定义 ID 已存在')
        && document.activeElement === itemKey,
        'Creating a duplicate item did not report the duplicate ID');
      check(owner.runtime.workingCopies.get(importedId)!.revision === savedItemRevision
        && controller.editor.browseInstances.active?.id === itemTab && itemName.value === '重复新增草稿',
        'A duplicate item consumed the draft, replaced the tab, or changed the working revision');
      check(owner.runtime.registry.storyEntries.get(entryId)?.storyId === storyId,
        'Saving the author reference prematurely changed the running Entry');
      const released = await owner.runtime.exportAuthorArchive(importedId, 'runtime');
      const releasedStory = await readArchive(new Blob([new Uint8Array(released.bytes)]));
      check(releasedStory.kind === 'runtime' && !releasedStory.prepared.files.some(file => file.path.startsWith('.author/'))
        && await releasedStory.prepared.files.find(file => file.path === to)?.bytes.text() === body,
        'The final release lost the allowed notes or exposed author files');
      check(releasedStory.prepared.parsed.manifest.dependencies?.includes('materials-companion')
        && await releasedStory.prepared.files.find(file => file.path === asset)?.bytes.text() === svg,
        'The release lost the dependency or changed the referenced asset');
      const companionRelease = await owner.runtime.exportAuthorArchive(companionId, 'runtime');
      const releasedCompanion = await readArchive(new Blob([new Uint8Array(companionRelease.bytes)]));
      check(releasedCompanion.kind === 'runtime', 'The declared dependency did not export as an ordinary package');
      const installed = await open('organization-release-clean');
      windows.push(installed);
      const dependencyId = await installed.runtime.registerZipSource(releasedCompanion.prepared);
      const releaseId = await installed.runtime.registerZipSource(releasedStory.prepared);
      check(!installed.runtime.getRunningPackId('story-materials'), 'Importing a release exposed it before enabling');
      const releaseRun = await installed.runtime.applyWorkspaceConfiguration({
        enabledIds: [installed.runtime.getPackCatalog().entries.find(row=>row.modName==='base')!.id, dependencyId, releaseId], order: installed.runtime.getPackConfiguration().order,
      }, true);
      check(releaseRun.ok && installed.runtime.getRunningPackId('story-materials') === releaseId
        && installed.runtime.getRunningPackId('materials-companion') === dependencyId
        && installed.runtime.registry.storyEntries.get(entryId)?.storyId === alternativeId
        && installed.runtime.registry.items.get(itemId)?.maxStack === 12,
        'The ordinary release did not run with the new Story reference and item: ' + releaseRun.message);
      check(controller.editor.setActiveEditorExplorer('datapacks'), 'Could not open package settings explorer');
      const setting = () => root.querySelector<HTMLButtonElement>('[data-config-name="affectionConfig"][data-config-pack="' + importedId + '"]');
      await wait(()=>Boolean(setting()), 'The adopted editing record lacked its package settings');
      setting()!.click();
      const settingTab = controller.editor.browseInstances.active!.id;
      const settingValue = () => root.querySelector<HTMLInputElement>('[data-setting-scalar="maxLevel"]')!;
      await wait(()=>Boolean(settingValue()),'Could not load structured package settings');
      const initialSetting = settingValue().value;
      settingValue().value = '-1';
      settingValue().dispatchEvent(new Event('input', { bubbles: true }));
      const closeSetting = () => root.querySelector<HTMLButtonElement>(
        '[data-editor-workspace-action="close"][data-editor-instance="' + settingTab + '"]')!.click();
      const confirmClose = window.confirm;
      try {
        closeSetting();
        get<HTMLButtonElement>('[data-modal-action="cancel-close"]').click();
        check(controller.editor.browseInstances.active?.id === settingTab && settingValue().value === '-1',
          'Cancelling did not preserve the package settings draft');
        closeSetting();
        get<HTMLButtonElement>('[data-modal-action="discard-view"]').click();
        check(!controller.editor.browseInstances.get(settingTab), 'Discarding did not close the settings tab');
        setting()!.click();
        await wait(()=>Boolean(settingValue()),'Setting failed to reopen');
        check(settingValue().value === initialSetting, 'Discarded settings leaked into the next tab');
      } finally { window.confirm = confirmClose; }
      check(controller.editor.openAuthorDeclaration(importedId, 'activeStories', entryId), 'Could not reopen Entry before scope change');
      await wait(() => Boolean(root.querySelector(navi)), 'Entry did not restore its Story picker');
      typeStory(storyId);
      const stale = [...document.querySelectorAll<HTMLButtonElement>('.nv-quick [role=option]')]
        .find(button => button.textContent?.includes(storyId));
      check(stale, 'No original Story choice to test after unload');
      const unloaded = await owner.runtime.applyWorkspaceConfiguration({
        enabledIds: [baseId, companionId], order: owner.runtime.getPackConfiguration().order,
      }, true);
      check(unloaded.ok, 'The Entry source could not be disabled: ' + unloaded.message);
      stale.click();
      const disabledFiles=(await owner.store.pinAuthorFiles([importedId])).get(importedId)!;
      check(JSON.parse(await disabledFiles.files.find(f=>f.path===entryPath)!.bytes!.text()).activeStories[0].storyId === alternativeId,
        'An old Story result wrote into a disabled Entry');
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, companionId);
      await wait(() => Boolean(get('[data-author-bookmarks]')?.textContent?.includes('抵达（未装载）')),
        'A disabled bookmark was not retained with its source state');
      check(!bookmark('抵达'), 'A disabled bookmark remained actionable');
      controller.modal.close();
      const enabledAgain = await owner.runtime.applyWorkspaceConfiguration({
        enabledIds: [baseId, importedId, companionId], order: owner.runtime.getPackConfiguration().order,
      }, true);
      check(enabledAgain.ok, enabledAgain.message);
      const editingExport = await owner.runtime.exportAuthorArchive(companionId, 'editing');
      const runtimeExport = await owner.runtime.exportAuthorArchive(companionId, 'runtime');
      const editingZip = await readArchive(new Blob([new Uint8Array(editingExport.bytes)]));
      const runtimeZip = await readArchive(new Blob([new Uint8Array(runtimeExport.bytes)]));
      check(editingZip.kind === 'editable' && runtimeZip.kind === 'runtime', 'Bookmark test produced the wrong archive types');
      const importedCompanion = await owner.runtime.registerEditableArchive(editingZip.prepared, '2');
      const storedRows = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as { record: string }[];
      check(importedCompanion !== companionId && storedRows.some(row => row.record === companionId)
        && storedRows.every(row => row.record !== importedCompanion), 'An imported record inherited the original local bookmarks');
      check([...editingZip.prepared.files, ...runtimeZip.prepared.files].every(file => !file.path.includes('bookmark')),
        'An archive exposed the local bookmarks');
      const restarted = await open();
      windows.push(restarted);
      check(restarted.runtime.getRunningPackId('story-materials') === importedId && restarted.runtime.getRunningPackId('materials-companion') === companionId, 'The restarted runtime did not restore the enabled sources');
      const restartRoot = document.body.appendChild(document.createElement('main'));
      const reopened = new Controller(restarted.runtime, restartRoot);
      try {
        openFiles(reopened.editor.createAuthorFileActions(), restarted.runtime, companionId);
        await wait(() => Boolean(bookmark(movedAgain) && bookmark('抵达')), 'Bookmarks did not return in a fresh runtime after re-enable');
        bookmark(movedAgain)!.click();
        await wait(() => get<HTMLTextAreaElement>('[data-working-text]')?.value === '原资料续写',
          'The fresh runtime did not open the saved replacement bookmark');
      } finally { reopened.destroy(); restartRoot.remove(); }
    } finally { controller.destroy(); root.remove(); }

    const beforeDamage = await owner.runtime.previewAuthorFilePack(importedId);
    const annotationsFile = beforeDamage.files.find(file => file.path === annotations)!;
    const noteFile = beforeDamage.files.find(file => file.path === to)!;
    const damageRoot = await owner.runtime.saveAuthorFilePack(beforeDamage, { expected: beforeDamage.root!, files: [
      { path: annotations, expectedFileRevision: annotationsFile.fileRevision,
        file: { path: annotations, kind: 'json', bytes: new Blob(['{"formatVersion":99,"entries":[]}']) } },
      { path: to, expectedFileRevision: noteFile.fileRevision, file: null },
    ] });
    const damaged = await readOrganization(await owner.runtime.previewAuthorFilePack(importedId));
    check(damaged.stories.some(story => story.address.id === storyId)
      && damaged.diagnostics.some(issue => issue.includes(annotations) && issue.includes('格式'))
      && damaged.diagnostics.some(issue => issue.includes(assoc) && issue.includes(to))
      && damaged.groups.find(item => item.path === group)?.members[1].resolved === undefined,
    'Broken author files and dangling links hid healthy declarations or lacked addresses');
    openFiles(controls, owner.runtime, importedId);
    await wait(() => Boolean(get('[data-group-select]')), 'No groups after reopening the damaged project');
    get('[data-author-reload]').click();
    await wait(() => owner.runtime.workingCopies.authorHead(importedId) === damageRoot.head
      && Boolean(get('[data-group-select]')), 'Did not read the latest saved group members');
    select('[data-group-select]', group);
    check(!get('[data-org-action="group-open"][data-org-value="1"]')
      && get('[data-author-group-fields]').textContent?.includes(to), 'Missing member did not show its saved address');
    get('[data-org-action="group-remove"][data-org-value="1"]').click();
    await wait(() => groupFeedback().includes('已提交') && !get('[data-author-group-fields]').inert, 'Could not remove the broken member');
    check((await json(await owner.runtime.previewAuthorFilePack(importedId), group)).members.length === 1,
      'Removing a member did not update the group');
    const confirm = window.confirm;
    window.confirm = () => true;
    try {
      select('[data-group-select]', reviewGroup);
      await groupWrite('group-delete');
    } finally { window.confirm = confirm; }
    const withoutGroup = await owner.runtime.previewAuthorFilePack(importedId);
    check(!withoutGroup.files.some(file => file.path === reviewGroup) && withoutGroup.files.some(file => file.path === unaffected)
      && withoutGroup.files.some(file => file.path === storyPath), 'Deleting a group deleted a member file');
  } finally {
    modal.close();
    modal.dispose();
    for (const { runtime, store } of windows) { runtime.dispose(); await store.close(); }
  }
}
