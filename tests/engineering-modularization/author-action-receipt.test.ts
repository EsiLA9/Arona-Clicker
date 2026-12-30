import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createProductPackageLibrary } from '../../src/arona-clicker/content/package-library';
import { PackageLibrary } from '../../src/data-services/datapack/package-library';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { serializeArchiveJson } from '../../src/data-services/archive/archive-writer';
import type { AuthorBatch } from '../../src/data-services/datapack/author-save-contract';
import type { AuthorFileCommit } from '../../src/data-services/datapack/pack-file-storage';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { traceWorkingDeclaration, workingDeclarationWitness, workingFileText, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions } from '../../src/data-services/datapack/working-definitions';
import { entityFilePath } from '../../src/data-services/datapack/entity-file-layout';

const path = 'docs/items.json';
const target = 'demo:item:a';
const second = 'demo:item:b';
const initialJson = serializeArchiveJson({ items: [{ id: target, name: 'Before', description: 'A' }, { id: second, name: 'B' }] });
const closers: (() => Promise<void>)[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const close of closers.splice(0).reverse()) await close();
});

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

// These cases exercise transactions against partially authored (often intentionally
// invalid) files, not the NEO admission boundary. Open the isolated storage
// layer directly; never use the editor API to acquire an unloaded record.
const libraries = new WeakMap<AronaClickerRuntime,PackageLibrary>();
function storageRuntime() {
  const library = createProductPackageLibrary();
  const runtime = new AronaClickerRuntime({ packageLibrary:library });
  libraries.set(runtime,library);
  return runtime;
}
async function openStorageAuthor(runtime:AronaClickerRuntime,id:string) {
  const library=libraries.get(runtime)!;
  const preview=await library.previewAuthorFilePack(id);
  return runtime.workingCopies.attachAuthorPreview(preview,{
    save:(base,commit)=>library.saveAuthorFileAction(base,commit),
    readBatch:batch=>library.readAuthorBatch(batch),
    protectSwitchDraft:request=>library.protectAuthorSwitchDraft(request),
    reload:()=>library.previewAuthorFilePack(id),
  });
}

async function fixtures() {
  const factory = new IDBFactory();
  const name = 'author-actions';
  const connect = () => {
    const next = new IndexedDbPackSnapshotStore(name, undefined, undefined, factory);
    closers.push(() => next.close());
    return next;
  };
  const store = connect();
  const runtime = storageRuntime();
  closers.push(async () => { runtime.dispose(); });
  await runtime.restorePackManager(store);
  const service = runtime.workingCopies;
  const addPack = async (modId = 'demo', seed = true) => {
    const create = await runtime.createEmptyAuthorEditingPack({ modId, versionId: '1' });
    expect(create.ok, create.message).toBe(true);
    const recordId = create.packRecordId!;
    const base = await openStorageAuthor(runtime,recordId);
    if (seed) {
      const next = service.writeFrom(base, [{ path, text: initialJson, create: true }]);
      await service.flush(next);
    }
    return service.get(recordId)!;
  };
  const field = (copy: PackWorkingCopy, field: string, value: string, channel?: string) => changeWorkingDefinitions(
    service, copy.recordId, copy.revision, [{ kind: 'field', path, table: 'items', id: target,
      pointer: '/items/0', field, raw: value, asText: true }], channel, copy);
  const read = async (peer: IndexedDbPackSnapshotStore, id: string) => {
    const pinned = (await peer.pinAuthorFiles([id])).get(id)!;
    const json = pinned.files.find(file => file.path === path);
    return { root: pinned.root!, values: json ? JSON.parse(await json.bytes.text()).items : undefined };
  };
  return { runtime, service, addPack, field, store, connect, read };
}

describe('author actions through the public runtime and IndexedDB store', () => {
  it('publishes declaration continuity before the observer runs and distinguishes fields, identical replacements and recreation', async () => {
    const { service, addPack, field } = await fixtures();
    const base = await addPack();
    const witness = workingDeclarationWitness(base);
    const apple = { path, table: 'items', key: target };
    const other = { path, table: 'items', key: second };
    const seen: string[] = [];
    const stop = service.subscribe(base.recordId, copy => seen.push(traceWorkingDeclaration(copy, witness, apple).status));
    const r2 = field(base, 'description', 'other leaf');
    expect(traceWorkingDeclaration(r2, witness, apple)).toEqual({ status: 'continuous', path });
    expect(() => changeWorkingDefinitions(service, base.recordId, r2.revision, [
      { kind: 'field', path, table: 'items', id: target, field: 'description', raw: 'try', asText: true, expected: { original: '"A"' } },
    ])).toThrow('此字段已变化');
    expect(service.get(base.recordId)).toBe(r2);
    const currentFile = r2.baseline.find(file => file.path === path)!;
    const replaced = changeWorkingDefinitions(service, base.recordId, r2.revision, [
      { kind: 'replace', path, table: 'items', id: target, value: JSON.parse(workingFileText(r2, currentFile)).items[0] },
    ]);
    expect(replaced.revision).toBeGreaterThan(r2.revision);
    expect(traceWorkingDeclaration(replaced, witness, apple)).toEqual({ status: 'broken' });
    expect(traceWorkingDeclaration(replaced, witness, other)).toEqual({ status: 'continuous', path });
    expect(seen).toEqual(['continuous', 'broken']);
    await service.flush(replaced);
    const undone = service.undo(base.recordId)!;
    await service.flush(undone.copy);
    expect(traceWorkingDeclaration(undone.copy, witness, apple)).toEqual({ status: 'broken' });
    const later = workingDeclarationWitness(undone.copy);
    const removed = changeWorkingDefinitions(service, base.recordId, undone.copy.revision, [
      { kind: 'remove', path, table: 'items', id: target },
    ]);
    const added = changeWorkingDefinitions(service, base.recordId, removed.revision, [
      { kind: 'add', path, table: 'items', id: target, value: { id: target, name: 'replacement' } },
    ]);
    expect(traceWorkingDeclaration(added, later, apple)).toEqual({ status: 'broken' });
    expect(traceWorkingDeclaration(added, later, other)).toEqual({ status: 'continuous', path });
    stop();
    await service.flush(added);
  });

  it('does not mistake same-byte remove/add for a move or a raw rewrite for a leaf edit', async () => {
    const { service, addPack } = await fixtures();
    const base = await addPack();
    const witness = workingDeclarationWitness(base);
    const apple = { path, table: 'items', key: target };
    const other = { path, table: 'items', key: second };
    const destination = entityFilePath('items', target);
    const value = { id: target, name: 'Before', description: 'A' };
    const moved = changeWorkingDefinitions(service, base.recordId, base.revision, [
      { kind: 'remove', path, table: 'items', id: target },
      { kind: 'add', path: destination, table: 'items', id: target, value },
    ]);
    expect(traceWorkingDeclaration(moved, witness, apple)).toEqual({ status: 'broken' });
    expect(traceWorkingDeclaration(moved, witness, other)).toEqual({ status: 'continuous', path });
    await service.flush(moved);
    const newAddress = { ...apple, path: destination };
    const newWitness = workingDeclarationWitness(moved);
    const raw = service.edit(base.recordId, destination, serializeArchiveJson({ items: [{ ...value, description: 'raw' }] }));
    expect(traceWorkingDeclaration(raw, newWitness, newAddress)).toEqual({ status: 'unknown' });
    expect(traceWorkingDeclaration(raw, witness, other)).toEqual({ status: 'continuous', path });
    await service.flush(raw);

    const independent = await addPack('other');
    expect(traceWorkingDeclaration(independent, witness, apple)).toEqual({ status: 'unknown' });
  });

  it('coalesces independent source actions into one receipt without making later input already saved', async () => {
    const { service, addPack, field, connect, read } = await fixtures();
    const base = await addPack();
    const peer = connect();
    const r2 = field(base, 'name', 'R2');
    const a = service.actionTicket(r2)!;
    const r3 = field(r2, 'description', 'R3');
    const b = service.actionTicket(r3)!;
    const waiting = service.saveAction(b);
    const r4 = field(r3, 'name', 'R4');
    expect(service.get(base.recordId)).toBe(r4);
    const [first, next] = await Promise.all([a.result, waiting]);
    expect(first.status).toBe('saved');
    if (first.status !== 'saved' || next.status !== 'saved') throw new Error('missing save proof');
    expect(next.receipt).toBe(first.receipt);
    expect(next.receipt.actions.map(row => row.actionId)).toEqual([a.actionId, b.actionId]);
    expect(next.receipt.saved.head).toBe(next.receipt.before.head + 1);
    expect((await read(peer, base.recordId)).values[0]).toEqual({ id: target, name: 'R2', description: 'R3' });
    expect(service.isDirty(base.recordId)).toBe(true);
    expect((await peer.readAuthorAction(a))?.batchId).toBe(next.receipt.batchId);
    await service.flush(r4);
    expect((await read(peer, base.recordId)).values[0].name).toBe('R4');
  });

  it('reports a genuine supersession, and verifies an equal final value without allocating a file version', async () => {
    const { service, addPack, field, connect, read } = await fixtures();
    const base = await addPack();
    const peer = connect();
    const aCopy = field(base, 'name', 'Discard me', 'one-active-input');
    const a = service.actionTicket(aCopy)!;
    const bCopy = field(aCopy, 'name', 'Before', 'one-active-input');
    const b = service.actionTicket(bCopy)!;
    expect(await a.result).toMatchObject({ status: 'superseded', replacement: b.actionId });
    const result = await service.saveAction(b);
    expect(result).toMatchObject({ status: 'saved', receipt: { proof: 'verified-no-change' } });
    if (result.status !== 'saved') throw new Error('no proof');
    expect(result.receipt.saved).toEqual(result.receipt.before);
    expect(result.receipt.actions.map(row => row.actionId)).toEqual([b.actionId]);
    expect(await peer.readAuthorAction(a)).toBeUndefined();
    expect((await read(peer, base.recordId)).root.head).toBe(1);
  });

  it('does not turn two views editing the same field into a false supersession', async () => {
    const { service, addPack, field } = await fixtures();
    const base = await addPack();
    const aCopy = field(base, 'name', 'First', 'left-view');
    const a = service.actionTicket(aCopy)!;
    const bCopy = field(aCopy, 'name', 'Second', 'right-view');
    const b = service.actionTicket(bCopy)!;
    const later = service.saveAction(b);
    const [first, next] = await Promise.all([a.result, later]);
    if (first.status !== 'saved' || next.status !== 'saved') throw new Error('no proof');
    expect(next.receipt.before.head).toBe(first.receipt.saved.head);
    expect(next.receipt.batchId).not.toBe(first.receipt.batchId);
  });

  it('leaves a lost response in checking until an exact durable proof is visible; no second write', async () => {
    const { service, addPack, field, store, connect, read } = await fixtures();
    const base = await addPack();
    const peer = connect();
    const realCommit = store.commitAuthorAction.bind(store);
    const actual = vi.spyOn(store, 'commitAuthorAction').mockImplementationOnce(async (id, commit) => {
      await realCommit(id, commit);
      throw new Error('host lost response after complete');
    });
    vi.spyOn(store, 'readAuthorBatch').mockRejectedValueOnce(new Error('host cannot inspect right now'));
    const next = field(base, 'name', 'Committed once');
    const ticket = service.actionTicket(next)!;
    const outcome = service.saveAction(ticket);
    await vi.waitFor(() => expect(service.authorSaveState(base.recordId)).toBe('checking'));
    expect((await read(peer, base.recordId)).root.head).toBe(2);
    expect((await peer.readAuthorAction(ticket))?.saved.head).toBe(2);
    expect(await service.saveAction(ticket)).toEqual(await outcome);
    expect(await outcome).toMatchObject({ status: 'saved' });
    expect(actual).toHaveBeenCalledTimes(1);
  });

  it('accepts an exact durable batch repeat but rejects a reuse with different bytes', async () => {
    const { service, addPack, field, store, read, connect } = await fixtures();
    const base = await addPack();
    const same = vi.spyOn(store, 'commitAuthorAction');
    const next = field(base, 'name', 'Exact');
    const outcome = await service.saveAction(service.actionTicket(next)!);
    if (outcome.status !== 'saved') throw new Error('no proof');
    const [recordId, request] = same.mock.calls[0];
    const sibling = connect();
    expect(await sibling.commitAuthorAction(recordId, request)).toEqual(outcome.receipt);
    const tampered = { ...request, files: request.files.map(change => ({
      ...change, file: change.file && { ...change.file, bytes: new Blob([initialJson.replace('Before', 'Completely different')]) },
    })) };
    await expect(sibling.commitAuthorAction(recordId, tampered)).rejects.toThrow('同一作者保存批次不能用于不同的材料');
    expect((await read(sibling, recordId)).root.head).toBe(outcome.receipt.saved.head);
  });

  it('rolls back both halves of a move and its receipt if a target request fails', async () => {
    const { service, addPack, store, connect, read } = await fixtures();
    const base = await addPack();
    const peer = connect();
    const targetPath = 'docs/moved.json';
    const originalAdd = IDBObjectStore.prototype.add;
    const hook = vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function(this: IDBObjectStore, value, key) {
      if (this.name === 'author-file' && Array.isArray(key) && key[1] === targetPath) {
        throw new DOMException('Injected quota failure', 'QuotaExceededError');
      }
      return originalAdd.call(this, value, key);
    });
    const next = service.writeFrom(base, [{ path, text: null }, { path: targetPath, text: initialJson, create: true }]);
    const ticket = service.actionTicket(next)!;
    expect(await service.saveAction(ticket)).toMatchObject({ status: 'failed', retryable: true, message: 'Injected quota failure' });
    expect((await read(peer, base.recordId)).values[0].name).toBe('Before');
    expect((await store.readAuthorRevision(base.recordId, 2))).toBe(undefined);
    expect(await peer.readAuthorAction(ticket)).toBeUndefined();
    expect(service.get(base.recordId)).toBe(next);
    expect(service.isDirty(base.recordId)).toBe(true);
    hook.mockRestore();
    const retry = service.retryAction(ticket);
    expect(retry.actionId).toBe(ticket.actionId);
    expect(retry.attempt).toBe(ticket.attempt + 1);
    expect(await retry.result).toMatchObject({ status: 'saved' });
    expect(await ticket.result).toMatchObject({ status: 'failed' });
    expect((await read(peer, base.recordId)).values).toBeUndefined();
    expect((await store.readAuthorRevision(base.recordId, 2))?.files.map(file => file.path)).toContain(targetPath);
  });

  it('allows the next action to progress after a proven rollback while keeping the old failed attempt immutable', async () => {
    const { service, addPack, field, store, connect, read } = await fixtures();
    const base = await addPack();
    const entered = deferred(), blocked = deferred();
    const actual = store.commitAuthorAction.bind(store);
    vi.spyOn(store, 'commitAuthorAction').mockImplementationOnce(async () => {
      entered.release();
      await blocked.promise;
      throw new DOMException('Injected quota failure', 'QuotaExceededError');
    }).mockImplementation(actual);
    const aCopy = field(base, 'name', 'A2');
    const a = service.actionTicket(aCopy)!;
    const attempted = service.saveAction(a);
    await entered.promise;
    const bCopy = field(aCopy, 'description', 'B2');
    const b = service.actionTicket(bCopy)!;
    const later = service.saveAction(b);
    blocked.release();
    expect(await attempted).toMatchObject({ status: 'failed' });
    const outcome = await later;
    if (outcome.status !== 'saved') throw new Error('later attempt did not save');
    expect(outcome.receipt.actions.map(row => [row.actionId, row.attempt])).toEqual([[a.actionId, 2], [b.actionId, 1]]);
    expect((await read(connect(), base.recordId)).values[0]).toEqual({ id: target, name: 'A2', description: 'B2' });
    expect(await a.result).toMatchObject({ status: 'failed' });
  });

  it('does not make independent author records wait behind a slow pre-transaction writer', async () => {
    const { service, addPack, field, store, connect, read } = await fixtures();
    const aBase = await addPack();
    const bBase = await addPack('other');
    const paused = deferred(), entered = deferred();
    const actual = store.commitAuthorAction.bind(store);
    vi.spyOn(store, 'commitAuthorAction').mockImplementation(async (id: string, commit: AuthorFileCommit & { batch: AuthorBatch }) => {
      if (id === aBase.recordId) { entered.release(); await paused.promise; }
      return actual(id, commit);
    });
    const aCopy = field(aBase, 'name', 'Slow A');
    const a = service.saveAction(service.actionTicket(aCopy)!);
    await entered.promise;
    try {
      const bCopy = field(bBase, 'name', 'Fast B');
      const b = await service.saveAction(service.actionTicket(bCopy)!);
      expect(b.status).toBe('saved');
      expect((await read(connect(), bBase.recordId)).values[0].name).toBe('Fast B');
    } finally { paused.release(); }
    expect((await a).status).toBe('saved');
  });

  it('refuses an old owner even when a second connection recreates the same record with matching counters', async () => {
    const { service, addPack, connect, read } = await fixtures();
    const base = await addPack('demo', false);
    const peer = connect();
    const directory = (await peer.load())!;
    const saved = (await peer.pinAuthorFiles([base.recordId])).get(base.recordId)!;
    const record = directory.packs.find(pack => pack.id === base.recordId)!;
    const remaining = { ...directory, packs: directory.packs.filter(pack => pack !== record),
      order: directory.order.filter(id => id !== record.id) };
    const revision = await peer.save(remaining, directory.directoryRevision, {
      kind: 'delete', recordId: record.id, expected: saved.root!,
    });
    const recordEpoch = crypto.randomUUID();
    await peer.save({ ...directory, packs: directory.packs.map(pack => pack === record ? { ...pack, authorRecordEpoch: recordEpoch } : pack) },
      revision, { kind: 'create', recordId: record.id, recordEpoch, mode: 'editing', source: saved.source, files: saved.files });
    const stale = service.writeFrom(base, [{ path, text: initialJson, create: true }]);
    const ticket = service.actionTicket(stale)!;
    expect(await service.saveAction(ticket)).toMatchObject({ status: 'conflict', reason: 'record-replaced' });
    expect(await peer.readAuthorAction(ticket)).toBeUndefined();
    expect(await read(peer, record.id)).toMatchObject({ root: { recordEpoch, head: 0 }, values: undefined });
    expect(service.get(record.id)).toBe(stale);
  });

  it('makes one stale attempt, never writes during review, and only explicitly keeps the whole listed file', async () => {
    const { service, addPack, field, store, connect, read } = await fixtures();
    const base = await addPack();
    const other = await addPack('other');
    const siblingStore = connect();
    const sibling = storageRuntime();
    closers.push(async () => { sibling.dispose(); });
    await sibling.restorePackManager(siblingStore);
    const otherBase = await openStorageAuthor(sibling,base.recordId);
    const siblingPath = 'docs/other.md';
    const remote = changeWorkingDefinitions(sibling.workingCopies, base.recordId, otherBase.revision,
      [{ kind: 'field', path, table: 'items', id: target, field: 'description', raw: 'Remote text', asText: true }]);
    const remoteBoth = sibling.workingCopies.writeFrom(remote, [{ path: siblingPath, text: 'Remote other file', create: true }]);
    await sibling.workingCopies.flush(remoteBoth);
    const attempts = vi.spyOn(store, 'commitAuthorAction');
    const local = field(base, 'name', 'Local name');
    const request = service.actionTicket(local)!;
    expect(await service.saveAction(request)).toMatchObject({ status: 'conflict', reason: 'head-moved' });
    await expect(service.flush(local)).rejects.toThrow();
    expect(attempts).toHaveBeenCalledTimes(1);
    expect(service.get(base.recordId)).toBe(local);
    expect(service.authorSaveState(base.recordId)).toBe('conflict');

    const review = await service.reconcileAuthorView(base.recordId);
    expect(review.conflicts).toEqual([expect.objectContaining({ path, fileChange: 'replace', local: expect.stringContaining('Local name'),
      saved: expect.stringContaining('Remote text') })]);
    expect(service.get(base.recordId)).toBe(local);
    expect(attempts).toHaveBeenCalledTimes(1);
    expect((await read(siblingStore, base.recordId)).values[0]).toEqual({ id: target, name: 'Before', description: 'Remote text' });

    await service.flush(field(other, 'name', 'Other Mod stays writable'));
    expect(attempts).toHaveBeenCalledTimes(2);
    const resolved = await service.reconcileAuthorView(base.recordId, { ...review, keepLocal: true });
    expect(resolved.conflicts).toEqual([]);
    expect(attempts).toHaveBeenCalledTimes(3);
    const committed = (await siblingStore.pinAuthorFiles([base.recordId])).get(base.recordId)!;
    expect(await committed.files.find(file => file.path === siblingPath)!.bytes.text()).toBe('Remote other file');
    expect((await read(siblingStore, base.recordId)).values[0]).toEqual({ id: target, name: 'Local name', description: 'A' });
    const undone = service.undo(base.recordId)!;
    await service.flush(undone.copy);
    expect((await read(siblingStore, base.recordId)).values[0]).toEqual({ id: target, name: 'Before', description: 'Remote text' });
  });

  it('reviews additions, deletion and unsaved recovery; changed heads and drafts need a second decision', async () => {
    const { service, addPack, connect, read } = await fixtures();
    const base = await addPack();
    const remove = 'docs/remove.md';
    await service.flush(service.writeFrom(base, [{ path: remove, text: 'Old file', create: true }]));
    const r2 = service.get(base.recordId)!;
    const peer = connect();
    const remote = storageRuntime();
    closers.push(async () => { remote.dispose(); });
    await remote.restorePackManager(peer);
    const r2Remote = await openStorageAuthor(remote,base.recordId);
    const change = (copy: PackWorkingCopy) => remote.workingCopies.writeFrom(copy, [{ path: remove, text: 'Remote file ' + copy.revision }]);
    await remote.workingCopies.flush(change(r2Remote));
    const newPath = 'docs/add.md';
    const local = service.writeFrom(r2, [{ path: remove, text: null }, { path: newPath, text: 'My new document', create: true }], [{
      path, table: 'items', id: target, field: 'maxStack', raw: '-', original: undefined, baseRevision: r2.revision,
    }]);
    await expect(service.flush(local)).rejects.toThrow();
    const review = await service.reconcileAuthorView(base.recordId);
    expect(review.conflicts).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: newPath, fileChange: 'add' }),
      expect.objectContaining({ path: remove, fileChange: 'delete' }),
      expect.objectContaining({ path, unfinished: expect.arrayContaining([expect.objectContaining({ raw: '-' })]) }),
    ]));
    await remote.workingCopies.flush(change(remote.workingCopies.get(base.recordId)!));
    const refreshed = await service.reconcileAuthorView(base.recordId, { ...review, keepLocal: true });
    expect(refreshed.outcome).toBe('review-updated');
    expect(service.get(base.recordId)).toBe(local);
    const editedAgain = service.writeFrom(local, [{ path: newPath, text: 'Newer local' }]);
    const newer = await service.reconcileAuthorView(base.recordId, { ...refreshed, keepLocal: false });
    expect(newer.outcome).toBe('review-updated');
    expect(newer.conflicts.find(row => row.path === newPath)?.local).toBe('Newer local');
    expect(service.get(base.recordId)).toBe(editedAgain);

    const stillSaved = await read(peer, base.recordId);
    const final = await service.reconcileAuthorView(base.recordId, { ...newer, keepLocal: false });
    expect(final.conflicts).toEqual([]);
    expect(service.authorSaveState(base.recordId)).toBe('saved');
    expect(service.get(base.recordId)?.fieldInputs ?? []).toEqual([]);
    expect((await read(peer, base.recordId)).root.head).toBe(stillSaved.root.head);
    const current = service.get(base.recordId)!;
    expect(current.baseline.find(file => file.path === newPath)).toBeUndefined();
    expect(current.baseline.find(file => file.path === remove)).toBeDefined();
    await service.flush(service.writeFrom(current, [{ path: newPath, text: 'New normal save', create: true }]));
    expect((await read(peer, base.recordId)).root.head).toBe(stillSaved.root.head + 1);
  });

  it('does not retry a keep-local decision if another connection wins during that one commit', async () => {
    const { service, addPack, field, connect, store, read } = await fixtures();
    const base = await addPack();
    const peer = connect();
    const remote = storageRuntime();
    closers.push(async () => { remote.dispose(); });
    await remote.restorePackManager(peer);
    const opened = await openStorageAuthor(remote,base.recordId);
    const remoteName = (copy: PackWorkingCopy, name: string) => changeWorkingDefinitions(remote.workingCopies,
      copy.recordId, copy.revision, [{ kind: 'field', path, table: 'items', id: target, field: 'name', raw: name, asText: true }]);
    await remote.workingCopies.flush(remoteName(opened, 'Remote R2'));
    const first = field(base, 'description', 'My unsaved text');
    const draft = service.writeFrom(first, [], [{
      path, table: 'items', id: target, field: 'maxStack', raw: '-', original: undefined, baseRevision: first.revision,
    }]);
    await expect(service.flush(draft)).rejects.toThrow();
    const reviewed = await service.reconcileAuthorView(base.recordId);

    const commit = store.commitAuthorAction.bind(store);
    const attempts = vi.spyOn(store, 'commitAuthorAction').mockImplementationOnce(async (...args) => {
      await remote.workingCopies.flush(remoteName(remote.workingCopies.get(base.recordId)!, 'Remote R3'));
      return commit(...args);
    });
    await expect(service.reconcileAuthorView(base.recordId, { ...reviewed, keepLocal: true })).rejects.toThrow();
    expect(attempts).toHaveBeenCalledTimes(1);
    expect((await read(peer, base.recordId)).values[0]).toEqual({ id: target, name: 'Remote R3', description: 'A' });
    expect(service.authorSaveState(base.recordId)).toBe('conflict');
    expect(service.get(base.recordId)?.fieldInputs?.[0].raw).toBe('-');

    const again = await service.reconcileAuthorView(base.recordId);
    expect(again.conflicts[0]?.saved).toContain('Remote R3');
    expect(attempts).toHaveBeenCalledTimes(1);
    expect((await service.reconcileAuthorView(base.recordId, { ...again, keepLocal: true })).outcome).toBe('kept');
    expect(attempts).toHaveBeenCalledTimes(2);
    expect((await read(peer, base.recordId)).values[0]).toEqual({ id: target, name: 'Before', description: 'My unsaved text' });
    expect((await peer.pinAuthorFiles([base.recordId])).get(base.recordId)?.recovery?.[0].rawInput).toBe('-');
  });

  it('deletes only the confirmed durable local copy, with stale token and storage failure protection', async () => {
    const { runtime, service, addPack, store, connect } = await fixtures();
    const base = await addPack();
    const created = await runtime.createAuthorEditingPack(base.recordId, 'copy');
    const id = created.packRecordId!;
    expect(runtime.getPackCatalog().entries.find(row => row.id === id)).toMatchObject({localCopy:'editing', capabilities:{removable:true}});
    const review = await runtime.reviewPackRemoval(id);
    if (!review.allowed) throw new Error(review.reason);
    const copy = await openStorageAuthor(runtime,id);
    const draft = service.writeFrom(copy, [{path, text: initialJson + '\n'}]);
    expect((await runtime.reviewPackRemoval(id)).allowed).toBe(false);
    await service.flush(draft);
    await expect(runtime.removePackFromDirectory(id, {expectedToken:review.token})).rejects.toThrow('变化');
    const fresh = await runtime.reviewPackRemoval(id);
    if (!fresh.allowed) throw new Error(fresh.reason);
    const save = vi.spyOn(store,'save').mockRejectedValueOnce(new Error('injected durable failure'));
    await expect(runtime.removePackFromDirectory(id,{expectedToken:fresh.token})).rejects.toThrow('injected durable failure');
    expect(runtime.getPackCatalog().entries.some(row=>row.id===id)).toBe(true);
    expect(await store.readAuthorPack(id)).toBeDefined();
    save.mockRestore();
    await runtime.removePackFromDirectory(id,{expectedToken:fresh.token});
    expect(runtime.getPackCatalog().entries.some(row=>row.id===id)).toBe(false);
    const peer = connect();
    expect(await peer.readAuthorPack(id)).toBeUndefined();
    expect(await peer.readAuthorPack(base.recordId)).toBeDefined();
    expect((await peer.load())?.packs.some(row=>row.id===base.recordId)).toBe(true);
    await expect(runtime.removePackFromDirectory(id,{expectedToken:fresh.token})).rejects.toThrow();
  });

  it('rejects a deletion confirmation after another browser connection has saved the selected copy', async () => {
    const { runtime, addPack, store, connect } = await fixtures();
    const base = await addPack();
    const created = await runtime.createAuthorEditingPack(base.recordId, 'peer-copy');
    const id = created.packRecordId!;
    const confirmation = await runtime.reviewPackRemoval(id);
    if (!confirmation.allowed) throw new Error(confirmation.reason);
    const peer = connect();
    const remote = storageRuntime();
    closers.push(async () => { remote.dispose(); });
    await remote.restorePackManager(peer);
    const opened = await openStorageAuthor(remote,id);
    await remote.workingCopies.flush(remote.workingCopies.writeFrom(opened, [{path, text: initialJson + '\n'}]));
    const saved = await store.readAuthorPack(id);
    await expect(runtime.removePackFromDirectory(id,{expectedToken:confirmation.token})).rejects.toThrow('变化');
    expect(await store.readAuthorPack(id)).toEqual(saved);
    expect(runtime.getPackCatalog().entries.some(entry=>entry.id===id)).toBe(true);
  });

  it('does not use a stale draft to restore a project deleted in another connection', async () => {
    const { service, addPack, field, connect, store } = await fixtures();
    const base = await addPack();
    const peer = connect();
    const remote = storageRuntime();
    closers.push(async () => { remote.dispose(); });
    await remote.restorePackManager(peer);
    await remote.removePackFromDirectory(base.recordId);
    const attempts = vi.spyOn(store, 'commitAuthorAction');
    const draft = field(base, 'name', 'Copy me first');
    expect(await service.saveAction(service.actionTicket(draft)!)).toMatchObject({ status: 'conflict', reason: 'record-replaced' });
    await expect(service.reconcileAuthorView(base.recordId)).rejects.toThrow('你的输入仍在');
    expect(service.get(base.recordId)).toBe(draft);
    expect(workingFileText(draft, draft.baseline.find(file => file.path === path)!)).toContain('Copy me first');
    expect(attempts).toHaveBeenCalledTimes(1);
    expect(await peer.readAuthorPack(base.recordId)).toBeUndefined();
  });

  it('never silently replays over a raw same-file replacement or an ABA touch of the same field', async () => {
    const { service, addPack, field, connect, read } = await fixtures();
    const base = await addPack();
    const siblingStore = connect();
    const sibling = storageRuntime();
    closers.push(async () => { sibling.dispose(); });
    await sibling.restorePackManager(siblingStore);
    const otherBase = await openStorageAuthor(sibling,base.recordId);
    const remote = (copy: PackWorkingCopy, name: string) => changeWorkingDefinitions(sibling.workingCopies,
      base.recordId, copy.revision, [{ kind: 'field', path, table: 'items', id: target, field: 'name', raw: name, asText: true }]);
    const one = remote(otherBase, 'Remote temporary');
    await sibling.workingCopies.flush(one);
    await sibling.workingCopies.flush(remote(one, 'Before'));
    const local = field(base, 'name', 'Local name');
    const action = service.actionTicket(local)!;
    expect(await service.saveAction(action)).toMatchObject({ status: 'conflict', reason: 'head-moved' });
    const review = await service.reconcileAuthorView(base.recordId);
    expect(review.conflicts.map(row => row.path)).toContain(path);
    expect((await read(siblingStore, base.recordId)).values[0].name).toBe('Before');
    expect(service.get(base.recordId)).toBe(local);
  });

  it('protects r3 separately from the author head, reopens it as a draft, and never copies it into r2', async () => {
    const { runtime, service, addPack, field, store, connect, read } = await fixtures();
    const r2 = await addPack();
    const recordId = r2.recordId;
    const peer = connect();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      const r3 = field(r2, 'name', 'Private work r3');
      const ticket = service.actionTicket(r3)!;
      const capture = await service.protectSwitchDraft(recordId, { generation: 1, fields: [
        { path, documentPointer: '/items/0/maxStack', raw: '-' },
      ] });
      if (capture.kind !== 'protected') throw new Error('did not protect');
      expect(service.switchDraftStillCurrent(capture.stamp, 1)).toBe(true);
      expect(service.switchDraftStillCurrent(capture.stamp, 2)).toBe(false);
      expect((await read(peer, recordId)).values[0].name).toBe('Before');
      expect(await store.readAuthorAction(ticket)).toBeUndefined();
      const newer = await service.protectSwitchDraft(recordId, { generation: 2, fields: [
        { path, documentPointer: '/items/0/maxStack', raw: '-1' },
      ] });
      if (newer.kind !== 'protected') throw new Error('did not protect latest');
      expect(newer.stamp.draftRevision).toBe(capture.stamp.draftRevision + 1);
      expect(await runtime.discardAuthorSwitchRecovery(capture.stamp)).toBe(false);
      service.forgetAuthorView(recordId);

      const reopened = storageRuntime();
      closers.push(async () => { reopened.workingCopies.forgetAuthorView(recordId); reopened.dispose(); });
      await reopened.restorePackManager(peer);
      expect(await reopened.listAuthorSwitchRecovery(recordId)).toEqual([]);
      await expect(reopened.restoreAuthorSwitchRecovery(newer.stamp)).rejects.toThrow();
      const draft=(await libraries.get(reopened)!.listAuthorSwitchDrafts(recordId))[0];
      expect(draft.stamp).toEqual(newer.stamp);
      expect(draft.unfinished?.fields).toHaveLength(1);
      await openStorageAuthor(reopened,recordId);
      const restored={copy:await reopened.workingCopies.restoreSwitchDraft(draft),unfinished:draft.unfinished};
      expect(restored.unfinished?.fields[0].raw).toBe('-1');
      expect(reopened.workingCopies.isDirty(recordId)).toBe(true);
      expect(workingFileText(restored.copy, restored.copy.baseline.find(file => file.path === path)!)).toContain('Private work r3');
      expect((await read(peer, recordId)).values[0].name).toBe('Before');
      expect((await reopened.exportAuthorSwitchRecovery(newer.stamp)).length).toBeGreaterThan(0);
      expect(await reopened.discardAuthorSwitchRecovery(newer.stamp)).toBe(true);
      expect(await libraries.get(reopened)!.listAuthorSwitchDrafts(recordId)).toEqual([]);
    } finally { vi.useRealTimers(); }
  });

  it('does not acknowledge prior draft protection when the recovery transaction hits quota', async () => {
    const { runtime, service, addPack, field, connect, read } = await fixtures();
    const r2 = await addPack();
    const recordId = r2.recordId;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      field(r2, 'name', 'Not durable yet');
      const put = IDBObjectStore.prototype.put;
      vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
        if (this.name === 'author-switch-draft') throw new DOMException('Draft quota exhausted', 'QuotaExceededError');
        return put.call(this, value, key);
      });
      await expect(service.protectSwitchDraft(recordId)).rejects.toThrow('Draft quota exhausted');
      expect(await libraries.get(runtime)!.listAuthorSwitchDrafts(recordId)).toEqual([]);
      expect(service.isDirty(recordId)).toBe(true);
      expect((await read(connect(), recordId)).values[0].name).toBe('Before');
    } finally {
      service.forgetAuthorView(recordId);
      vi.useRealTimers();
    }
  });

  it('locates every multi-path edit in its original syntax tree before removing any array rows', async () => {
    const { service, addPack, connect, read } = await fixtures();
    const base = await addPack();
    const next = changeWorkingDefinitions(service, base.recordId, base.revision, [
      { kind: 'remove', path, table: 'items', id: target, pointer: '/items/0' },
      { kind: 'field', path, table: 'items', id: second, pointer: '/items/1', field: 'name', raw: 'Edited B', asText: true },
    ], undefined, base);
    await service.flush(next);
    expect((await read(connect(), base.recordId)).values).toEqual([{ id: second, name: 'Edited B' }]);
    const undo = service.undo(base.recordId)!;
    await service.flush(undo.copy);
    expect(workingFileText(undo.copy, undo.copy.baseline.find(file => file.path === path)!)).toBe(initialJson);
    expect((await read(connect(), base.recordId)).values.map((row: { name: string }) => row.name)).toEqual(['Before', 'B']);
  });
});
