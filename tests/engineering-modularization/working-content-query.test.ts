import { changeWorkingDefinitions } from '../../src/data-services/datapack/working-definitions';
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { applyContentChange, planContentChange } from '../../src/data-services/authoring/content-change-plan';
import type { ActiveStoryEntry } from '../../src/data-services/contracts/story-entry';
import type { ContentRead, ContentQuery } from '../../src/data-services/authoring/content-query';
import { serializeArchiveJson } from '../../src/data-services/archive/archive-writer';
import { PackageLibrary } from '../../src/data-services/datapack/package-library';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { traceWorkingDeclaration, workingDeclarationWitness, workingFileText } from '../../src/data-services/datapack/working-copy';

const story = 'scene:story:arrival';
const entry = 'scene:activestory:arrival';
const subject = { table: 'stories', key: story };
const sourcePath = 'story/arrival.json';
const entryPath = 'entries/arrival.json';
const arrival = { id:story,name:'Arrival',startContext:{type:'area',areaId:'scene:area:arrival'},stages:{},nodes:[] };
const entryDef: ActiveStoryEntry = { id: entry, storyId: story, availableInits: [],
  triggerCondition: { type: 'AND', conditions: [] }, activation: { kind: 'active' } };
function result<T>(answer: ContentRead<T>): T {
  if (answer.status !== 'ok') throw new Error(answer.reason);
  return answer.value;
}

async function fixture(run: (context: Awaited<ReturnType<typeof prepareFixture>>) => Promise<void>) {
  const context = await prepareFixture();
  try { await run(context); }
  finally {
    context.runtime.workingCopies.forgetAuthorView(context.id);
    context.runtime.dispose();
    await context.store.close();
  }
}

async function prepareFixture() {
  const library = new PackageLibrary({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
  const runtime = new AronaClickerRuntime({ packageLibrary: library });
  const store = new IndexedDbPackSnapshotStore('working-content-query', undefined, undefined, new IDBFactory());
  await runtime.restorePackManager(store);
  const created = await runtime.createEmptyAuthorEditingPack({ modId: 'scene', versionId: '1' });
  if (!created.ok || !created.packRecordId) throw new Error(created.message);
  const id = created.packRecordId;
  const working = runtime.workingCopies;
  const r0 = await runtime.openAuthoringWorkingView(id);
  const base = working.writeFrom(r0, [
    { path: sourcePath, create: true, text: serializeArchiveJson({ stories: [arrival] }) },
    { path: entryPath, create: true, text: serializeArchiveJson({ activeStories: [entryDef] }) },
  ]);
  await working.flush(base);
  const open = async (enabledIds = [id], focus = [id]) => {
    const opened = await runtime.openWorkingContentQuery(focus, { enabledIds, order: runtime.getPackConfiguration().order });
    if (opened.kind !== 'ready') throw new Error(opened.reason);
    return opened.query;
  };
  return { runtime, store, library, id, base, working, open };
}

function site(query: ContentQuery, recordId: string, key = subject) {
  return result(query.declaration(recordId, key)).rows[0].at;
}

describe('0561 working report through the runtime', () => {
  it('previews then atomically rewrites a Story key and its bound Entry, without touching the running game', () => fixture(async ({ runtime, store, id, working, open }) => {
    const query = await open();
    const destination = 'scene:story:new_name';
    const plan = planContentChange(working, query, { kind: 'rename-story', occurrence: site(query, id), newKey: destination });
    expect(plan).toMatchObject({ status: 'ready', expected: { recordId: id },
      rewrites: [{ path: entryPath, pointer: '/activeStories/0/storyId' }, { path: sourcePath, pointer: '/stories/0/id' }] });
    const before = await store.readAuthorPack(id);
    const saved = (await runtime.previewAuthorFilePack(id));
    expect(await saved.files.find(file => file.path === sourcePath)?.bytes.text()).toContain(story);
    const copy = applyContentChange(working, plan);
    expect(query.effective(subject).status).toBe('stale');
    expect(runtime.registry.stories.has(destination)).toBe(false);
    expect(workingFileText(copy, copy.baseline.find(file => file.path === entryPath)!)).toContain(destination);
    const action = working.actionTicket(copy)!;
    const receipt = await working.saveAction(action);
    expect(receipt).toMatchObject({ status: 'saved', receipt: { saved: { head: before!.head + 1 } } });
    expect((await store.readAuthorRevision(id, before!.head + 1))?.changedPaths.slice().sort()).toEqual([entryPath, sourcePath]);
    const rebuilt = await open();
    expect(result(rebuilt.effective(subject)).status).toBe('missing');
    expect(result(rebuilt.effective({ table: 'stories', key: destination })).status).toBe('one');
  }));

  it('moves a declaration without changing its logical reference, and rejects stale plans before making a ticket', () => fixture(async ({ store, id, working, open, base }) => {
    const query = await open();
    const witness = workingDeclarationWitness(base);
    const address = { ...subject, path: sourcePath };
    const destinationPath = 'story/part2.json';
    const plan = planContentChange(working, query, { kind: 'move-declaration', occurrence: site(query, id), destinationPath });
    const copy = applyContentChange(working, plan);
    expect(() => applyContentChange(working, plan)).toThrow('过期');
    expect(traceWorkingDeclaration(copy,witness,address)).toEqual({status:'continuous',path:destinationPath});
    const incoming = copy.baseline.find(file => file.path === entryPath)!;
    expect(workingFileText(copy, incoming)).toContain(story);
    await working.flush(copy);
    const root = (await store.readAuthorPack(id))!;
    expect((await store.readAuthorRevision(id, root.head))?.changedPaths).not.toContain(entryPath);
    const rebuilt = await open();
    expect(result(rebuilt.declaration(id, subject)).rows[0]).toMatchObject({ source: { path: destinationPath } });
    const undone = working.undo(id)!;
    await working.flush(undone.copy);
    expect(traceWorkingDeclaration(undone.copy,witness,address)).toEqual({status:'continuous',path:sourcePath});
    const redone = working.redo(id)!;
    await working.flush(redone.copy);
    expect(traceWorkingDeclaration(redone.copy,witness,address)).toEqual({status:'continuous',path:destinationPath});
  }));

  it('does not let an author query use a read-only second pack as a mutation target', () => fixture(async ({ runtime, store, id, open, working }) => {
    const foreignId = 'guest@1';
    runtime.registerParsedPack({
      manifest: { modName: 'guest', name: 'Guest', version: '1', dependencies: ['scene'], formatVersion: 2, definitions: ['content.json'], order: {} },
      datapack: { modName: 'guest', name: 'Guest', version: '1', inits: [], areas: [], spots: [], enhancements: [],
        activeStories: [{ ...entryDef, id: 'guest:activestory:guide', activation: { kind: 'active' as const } }],
        passiveStories: [], stories: [], items: [], funcletDefs: [], characters: [] },
      images: [], jsonFileCount: 1, ignoredCount: 0,
    }, foreignId);
    const query = await open([id, foreignId]);
    const at = site(query, id);
    const old = await store.readAuthorPack(id);
    const plan = planContentChange(working, query, { kind: 'rename-story', occurrence: at, newKey: 'scene:story:renamed' });
    expect(plan.status).toBe('blocked');
    if (plan.status === 'blocked') expect(plan.reasons.join(' ')).toContain('跨包引用');
    expect(() => applyContentChange(runtime.workingCopies, plan)).toThrow('只有通过核对');
    expect(await store.readAuthorPack(id)).toEqual(old);
  }));

  it('refuses both multi-file rewrites and direct definition writes before changing any copy, manifest, or history', () => fixture(async ({ store, id, working, open, base }) => {
    const duplicateEntry = serializeArchiveJson({ activeStories: [entryDef] }).replace('"storyId":', '"storyId":"scene:story:hidden","storyId":');
    const destinationPath = 'stories/try-move.json';
    const duplicateDestination = '{"stories":[],"stories":[]}';
    const copy = working.writeFrom(base, [
      {path:entryPath,text:duplicateEntry},
      {path:destinationPath,text:duplicateDestination,create:true},
    ]);
    await working.flush(copy);
    const head = await store.readAuthorPack(id);
    const query = await open();
    const occurrence = site(query, id);
    const rename = planContentChange(working, query, {kind:'rename-story',occurrence,newKey:'scene:story:after'});
    expect(rename).toMatchObject({ status:'blocked', reasons: [expect.stringContaining('['+entryPath+']#/activeStories/0/storyId')] });
    const move = planContentChange(working, query, {kind:'move-declaration',occurrence,destinationPath});
    expect(move).toMatchObject({ status:'blocked', reasons: [expect.stringContaining('['+destinationPath+']#/stories')] });
    expect(() => changeWorkingDefinitions(working,id,copy.revision,[
      { kind:'field', table:'stories', path:sourcePath, id:story, field:'name', raw:'changed', asText:true },
      { kind:'field', table:'activeStories', path:entryPath, id:entryDef.id, field:'storyId', raw:'scene:story:other', asText:true },
    ])).toThrow(entryPath);
    expect(working.get(id)).toBe(copy);
    expect(await store.readAuthorPack(id)).toEqual(head);
    expect(workingFileText(copy,copy.baseline.find(row=>row.path===destinationPath)!)).toBe(duplicateDestination);
    // The first Undo still undoes the previous real raw edit, not any refused plan.
    const undo = working.undo(id)!.copy;
    expect(undo.baseline.some(row => row.path === destinationPath)).toBe(false);
    expect(workingFileText(undo, undo.baseline.find(row => row.path === entryPath)!)).toBe(
      workingFileText(base, base.baseline.find(row => row.path === entryPath)!));
  }));

  it('published project is independent from stored state; late read slots never retarget an older query', () => fixture(async ({ runtime, library, id, base, working, open }) => {
    const baseline = await open();
    const pin = library.pinAuthorFiles.bind(library);
    let release!: () => void;
    vi.spyOn(library, 'pinAuthorFiles').mockImplementationOnce(async (ids, withBaseline) => {
      await new Promise<void>(resolve => { release = resolve; });
      return pin(ids, withBaseline);
    });
    const late = runtime.openWorkingContentQuery([id], { enabledIds: [id], order: runtime.getPackConfiguration().order });
    working.writeFrom(base, [{ path: sourcePath, text: serializeArchiveJson({ stories: [{ ...arrival, name: 'Newest' }] }) }]);
    const current = await open();
    release();
    expect((await late).kind).toBe('stale');
    expect(baseline.effective(subject).status).toBe('stale');
    expect(result(current.declaration(id, subject)).rows[0].name).toBe('Newest');
    expect((await runtime.previewAuthorFilePack(id)).root?.head).toBe(1);
  }));
});
