import {baseDatapack} from '../../src/data/test-datapack';
import { changeWorkingDefinitions } from '../../src/data-services/datapack/working-definitions';
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { applyContentChange, planContentChange } from '../../src/data-services/authoring/content-change-plan';
import type { ActiveStoryEntry } from '../../src/data-services/contracts/story-entry';
import type { ContentRead, ContentQuery } from '../../src/data-services/authoring/content-query';
import { serializeArchiveJson } from '../../src/data-services/archive/archive-writer';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { traceWorkingDeclaration, workingDeclarationWitness, workingFileText } from '../../src/data-services/datapack/working-copy';

const story = 'scene:story:arrival';
const entry = 'scene:activestory:arrival';
const subject = { table: 'stories', key: story };
const sourcePath = 'story/arrival.json';
const entryPath = 'entries/arrival.json';
const arrival = { id:story,name:'Arrival',startContext:{type:'area' as const,areaId:'base:area:schale_main'},nodes:[] };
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
  const {game:runtime,library}=createAppRuntimeWithLibrary();
  const store = new IndexedDbPackSnapshotStore('working-content-query', undefined, undefined, new IDBFactory());
  await runtime.restorePackManager(store);
  await runtime.workingCopies.restore(store);
  runtime.applyEnabledPacks();
  const baseId=runtime.getRunningPackId('base')!;
  const created = await runtime.createEmptyAuthorEditingPack({ modId: 'scene', versionId: '1' });
  if (!created.ok || !created.packRecordId) throw new Error(created.message);
  const id = created.packRecordId;
  const adopt=async (...recordIds:string[])=>{
    const result=await runtime.applyWorkspaceConfiguration({enabledIds:[baseId,...recordIds],order:runtime.getPackConfiguration().order},true);
    expect(result.ok,result.message).toBe(true);
  };
  await adopt(id);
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
  return { runtime, store, library, id, baseId, base, working, open, adopt };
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

  it('renames a Pic and its typed reference in one author batch, preserving the asset source and unrelated text', () => fixture(async ({ runtime, id, working, base }) => {
    const pic = 'scene:icon(pic):old';
    const renamed = 'scene:icon(pic):new';
    const src = 'data:image/svg+xml;base64,PHN2Zy8+';
    const picPath = 'pics/icon.json';
    const itemPath = 'items/item.json';
    const item = { id: 'scene:item:sample', name: pic, description: '', icon: pic, type: 'material', rarity: 'common', maxStack: 99 };
    const initial = working.writeFrom(base, [
      { path: picPath, create: true, text: serializeArchiveJson({ pics: [{ id: pic, src }] }) },
      { path: itemPath, create: true, text: serializeArchiveJson({ items: [item] }) },
    ]);
    await working.flush(initial);
    const opened = await runtime.openWorkingContentQuery([], undefined, id);
    if (opened.kind !== 'ready') throw new Error(opened.reason);
    const occurrence = site(opened.query, id, { table:'pics', key:pic });
    const plan = (newKey:string) => planContentChange(working, opened.query, {kind:'rename-pic', occurrence, newKey});
    expect(plan('scene:avatar(pic):new').status).toBe('blocked');
    expect(plan('other:icon(pic):new').status).toBe('blocked');
    const accepted = plan(renamed); if (accepted.status === 'blocked') throw new Error(accepted.reasons.join('; '));
    expect(accepted).toMatchObject({status:'ready', rewrites:[
      {path:itemPath,pointer:'/items/0/icon'}, {path:picPath,pointer:'/pics/0/id'},
    ]});
    const copy = applyContentChange(working, accepted);
    const read = (path:string) => JSON.parse(workingFileText(copy, copy.baseline.find(file => file.path === path)!));
    expect(read(picPath)).toEqual({pics:[{id:renamed,src}]});
    expect(read(itemPath)).toEqual({items:[{...item,icon:renamed}]});
    expect(() => applyContentChange(working, accepted)).toThrow();
    await working.flush(copy);
    const fresh = await runtime.openWorkingContentQuery([], undefined, id);
    if (fresh.kind !== 'ready') throw new Error(fresh.reason);
    expect(result(fresh.query.effective({table:'pics',key:renamed})).status).toBe('one');
    expect(result(fresh.query.effective({table:'pics',key:pic})).status).toBe('missing');
  }));

  it('scopes a rename to its exact editing version while unselected broken copies remain untouched', () => fixture(async ({ runtime, id, baseId, library, working, store }) => {
    const originalId = 'scene@original';
    runtime.registerParsedPack({
      manifest: { modName: 'scene', name: 'Scene', version: 'original', dependencies: [] },
      datapack: { modName: 'scene', name: 'Scene', version: 'original', inits: [], areas: [], spots: [], enhancements: [],
        activeStories: [entryDef], passiveStories: [], stories: [arrival], items: [], funcletDefs: [], characters: [] },
      images: [], jsonFileCount: 1, ignoredCount: 0,
    }, originalId);
    library.setEnabled(id, false);
    library.setEnabled(originalId, true);
    const broken = [];
    for (const [versionId, path] of [['dev2', 'enhancements/enhancements.json'], ['123', 'content.json']]) {
      const created = await runtime.createEmptyAuthorEditingPack({ modId: 'scene', versionId });
      const record=created.packRecordId!;
      // Seed deliberately damaged, unselected author material through storage, not the editor.
      const preview=await library.previewAuthorFilePack(record);
      const manifestFile=preview.files.find(file=>file.path==='datapack.json')!;
      const manifest=JSON.parse(await manifestFile.bytes.text());
      manifest.definitions=[...(manifest.definitions??[]),path];
      await library.saveAuthorFilePack(preview,{expected:preview.root!,files:[
        {path:'datapack.json',expectedFileRevision:manifestFile.fileRevision,file:{path:'datapack.json',kind:'json',bytes:new Blob([serializeArchiveJson(manifest)])}},
        {path,expectedFileRevision:null,file:{path,kind:'json',bytes:new Blob(['{invalid'])}},
      ]});
      const before=await store.readAuthorPack(record);
      await expect(runtime.openAuthoringWorkingView(record)).rejects.toThrow('尚未正式采用');
      broken.push({record,before,path});
    }
    const queryResult = await runtime.openWorkingContentQuery([], undefined, id);
    expect(queryResult.kind).toBe('ready');
    if (queryResult.kind !== 'ready') throw new Error(queryResult.reason);
    const query = queryResult.query;
    expect(result(query.dependencies()).map(row => row.recordId)).toEqual([baseId,id]);
    const plan = planContentChange(working, query, { kind: 'rename-story', occurrence: site(query, id), newKey: 'scene:story:renamed' });
    expect(plan.status).toBe('ready');
    await working.flush(applyContentChange(working, plan));
    expect(runtime.getPackConfiguration().enabledIds).toEqual(expect.arrayContaining([baseId,originalId]));
    expect(runtime.getRunningPackId('scene')).toBe(id);
    expect(runtime.getPackRecord(originalId)?.datapack.stories[0].id).toBe(story);
    expect((await runtime.previewAuthorFilePack(id)).files.find(file => file.path === sourcePath)?.bytes.text()).toBeDefined();
    expect(await (await store.readAuthorFile(id, entryPath, 2))?.bytes.text()).toContain('scene:story:renamed');
    for(const {record,before,path} of broken){
      expect(working.get(record)).toBeUndefined();
      expect(await store.readAuthorPack(record)).toEqual(before);
      const invalid=(await library.previewAuthorFilePack(record)).files.find(file=>file.path===path);
      expect(await invalid?.bytes.text()).toBe('{invalid');
    }
  }));

  it('refuses adopted read-only reverse references and a stale adopted vector without writing', () => fixture(async ({ runtime, id, library, working, store, adopt }) => {
    const guest = 'guest@1';
    runtime.registerParsedPack({
      manifest: { modName: 'guest', name: 'Guest', version: '1', dependencies: ['scene'] },
      datapack: { modName: 'guest', name: 'Guest', version: '1', inits: [], areas: [], spots: [], enhancements: [],
        activeStories: [{ ...entryDef, id: 'guest:activestory:guide' }], passiveStories: [], stories: [], items: [], funcletDefs: [], characters: [] },
      images: [], jsonFileCount: 1, ignoredCount: 0,
    }, guest);
    // Only adoption, not editing the directory selection, changes the author scope.
    const initial = await runtime.openWorkingContentQuery([], undefined, id);
    if (initial.kind !== 'ready') throw new Error(initial.reason);
    const plan = planContentChange(working, initial.query, {kind:'rename-story', occurrence:site(initial.query,id), newKey:'scene:story:renamed'});
    expect(plan.status).toBe('ready');
    const before = await store.readAuthorPack(id);
    const write = vi.spyOn(working, 'writeFrom');
    library.setEnabled(guest, true);
    expect(initial.query.effective(subject).status).toBe('ok');
    await adopt(id,guest);
    expect(() => applyContentChange(working, plan)).toThrow('过期');
    const next = await runtime.openWorkingContentQuery([], undefined, id);
    if (next.kind !== 'ready') throw new Error(next.reason);
    const blocked = planContentChange(working, next.query, {kind:'rename-story', occurrence:site(next.query,id), newKey:'scene:story:renamed'});
    expect(blocked).toMatchObject({status:'blocked', reasons:[expect.stringContaining('跨包引用'), expect.any(String)]});
    expect(write).not.toHaveBeenCalled();
    expect(await store.readAuthorPack(id)).toEqual(before);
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

  it('does not let an author query use a read-only second pack as a mutation target', () => fixture(async ({ runtime, store, id, open, working, adopt }) => {
    const foreignId = 'guest@1';
    runtime.registerParsedPack({
      manifest: { modName: 'guest', name: 'Guest', version: '1', dependencies: ['scene'], formatVersion: 2, definitions: ['content.json'], order: {} },
      datapack: { modName: 'guest', name: 'Guest', version: '1', inits: [], areas: [], spots: [], enhancements: [],
        activeStories: [{ ...entryDef, id: 'guest:activestory:guide', activation: { kind: 'active' as const } }],
        passiveStories: [], stories: [], items: [], funcletDefs: [], characters: [] },
      images: [], jsonFileCount: 1, ignoredCount: 0,
    }, foreignId);
    await adopt(id,foreignId);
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


it('renames the shared Play View with both Area and Init references in one author transaction',()=>fixture(async({runtime,id,working})=>{
 const viewId='scene:view:night',nextId='scene:view:evening';
 const i={...baseDatapack.inits[0],id:'scene:init:host',playPresentation:{viewId}};
 const a={...baseDatapack.areas[0],id:'scene:area:host',initId:i.id,playPresentation:{viewId}};
 const viewPath='play/views.json',hostPath='play/hosts.json';
 const copy=working.get(id)!;
 const seeded=working.writeFrom(copy,[
   {path:viewPath,create:true,text:serializeArchiveJson({views:[{id:viewId,name:'Night'}]})},
   {path:hostPath,create:true,text:serializeArchiveJson({inits:[i],areas:[a]})},
 ]);
 await working.flush(seeded);
 const opened=await runtime.openWorkingContentQuery([],undefined,id);
 if(opened.kind!=='ready')throw Error(opened.reason);
 const query=opened.query;
 const plan=planContentChange(working,query,{kind:'rename-play-definition',occurrence:site(query,id,{table:'views',key:viewId}),newKey:nextId});
 if(plan.status!=='ready')throw Error(plan.status==='blocked'?plan.reasons.join('; '):plan.status);
 expect(plan.rewrites.map(r=>r.pointer).sort()).toEqual(['/areas/0/playPresentation/viewId','/inits/0/playPresentation/viewId','/views/0/id']);
 const next=applyContentChange(working,plan);
 const read=(path:string)=>JSON.parse(workingFileText(next,next.baseline.find(f=>f.path===path)!));
 expect(read(hostPath)).toEqual({inits:[{...i,playPresentation:{viewId:nextId}}],areas:[{...a,playPresentation:{viewId:nextId}}]});
 expect(read(viewPath)).toEqual({views:[{id:nextId,name:'Night'}]});
 query.close();
}));


it('renames an authored base Theme and rewrites a View and derived Theme reference together',()=>fixture(async({runtime,id,working})=>{
 const prior='scene:theme:base',nextId='scene:theme:renamed';
 const viewPath='themes/reference.json',themePath='themes/source.json';
 const copy=working.get(id)!;
 const seeded=working.writeFrom(copy,[
  {path:themePath,create:true,text:serializeArchiveJson({themes:[{id:prior,theme:{palette:['#112244']}},{id:'scene:theme:child',baseThemeId:prior}]})},
  {path:viewPath,create:true,text:serializeArchiveJson({views:[{id:'scene:view:night',name:'View',themeId:prior}]})}
 ]);
 await working.flush(seeded);
 const opened=await runtime.openWorkingContentQuery([],undefined,id);
 if(opened.kind!=='ready')throw Error(opened.reason);
 const plan=planContentChange(working,opened.query,{kind:'rename-play-definition',occurrence:site(opened.query,id,{table:'themes',key:prior}),newKey:nextId});
 if(plan.status!=='ready')throw Error(plan.status==='blocked'?plan.reasons.join('; '):plan.status);
 expect(plan.rewrites.map(r=>r.pointer).sort()).toEqual(['/themes/0/id','/themes/1/baseThemeId','/views/0/themeId']);
 const next=applyContentChange(working,plan);
 const read=(path:string)=>JSON.parse(workingFileText(next,next.baseline.find(f=>f.path===path)!));
 expect(read(themePath).themes[1].baseThemeId).toBe(nextId);
 expect(read(viewPath).views[0].themeId).toBe(nextId);
 opened.query.close();
}));
