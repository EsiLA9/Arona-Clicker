import type { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import type { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import type { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import type { changeWorkingDefinitions, createWorkingDefinitionFile, removeWorkingDefinitionFile } from '../../../src/data-services/datapack/working-definitions';
import type { readWorkingProject } from '../../../src/data-services/datapack/working-copy';
import type { openPackWorkingFiles } from '../../../src/ui/workspace/pack-working-files';
import type { ModalManager } from '../../../src/ui/interaction/modal';

export async function exerciseCapacity(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, readProject: typeof readWorkingProject,
  createFile: typeof createWorkingDefinitionFile, removeFile: typeof removeWorkingDefinitionFile,
  change: typeof changeWorkingDefinitions, openFiles: typeof openPackWorkingFiles, Modal: typeof ModalManager) {
  function check(value: unknown, message: string): asserts value {
    if (!value) throw new Error(message);
  }
  const store = Store.openGameLibrary('p11-capacity');
  async function runtimeFor(connection: IndexedDbPackSnapshotStore) {
    const runtime = new Runtime();
    await runtime.restorePackManager(connection);
    return runtime;
  }
  const runtime = await runtimeFor(store);
  const seed = await runtime.createEmptyAuthorEditingPack({ modId: 'file-dialog', versionId: '1' });
  check(seed.ok && seed.packRecordId, seed.message);
  const modal = new Modal();
  const controls = { modal, refresh() {}, toast(message: string) { throw new Error(message); },  blocked:()=>false, prepareNavigation:()=>()=>true, editorOpen:()=>false, markdownProvider:()=>undefined, openResource:()=>false, openDeclaration:()=>false };
  const configuration=runtime.getPackConfiguration();
  const adopted=await runtime.applyWorkspaceConfiguration({...configuration,enabledIds:[...configuration.enabledIds,seed.packRecordId]},true);
  check(adopted.ok,adopted.message);
  await runtime.openAuthoringWorkingView(seed.packRecordId);
  openFiles(controls, runtime, seed.packRecordId);
  await new Promise(resolve => setTimeout(resolve, 0));
  const initIdField = document.querySelector<HTMLInputElement>('[data-author-init-id]')!;
  initIdField.closest('details')!.open = true;
  const initName = document.querySelector<HTMLInputElement>('[data-author-init-name]')!;
  const initDescription = document.querySelector<HTMLTextAreaElement>('[data-author-init-description]')!;
  const addInit = document.querySelector<HTMLButtonElement>('[data-modal-action="create-init"]')!;
  initIdField.value = 'start';
  initName.value = '南站';
  addInit.click();
  check(document.activeElement === initDescription && initDescription.matches('[aria-invalid="true"]')
    && initName.value === '南站' && /description/.test(document.querySelector('[data-author-init-error]')?.textContent ?? '')
    && (await store.readAuthorPack(seed.packRecordId))?.head === 0, 'missing Init description changed state or lost focus');
  initDescription.value = '从这里出发';
  addInit.click();
  await runtime.workingCopies.flush(runtime.workingCopies.get(seed.packRecordId)!);
  const verifiedInit = await store.readAuthorFile(seed.packRecordId,'world/inits/file-dialog%3Ainit%3Astart.json',1);
  check((await store.readAuthorRevision(seed.packRecordId, 1))?.changedPaths.slice().sort().join() === 'datapack.json,world/inits/file-dialog%3Ainit%3Astart.json'
    && document.querySelector<HTMLSelectElement>('[data-working-file]')?.value === 'world/inits/file-dialog%3Ainit%3Astart.json'
    && verifiedInit && JSON.parse(await verifiedInit.bytes.text()).inits[0]?.description === '从这里出发',
  'new Init was not saved and selected by the normal file dialog');
  modal.close();
  modal.dispose();
  const example = await runtime.createEmptyAuthorEditingPack({ modId: 'new-files', versionId: '1' });
  check(example.ok && example.packRecordId, example.message);
  const empty = await openStoredAuthor(runtime, example.packRecordId);
  const storyId = 'new-files:story:arrival';
  const entryId = 'new-files:activestory:arrival';
  const entry = { id: entryId, storyId, availableInits: [], activation: { kind: 'active' } };
  const story = change(runtime.workingCopies, empty.recordId, empty.revision, [
    { kind: 'add', path: '', table: 'stories', id: storyId, value: { id: storyId, name: 'Arrival', nodes: [] } },
    { kind: 'add', path: '', table: 'activeStories', id: entryId, value: entry },
    { kind: 'add', path: '', table: 'storyDirectories', id: 'new-files:storydirectory:harbor', value: { id: 'new-files:storydirectory:harbor', name: 'Harbor' } },
    { kind: 'add', path: '', table: 'passivePools', id: 'new-files:passivepool:daily', value: { id: 'new-files:passivepool:daily', name: 'Daily', children: [] } },
  ]);
  await runtime.workingCopies.flush(story);
  check([...(await store.readAuthorRevision(story.recordId, 1))?.changedPaths ?? []].sort().join()
    === 'datapack.json,story/directories/new-files%3Astorydirectory%3Aharbor.json,story/entries/active/new-files%3Aactivestory%3Aarrival.json,story/pools/new-files%3Apassivepool%3Adaily.json,story/stories/new-files%3Astory%3Aarrival.json',
  'story domain batch did not make independent files');
  const converted = change(runtime.workingCopies, story.recordId, story.revision, [
    { kind: 'remove', path: 'story/entries/active/new-files%3Aactivestory%3Aarrival.json', table: 'activeStories', id: entryId },
    { kind: 'add', path: '', table: 'passiveStories', id: entryId, value: { ...entry, activation: { kind: 'random', weight: 1, repeatable: false } } },
  ]);
  await runtime.workingCopies.flush(converted);
  check((await store.readAuthorRevision(story.recordId, 2))?.changedPaths.slice().sort().join() === 'datapack.json,story/entries/active/new-files%3Aactivestory%3Aarrival.json,story/entries/passive/new-files%3Aactivestory%3Aarrival.json',
    'entry activation change did not move the declaration to the new table');
  const renamedStoryId = 'new-files:story:arrival-updated';
  const renamed = change(runtime.workingCopies, story.recordId, converted.revision, [
    { kind: 'remove', path: 'story/stories/new-files%3Astory%3Aarrival.json', table: 'stories', id: storyId },
    { kind: 'add', path: '', table: 'stories', id: renamedStoryId, value: { id: renamedStoryId, name: 'Arrival', nodes: [] } },
  ]);
  await runtime.workingCopies.flush(renamed);
  const untouched = (await store.readAuthorRevision(story.recordId, 3))?.files.find(file => file.path === 'story/entries/passive/new-files%3Aactivestory%3Aarrival.json');
  check(untouched?.fileRevision === 2, 'changing the story identity rewrote the referencing Entry');
  const id = 'new-files:spot:beacon';
  const path = 'world/spots/new-files%3Aspot%3Abeacon.json';
  const beacon = { id, name: 'Beacon', description:'灯塔设备', areaId:'new-files:area:harbor', purchaseOptions:[], tags:[] };
  const first = createFile(runtime.workingCopies, renamed, 'spots', beacon);
  await runtime.workingCopies.flush(first);
  const copied = await runtime.createAuthorEditingPack(example.packRecordId, '2');
  check(copied.ok && copied.packRecordId, copied.message);
  const baseline = await openStoredAuthor(runtime,copied.packRecordId);
  const second = createFile(runtime.workingCopies, baseline, 'spots', { id: 'new-files:spot:dock', name: 'Dock', description:'码头设备', areaId:'new-files:area:harbor', purchaseOptions:[], tags:[] });
  await runtime.workingCopies.flush(second);
  const changed = runtime.workingCopies.write(second.recordId, second.revision, [{ path, text: JSON.stringify({spots:[{...beacon,name:'Moved'}]}) }]);
  await runtime.workingCopies.flush(changed);
  await runtime.workingCopies.restoreBaselineFile(changed, path);
  const restored = await store.readAuthorFile(second.recordId, path, 3);
  check(restored && (await restored.bytes.text()).includes('Beacon')
    && (await store.readAuthorRevision(second.recordId, 3))?.changedPaths.join() === path, 'restore changed more than the entity file');
  const deleted = removeFile(runtime.workingCopies, runtime.workingCopies.get(second.recordId)!, path);
  await runtime.workingCopies.flush(deleted);
  check((await store.readAuthorRevision(second.recordId, 4))?.files.every(file => file.path !== path), 'entity deletion did not remove its file');
  const undo = runtime.workingCopies.undo(second.recordId)!;
  await runtime.workingCopies.flush(undo.copy);
  check((await store.readAuthorRevision(second.recordId, 5))?.files.some(file => file.path === path && file.fileRevision === 5), 'undo did not restore the file');
  const peerStore = Store.openGameLibrary('p11-capacity');
  try {
    const peer = await runtimeFor(peerStore);
    await openStoredAuthor(peer,second.recordId);
    const edit = (owner: AronaClickerRuntime, name: string, description?: string) => owner.workingCopies.edit(second.recordId, path,
      JSON.stringify({ spots: [{ ...beacon, name, description:description ?? beacon.description }] }));
    const remote = edit(runtime, 'Beacon', 'Published description');
    const local = edit(peer, 'Local name');
    await runtime.workingCopies.flush(remote);
    const stale = await Promise.allSettled([peer.workingCopies.flush(local)]);
    check(stale[0].status === 'rejected', 'same-record revision check let a stale writer through');
    const rawConflict = await peer.workingCopies.reconcileAuthorView(second.recordId);
    check(rawConflict.conflicts[0]?.path === path, 'whole-file writing did not require explicit review');
    const kept = await peer.workingCopies.reconcileAuthorView(second.recordId, { ...rawConflict, keepLocal: true });
    const decided = await store.readAuthorFile(second.recordId, path, 7);
    check(!kept.conflicts.length && decided && !(await decided.bytes.text()).includes('Published description')
      && (await decided.bytes.text()).includes('Local name'), 'explicit choice merged other fields instead of keeping the whole local file');
    await runtime.workingCopies.reconcileAuthorView(second.recordId);
    const savedName = edit(runtime, 'Published name', 'Published description');
    const unsavedName = edit(peer, 'Keep this input', 'Published description');
    await runtime.workingCopies.flush(savedName);
    const failed = await Promise.allSettled([peer.workingCopies.flush(unsavedName)]);
    check(failed[0].status === 'rejected', 'same-field write was not rejected');
    const compared = await peer.workingCopies.reconcileAuthorView(second.recordId);
    check(compared.conflicts[0]?.path === path && compared.conflicts[0].local?.includes('Keep this input')
      && compared.conflicts[0].saved?.includes('Published name'), 'read-only review did not expose both whole-file values');
    await peer.workingCopies.reconcileAuthorView(second.recordId, { ...compared, keepLocal: true });
    const reconciled = await store.readAuthorFile(second.recordId, path, 9);
    check(reconciled && (await reconciled.bytes.text()).includes('Keep this input'), 'explicit conflict choice did not save');
  } finally { await peerStore.close(); }
  const created = await runtime.createEmptyAuthorEditingPack({ modId: 'capacity', versionId: '1' });
  check(created.ok && created.packRecordId, created.message);
  const recordId = created.packRecordId;
  const initial = await runtime.packManager.previewAuthorFilePack(recordId);
  const make = (table: string, type: string, count: number) => Array.from({ length: count }, (_, i) => ({
    path: `${table === 'stories' ? 'story' : 'world'}/${table}/${i}.json`, kind: 'json' as const,
    bytes: new Blob([JSON.stringify({ [table]: [{ id: `capacity:${type}:${i}`, name: `${type} ${i}` }] })]),
  }));
  const assetPath = 'assets/size.ogg';
  await runtime.packManager.saveAuthorFilePack(initial, { expected: initial.root!, files: [
    ...make('stories', 'story', 3000), ...make('areas', 'area', 100),
    { path: assetPath, kind: 'asset' as const, bytes: new Blob([new Uint8Array(4 * 1024 * 1024)]) },
  ].map(file => ({ path: file.path, expectedFileRevision: null, file })) });
  await store.close();
  const reopened = Store.openGameLibrary('p11-capacity');
  try {
    const reader = await runtimeFor(reopened);
    const reopenedEntity = await openStoredAuthor(reader,second.recordId);
    check(reopenedEntity.baseline.some(file => file.path === path) && reopenedEntity.baseline.some(file => file.path === 'world/spots/new-files%3Aspot%3Adock.json'),
      'reopen did not retain both independent entity files');
    const start = performance.now();
    const view = await openStoredAuthor(reader,recordId);
    const project = await readProject(view);
    const cold = performance.now() - start;
    check(project.definitions.length >= 3100, `only indexed ${project.definitions.length} declarations`);
    check(!project.files.find(file => file.path === assetPath)?.bytes, 'author index read the contents of an unrelated asset');
    const hotStart = performance.now();
    check(await readProject(await openStoredAuthor(reader,recordId)) === project, 'same revision rebuilt its project index');
    const hot = performance.now() - hotStart;
    const target = make('stories', 'story', 1)[0];
    const saveStart = performance.now();
    const edited = reader.workingCopies.write(recordId, view.revision, [{ path: target.path, text: await target.bytes.text() + '\n' }]);
    await reader.workingCopies.flush(edited);
    const save = performance.now() - saveStart;
    const updated = await readProject(edited);
    const unrelatedValue = (source: typeof project) => source.definitions.find(row => row.source.path === 'story/stories/1.json')!.value;
    check(unrelatedValue(project) === unrelatedValue(updated), 'unchanged entity file was decoded again on another file save');
    const revision = await reopened.readAuthorRevision(recordId, 2);
    check(revision?.changedPaths.join() === target.path && revision.files.find(file => file.path === assetPath)?.fileRevision === 1,
      'single-file save duplicated an asset or changed unrelated files');
    return `capacity ${recordId} r1→r2, 3000 Story + 100 Area + 4 MiB asset: cold ${Math.round(cold)} ms, cached ${hot.toFixed(1)} ms, single-file save ${Math.round(save)} ms`;
  } finally { await reopened.close(); }
}


// The following deliberately invalid/incomplete declarations belong to a persistence
// fixture, not an adopted editor source. Exercise the real library's file owner.
async function openStoredAuthor(runtime: AronaClickerRuntime,id:string) {
  const library=runtime.packManager;
  const owner=library.getPack(id);
  const existing=runtime.workingCopies.get(id);
  if(existing)return existing;
  const preview=await library.previewAuthorFilePack(id);
  return runtime.workingCopies.attachAuthorPreview(preview,{
    save:(base,commit)=>library.saveAuthorFileAction(base,commit),
    readBatch:batch=>library.readAuthorBatch(batch),
    protectSwitchDraft:request=>library.protectAuthorSwitchDraft(request),
    reload:()=>library.previewAuthorFilePack(id),
  },()=>library.getPack(id)===owner);
}
