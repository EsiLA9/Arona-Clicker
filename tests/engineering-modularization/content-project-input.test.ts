import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { ContentBuildLane, type BuildLaneOutcome } from '../../src/data-services/datapack/content-build-lane';
import {
  inspectWorkingProject, savedAuthorProjectInput, workingProjectInput,
} from '../../src/data-services/datapack/content-project-input';
import type { ContentInput } from '../../src/data-services/datapack/content-build';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import type { ProjectRead } from '../../src/data-services/datapack/project-source';
import { snapshotSource } from '../../src/data-services/datapack/source-snapshot';
import { describeProject } from './incremental-assertions';

const item = (id: string, name: string) => JSON.stringify({
  items: [{ id: 'pin-test:item:' + id, name, description: '', type: 'material', rarity: 'common', maxStack: 99 }],
});
const alpha = 'items/alpha.json';
const beta = 'items/beta.json';

function take<T>(result: BuildLaneOutcome<T>) {
  if (result.kind === 'failed') throw result.error;
  if (result.kind !== 'published') throw new Error('Expected latest publication');
  return result;
}

it('0574: trusted working and durable sources reuse independently, and refuse mismatched owner or pin', async () => {
  const { game, library } = createAppRuntimeWithLibrary();
  const store = new IndexedDbPackSnapshotStore('author-pin', undefined, undefined, new IDBFactory());
  const live = new ContentBuildLane<ProjectRead>();
  const saved = new ContentBuildLane<ContentInput>();
  const copies = game.workingCopies;
  try {
    await game.restorePackManager(store);
    const created = await game.createEmptyAuthorEditingPack({ modId:'pin-test', versionId:'1' });
    expect(created.ok,created.message).toBe(true);
    const recordId = created.packRecordId!;
    const empty = await openStoredAuthor(game,recordId);
    const first = copies.writeFrom(empty, [
      { path:alpha, text:item('a','Alpha'), create:true }, { path:beta, text:item('b','Beta'), create:true },
    ]);
    await copies.flush(first);
    const owner = library.getPack(recordId)!;
    const pin = (await library.pinAuthorFiles([recordId])).get(recordId)!;
    expect(pin.root?.head).toBe(1);
    expect(Object.isFrozen(pin.files[0])).toBe(true);
    expect(() => savedAuthorProjectInput(owner, { ...pin })).toThrow('对应');
    expect(() => savedAuthorProjectInput({ ...owner }, pin)).toThrow('对应');
    // Bytes returned from a direct store connection have the same stamp, but
    // lack the actual directory owner check performed by PackageLibrary.
    const raw = (await store.pinAuthorFiles([recordId])).get(recordId)!;
    expect(raw.root).toEqual(pin.root);
    expect(() => savedAuthorProjectInput(owner, raw)).toThrow('对应');
    const fixed = savedAuthorProjectInput(owner, pin);
    const work = workingProjectInput(copies, first);
    await expect(fixed.compile(await snapshotSource(work.source))).rejects.toThrow('不属于');
    const current = (value: ProjectRead) => value.definitions[0].value;
    const savedBuild = (material: typeof fixed) => saved.run({ inputs:[material],
      build: ([snapshot]) => material.compile(snapshot) });
    const workBuild = (next: ReturnType<typeof workingProjectInput>) => live.run({ inputs:[next],
      build: ([snapshot]) => inspectWorkingProject(snapshot) });
    const original = take(await savedBuild(fixed));
    const finished = take(await workBuild(work));
    expect(original.value.project?.counts).toMatchObject({ byteReads:3, decodes:3 });
    expect(finished.value.counts).toMatchObject({ byteReads:3, decodes:3 });
    expect(current(original.value.project!)).toMatchObject({ name:'Alpha' });
    expect(current(finished.value)).toMatchObject({ name:'Alpha' });

    const next = copies.writeFrom(first,[{path:alpha,text:item('a','Alpha prime')}]);
    expect(workingProjectInput(copies, { ...next }).proof).toBeUndefined();
    const working = take(await workBuild(workingProjectInput(copies, next)));
    expect(working.reusedDocuments).toBe(2);
    expect(working.value.counts).toMatchObject({ byteReads:1, decodes:1 });
    expect(current(working.value)).toMatchObject({ name:'Alpha prime' });
    expect(current(original.value.project!)).toMatchObject({ name:'Alpha' });
    await copies.flush(next);
    const newestPin = await library.previewAuthorFilePack(recordId);
    expect(newestPin.root?.head).toBe(2);
    const newer = savedAuthorProjectInput(owner,newestPin);
    const accepted = take(await savedBuild(newer));
    expect(accepted.reusedDocuments).toBe(2);
    expect(accepted.value.project?.counts).toMatchObject({ byteReads:1, decodes:1 });
    expect(current(accepted.value.project!)).toMatchObject({ name:'Alpha prime' });
    const cold = await newer.compile(await snapshotSource(newer.source));
    expect(describeProject(accepted.value.project!)).toEqual(describeProject(cold.project!));
    expect(cold.project?.counts).toMatchObject({ byteReads:3, decodes:3 });
  } finally {
    live.close();
    saved.close();
    game.dispose();
    await store.close();
  }
});

// Storage fixture deliberately does not adopt incomplete or archived author data.
// This uses the actual package-library persistence adapter, not an editor permission.
async function openStoredAuthor(runtime: import('../../src/arona-clicker/runtime/runtime').AronaClickerRuntime,id:string) {
  const library=runtime.packManager;
  const owner=library.getPack(id);
  const preview=await library.previewAuthorFilePack(id);
  return runtime.workingCopies.attachAuthorPreview(preview,{
    save:(base,commit)=>library.saveAuthorFileAction(base,commit),
    readBatch:batch=>library.readAuthorBatch(batch),
    protectSwitchDraft:request=>library.protectAuthorSwitchDraft(request),
    reload:()=>library.previewAuthorFilePack(id),
  },()=>library.getPack(id)===owner);
}
