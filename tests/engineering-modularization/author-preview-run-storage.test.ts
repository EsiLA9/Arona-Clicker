import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { authorStores, requestResult } from '../../src/data-services/datapack/pack-file-storage';
import { PackageLibrary } from '../../src/data-services/datapack/package-library';

it('does not interpret old file receipts as declaration history or use them to restore a raw file', async () => {
  const factory = new IDBFactory();
  const namespace = '0643-retired-path-receipt';
  const store = IndexedDbPackSnapshotStore.openGameLibrary(namespace, factory);
  const library = new PackageLibrary({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
  const game = new AronaClickerRuntime({ packageLibrary: library });
  let raw: Awaited<ReturnType<typeof openRaw>> | undefined;
  function openRaw() { return requestResult(factory.open(namespace)); }
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    const { id } = await library.createEmptyFileEditing({ modId: 'sample', versionId: '1' });
    const plan=game.getPackConfiguration();
    const adopted=await game.applyWorkspaceConfiguration({enabledIds:[...new Set([...plan.enabledIds,id])],order:plan.order},true);
    expect(adopted.ok,adopted.message).toBe(true);
    const start = await game.openAuthoringWorkingView(id);
    const path = 'items/a.json';
    const key = { mod: 'sample', type: 'items', id: 'sample:item:a' } as const;
    const current = { id: key.id, name: 'Current', type: 'material', rarity: 'common', description: '', maxStack: 9 };
    const saved = game.workingCopies.writeFrom(start, [{ path, text: JSON.stringify({items:[current]}), create:true }]);
    await game.workingCopies.flush(saved);
    const root = (await store.readAuthorPack(id))!;
    const original = { recordId:id, recordEpoch:root.recordEpoch, path, revision:root.head, fileRevision:root.head };
    const retired = [['preview-run'], id, root.recordEpoch, path];
    raw = await openRaw();
    const receipt = (mode: IDBTransactionMode = 'readonly') => raw!.transaction(authorStores.receipt, mode).objectStore(authorStores.receipt);
    const write = receipt('readwrite');
    const transactionDone = new Promise<void>((resolve, reject) => {
      write.transaction.oncomplete = () => resolve();
      write.transaction.onabort = () => reject(write.transaction.error);
    });
    await requestResult(write.put(original, retired));
    await transactionDone;

    expect(await store.readAuthorLastRunnable(id, key)).toBeUndefined();
    expect(game.hasAuthorEditorFileVersion(id, path, 'trial' as never)).toBe(false);
    await expect(game.readAuthorEditorFileVersion(id, path, 'trial' as never)).rejects.toThrow(/只按声明记录/);

    const first = { key, recordId: id, recordEpoch: root.recordEpoch, path, documentPointer:'/items/0',
      label:'sample · 1', preparedAt: 10, value: current };
    expect(await library.recordAuthorLastRunnable([first], () => true)).toBe(true);
    expect(await library.recordAuthorLastRunnable([{...first, preparedAt:9}], () => true)).toBe(false);
    expect(await library.recordAuthorLastRunnable([{...first, preparedAt:11}], () => false)).toBe(false);
    expect(await store.readAuthorLastRunnable(id,key)).toEqual(first);
    expect(await requestResult(receipt().get(retired))).toEqual(original);
    expect(await store.readAuthorPack(id)).toEqual(root);
    expect(game.workingCopies.get(id)).toBe(saved);

    // An explicit pack deletion still owns cleanup of this pack's private child rows.
    const withdrawn=await game.applyWorkspaceConfiguration({enabledIds:plan.enabledIds,order:plan.order},true);
    expect(withdrawn.ok,withdrawn.message).toBe(true);
    await library.removeFilePack(id);
    expect(await store.readAuthorLastRunnable(id,key)).toBeUndefined();
    expect(await requestResult(receipt().get(retired))).toBeUndefined();
  } finally {
    raw?.close();
    game.dispose();
    await store.close();
  }
});
