import 'fake-indexeddb/auto';
import { readFile } from 'node:fs/promises';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { createProductPackageLibrary } from '../../src/arona-clicker/content/package-library';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { prepareLibraryImport } from '../../src/data-services/datapack/pack-editable-archive';

it('publishes the selected bundled Base without creating an author copy or changing adoption', async () => {
  const library = createProductPackageLibrary();
  const runtime = new AronaClickerRuntime({packageLibrary: library});
  const store = IndexedDbPackSnapshotStore.openGameLibrary('fixed-base-release', new IDBFactory());
  const readLocal = async (path: string) => {
    const bytes = await readFile('.' + path);
    return 'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + bytes.toString('base64');
  };
  try {
    const record = library.listPacks().find(p => p.manifest.modName === 'base')!;
    await expect(runtime.exportAuthorArchive(record.id, 'runtime')).rejects.toThrow(/图片尚不可读取/);
    runtime.attachAdoptionStorage(store, readLocal);
    const before = library.configuration(), records = library.listPacks().map(p => p.id);
    const zip = await runtime.exportAuthorArchive(record.id, 'runtime');
    const parsed = await prepareLibraryImport(new Blob([new Uint8Array(zip.bytes)]));
    if (parsed.kind !== 'runtime') throw Error('not a runtime ZIP');
    const {parsed: result, files} = parsed.prepared;
    expect(result.manifest.order).toEqual(record.manifest.order);
    const source = await library.workCopyAuthorMaterial(record.id);
    expect(files.map(f => f.path).sort()).toEqual(source.files.map(f => f.path).sort());
    const expected = new Map(source.files.map(f => [f.path, f.bytes]));
    for (const file of files.filter(f => f.path !== 'datapack.json')) {
      expect(new Uint8Array(await file.bytes.arrayBuffer())).toEqual(new Uint8Array(await expected.get(file.path)!.arrayBuffer()));
    }
    expect(result.datapack.pics?.map(pic => pic.id)).toEqual(record.datapack.pics?.map(pic => pic.id));
    expect(result.datapack.pics?.every(pic => pic.src.startsWith('zip:') && result.images.some(image => image.path === pic.src.slice(4)))).toBe(true);
    expect(zip.savedRevision).toBeUndefined();
    expect(library.configuration()).toEqual(before);
    expect(library.listPacks().map(p => p.id)).toEqual(records);
    expect(library.getPack(record.id)).toBe(record);
    await expect(runtime.exportAuthorArchive(record.id, 'editing')).rejects.toThrow();
    const gameplay = library.listPacks().find(p => p.manifest.modName !== 'base')!;
    await expect(runtime.exportAuthorArchive(gameplay.id, 'runtime')).rejects.toThrow();
  } finally {runtime.dispose(); await store.close();}
}, 30000);
