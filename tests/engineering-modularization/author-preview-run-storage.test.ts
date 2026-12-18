import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { authorPreviewRunRange, authorStores, requestResult, type AuthorPreviewRun } from '../../src/data-services/datapack/pack-file-storage';
import { PackageLibrary } from '../../src/data-services/datapack/package-library';
import { mergeFragments } from '../../src/data-services/datapack/fragment-parser';
import { storedPackContentDigest, type PackManagerSnapshot, type StoredPack } from '../../src/data-services/datapack/pack-manager';

const recordId = 'preview-run';
const a = 'notes/a.md';
const b = 'notes/b.md';
const file = (path: string, text: string) => ({ path, bytes: new Blob([text]), kind: 'other' as const });

it('pins successful previews per file across reopen without changing author heads, and rejects stale publication', async () => {
  const factory = new IDBFactory();
  const name = 'author-preview-runs';
  const connect = () => IndexedDbPackSnapshotStore.openGameLibrary(name, factory);
  const store = connect();
  const peer = connect();
  const library = new PackageLibrary({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
  const directory = (epoch: string): PackManagerSnapshot => {
    const pack: StoredPack = {
      id: recordId, packRecordId: recordId, sourceKind: 'editing', editingMode: 'editing', importedAt: 0,
      authorFiles: true, authorRecordEpoch: epoch,
      manifest: { formatVersion: 2, modName: 'preview-demo', name: 'Preview', version: '1', dependencies: [], definitions: [], order: {} },
      datapack: { ...mergeFragments([]), modName: 'preview-demo', name: 'Preview', version: '1' }, images: [],
    };
    return { packs: [{ ...pack, contentDigest: storedPackContentDigest(pack) }], enabledIds: [], order: [recordId] };
  };
  const create = (epoch: string) => ({
    kind: 'create' as const, recordId, recordEpoch: epoch, mode: 'editing' as const,
    source: { kind: 'imported-editing' as const },
    files: [{ path: 'datapack.json', kind: 'json' as const, bytes: new Blob([JSON.stringify(directory(epoch).packs[0].manifest)]) },
      file(a, 'r0 A'), file(b, 'r0 B')],
  });
  const proof = (path: string, revision: number, fileRevision: number, recordEpoch = 'batch'): AuthorPreviewRun =>
    ({ recordId, recordEpoch, path, revision, fileRevision });
  const current = () => true;
  try {
    await store.save(directory('batch'), 0, create('batch'));
    await library.restore(store);
    const root0 = (await store.readAuthorPack(recordId))!;
    expect(await library.readAuthorPreviewRun(recordId, a)).toBeUndefined();
    expect(await library.recordAuthorPreviewRun(proof(a, 0, 0), current)).toBe(true);
    expect(await peer.readAuthorPreviewRun(recordId, a)).toEqual(proof(a, 0, 0));
    expect(await peer.readAuthorPreviewRun(recordId, b)).toBeUndefined();
    expect(await store.recordAuthorPreviewRun(proof(a, 0, 0), current)).toBe(true); // no-op replay
    expect(await store.recordAuthorPreviewRun(proof(b, 0, 0), current)).toBe(true);
    expect(await store.readAuthorPack(recordId)).toEqual(root0);
    expect((await store.load())?.directoryRevision).toBe(1);

    const root1 = await peer.commitAuthorFiles(recordId, { expected: root0,
      files: [{ path: b, expectedFileRevision: 0, file: file(b, 'r1 only B') }] });
    const cancelled = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false);
    expect(await store.recordAuthorPreviewRun(proof(a, 1, 0), cancelled)).toBe(false);
    expect(cancelled).toHaveBeenCalledTimes(2); // cancellation after the IDB reads, just before put
    expect(await store.recordAuthorPreviewRun(proof(a, 1, 1), current)).toBe(false); // the head is right, file vector is not
    expect(await store.recordAuthorPreviewRun(proof(a, 2, 0), current)).toBe(false); // impossible future head
    expect(await library.readAuthorPreviewRun(recordId, a)).toEqual(proof(a, 0, 0));
    expect(await store.recordAuthorPreviewRun(proof(a, 1, 0), current)).toBe(true);
    expect(await store.recordAuthorPreviewRun(proof(a, 0, 0), current)).toBe(false);
    expect(await library.readAuthorPreviewRun(recordId, b)).toEqual(proof(b, 0, 0));

    const root2 = await peer.commitAuthorFiles(recordId, { expected: root1,
      files: [{ path: a, expectedFileRevision: 0, file: file(a, 'r2 A') }] });
    expect(await library.recordAuthorPreviewRun(proof(a, 2, 2), current)).toBe(true);
    expect(await store.readAuthorPack(recordId)).toEqual(root2);
    await store.close();
    const reopened = connect();
    try {
      const newLibrary = new PackageLibrary({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
      await newLibrary.restore(reopened);
      const marker = (await newLibrary.readAuthorPreviewRun(recordId, a))!;
      expect(marker).toEqual(proof(a, 2, 2));
      expect(await (await newLibrary.readAuthorFileAt(recordId, a, marker.revision, marker)).bytes.text()).toBe('r2 A');
      expect(await newLibrary.readAuthorPreviewRun(recordId, b)).toEqual(proof(b, 0, 0));

      await reopened.save({ packs: [], enabledIds: [], order: [] }, 1, { kind: 'delete', recordId, expected: root2 });
      const raw = await requestResult(factory.open(name));
      try {
        const count = raw.transaction(authorStores.receipt).objectStore(authorStores.receipt).count(authorPreviewRunRange(recordId, 'batch'));
        expect(await requestResult(count)).toBe(0);
      } finally { raw.close(); }
      await reopened.save(directory('new-epoch'), 2, create('new-epoch'));
      expect(await reopened.readAuthorPreviewRun(recordId, a)).toBeUndefined();
      expect(await reopened.recordAuthorPreviewRun(proof(a, 0, 0), current)).toBe(false);
      expect(await newLibrary.readAuthorPreviewRun(recordId, a)).toBeUndefined();
    } finally { await reopened.close(); }
  } finally { await store.close(); await peer.close(); }
});
