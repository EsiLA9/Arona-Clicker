import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { writeZipArchive } from '../../src/data-services/archive/archive-writer';
import { AuthorContentSources } from '../../src/data-services/authoring/author-content-sources';
import type { ContentId } from '../../src/data-services/authoring/content-id';
import { mergeFragments } from '../../src/data-services/datapack/fragment-parser';
import { preparePackImport } from '../../src/data-services/datapack/pack-authoring-source';
import { prepareLibraryImport } from '../../src/data-services/datapack/pack-editable-archive';
import type { AuthorLastRunnable } from '../../src/data-services/datapack/author-last-runnable';
import type { StoredPack } from '../../src/data-services/datapack/pack-manager';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { PackageLibrary } from '../../src/data-services/datapack/package-library';

const key = (leaf: string): ContentId => ({ mod: 'history', type: 'items', id: 'history:item:' + leaf });
const item = (leaf: string, name: string, description = 'Description') =>
  ({ id: key(leaf).id, name, description, type: 'material', rarity: 'common', maxStack: 10 });
const origin = 'items/both.json';
const manifest = (version: string, definitions: string[], order: string[]) => ({
  formatVersion: 2 as const, modName: 'history', name: 'History', version, dependencies: [], definitions,
  order: { items: order.map(leaf => key(leaf).id) },
});
const fixture = async (name: string, factory = new IDBFactory()) => {
  const library = new PackageLibrary({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
  const store = new IndexedDbPackSnapshotStore(name, undefined, undefined, factory);
  const game = new AronaClickerRuntime({ packageLibrary: library });
  await game.restorePackManager(store);
  await game.workingCopies.restore(store);
  return { game, library, store, close: async () => { game.dispose(); await store.close(); } };
};
const reading = (library: PackageLibrary, game: AronaClickerRuntime, id: string) =>
  new AuthorContentSources({ owner: () => library.getPack(id), library, workingCopies: game.workingCopies });
const fragments = (value: unknown) => JSON.stringify({ items: value });

it('reads a large trailing declaration from its identified predecessor after the accepted draft moves and reorders it', async () => {
  const { game, store, library, close } = await fixture('0638-declaration-sources');
  try {
    const zip = await writeZipArchive({ entries: [
      { path: 'datapack.json', content: JSON.stringify(manifest('stock', [origin], ['a', 'b'])) },
      { path: origin, content: fragments([item('a', 'A1', 'x'.repeat(257 * 1024)), item('b', 'B1')]) },
    ] });
    const imported = await game.registerZipSource(await preparePackImport(new Blob([new Uint8Array(zip)])));
    await expect(library.removeFilePack(imported)).rejects.toThrow();
    const authored = await game.createAuthorEditingPack(imported, '1-source');
    expect(authored.ok, authored.message).toBe(true);
    const published = await game.convertAuthorPackToNormal(authored.packRecordId!);
    expect(published.ok, published.message).toBe(true);
    const source = published.packRecordId!;
    const id = (await library.createFileEditingPack(source, '2-draft')).pack.id;
    // A locally published predecessor can be removed. Its independently copied baseline stays readable.
    await library.removeFilePack(source);
    const r0 = await openStoredAuthor(game,id);
    const copies = game.workingCopies;
    const accepted = copies.writeFrom(r0, [
      { path: 'items/a.json', text: fragments([item('a', 'A3')]), create: true },
      { path: 'items/new-b.json', text: fragments([item('b', 'B3')]), create: true },
      { path: origin, text: fragments([item('new', 'New3')]) },
    ]);
    const reader = reading(library, game, id);
    expect(await reader.read(key('b'), 'baseline')).toMatchObject({ kind: 'ready', value: item('b', 'B1'),
      source: { path: origin, documentPointer: '/items/1', label: 'History · 1-source' } });
    expect(await reader.read(key('b'), 'current')).toMatchObject({ kind: 'ready', value: item('b', 'B3'),
      source: { path: 'items/new-b.json', documentPointer: '/items/0', label: 'History · 2-draft' } });
    expect(await reader.read(key('a'), 'current')).toMatchObject({ kind: 'ready', value: item('a', 'A3'), source: { path: 'items/a.json' } });
    expect(await reader.read(key('new'), 'baseline')).toMatchObject({ kind: 'unavailable', reason: 'missing' });
    expect(await reader.read(key('b'), 'lastRunnable')).toMatchObject({ kind: 'unavailable', reason: 'missing' });
    expect((await store.readAuthorPack(id))?.head).toBe(0);
    expect(copies.get(id)).toBe(accepted);

    const old = (await library.pinAuthorFiles([id])).get(id)!.root!;
    const saved = (key: ContentId, value: unknown, preparedAt: number): AuthorLastRunnable => ({ key,
      recordId: id, recordEpoch: old.recordEpoch, value, path: origin, documentPointer: '/items/0',
      label: 'History · 2-draft', preparedAt });
    const localA = item('a', 'A2 ran');
    const write = library.recordAuthorLastRunnable([saved(key('a'), localA, 100), saved(key('b'), item('b', 'B2 ran'), 100)], () => true);
    localA.name = 'late mutation';
    expect(await write).toBe(true);
    expect(await library.recordAuthorLastRunnable([saved(key('b'), item('b', 'B3 ran'), 101)], () => true)).toBe(true);
    expect(await reader.read(key('a'), 'lastRunnable')).toMatchObject({ kind: 'ready', value: item('a', 'A2 ran') });
    expect(await reader.read(key('b'), 'lastRunnable')).toMatchObject({ kind: 'ready', value: item('b', 'B3 ran') });
    const late = await library.recordAuthorLastRunnable([
      saved(key('new'), item('new', 'not published'), 99), saved(key('b'), item('b', 'late'), 99),
    ], () => true);
    expect(late).toBe(false);
    expect(await reader.read(key('new'), 'lastRunnable')).toMatchObject({ kind: 'unavailable', reason: 'missing' });

    await copies.flush(accepted);
    copies.forgetAuthorView(id);
    const reopened = reading(library, game, id);
    expect(await reopened.read(key('a'), 'lastRunnable')).toMatchObject({ kind: 'ready', value: item('a', 'A2 ran') });
    expect(await reopened.read(key('b'), 'current')).toMatchObject({ kind: 'ready', value: item('b', 'B3') });
    const archive = await library.exportEditableArchive(id);
    const parsed = await prepareLibraryImport(new Blob([new Uint8Array(archive.bytes)]));
    expect(parsed.kind).toBe('editable');
    if (parsed.kind !== 'editable') return;
    const newPack = await library.importEditableArchive(parsed.prepared, '3-reimport');
    expect(await reading(library, game, newPack.id).read(key('b'), 'baseline')).toMatchObject({
      kind: 'ready', source: { label: 'History · 1-source' }, value: item('b', 'B1'),
    });
    expect(await reading(library, game, newPack.id).read(key('b'), 'lastRunnable')).toMatchObject({ kind: 'unavailable', reason: 'missing' });
  } finally { await close(); }
});

it('distinguishes no predecessor, an unread declaration, and duplicate IDs', async () => {
  const { game, store, library, close } = await fixture('0638-broken-sources');
  try {
    const empty = await library.createEmptyFileEditing({ modId: 'history', versionId: 'empty' });
    expect(await reading(library, game, empty.id).read(key('a'), 'baseline')).toMatchObject({ reason: 'no-predecessor' });

    const snapshot = (await store.load())!;
    const fixed = (path: string, text: string) => ({ path, kind: 'json' as const, bytes: new Blob([text]) });
    const withRoot = async (recordId: string, revision: number, text: string, packs: readonly StoredPack[]) => {
      const pack: StoredPack = { ...empty, id: recordId, packRecordId: recordId, authorRecordEpoch: recordId,
        manifest: manifest(recordId, [origin], ['a']), datapack: { ...mergeFragments([]), modName: 'history', name: 'History', version: recordId } };
      await store.save({ packs: [...packs, pack], enabledIds: [], order: [...packs.map(pack => pack.id), recordId] }, revision,
        { kind: 'create', recordId, mode: 'editing', recordEpoch: recordId, source: {
          kind: 'copied', predecessor: { modName: 'history', name: 'Prior', version: 'one' },
        }, files: [fixed('datapack.json', JSON.stringify(pack.manifest)), fixed(origin, text)] });
      return pack;
    };
    const invalid = await withRoot('invalid', snapshot.directoryRevision, '{bad JSON', snapshot.packs);
    const duplicate = await withRoot('duplicate', snapshot.directoryRevision + 1,
      fragments([item('a', 'First'), item('a', 'Second')]), [...snapshot.packs, invalid]);
    await library.restore(store);
    expect(await reading(library, game, invalid.id).read(key('a'), 'baseline')).toMatchObject({
      kind: 'unavailable', reason: 'invalid', message: expect.stringContaining(origin),
    });
    expect(await reading(library, game, duplicate.id).read(key('a'), 'baseline')).toMatchObject({
      kind: 'unavailable', reason: 'duplicate',
    });
  } finally { await close(); }
});


it('shares one live receipt read per owner and declaration; invalidation rejects a late receipt', async () => {
  const { game, library, close } = await fixture('0656-shared-source');
  try {
    const editing = await library.createEmptyFileEditing({ modId: 'history', versionId: 'readiness' });
    const reader = reading(library, game, editing.id);
    const lookup = vi.spyOn(library, 'readAuthorLastRunnable');
    let firstDone!: (result: AuthorLastRunnable) => void;
    let started!: () => void;
    const first = new Promise<AuthorLastRunnable>(resolve => { firstDone = resolve; });
    const firstStarted = new Promise<void>(resolve => { started = resolve; });
    lookup.mockImplementationOnce(() => { started(); return first; });
    const a = reader.read(key('a'), 'lastRunnable');
    await firstStarted;
    const b = reader.read(key('a'), 'lastRunnable', { recordId: editing.id, recordEpoch: editing.authorRecordEpoch! });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(await reader.read(key('other'), 'lastRunnable')).toMatchObject({ reason: 'missing' });

    reader.invalidateLastRunnable([key('a')]);
    const receipt = (label: string): AuthorLastRunnable => ({
      recordId: editing.id, recordEpoch: editing.authorRecordEpoch!, key: key('a'),
      path: origin, documentPointer: '/items/0', label, preparedAt: 100, value: item('a', label),
    });
    lookup.mockRejectedValueOnce(new Error('storage closed'));
    expect(await reader.read(key('a'), 'lastRunnable')).toMatchObject({ reason: 'read-failed' });
    lookup.mockResolvedValueOnce(receipt('new'));
    expect(await reader.read(key('a'), 'lastRunnable')).toMatchObject({ value: item('a', 'new') });
    firstDone(receipt('old'));
    expect(await a).toMatchObject({ reason: 'stale' });
    expect(await b).toMatchObject({ reason: 'stale' });
    expect(lookup).toHaveBeenCalledTimes(4);
  } finally { await close(); }
});

it.each(['snapshot', 'bytes'])('retries transient predecessor %s failures on the same reader', async fault => {
  const { game, library, close } = await fixture('0661-' + fault);
  try {
    const zip = await writeZipArchive({ entries: [
      { path: 'datapack.json', content: JSON.stringify(manifest('1-source', [origin], ['a'])) },
      { path: origin, content: fragments([item('a', 'A1')]) },
    ] });
    const source = await game.registerZipSource(await preparePackImport(new Blob([new Uint8Array(zip)])));
    const id = (await library.createFileEditingPack(source, '2-draft')).pack.id;
    const reader = reading(library, game, id);
    const pins = await library.pinAuthorFiles([id], true);
    if (fault === 'bytes') {
      const blob = pins.get(id)!.baselineFiles!.find(file => file.path === origin)!.bytes;
      vi.spyOn(blob, 'arrayBuffer').mockRejectedValueOnce(new Error('temporary read failure'));
    }
    const pin = vi.spyOn(library, 'pinAuthorFiles').mockResolvedValueOnce(fault === 'bytes' ? pins : new Map());
    expect.soft(await reader.read(key('a'), 'baseline')).toMatchObject({
      kind: 'unavailable', reason: fault === 'bytes' ? 'read-failed' : 'stale',
    });
    expect(await reader.read(key('a'), 'baseline')).toMatchObject({ kind: 'ready', value: item('a','A1') });
    expect((await reader.read(key('a'), 'baseline')).kind).toBe('ready');
    expect(pin).toHaveBeenCalledTimes(2);
  } finally { await close(); }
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
