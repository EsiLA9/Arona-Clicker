import { prepareAuthorDeclarationRestore } from '../../src/data-services/authoring/author-declaration-restore';
import { createAuthorEditorHistory } from '../../src/ui/workspace/author-editor-history';
import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { applyContentChange, planContentChange } from '../../src/data-services/authoring/content-change-plan';
import type { ActiveStoryEntry } from '../../src/data-services/contracts/story-entry';
import type { ContentRead, ContentQuery } from '../../src/data-services/authoring/content-query';
import { serializeArchiveJson } from '../../src/data-services/archive/archive-writer';
import { createProductPackageLibrary } from '../../src/arona-clicker/content/package-library';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { traceWorkingDeclaration, workingDeclarationWitness, workingFileText } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions } from '../../src/data-services/datapack/working-definitions';
import { createEditorBrowseInstanceManager } from '../../src/ui/workspace/editor-browse-instances';
import { documentSeed, duplicateEntitySeed, observeEntityInputs, saveEntity, setEntityInput, type EntityDraft } from '../../src/ui/workspace/entity-document';
import type { WorkbenchToolState } from '../../src/ui/workspace/editor-browse-instances';

const story = 'scene:story:arrival';
const entry = 'scene:activestory:arrival';
const subject = { table: 'stories', key: story };
const sourcePath = 'story/arrival.json';
const entryPath = 'entries/arrival.json';
const itemPath = 'items/sample.json';
const sample = { id:'scene:item:postcard', name:'Postcard', description:'old', type:'material', rarity:'common', maxStack:10, useEffects:[] };
const arrival = { id:story,name:'Arrival',startContext:{type:'area',areaId:'scene:area:arrival'},nodes:[] };
const entryDef: ActiveStoryEntry = { id: entry, storyId: story, availableInits: [],
  triggerCondition: { type: 'AND', conditions: [] }, activation: { kind: 'active' } };
function result<T>(answer: ContentRead<T>): T {
  if (answer.status !== 'ok') throw new Error(answer.reason);
  return answer.value;
}

async function fixture(run: (context: Awaited<ReturnType<typeof prepareFixture>>) => Promise<void>,withPeer=false) {
  const context = await prepareFixture(withPeer);
  try { await run(context); }
  finally {
    context.runtime.workingCopies.forgetAuthorView(context.id);
    context.runtime.dispose();
    await context.store.close();
  }
}

async function prepareFixture(withPeer=false) {
  const library = createProductPackageLibrary();
  const runtime = new AronaClickerRuntime({ packageLibrary: library });
  const store = new IndexedDbPackSnapshotStore('working-content-query', undefined, undefined, new IDBFactory());
  await runtime.restorePackManager(store);
  const created = await runtime.createEmptyAuthorEditingPack({ modId: 'scene', versionId: '1' });
  if (!created.ok || !created.packRecordId) throw new Error(created.message);
  const id = created.packRecordId;
  // Adopt only the empty, valid source before injecting intentionally incomplete
  // author data. Subsequent writes are author revisions, not new game adoption.
  let otherId:string|undefined;
  if(withPeer){
    const other=await runtime.createEmptyAuthorEditingPack({modId:'other',versionId:'1'});
    expect(other.ok,other.message).toBe(true);otherId=other.packRecordId!;
  }
  const plan=library.configuration();
  const adopted=await runtime.applyWorkspaceConfiguration({enabledIds:[...plan.enabledIds,id,...(otherId?[otherId]:[])],order:plan.order},true);
  expect(adopted.ok,adopted.message).toBe(true);
  const working = runtime.workingCopies;
  const r0 = await runtime.openAuthoringWorkingView(id);
  const base = working.writeFrom(r0, [
    { path: sourcePath, create: true, text: serializeArchiveJson({ stories: [arrival] }) },
    { path: entryPath, create: true, text: serializeArchiveJson({ activeStories: [entryDef] }) },
    { path: itemPath, create: true, text: serializeArchiveJson({ items: [sample] }) },
  ]);
  await working.flush(base);
  const open = async (enabledIds = [id], focus = [id]) => {
    const opened = await runtime.openWorkingContentQuery(focus, { enabledIds, order: runtime.getPackConfiguration().order });
    if (opened.kind !== 'ready') throw new Error(opened.reason);
    return opened.query;
  };
  return { runtime, store, library, id, otherId:otherId!, base, working, open };
}

function site(query: ContentQuery, recordId: string, key = subject) {
  return result(query.declaration(recordId, key)).rows[0].at;
}


it('shares a signed cross-file move across views, and publishes undo only after its exact durable write', () => fixture(async ({ store, id, working, open, base }) => {
  const destinationPath = 'story/part2.json';
  const query = await open();
  const witness = workingDeclarationWitness(base);
  const moved = applyContentChange(working, planContentChange(working, query, {kind:'move-declaration', occurrence:site(query,id), destinationPath}));
  await working.saveAction(working.actionTicket(moved)!);
  const durable = (await store.readAuthorPack(id))!;
  const commit = store.commitAuthorAction.bind(store);
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  const interception = vi.spyOn(store, 'commitAuthorAction').mockImplementationOnce(async (...args) => {
    await blocked; return commit(...args);
  });
  const notices: string[] = [];
  let current = moved;
  const history = createAuthorEditorHistory(working,id,{
    current: expected => !expected || current === expected,
    accept: copy => { current = copy; },
    announce: message => notices.push(message),
  });
  try {
    history.move('undo');
    const inverse = current;
    expect(inverse.revision).toBeGreaterThan(moved.revision);
    expect(notices.at(-1)).toBe('正在保存');
    expect(history.blocked()).toBe(true);
    expect(traceWorkingDeclaration(inverse,witness,{...subject,path:sourcePath})).toMatchObject({status:'continuous',path:sourcePath});
    expect((await store.readAuthorPack(id))?.head).toBe(durable.head);
    history.move('redo');
    expect(current).toBe(inverse);
    release();
    await vi.waitFor(() => expect(notices.at(-1)).toMatch(/^已保存/));
    expect(history.blocked()).toBe(false);
    expect((await store.readAuthorRevision(id,durable.head+1))?.changedPaths.slice().sort()).toEqual(['datapack.json',sourcePath,destinationPath].sort());
    expect(result((await open()).declaration(id,subject)).rows[0].source).toMatchObject({path:sourcePath});
    history.move('redo');
    await vi.waitFor(() => expect(notices.at(-1)).toMatch(/^已保存/));
    expect(result((await open()).declaration(id,subject)).rows[0].source).toMatchObject({path:destinationPath});
    expect(workingFileText(current,current.baseline.find(file=>file.path===entryPath)!)).toContain(story);
    history.move('undo');
    await vi.waitFor(() => expect(notices.at(-1)).toMatch(/^已保存/));
    const fresh = working.writeFrom(current,[{path:sourcePath,text:serializeArchiveJson({stories:[{...arrival,name:'new operation'}]})}]);
    await working.flush(fresh);
    expect(working.redo(id)).toBeUndefined();
  } finally { release(); history.dispose(); interception.mockRestore(); }
}));

it('retains an old tab input through a same-ID replacement, atomic move+ref rewrite, pending save, undo and redo', () => fixture(async ({ runtime, store, id, working, open, base }) => {
  const identity = { record: id, table:'items' as const, key:sample.id, source:'scene', label:sample.name };
  const tabModel = createEditorBrowseInstanceManager();
  const opener = tabModel.openTarget(documentSeed(identity), () => ({ ok:true, value:undefined }));
  if (!opener.ok) throw new Error(opener.message);
  const first = (opener.value.state as WorkbenchToolState).tool as EntityDraft;
  setEntityInput(first, { ...identity, revision:base.revision, path:itemPath, value:sample }, 'name', 'old tab unsent', base);
  const dupe = tabModel.duplicate(opener.value.id, from => ({ ok:true, value:duplicateEntitySeed(from.state as WorkbenchToolState) }));
  if (!dupe.ok) throw new Error(dupe.message);
  expect(tabModel.activeId).toBe(dupe.value.id);
  const substitute = { ...sample, maxStack:999 };
  const replacement = changeWorkingDefinitions(working,id,base.revision,[
    { kind:'replace', path:itemPath, table:'items', id:sample.id, value:substitute },
  ]);
  await working.flush(replacement);
  const oldHead = (await store.readAuthorPack(id))!.head;
  const destinationPath = 'story/second-part.json';
  const renamedKey = 'scene:story:arrival-changed';
  const query = await open();
  const plan = planContentChange(working, query, { kind:'rename-story', occurrence:site(query,id), newKey:renamedKey, destinationPath });
  expect(plan.status).toBe('ready');
  if (plan.status !== 'ready') throw new Error(plan.status === 'blocked' ? plan.reasons.join('\n') : 'Empty plan');
  expect(plan.rewrites.map(change => change.path).sort()).toEqual([sourcePath,entryPath].sort());
  const moved = applyContentChange(working,plan);
  const row = async (path: string, key: string): Promise<unknown> => {
    const preview = (await store.pinAuthorFiles([id])).get(id)!;
    const file = preview.files.find(file => file.path === path);
    return file && JSON.parse(await file.bytes.text())[key];
  };
  const ready: Array<() => void> = [];
  const stopped = [0,1].map(i => new Promise<void>(resolve => { ready[i] = resolve; }));
  const commit = store.commitAuthorAction.bind(store);
  const capture = vi.spyOn(store,'commitAuthorAction')
    .mockImplementationOnce(async (...args) => { await stopped[0]; return commit(...args); })
    .mockImplementationOnce(async (...args) => { await stopped[1]; return commit(...args); }).mockImplementation(commit);
  let active = moved;
  const notices: string[] = [];
  const history = createAuthorEditorHistory(working,id,{current: copy => !copy || copy===active,
    accept: copy => { active = copy; }, announce: message => notices.push(message) });
  try {
    const moveWrite = working.saveAction(working.actionTicket(moved)!);
    await vi.waitFor(() => expect(capture).toHaveBeenCalledTimes(1));
    expect(result((await open()).declaration(id,{table:'stories',key:renamedKey})).rows[0].source).toMatchObject({path:destinationPath});
    expect(await row(entryPath,'activeStories')).toEqual([entryDef]);
    expect(await row(destinationPath,'stories')).toBeUndefined();
    history.move('undo'); // accepted while the move is writing; cannot become durable first
    const inverse = active;
    expect(inverse.revision).toBeGreaterThan(moved.revision);
    expect(notices.at(-1)).toBe('正在保存');
    history.move('redo');
    expect(active).toBe(inverse);
    expect((await store.readAuthorPack(id))?.head).toBe(oldHead);

    ready[0]();
    expect(await moveWrite).toMatchObject({status:'saved'});
    await vi.waitFor(() => expect(capture).toHaveBeenCalledTimes(2));
    expect((await store.readAuthorPack(id))?.head).toBe(oldHead+1);
    expect(await row(entryPath,'activeStories')).toEqual([{...entryDef,storyId:renamedKey}]);
    expect(await row(destinationPath,'stories')).toEqual([{...arrival,id:renamedKey}]);
    expect(await row(sourcePath,'stories')).toEqual([]);

    ready[1]();
    await vi.waitFor(() => expect(notices.at(-1)).toMatch(/^已保存/));
    expect((await store.readAuthorPack(id))?.head).toBe(oldHead+2);
    expect(await row(entryPath,'activeStories')).toEqual([entryDef]);
    expect(await row(sourcePath,'stories')).toEqual([arrival]);
    expect(await row(destinationPath,'stories')).toBeUndefined();
    history.move('redo');
    await vi.waitFor(() => expect(notices.at(-1)).toMatch(/^已保存/));
    expect((await store.readAuthorPack(id))?.head).toBe(oldHead+3);
    expect(await row(entryPath,'activeStories')).toEqual([{...entryDef,storyId:renamedKey}]);

    expect(tabModel.activate(opener.value.id, () => ({ok:true,value:undefined})).ok).toBe(true);
    expect(first.inputs.get('name')?.text).toBe('old tab unsent');
    expect(() => saveEntity(working,first)).toThrow(/已修改/);
    expect(await row(itemPath,'items')).toEqual([substitute]);
    expect(working.get(id)).toBe(active);
    working.forgetAuthorView(id);
    const reopened = await runtime.openAuthoringWorkingView(id);
    expect(reopened).not.toBe(active);
    expect(result((await open()).declaration(id,{table:'stories',key:renamedKey})).rows[0].source).toMatchObject({path:destinationPath});
    expect(await row(entryPath,'activeStories')).toEqual([{...entryDef,storyId:renamedKey}]);
    expect(() => saveEntity(working,first)).toThrow(/已修改/);
  } finally {
    ready.forEach(release => release());
    history.dispose();
    capture.mockRestore();
  }
}));

it('keeps the durable move atomic on rejected undo, then retries the same proposal without leaking to another pack', () => fixture(async ({ runtime, store, working, id, otherId, open }) => {
  const otherCopy = await runtime.openAuthoringWorkingView(otherId);
  const otherBefore = await store.readAuthorPack(otherId);
  const destinationPath = 'story/part2.json';
  const query = await open();
  let current = applyContentChange(working,planContentChange(working, query,{kind:'move-declaration',occurrence:site(query,id),destinationPath}));
  await working.flush(current);
  const moved = (await store.readAuthorPack(id))!;
  const commit = store.commitAuthorAction.bind(store);
  const hook = vi.spyOn(store,'commitAuthorAction')
    .mockRejectedValueOnce(new DOMException('quota','QuotaExceededError')).mockImplementation(commit);
  const notices: string[] = [];
  const history = createAuthorEditorHistory(working,id,{
    current: expected=> !expected || expected === current,
    accept: copy=> {current=copy;},
    announce: message=> notices.push(message),
  });
  try {
    history.move('undo');
    const inverse = current;
    await vi.waitFor(()=>expect(notices.at(-1)).toMatch(/^保存失败/));
    const preview = await store.readAuthorPack(id);
    expect(preview?.head).toBe(moved.head);
    expect(await store.readAuthorRevision(id,moved.head+1)).toBeFalsy();
    expect(working.redo(id)).toBeUndefined();
    expect(history.retry(inverse)).toBe(true);
    await vi.waitFor(()=>expect(notices.at(-1)).toMatch(/^已保存/));
    expect(current).toBe(inverse);
    expect((await store.readAuthorPack(id))?.head).toBe(moved.head+1);
    expect(result((await open()).declaration(id,subject)).rows[0].source).toMatchObject({path:sourcePath});
    expect(await store.readAuthorPack(otherId)).toEqual(otherBefore);
    expect(working.get(otherId)).toBe(otherCopy);
    expect(working.undo(otherId)).toBeUndefined();
  } finally {history.dispose(); hook.mockRestore();}
},true));

it('keeps the very declaration being moved from inheriting an unfinished input, even after undo', () => fixture(async ({ id, working, open, base }) => {
  const identity = { record:id, table:'items' as const, key:sample.id, source:'scene', label:sample.name };
  const activeInput = documentSeed(identity).state.tool as EntityDraft;
  setEntityInput(activeInput, { ...identity, revision:base.revision, path:itemPath, value:sample }, 'name', 'unfinished on old path', base);
  const release = working.subscribe(id, copy => observeEntityInputs(activeInput, copy));
  const nextPath = 'items/other.json';
  try {
    const query = await open();
    const moved = applyContentChange(working, planContentChange(working, query, { kind:'move-declaration',
      occurrence:site(query,id,{table:'items',key:sample.id}), destinationPath:nextPath }));
    expect(traceWorkingDeclaration(moved,workingDeclarationWitness(base),{path:itemPath,table:'items',key:sample.id}))
      .toEqual({status:'continuous',path:nextPath});
    expect(activeInput.inputs.get('name')).toMatchObject({addressLost:true,text:'unfinished on old path'});
    expect(()=>saveEntity(working,activeInput)).toThrow(/已修改/);
    await working.flush(moved);
    const back = working.undo(id)!;
    await working.flush(back.copy);
    expect(result((await open()).declaration(id,{table:'items',key:sample.id})).rows[0].source).toMatchObject({path:itemPath});
    expect(()=>saveEntity(working,activeInput)).toThrow(/已修改/);
    expect(activeInput.inputs.get('name')?.text).toBe('unfinished on old path');
  } finally { release(); }
}));

it('restores exact historical, baseline and binary bytes without overwriting a concurrent edit', () => fixture(async ({ runtime, store, library, id, working, base }) => {
  const rawPath = 'notes/raw.json';
  const binPath = 'assets/raw.png';
  const siblingPath = 'notes/other.json';
  const raw = Uint8Array.from([239,187,191, ...new TextEncoder().encode('{\r\n"x":"中文","x":"重复"}\r\n')]);
  const invalid = Uint8Array.from([123, 255, 125, 13, 10]);
  const binary = Uint8Array.from([137, 80, 0, 255]);
  const replacement = Uint8Array.from([2, 0, 3, 254]);
  const encoder = new TextEncoder();
  working.forgetAuthorView(id);
  const root = (await store.readAuthorPack(id))!;
  const seed = await store.commitAuthorFiles(id, {expected:root, files:[
    {path:rawPath,expectedFileRevision:null,file:{path:rawPath,kind:'json',bytes:new Blob([raw])}},
    {path:binPath,expectedFileRevision:null,file:{path:binPath,kind:'asset',bytes:new Blob([binary])}},
    {path:siblingPath,expectedFileRevision:null,file:{path:siblingPath,kind:'json',bytes:new Blob(['{}'])}},
  ]});
  const corrupt = await store.commitAuthorFiles(id, {expected:seed, files:[
    {path:rawPath,expectedFileRevision:seed.head,file:{path:rawPath,kind:'json',bytes:new Blob([invalid])}},
    {path:binPath,expectedFileRevision:seed.head,file:{path:binPath,kind:'asset',bytes:new Blob([replacement])}},
  ]});
  const read = async (path:string) => {
    const row = (await store.pinAuthorFiles([id])).get(id)!.files.find(f=>f.path===path)!;
    return new Uint8Array(await row.bytes.arrayBuffer());
  };
  const initial = await runtime.openAuthoringWorkingView(id);
  await expect(runtime.restoreAuthorEditorFile(id,rawPath,999)).rejects.toThrow(/r999/);
  expect(working.get(id)).toBe(initial);
  await runtime.restoreAuthorEditorFile(id,rawPath,seed.head);
  expect(await read(rawPath)).toEqual(raw);
  await working.flush(working.undo(id)!.copy);
  expect(await read(rawPath)).toEqual(invalid);
  await working.flush(working.redo(id)!.copy);
  expect(await read(rawPath)).toEqual(raw);
  await runtime.restoreAuthorEditorFile(id,binPath,seed.head);
  expect(await read(binPath)).toEqual(binary);
  await working.flush(working.undo(id)!.copy);
  expect(await read(binPath)).toEqual(replacement);
  await working.flush(working.redo(id)!.copy);
  expect(await read(binPath)).toEqual(binary);
  const prior = working.get(id)!;
  const restore = runtime.restoreAuthorEditorFile(id,rawPath,corrupt.head);
  const edit = working.writeFrom(prior,[{path:rawPath,text:'{"corrected":"中文"}\r\n'}]);
  await expect(restore).rejects.toThrow(/变化/);
  await working.flush(edit);
  expect(await read(rawPath)).toEqual(encoder.encode('{"corrected":"中文"}\r\n'));
  const restoreWithNeighbor = runtime.restoreAuthorEditorFile(id,rawPath,corrupt.head);
  working.writeFrom(working.get(id)!, [{path:siblingPath,text:'{"keep":"neighbor"}'}]);
  await restoreWithNeighbor;
  expect(await read(rawPath)).toEqual(invalid);
  expect(await read(siblingPath)).toEqual(encoder.encode('{"keep":"neighbor"}'));
  working.forgetAuthorView(id);
  const opened = await runtime.openAuthoringWorkingView(id);
  expect(new Uint8Array(await opened.baseline.find(f=>f.path===rawPath)!.blob!.arrayBuffer())).toEqual(invalid);
  expect(await read(binPath)).toEqual(binary);
  // The record baseline excludes the later additions. Don't synthesize absent original bytes.
  await expect(working.restoreBaselineFile(opened,rawPath)).rejects.toThrow(/基线/);
  expect(working.get(id)).toBe(opened);
  expect(base.revision).toBeLessThan(opened.revision);
  const copied = await runtime.createAuthorEditingPack(id,'2');
  expect(copied.ok).toBe(true);
  const cloneId = copied.packRecordId!;
  await expect(runtime.openAuthoringWorkingView(cloneId)).rejects.toThrow();
  const preview=await library.previewAuthorFilePack(cloneId);
  const cloned=await working.attachAuthorPreview(preview,{
    save:(base,commit)=>library.saveAuthorFileAction(base,commit),
    readBatch:batch=>library.readAuthorBatch(batch),
    protectSwitchDraft:request=>library.protectAuthorSwitchDraft(request),
    reload:()=>library.previewAuthorFilePack(cloneId),
  });
  const edited = working.writeFrom(cloned,[{path:rawPath,text:'{"new":"说明"}'}]);
  await working.flush(edited);
  const disk = (await store.readAuthorPack(cloneId))!;
  const cloneBytes = async () => {
    const file = (await store.pinAuthorFiles([cloneId])).get(cloneId)!.files.find(f=>f.path===rawPath)!;
    return new Uint8Array(await file.bytes.arrayBuffer());
  };
  await expect(runtime.readAuthorEditorFileVersion(cloneId,rawPath,'baseline')).rejects.toThrow();
  const original = await library.readAuthorFileAt(cloneId,rawPath,preview.root!.baseline);
  expect(new Uint8Array(await original.bytes.arrayBuffer())).toEqual(invalid);
  expect(working.get(cloneId)).toBe(edited);
  expect(await cloneBytes()).toEqual(encoder.encode('{"new":"说明"}'));
  expect(runtime.hasAuthorEditorFileVersion(cloneId, rawPath, 'trial' as never)).toBe(false);
  await expect(runtime.readAuthorEditorFileVersion(cloneId,rawPath,'trial' as never)).rejects.toThrow();
  const other = working.writeFrom(edited,[{path:itemPath,text:'{"other":"a different draft"}'}]);
  await expect(working.restoreAuthorBytes(edited,rawPath,async()=>original,()=>false,{stageOnly:true})).rejects.toThrow(/变化/);
  expect(working.get(cloneId)).toBe(other);
  const next=await working.restoreAuthorBytes(edited,rawPath,async()=>original,()=>true,{stageOnly:true});
  expect(next.changes[itemPath]).toBe(other.changes[itemPath]);
  expect((await store.readAuthorPack(cloneId))!.head).toBe(disk.head);
  expect(working.get(cloneId)).toBe(next);
  const undone=working.undo(cloneId)!.copy;
  expect(workingFileText(undone,undone.baseline.find(file=>file.path===rawPath)!)).toBe('{"new":"说明"}');
  await working.flush(undone);
  const redone=working.redo(cloneId)!.copy;
  await working.flush(redone);
  expect(await cloneBytes()).toEqual(invalid);
  await expect(runtime.restoreAuthorEditorFile(cloneId,rawPath,'applied' as never)).rejects.toThrow();
  expect(await cloneBytes()).toEqual(invalid);
  await working.restoreAuthorBytes(working.get(cloneId)!,rawPath,()=>library.readAuthorFileAt(cloneId,rawPath,disk.head));
  expect(await cloneBytes()).toEqual(encoder.encode('{"new":"说明"}'));
  working.forgetAuthorView(cloneId);

}));

it('restores precisely one declaration, retaining neighbor bytes and input across two observers, undo, redo and reopen',
  () => fixture(async ({ runtime, id, base, working, store }) => {
  const neighborId = 'scene:item:ticket';
  const neighbor = { ...sample, id: neighborId, name: 'B3' };
  const initial = '\uFEFF{\r\n  "items": [\r\n    ' + JSON.stringify(sample)
    + ',\r\n    ' + JSON.stringify(neighbor) + '\r\n  ],\r\n  "futureField": {"preserve_literally": 3.50}\r\n}\r\n';
  const current = { ...sample, name: 'A3', description: 'only in A3' };
  const a3 = working.writeFrom(base, [{ path:itemPath, text:initial.replace(JSON.stringify(sample), JSON.stringify(current)) }], [
    { path:itemPath, table:'items', id:sample.id, field:'maxStack', original:'10', raw:'{unclosed', baseRevision:base.revision },
    { path:itemPath, table:'items', id:neighborId, field:'description', original:'"old"', raw:'pending neighbor', baseRevision:base.revision },
  ]);
  await working.flush(a3);
  const stamp = working.workingStamp(a3)!;
  const key = { mod:'scene', type:'items', id:sample.id } as const;
  const { description: _, ...a1 } = current;
  const old = { ...a1, name:'A1', maxStack:2, futureTargetField:true };
  const choice = { key, mode:'baseline' as const, value:old,
    source:{ ...stamp, label:'上一大版本 r0', path:'historical/a.json' } };
  const prepare = () => prepareAuthorDeclarationRestore(working, choice, { isCurrent:() => true });
  const commit = vi.spyOn(store, 'commitAuthorAction');
  const cancelled = await prepare();
  expect(cancelled).toMatchObject({name:'A3',sourceLabel:'上一大版本 r0',
    changedFields:expect.arrayContaining(['name','description','maxStack','futureTargetField']),
    pendingInputs:[{field:'maxStack', raw:'{unclosed'}]});
  expect(working.get(id)).toBe(a3);
  cancelled.cancel();
  await expect(cancelled.confirm()).rejects.toThrow(/重新核对/);
  expect(commit).not.toHaveBeenCalled();
  const plan = await prepare();
  const b4 = working.writeFrom(a3, [{ path:itemPath,
    text:a3.changes[itemPath].replace('"B3"', '"B4"') }], undefined, undefined, { coveredPaths:[itemPath], effects:[] });
  const listenerA = vi.fn(), listenerB = vi.fn();
  const offA = working.subscribe(id,listenerA), offB = working.subscribe(id,listenerB);
  try {
    const restored = await plan.confirm();
    expect(restored.changed).toBe(true);
    expect(restored.copy.revision).toBe(b4.revision + 1);
    const expected = b4.changes[itemPath].replace(JSON.stringify(current),JSON.stringify(old));
    expect(restored.copy.changes[itemPath]).toBe(expected);
    expect(restored.copy.fieldInputs).toEqual([b4.fieldInputs![1]]);
    expect(listenerA.mock.calls).toEqual([[restored.copy]]);
    expect(listenerB.mock.calls).toEqual([[restored.copy]]);
    expect(commit).not.toHaveBeenCalled(); // accepted once but not forcibly persisted
    await expect(plan.confirm()).rejects.toThrow(/重新核对/);
    await working.flush(restored.copy);
    const inverse = working.undo(id)!;
    expect(inverse.path).toBe(itemPath);
    expect(inverse.copy.changes[itemPath]).toBe(b4.changes[itemPath]);
    expect(inverse.copy.fieldInputs).toHaveLength(b4.fieldInputs!.length);
    expect(inverse.copy.fieldInputs).toEqual(expect.arrayContaining([...b4.fieldInputs!]));
    await working.flush(inverse.copy);
    const redo = working.redo(id)!;
    expect(redo.copy.changes[itemPath]).toBe(expected);
    expect(redo.copy.fieldInputs).toEqual([b4.fieldInputs![1]]);
    await working.flush(redo.copy);
    const persisted = (await store.pinAuthorFiles([id])).get(id)!;
    const file = persisted.files.find(file=>file.path===itemPath)!;
    expect(new TextDecoder('utf-8', {ignoreBOM:true}).decode(await file.bytes.arrayBuffer())).toBe(expected);
    expect(persisted.recovery?.map(input => [input.declarationId,input.rawInput])).toEqual([[neighborId,'pending neighbor']]);
    expect(persisted.files.some(file=>file.path==='historical/a.json')).toBe(false);
    const priorSession = await prepare();
    working.forgetAuthorView(id);
    const reopened = await runtime.openAuthoringWorkingView(id);
    expect(workingFileText(reopened,reopened.baseline.find(file=>file.path===itemPath)!)).toBe(expected);
    expect(reopened.fieldInputs?.map(input=>[input.id,input.raw])).toEqual([[neighborId,'pending neighbor']]);
    await expect(priorSession.confirm()).rejects.toThrow(/重新核对/);
  } finally { offA(); offB(); commit.mockRestore(); }
}));

it('rejects changed IDs, newer content or pending inputs, stale selections, and ambiguous targets without another write',
  () => fixture(async ({ id, base, working }) => {
  const stamp = working.workingStamp(base)!;
  const key = {mod:'scene',type:'items',id:sample.id} as const;
  const choice = {key,mode:'lastRunnable' as const,value:{...sample,name:'old'},
    source:{...stamp,label:'上次可运行'}};
  let active = true, composing = false;
  const guard = {isCurrent:()=>active, blocked:()=>composing?'先完成当前输入法组字':undefined};
  const prepare = () => prepareAuthorDeclarationRestore(working,choice,guard);
  await expect(prepareAuthorDeclarationRestore(working,{...choice,value:{...sample,id:'scene:item:another'}},guard))
    .rejects.toThrow(/ID/);
  const staleChoice = await prepare();
  active = false;
  await expect(staleChoice.confirm()).rejects.toThrow(/重新核对/);
  active = true;
  const staleValue = await prepare();
  const newer = working.writeFrom(base,[{path:itemPath,text:JSON.stringify({items:[{...sample,name:'A4'}]})}]);
  await expect(staleValue.confirm()).rejects.toThrow(/重新核对/);
  const staleInput = await prepare();
  const draft = working.writeFrom(newer,[],[{path:itemPath,table:'items',id:sample.id,
    field:'name',raw:'later tab input',original:'"A4"',baseRevision:newer.revision}]);
  await expect(staleInput.confirm()).rejects.toThrow(/重新核对/);
  const blocked = await prepare();
  composing = true;
  await expect(blocked.confirm()).rejects.toThrow(/组字/);
  expect(working.get(id)).toBe(draft);
  composing = false;
  const ambiguous = await prepare();
  const duplicates = working.writeFrom(draft,[{path:itemPath,text:JSON.stringify({items:[sample,sample]})}]);
  await expect(ambiguous.confirm()).rejects.toThrow(/不唯一/);
  expect(working.get(id)).toBe(duplicates);
}));

it('updates resourceId, singleton and escaped extras positions without copying the historical location',
  () => fixture(async ({ id, base, working }) => {
  const path = 'current/mixed.json';
  const res = 'scene:resource:points';
  const a = {resourceId:res,label:'R3',wallet:'Global'};
  const alt = {resourceId:'scene:resource:else',label:'Neighbor',wallet:'Global'};
  const a3 = working.writeFrom(base,[{path,create:true,text:JSON.stringify({resourceDefinitions:[alt,a],
    affectionConfig:{enabled:true},extras:{'a/~':{t:'str',v:'X3'},adjacent:{t:'str',v:'unchanged'}}})}]);
  const stamp = working.workingStamp(a3)!;
  const choose = (type:'resourceDefinitions'|'affectionConfig'|'extras', id:string, value:unknown) =>
    prepareAuthorDeclarationRestore(working,{key:{mod:'scene',type,id},mode:'baseline',value,
      source:{...stamp,label:'上一大版本'}},
    {isCurrent:()=>true});
  const r = await choose('resourceDefinitions',res,{resourceId:res,label:'R1',wallet:'InitRun'});
  const s = await choose('affectionConfig','affectionConfig',{enabled:false});
  const x = await choose('extras','a/~',{t:'str',v:'X1'});
  await r.confirm();
  await s.confirm();
  const result = await x.confirm();
  expect(JSON.parse(result.copy.changes[path])).toEqual({
    resourceDefinitions:[alt,{resourceId:res,label:'R1',wallet:'InitRun'}],
    affectionConfig:{enabled:false}, extras:{'a/~':{t:'str',v:'X1'},adjacent:{t:'str',v:'unchanged'}},
  });
  const same = await choose('extras','a/~',{v:'X1',t:'str'});
  expect(await same.confirm()).toEqual({path,changed:false,copy:result.copy});
}));

it('relocates a reviewed declaration by key and rejects an ambiguous raw rewrite or failed acceptance',
  () => fixture(async ({ id, base, working }) => {
  const stamp = working.workingStamp(base)!;
  const target = {mod:'scene',type:'stories',id:story} as const;
  const old = {...arrival,name:'Version 1'};
  const source = {mode:'baseline' as const,key:target,value:old,source:{...stamp,label:'上一大版本'}};
  const guard = {isCurrent:()=>true};
  const plan = await prepareAuthorDeclarationRestore(working,source,guard);
  const movedPath = 'story/destination.json';
  const moved = working.writeFrom(base, [
    {path:sourcePath,text:null},
    {path:movedPath,create:true,text:JSON.stringify({stories:[{...arrival,id:'scene:story:neighbor'},arrival]})},
  ], undefined, undefined, {coveredPaths:[sourcePath,movedPath],
    effects:[{kind:'move',address:{path:sourcePath,table:'stories',key:story},toPath:movedPath}]});
  const restored = await plan.confirm();
  expect(restored.path).toBe(movedPath);
  expect(restored.copy.revision).toBe(moved.revision+1);
  expect(JSON.parse(restored.copy.changes[movedPath]).stories).toEqual([{...arrival,id:'scene:story:neighbor'},old]);
  const revert = {...source,value:arrival};
  const reviewed = await prepareAuthorDeclarationRestore(working,revert,guard);
  const raw = working.writeFrom(restored.copy,[{path:movedPath,text:restored.copy.changes[movedPath].replace('"stories"', '"extra":1,"extra":2,"stories"')}]);
  await expect(reviewed.confirm()).rejects.toThrow(/重复属性/);
  expect(working.get(id)).toBe(raw);
  const fixed = working.writeFrom(raw,[{path:movedPath,text:restored.copy.changes[movedPath]}]);
  const failing = await prepareAuthorDeclarationRestore(working,revert,guard);
  const reject = vi.spyOn(working,'writeFrom').mockImplementationOnce(() => { throw new Error('模拟工作副本拒绝'); });
  try {
    await expect(failing.confirm()).rejects.toThrow(/模拟工作副本拒绝/);
    expect(working.get(id)).toBe(fixed);
    // A failed local acceptance did not partially apply the file or consume this confirmation.
    expect(JSON.parse((await failing.confirm()).copy.changes[movedPath]).stories[1]).toEqual(arrival);
  } finally { reject.mockRestore(); }
}));
