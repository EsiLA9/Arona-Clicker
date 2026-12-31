import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { workingFileText, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions } from '../../src/data-services/datapack/working-definitions';
import { AuthorViewSave, flushAuthorEdit, type AuthorViewSaveState } from '../../src/ui/workspace/author-view-save';

const path = 'docs/items.json';
const target = 'author-test:item:a';
const close: (() => unknown)[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const dispose of close.splice(0).reverse()) await dispose();
});

function gate() {
  let open!: () => void;
  const wait = new Promise<void>(resolve => { open = resolve; });
  return { open, wait };
}

async function setup() {
  const factory = new IDBFactory();
  const store = new IndexedDbPackSnapshotStore('view-save', undefined, undefined, factory);
  const peer = new IndexedDbPackSnapshotStore('view-save', undefined, undefined, factory);
  const runtime = new AronaClickerRuntime();
  close.push(() => store.close(), () => peer.close(), () => runtime.dispose());
  await runtime.restorePackManager(store);
  const copies = runtime.workingCopies;
  const created = await runtime.createEmptyAuthorEditingPack({ modId: 'author-test', versionId: '1' });
  expect(created.ok).toBe(true);
  const id = created.packRecordId!;
  const draft = await openStoredAuthor(runtime,id);
  const seeded = copies.writeFrom(draft, [{path, text: JSON.stringify({items:[{id:target, name:'A', description:'base'}]}), create:true}]);
  await copies.flush(seeded);
  const field = (base: PackWorkingCopy, field: string, raw: string) => changeWorkingDefinitions(copies, id, base.revision,
    [{ kind: 'field', path, table: 'items', id: target, pointer: '/items/0', field, raw, asText: true }]);
  const persisted = async () => {
    const pack = (await peer.pinAuthorFiles([id])).get(id)!;
    return { head: pack.root!.head, row: JSON.parse(await pack.files.find(x => x.path === path)!.bytes.text()).items[0] };
  };
  return { runtime, copies, seeded, field, store, persisted, id };
}

it.each([false, true])('keeps r3 and its own save state while r2 is in flight (fail=%s)', async fail => {
  const { copies, seeded, field, store, persisted, id } = await setup();
  const entered = gate(), resume = gate();
  const actual = store.commitAuthorAction.bind(store);
  const commits = vi.spyOn(store, 'commitAuthorAction').mockImplementationOnce(async (record, payload) => {
    entered.open();
    await resume.wait;
    if (fail) throw new DOMException('quota', 'QuotaExceededError');
    return actual(record, payload);
  }).mockImplementation(actual);
  const view = new AuthorViewSave(copies);
  const r2 = field(seeded, 'name', 'r2');
  let generation = 2;
  const noticed: string[] = [];
  const publish = (state: AuthorViewSaveState) => noticed.push(state.copy.revision + ':' + state.kind);
  const first = view.save(r2, { current: () => generation === 2, publish });
  expect(view.save(r2, { current: () => generation === 2, publish })).toBe(first);
  await entered.wait;
  expect(commits).toHaveBeenCalledTimes(1);
  expect(view.state(r2).kind).toBe('saving');
  expect((await persisted()).row.name).toBe('A');
  generation = 3;
  const r3 = field(r2, 'description', 'r3');
  const later = view.save(r3, { current: () => generation === 3, publish });
  resume.open();
  expect((await first).kind).toBe(fail ? 'failed' : 'saved');
  const outcome = await later;
  expect(outcome.kind).toBe('saved');
  expect(copies.get(id)).toBe(r3);
  expect((await persisted()).row).toEqual({ id:target, name:'r2', description:'r3' });
  expect(noticed).toEqual([r2.revision + ':saving', r3.revision + ':saving', r3.revision + ':saved']);
});

it.each([false, true])('rebinds the same in-flight action after cancelling its observer (fail=%s)', async fail => {
  const { copies, seeded, field, store, persisted } = await setup();
  const entered = gate(), resume = gate();
  const actual = store.commitAuthorAction.bind(store);
  const commits = vi.spyOn(store, 'commitAuthorAction').mockImplementationOnce(async (record, payload) => {
    entered.open();
    await resume.wait;
    if (fail) throw new DOMException('quota', 'QuotaExceededError');
    return actual(record, payload);
  }).mockImplementation(actual);
  const r2 = field(seeded, 'name', 'same action');
  const view = new AuthorViewSave(copies);
  const oldPublish = vi.fn();
  const newPublish = vi.fn();
  const waiting = view.save(r2, { current: () => true, publish: oldPublish });
  await entered.wait;
  view.invalidate();
  const resumed = view.save(r2, { current: () => true, publish: newPublish });
  resume.open();
  expect(resumed).toBe(waiting);
  const result = await resumed;
  expect(result.kind).toBe(fail ? 'failed' : 'saved');
  expect(oldPublish.mock.calls.map(([state]) => state.kind)).toEqual(['saving']);
  expect(newPublish.mock.calls.map(([state]) => state.kind)).toEqual(['saving', result.kind]);
  expect((await persisted()).row.name).toBe(fail ? 'A' : 'same action');
  expect(commits).toHaveBeenCalledTimes(1);
  if (fail) {
    const retry = await view.retry(r2, { current: () => true, publish: newPublish });
    expect(retry).toMatchObject({ kind: 'saved', outcome: { attempt: 2 } });
    expect(retry.outcome?.actionId).toBe(result.outcome?.actionId);
    expect((await persisted()).row.name).toBe('same action');
    expect(commits).toHaveBeenCalledTimes(2);
  }
});

it('fences a closed view while a reopened view may independently await the same exact action', async () => {
  const { copies, seeded, field, store, persisted } = await setup();
  const entered = gate(), resume = gate();
  const actual = store.commitAuthorAction.bind(store);
  const commits = vi.spyOn(store, 'commitAuthorAction').mockImplementation(async (record, payload) => {
    entered.open();
    await resume.wait;
    return actual(record, payload);
  });
  const r2 = field(seeded, 'name', 'saved after close');
  const before = new AuthorViewSave(copies);
  const oldPublish = vi.fn();
  const waitOld = before.save(r2, { current: () => true, publish: oldPublish });
  await entered.wait;
  before.invalidate(); // A cancelled close neither retires accepted bytes nor keeps its UI wait.
  before.dispose();
  const after = new AuthorViewSave(copies);
  const newPublish = vi.fn();
  expect(after.state(r2).kind).toBe('accepted');
  expect(newPublish).not.toHaveBeenCalled();
  const waitNew = after.save(r2, { current: () => true, publish: newPublish });
  resume.open();
  const [oldProof, newProof] = await Promise.all([waitOld, waitNew]);
  expect(oldProof).toMatchObject({ kind:'saved' });
  expect(oldProof.outcome).toBe(newProof.outcome);
  expect(oldPublish.mock.calls.map(([state]) => state.kind)).toEqual(['saving']);
  expect(newPublish.mock.calls.map(([state]) => state.kind)).toEqual(['saving', 'saved']);
  expect(after.state(r2).kind).toBe('saved');
  expect((await persisted()).row.name).toBe('saved after close');
  expect(commits).toHaveBeenCalledTimes(1);
  expect(await before.save(r2, { current: () => true, publish: oldPublish })).toMatchObject({kind:'fenced'});
});

it('explicitly retries a proven storage failure as a new attempt without reapplying entity input', async () => {
  const { copies, seeded, field, store, persisted, id } = await setup();
  const actual = store.commitAuthorAction.bind(store);
  const commits = vi.spyOn(store, 'commitAuthorAction').mockRejectedValueOnce(new DOMException('quota', 'QuotaExceededError')).mockImplementation(actual);
  const copy = field(seeded, 'name', 'retry retained bytes');
  const observer = { current: () => true };
  const view = new AuthorViewSave(copies);
  const failed = await view.save(copy, observer);
  expect(failed).toMatchObject({ kind:'failed', retryable:true });
  expect(copies.get(id)).toBe(copy);
  expect(workingFileText(copy, copy.baseline.find(x => x.path === path)!)).toContain('retry retained bytes');
  const saved = await view.retry(copy, observer);
  expect(saved).toMatchObject({ kind:'saved', outcome:{ status:'saved', attempt:2 } });
  expect(saved.outcome?.actionId).toBe(failed.outcome?.actionId);
  expect(copies.get(id)).toBe(copy);
  expect((await persisted()).row.name).toBe('retry retained bytes');
  expect(commits).toHaveBeenCalledTimes(2);
});

it('checks a lost response using the exact existing ticket and never writes a second time', async () => {
  const { copies, seeded, field, store } = await setup();
  const actual = store.commitAuthorAction.bind(store);
  const commits = vi.spyOn(store, 'commitAuthorAction').mockImplementationOnce(async (id, payload) => {
    await actual(id, payload);
    throw new Error('reply was lost');
  });
  const read = store.readAuthorBatch.bind(store);
  const inspected = gate();
  vi.spyOn(store, 'readAuthorBatch').mockImplementationOnce(async () => {
    inspected.open();
    throw new Error('result inspection unavailable');
  }).mockImplementation(read);
  const copy = field(seeded, 'name', 'committed once');
  const view = new AuthorViewSave(copies);
  const publish = vi.fn();
  const observer = { current: () => true, publish };
  const waiting = view.save(copy, observer);
  await inspected.wait;
  await vi.waitFor(() => expect(view.state(copy).kind).toBe('checking'));
  // Let the failed inspection's finally release the inspection permit.
  await Promise.resolve();
  await Promise.resolve();
  view.invalidate();
  const reattached = vi.fn();
  expect(view.retry(copy, { current: () => true, publish: reattached })).toBe(waiting);
  expect(await waiting).toMatchObject({kind:'saved',outcome:{status:'saved',attempt:1}});
  expect(commits).toHaveBeenCalledTimes(1);
  expect(publish.mock.calls.map(([state]) => state.kind)).toEqual(['saving']);
  expect(reattached.mock.calls.map(([state]) => state.kind)).toEqual(['checking','saved']);
});

it('a late write failure from pack A cannot change the accepted operation or stored bytes of pack B', async () => {
  const { runtime, copies, seeded, field, store, persisted, id } = await setup();
  const other = await runtime.createEmptyAuthorEditingPack({modId:'another',versionId:'1'});
  const b = await openStoredAuthor(runtime, other.packRecordId!);
  const entered = gate(), resume = gate(), real = store.commitAuthorAction.bind(store);
  vi.spyOn(store,'commitAuthorAction').mockImplementation(async (record, payload) => {
    if (record !== id) return real(record, payload);
    entered.open(); await resume.wait; throw new DOMException('full','QuotaExceededError');
  });
  const report = vi.fn();
  const a = field(seeded, 'name', 'accepted A');
  flushAuthorEdit(copies, a, target, report);
  await entered.wait;
  try {
    const changed = copies.writeFrom(b,[{path:'docs/other.md',text:'B stays saved',create:true}]);
    await copies.flush(changed);
    resume.open();
    await vi.waitFor(()=>expect(report).toHaveBeenCalledTimes(1));
    expect(report.mock.calls[0][0]).toContain(id);
    expect(copies.get(id)).toBe(a);
    expect((await persisted()).row.name).toBe('A');
    expect(copies.get(b.recordId)).toBe(changed);
    expect(copies.authorSaveState(b.recordId)).toBe('saved');
    const disk = (await store.pinAuthorFiles([b.recordId])).get(b.recordId)!;
    expect(await disk.files.find(f=>f.path==='docs/other.md')!.bytes.text()).toBe('B stays saved');
  } finally { resume.open(); }
});

it('a newer revision owns current feedback; a failed earlier background write is not reported as its failure', async () => {
  const { copies, seeded, field, store, persisted } = await setup();
  const entered = gate(), resume = gate(), real = store.commitAuthorAction.bind(store);
  vi.spyOn(store,'commitAuthorAction').mockImplementationOnce(async () => {
    entered.open(); await resume.wait; throw new DOMException('full','QuotaExceededError');
  }).mockImplementation(real);
  const report = vi.fn();
  const a = field(seeded,'name','A1');
  flushAuthorEdit(copies,a,target,report);
  await entered.wait;
  const later = field(a,'name','A2');
  resume.open();
  await copies.flush(later);
  expect(report).not.toHaveBeenCalled();
  expect((await persisted()).row.name).toBe('A2');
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
