import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { PackageLibrary } from '../../src/data-services/datapack/package-library';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import type { AsyncPackSnapshotStore } from '../../src/data-services/datapack/pack-storage-contract';

it('publishes author files through an explicit durable capability, rejects directory conflicts and reopens the committed owner', async () => {
  const factory = new IDBFactory();
  const stores = [new IndexedDbPackSnapshotStore('capability', undefined, undefined, factory),
    new IndexedDbPackSnapshotStore('capability', undefined, undefined, factory)];
  const adapter = (store: IndexedDbPackSnapshotStore): AsyncPackSnapshotStore => ({
    load: store.load.bind(store), save: store.save.bind(store), clear: store.clear.bind(store), authorFiles: store,
  });
  const library = () => new PackageLibrary({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
  try {
    const writer = library(), stale = library();
    await writer.restore(adapter(stores[0]));
    await stale.restore(adapter(stores[1]));
    expect(writer.hasAuthorFileStorage).toBe(true);
    const committed = await writer.createEmptyFileEditing({ modId: 'demo', versionId: '1' });
    await expect(stale.createEmptyFileEditing({ modId: 'demo', versionId: '2' })).rejects.toThrow();
    const reopened = library();
    await reopened.restore(adapter(stores[1]));
    expect(reopened.getPack(committed.id)?.authorRecordEpoch).toBe(committed.authorRecordEpoch);
    const view = (await reopened.pinAuthorFiles([committed.id])).get(committed.id)!;
    expect(view.root?.recordEpoch).toBe(committed.authorRecordEpoch);
    expect(view.files.map(file => file.path)).toEqual(['datapack.json']);
    expect(JSON.parse(await view.files[0].bytes.text())).toMatchObject({ modName: 'demo', version: '1' });
  } finally {
    await Promise.all(stores.map(store => store.close()));
  }
});
