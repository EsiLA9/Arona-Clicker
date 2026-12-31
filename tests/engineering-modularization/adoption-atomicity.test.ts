import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID } from '../../src/app/runtime-bootstrap';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import type { SaveCheckpoint } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { workingFileText } from '../../src/data-services/datapack/working-copy';
import { AdoptionStore, adoptionStores, durableHead } from '../../src/data-services/datapack/adoption-store';
import { Registry } from '../../src/data-services/registry/registry';
import { rebuildAdoption } from '../../src/arona-clicker/runtime/runtime-adoption';
import * as workingSource from '../../src/data-services/datapack/working-source';
import { createRuntimeUiHost } from '../../src/arona-clicker/runtime/runtime-ui-host';
import { planAuthorOrganization } from '../../src/data-services/datapack/author-organization';

function checkpointFrame(checkpoint: SaveCheckpoint): number {
  const { selection } = checkpoint;
  return selection.kind === 'world' ? checkpoint.worlds.find(world => world.worldProgressId === selection.worldProgressId)!.totalFrames : 0;
}
let factory: IDBFactory;
let product: Array<ReturnType<typeof createAppRuntimeWithLibrary>> = [];
beforeEach(() => {
  factory = new IDBFactory();
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
  vi.stubGlobal('crypto', webcrypto);
  // Ensure both contenders reach IDB with the identical old token, independently of notice delivery.
  vi.stubGlobal('BroadcastChannel', undefined);
});
afterEach(() => {
  for (const row of product) row.game.dispose();
  product = [];
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function startup(namespace = '0560-current') {
  const opened = createAppRuntimeWithLibrary();
  product.push(opened);
  const store = IndexedDbPackSnapshotStore.openGameLibrary(namespace, factory as unknown as globalThis.IDBFactory);
  await opened.library.restore(store);
  opened.game.attachAdoptionStorage(store, async path =>
    'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + (await readFile('.' + path)).toString('base64'));
  const start = await opened.game.bootAdoptedSession();
  return { ...opened, store, start, adoption: store.openAdoption<SaveCheckpoint>() };
}

it('rejects an obsolete Registry digest in normal startup rather than reconstructing its previous shape', async () => {
  // Reproduce the exact Registry fact shape before 3324d5e4, through the normal commit path.
  const capture = Registry.prototype.captureInstallation;
  const old = vi.spyOn(Registry.prototype, 'captureInstallation').mockImplementation(function (this: Registry) {
    const image = capture.call(this);
    return { ...image, facts: () => {
      const facts = image.facts() as Record<string, unknown>;
      delete facts._themeDeclarationSources;
      return facts;
    } };
  });
  const first = await startup();
  expect(first.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  first.game.tick();
  await first.game.persistProgress();
  const saved = (await first.adoption.read())!;
  first.game.dispose();
  old.mockRestore();

  await expect(startup()).rejects.toThrow(/规则摘要/);
  expect(await first.adoption.read()).toEqual(saved);
  expect(await first.adoption.readRetired(saved.head.adoptionId)).toBeUndefined();
  const current = await startup('current-identity');
  const restored = (await current.adoption.read())!;
  for (const key of ['ruleVersion', 'effectiveDigest', 'assetDigest', 'materialDigest'] as const) {
    await expect(rebuildAdoption({ ...restored.head.identity, [key]: 'different' }, restored.material.inputs)).rejects.toThrow(/原件/);
  }
});

it('boots from the one adopted image and the checkpoint at the handover barrier, not the recent save', async () => {
  const a = await startup();
  const boot = (await a.adoption.read())!;
  expect(a.start).toBe('new');
  expect(boot.progress.checkpoint.selection.kind).toBe('lobby');
  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  a.game.tick();
  await a.game.persistProgress();
  const previousSave = (await a.adoption.read())!;
  a.game.tick();
  const latest = a.game.state.totalFrames;
  expect(latest).toBeGreaterThan(checkpointFrame(previousSave.progress.checkpoint));
  const selection = a.library.configuration();
  const baseOnly = { ...selection, enabledIds: selection.enabledIds.filter(id => !id.startsWith('gameplay-b@')) };
  expect(await a.game.applyWorkspaceConfiguration(baseOnly, false, { source: 'saved' })).toMatchObject({ ok: true });
  const adopted = (await a.adoption.read())!;
  expect(adopted.head.adoptionId).not.toBe(boot.head.adoptionId);
  expect(adopted.head.ordered).toEqual(baseOnly.enabledIds);
  expect(checkpointFrame(adopted.progress.checkpoint)).toBe(latest);
  const cold = await startup();
  expect(cold.start).toBe('restored');
  expect(cold.game.getAppliedContent()?.adoptionId).toBe(adopted.head.adoptionId);
  expect(cold.game.getRunningPackId('gameplay-b')).toBeUndefined();
  expect(cold.game.state.totalFrames).toBe(latest);
  expect(cold.game.state.activeInit).toBe(DEFAULT_INIT_ID);
  expect(cold.game.running).toBe(false);
});

it('aborts all adopted parts at the last request success and leaves the old game authorized', async () => {
  const a = await startup();
  const old = (await a.adoption.read())!;
  const oldRegistry = a.game.registry;
  const put = IDBObjectStore.prototype.put;
  let injected = false;
  const blocker = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
    const request = put.apply(this, args);
    if (this.name === adoptionStores.head) request.addEventListener('success', () => {
      injected = true;
      this.transaction.abort();
    });
    return request;
  });
  try {
    const report = await a.game.applyWorkspaceConfiguration(a.library.configuration(), true, { source: 'saved' });
    expect(injected).toBe(true);
    expect(report).toMatchObject({ ok: false, phase: 'record-applied-version' });
  } finally { blocker.mockRestore(); }
  expect(a.game.registry).toBe(oldRegistry);
  expect(a.game.isPackInteractionBlocked()).toBe(false);
  expect(await a.adoption.read()).toEqual(old);
  expect((await startup()).game.getAppliedContent()?.adoptionId).toBe(old.head.adoptionId);
});

it('recovers the committed frozen material after a post-write handover failure', async () => {
  const a = await startup();
  const old = (await a.adoption.read())!;
  const oldObj = a.game.registry;
  const swap = vi.spyOn(a.game as unknown as { activateGame: () => void }, 'activateGame').mockImplementationOnce(() => {
    throw new Error('simulated interruption after complete');
  });
  try {
    const selection = a.library.configuration();
    const next = { ...selection, enabledIds: selection.enabledIds.filter(id => !id.startsWith('gameplay-b@')) };
    const report = await a.game.applyWorkspaceConfiguration(next, true, { source: 'saved' });
    expect(report).toMatchObject({ ok: false, committed: true, recoverable: false });
    expect(a.game.registry).toBe(oldObj);
    expect(a.game.isPackInteractionBlocked()).toBe(true);
    expect(() => a.game.tick()).toThrow();
    const committed = (await a.adoption.read())!;
    expect(durableHead(committed)).not.toEqual(durableHead(old));
    expect(await a.adoption.receipt(committed.head.operationId)).toMatchObject({ after: durableHead(committed) });
    const cold = await startup();
    expect(cold.game.getAppliedContent()?.adoptionId).toBe(committed.head.adoptionId);
    expect(cold.game.getRunningPackId('gameplay-b')).toBeUndefined();
  } finally { swap.mockRestore(); }
});

it('rejects the stale writer in another independent connection and leaves a different namespace untouched', async () => {
  const a = await startup();
  const peer = await startup();
  const separate = await startup('0560-other');
  const oldOther = (await separate.adoption.read())!;
  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  a.game.tick();
  await a.game.persistProgress();
  expect(await peer.game.applyWorkspaceConfiguration(peer.library.configuration(), true, { source: 'saved' }))
    .toMatchObject({ ok: false, phase: 'record-applied-version' });
  expect(peer.game.isPackInteractionBlocked()).toBe(true);
  await expect(peer.game.persistProgress()).rejects.toThrow('过期');
  expect(await separate.adoption.read()).toEqual(oldOther);
  expect((await startup()).game.state.totalFrames).toBe(a.game.state.totalFrames);
});

it('blocks both explicit adoption modes only when the selected owner has a pending save conflict', async () => {
  const a = await startup();
  const created = await a.game.createEmptyAuthorEditingPack({ modId: 'conflicted', versionId: '1' });
  expect(created.ok, created.message).toBe(true);
  const id = created.packRecordId!;
  const path = 'docs/conflicted.md';
  // Only a formally adopted record may open its author working view.
  const unselected = a.library.configuration();
  expect(await a.game.applyWorkspaceConfiguration({...unselected,enabledIds:[...unselected.enabledIds,id]},true)).toMatchObject({ok:true});
  const source = await a.game.openAuthoringWorkingView(id);
  await a.game.workingCopies.flush(a.game.workingCopies.writeFrom(source, [{ path, text: 'base', create: true }]));
  const current = a.game.workingCopies.get(id)!;
  const peer = await startup();
  const remote = await peer.game.openAuthoringWorkingView(id);
  await peer.game.workingCopies.flush(peer.game.workingCopies.writeFrom(remote, [{ path, text: 'another author' }]));
  const local = a.game.workingCopies.writeFrom(current, [{ path, text: 'my private text' }]);
  await expect(a.game.workingCopies.flush(local)).rejects.toThrow();

  const original = await a.adoption.read();
  const baseline = a.library.configuration();
  const selection = baseline;
  for (const source of ['saved', 'save'] as const) {
    const result = await a.game.applyWorkspaceConfiguration(selection, false, { source });
    expect(result).toMatchObject({ ok: false, phase: 'save-working-files', saveFailure: {
      failed: [{ recordId: id, code: 'conflict' }],
    } });
  }
  expect(await a.adoption.read()).toEqual(original);
  expect(a.game.workingCopies.get(id)).toBe(local);
  const baseOnly = unselected;
  expect(await a.game.applyWorkspaceConfiguration(baseOnly, false, { source: 'saved' })).toMatchObject({ ok: true });
  expect(a.game.workingCopies.get(id)).toBe(local);
});

it('writes a new Lobby checkpoint on clear instead of deleting authority', async () => {
  const a = await startup();
  const before = (await a.adoption.read())!;
  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  a.game.tick();
  await a.game.persistProgress();
  await a.game.resetSavedProgress();
  const after = (await a.adoption.read())!;
  expect(after.head.adoptionId).toBe(before.head.adoptionId);
  expect(after.progress.saveRevision).toBe(before.progress.saveRevision + 2);
  expect(after.progress.checkpoint.selection.kind).toBe('lobby');
  expect(checkpointFrame(after.progress.checkpoint)).toBe(0);
  expect((await startup()).game.state.activeInit).toBe('');
});

it('keeps an uncommitted author r3 separately while adopting exact r2 and survives a failed adoption', async () => {
  const a = await startup();
  const created = await a.game.createEmptyAuthorEditingPack({ modId: 'switch-copy', versionId: '1' });
  expect(created.ok, created.message).toBe(true);
  const id = created.packRecordId!;
  const rowId = 'switch-copy:item:sample';
  const path = 'defs/contents.json';
  const initialPlan = a.library.configuration();
  expect(await a.game.applyWorkspaceConfiguration({...initialPlan,enabledIds:[...initialPlan.enabledIds,id]},true)).toMatchObject({ok:true});
  const copy = await a.game.openAuthoringWorkingView(id);
  const text = (name: string) => JSON.stringify({ items: [{ id: rowId, name,
    description: '', maxStack: 99, rarity: 'common', type: 'material' }] });
  const r2 = a.game.workingCopies.writeFrom(copy, [{ path, text: text('r2'), create: true }]);
  await a.game.workingCopies.flush(r2);
  const saved = a.game.workingCopies.savedStamp(id)!;
  const initialRunning = a.game.getAppliedWorkingRevision(id);
  // Hold only the optional debounce: all native-like IDB asynchronous callbacks still run freely.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  a.game.workingCopies.writeFrom(a.game.workingCopies.get(id)!, [{ path, text: text('r3') }]);
  const liveR3 = a.game.workingCopies.get(id)!;
  const [before] = await a.game.readPackWorkStates([id]);
  expect(before).toMatchObject({ workingRevision: liveR3.revision, hasUnsavedInput: true, savedRevision: saved.head,
    restart: { kind:'committed', adoptionId: a.game.getAppliedContent()?.adoptionId, included: true, authorRevision:initialRunning } });
  expect(before.runningRevision).toBe(initialRunning);
  const config = a.library.configuration();
  const requested = config;
  const abort = IDBObjectStore.prototype.put;
  const block = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
    const request = abort.apply(this, args);
    if (this.name === adoptionStores.head) request.addEventListener('success', () => this.transaction.abort());
    return request;
  });
  try {
    const failure = await a.game.applySavedConfiguration(requested, [saved]);
    expect(failure, failure.message).toMatchObject({ ok: false, phase: 'record-applied-version' });
  } finally { block.mockRestore(); }
  expect(a.game.registry.items.get(rowId)).toBeUndefined();
  const [afterAbort] = await a.game.readPackWorkStates([id]);
  expect(afterAbort.restart).toEqual(before.restart);
  expect(afterAbort.running).toEqual(before.running);
  expect(afterAbort.runningRevision).toBe(initialRunning);
  const proofAfterAbort = await a.game.listAuthorSwitchRecovery(id);
  expect(proofAfterAbort).toHaveLength(1);
  expect((await a.store.readAuthorPack(id))?.head).toBe(saved.head);
  const reloadedBeforeCommit = await startup();
  expect(reloadedBeforeCommit.game.registry.items.get(rowId)).toBeUndefined();
  expect(await reloadedBeforeCommit.game.listAuthorSwitchRecovery(id)).toEqual(proofAfterAbort);
  const adopted = await a.game.applySavedConfiguration(requested, [saved]);
  expect(adopted, adopted.message).toMatchObject({ ok: true });
  expect(a.game.registry.items.get(rowId)?.name).toBe('r2');
  expect((await a.store.readAuthorPack(id))?.head).toBe(saved.head);
  const finished = await startup();
  expect(finished.game.registry.items.get(rowId)?.name).toBe('r2');
  const [cold] = await finished.game.readPackWorkStates([id]);
  expect(cold).toMatchObject({ runningRevision: saved.head, savedRevision: saved.head,
    restart: { kind:'committed', adoptionId: finished.game.getAppliedContent()?.adoptionId, included: true, authorRevision: saved.head } });
  const [restorable] = await finished.game.listAuthorSwitchRecovery(id);
  const restored = await finished.game.restoreAuthorSwitchRecovery(restorable.stamp);
  const content = workingFileText(restored.copy, restored.copy.baseline.find(file => file.path === path)!);
  expect(JSON.parse(content).items[0].name).toBe('r3');
  expect((await a.store.readAuthorPack(id))?.head).toBe(saved.head);
  expect(finished.game.registry.items.get(rowId)?.name).toBe('r2');
});

it.each(['material', 'reload', 'candidate', 'return-to-A', 'failed-switch', 'same-A', 'closed-dialog', 'accepted-before-switch'] as const)(
  'restores a protected draft only under its original authority (%s)', async phase => {
  const a = await startup('restore-author-authority');
  async function create(versionId: string) {
    const result = await a.game.createEmptyAuthorEditingPack({ modId: 'recovery-scope', versionId });
    expect(result.ok, result.message).toBe(true);
    return result.packRecordId!;
  }
  const A = await create('1'), B = await create('2');
  const base = a.library.configuration().enabledIds;
  const select = (...ids: string[]) => a.game.applyWorkspaceConfiguration(
    { enabledIds: [...base, ...ids], order: a.library.configuration().order }, true);
  expect(await select(A)).toMatchObject({ ok: true });
  const path = 'defs/contents.json';
  const text = JSON.stringify({ items: [{ id: 'recovery-scope:item:sample', name: 'Private draft',
    description: '', maxStack: 99, rarity: 'common', type: 'material' }] });
  const copy = await a.game.openAuthoringWorkingView(A);
  const dirty = a.game.workingCopies.writeFrom(copy, [{ path, text, create: true }]);
  const capsule = await a.game.workingCopies.protectSwitchDraft(A);
  if (capsule.kind !== 'protected') throw new Error('No protected draft');
  // The draft is safely stored; simulate a new clean session without changing
  // the adopted revision. All storage belongs to this isolated test database.
  a.game.workingCopies.forgetAuthorView(A);
  const clean = await a.game.openAuthoringWorkingView(A);
  const saved = a.game.workingCopies.savedStamp(A);
  const original = await a.store.listAuthorSwitchDrafts(A);
  expect(dirty.revision).toBeGreaterThan(clean.revision);
  let enter!: () => void;
  let release!: () => void;
  const entered = new Promise<void>(resolve => { enter = resolve; });
  const paused = new Promise<void>(resolve => { release = resolve; });
  const gate = async <T,>(value: T): Promise<T> => { enter(); await paused; return value; };
  if (phase === 'reload') {
    const real = a.library.previewAuthorFilePack.bind(a.library);
    vi.spyOn(a.library, 'previewAuthorFilePack').mockImplementationOnce(async id => gate(await real(id)));
  } else if (phase === 'candidate') {
    const real = workingSource.workingViewFromAuthor;
    vi.spyOn(workingSource, 'workingViewFromAuthor').mockImplementationOnce(async preview => gate(await real(preview)));
  } else {
    const real = a.library.listAuthorSwitchDrafts.bind(a.library);
    vi.spyOn(a.library, 'listAuthorSwitchDrafts').mockImplementationOnce(async id => gate(await real(id)));
  }
  // Capture rejection immediately, to avoid a rejected Promise becoming an
  // unrelated unhandled rejection while assertions inspect the other source.
  let dialogOpen = true;
  const host = createRuntimeUiHost(a.game).author!;
  const result = host.restoreAuthorSwitchRecovery!(capsule.stamp, () => dialogOpen).then(value => ({value}), error => ({error}));
  await entered;
  let Bcopy: Awaited<ReturnType<typeof a.game.openAuthoringWorkingView>> | undefined;
  try {
    if (phase === 'failed-switch') expect(await select(A, B)).toMatchObject({ ok: false });
    else if (phase === 'closed-dialog') dialogOpen = false;
    else if (phase !== 'same-A' && phase !== 'accepted-before-switch') {
      expect(await select(B)).toMatchObject({ ok: true });
      Bcopy = await a.game.openAuthoringWorkingView(B);
      if (phase === 'return-to-A') expect(await select(A)).toMatchObject({ ok: true });
    }
  } finally { release(); }
  const outcome = await result;
  if (phase === 'failed-switch' || phase === 'same-A' || phase === 'accepted-before-switch') {
    expect(outcome).toHaveProperty('value');
    expect(a.game.workingCopies.get(A)?.revision).toBe(clean.revision + 1);
    expect(a.game.workingCopies.isDirty(A)).toBe(true);
  } else {
    expect(outcome).toHaveProperty('error');
    expect(a.game.workingCopies.get(A)).toBe(clean);
    expect(a.game.workingCopies.isDirty(A)).toBe(false);
    expect(a.game.workingCopies.actionTicket(clean)).toBeUndefined();
  }
  if (Bcopy) expect(a.game.workingCopies.get(B)).toBe(Bcopy);
  expect(a.game.workingCopies.savedStamp(A)).toEqual(saved);
  expect(await a.store.listAuthorSwitchDrafts(A)).toEqual(original);
  if (phase === 'accepted-before-switch') {
    const accepted = a.game.workingCopies.get(A)!;
    const ticket = host.workingCopies.actionTicket(accepted)!;
    expect(ticket).toBeDefined();
    expect(await a.game.applyWorkspaceConfiguration({enabledIds:[...base,B],order:a.library.configuration().order},true,{source:'saved'})).toMatchObject({ok:true});
    const other = await a.game.openAuthoringWorkingView(B);
    expect(await host.workingCopies.saveAction(ticket)).toMatchObject({status:'saved'});
    expect(a.game.workingCopies.get(B)).toBe(other);
    expect(a.game.workingCopies.isDirty(A)).toBe(false);
    expect(a.game.workingCopies.savedStamp(A)?.head).toBeGreaterThan(saved!.head);
  }
});

it.each(['organization', 'conflict-review', 'baseline', 'history-decode'] as const)(
  'denies a late author command after switching formal sources (%s)', async operation => {
  const a = await startup('author-command-authority');
  const create = async (versionId: string) => {
    const result = await a.game.createEmptyAuthorEditingPack({modId:'command-scope',versionId});
    expect(result.ok, result.message).toBe(true);
    return result.packRecordId!;
  };
  const A = await create('1'), B = await create('2');
  const base = a.library.configuration().enabledIds;
  const select = (...ids: string[]) => a.game.applyWorkspaceConfiguration(
    {enabledIds:[...base,...ids],order:a.library.configuration().order},true);
  expect(await select(A)).toMatchObject({ok:true});
  const host = createRuntimeUiHost(a.game).author!;
  const copy = await host.openAuthoringWorkingView(A);
  const snapshot = host.workingCopies.authorSnapshot(A)!;
  const stamp = host.workingCopies.savedStamp(A);
  let enter!: () => void, release!: () => void;
  const entered = new Promise<void>(resolve => {enter=resolve;});
  const paused = new Promise<void>(resolve => {release=resolve;});
  const gate = async <T,>(value:T):Promise<T> => { enter(); await paused; return value; };
  const historyVersion=operation==='history-decode'
    ? (await host.readAuthorEditorFileVersion(A,'datapack.json','baseline')).version : undefined;
  if(operation==='conflict-review'){
    const reload=a.library.previewAuthorFilePack.bind(a.library);
    vi.spyOn(a.library,'previewAuthorFilePack').mockImplementationOnce(async id=>gate(await reload(id)));
  }else if(operation==='baseline'){
    const read=a.library.readAuthorFileAt.bind(a.library);
    vi.spyOn(a.library,'readAuthorFileAt').mockImplementationOnce(async (...args)=>gate(await read(...args)));
  }else if(operation==='history-decode'){
    const read=a.library.readAuthorFileAt.bind(a.library);
    vi.spyOn(a.library,'readAuthorFileAt').mockImplementationOnce(async (...args)=>{
      const file=await read(...args);
      const bytes=new Blob([await file.bytes.arrayBuffer()]);
      const decode=bytes.arrayBuffer.bind(bytes);
      vi.spyOn(bytes,'arrayBuffer').mockImplementationOnce(async()=>gate(await decode()));
      return {...file,bytes};
    });
  }
  const command = operation==='organization'
    ? host.workingCopies.commitAuthorOrganization(A,snapshot,async preview=>gate(await planAuthorOrganization(preview,{kind:'group',edit:{kind:'create',id:'late',name:'late',stage:'draft'}})))
    : operation==='conflict-review' ? host.workingCopies.reconcileAuthorView(A)
      : historyVersion ? host.makeAuthorEditorFileVersionCurrent(historyVersion,copy,()=>true)
        : host.restoreAuthorEditorFile(A,'datapack.json','baseline');
  const result = command.then(value=>({value}),error=>({error}));
  await entered;
  try { expect(await select(B)).toMatchObject({ok:true}); }
  finally { release(); }
  expect(await result).toHaveProperty('error');
  expect(host.workingCopies.get(A)).toBe(copy);
  expect(host.workingCopies.savedStamp(A)).toEqual(stamp);
  expect(host.workingCopies.isDirty(A)).toBe(false);
  expect(host.workingCopies.authorSnapshot(A)).toBe(snapshot);
  await expect(host.workingCopies.reconcileAuthorView(A)).rejects.toThrow(/未正式采用/);
  // After returning, real operations and new author sessions remain usable.
  expect(await select(A)).toMatchObject({ok:true});
  const current=host.workingCopies.authorSnapshot(A)!;
  await expect(host.workingCopies.commitAuthorOrganization(A,current,preview=>planAuthorOrganization(preview,
    {kind:'group',edit:{kind:'create',id:'valid',name:'valid',stage:'draft'}}))).resolves.toMatchObject({recordId:A});
});

it('cold restore consumes a formal running window once without replaying online frames', async () => {
  let now = 500_000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const a = await startup();
  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  a.game.start();
  await a.game.persistProgress();
  const anchor = (await a.adoption.read())!;
  expect(anchor.progress.checkpoint.clock).toEqual({ mode: 'running', savedAt: now, offlineEligible: true });
  const initialFrame = a.game.state.totalFrames;
  a.game.dispose();
  now += 7_000;
  const cold = await startup();
  expect(cold.game.state.totalFrames).toBe(initialFrame);
  expect(cold.game.state.offline).toMatchObject({ since: now, through: now, eligibleMs: 0, open: false,
    lastReceipt: { elapsedMs: 7000, ticks: 7 } });
  const consumed = (await cold.adoption.read())!;
  expect(consumed.progress.saveRevision).toBe(anchor.progress.saveRevision + 1);
  const again = await startup();
  expect(again.game.state.offline).toMatchObject({ since: now, through: now, eligibleMs: 0, open: false,
    lastReceipt: cold.game.state.offline?.lastReceipt });
  expect(await again.adoption.read()).toEqual(consumed);
  now += 1000;
  const later = await startup();
  expect(later.game.state.offline).toMatchObject({ since: now, through: now, eligibleMs: 0, open: false,
    lastReceipt: { elapsedMs: 1000, ticks: 1 } });
  expect(later.game.state.totalFrames).toBe(initialFrame);
  expect((await later.adoption.read())?.progress.saveRevision).toBe(consumed.progress.saveRevision + 1);
});

it('confirms an exact unchanged adoption without binding, writing a receipt, or rotating the live scope', async () => {
  const a = await startup();
  const previous = (await a.adoption.read())!;
  const configured = a.library.configuration();
  const oldRegistry = a.game.registry;
  const old = a.game.getAppliedContent()!;
  const query = a.game.openAppliedContentQuery()!;
  const binds = vi.spyOn(a.game as unknown as { stageGame: () => unknown }, 'stageGame');
  const writes = vi.spyOn(IDBObjectStore.prototype, 'put');
  try {
    const unchanged = await a.game.applySavedConfiguration(configured, [], false);
    expect(unchanged, unchanged.message).toMatchObject({ ok: true, unchanged: true });
    expect(a.game.registry).toBe(oldRegistry);
    expect(a.game.getAppliedContent()).toEqual(old);
    expect(a.game.openAppliedContentQuery()).toBe(query);
    expect(await a.adoption.read()).toEqual(previous);
    expect(binds).not.toHaveBeenCalled();
    expect(writes).not.toHaveBeenCalled();
  } finally { binds.mockRestore(); writes.mockRestore(); }
  expect(await a.game.applySavedConfiguration(configured, [], true)).toMatchObject({ ok: true });
  expect(a.game.getAppliedContent()?.adoptionId).not.toBe(old.adoptionId);
  expect(a.game.getAppliedContent()?.generation).not.toBe(old.generation);
  expect(a.game.getAppliedContent()?.contentRevision).toBe(old.contentRevision);
  expect(a.game.openAppliedContentQuery()).not.toBe(query);
});

it('does not take the same-selection no-op when the exact live checkpoint changed', async () => {
  const a = await startup();
  const configured = a.library.configuration();
  const previous = (await a.adoption.read())!;
  const scope = a.game.getAppliedContent()!;
  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  a.game.tick();
  const changed = await a.game.applySavedConfiguration(configured, []);
  expect(changed.ok, changed.message).toBe(true);
  expect(changed.unchanged).toBeUndefined();
  const after = (await a.adoption.read())!;
  expect(after.head.adoptionId).not.toBe(previous.head.adoptionId);
  expect(checkpointFrame(after.progress.checkpoint)).toBe(1);
  expect(a.game.getAppliedContent()?.contentRevision).toBe(scope.contentRevision);
});

it('cannot confirm an unchanged selection against the old progress token after a peer save', async () => {
  const a = await startup();
  const b = await startup();
  const direct = await startup();
  await a.game.persistProgress();
  const current = (await a.adoption.read())!;
  const old = b.game.registry;
  const result = await b.game.applySavedConfiguration(b.library.configuration(), []);
  expect(result).toMatchObject({ ok: false, phase: 'record-applied-version' });
  expect(b.game.isPackInteractionBlocked()).toBe(true);
  expect(b.game.registry).toBe(old);
  await expect(direct.game.persistProgress()).rejects.toMatchObject({ code: 'stale' });
  expect(direct.game.isPackInteractionBlocked()).toBe(true);
  expect(await a.adoption.read()).toEqual(current);
});

it('updates provenance and invalidates queries when a saved author definition moves with identical value', async () => {
  const a = await startup();
  const created = await a.game.createEmptyAuthorEditingPack({ modId: 'same-value', versionId: '1' });
  expect(created.ok, created.message).toBe(true);
  const id = created.packRecordId!;
  const item = 'same-value:item:sample';
  const oldPath = 'defs/contents.json';
  const nextPath = 'defs/renamed.json';
  const definition = JSON.stringify({ items: [{ id: item, name: '原值',
    description: '', maxStack: 99, rarity: 'common', type: 'material' }] });
  const initialPlan = a.library.configuration();
  expect(await a.game.applyWorkspaceConfiguration({...initialPlan,enabledIds:[...initialPlan.enabledIds,id]},true)).toMatchObject({ok:true});
  const empty = await a.game.openAuthoringWorkingView(id);
  const r2 = a.game.workingCopies.writeFrom(empty, [{ path: oldPath, text: definition, create: true }]);
  await a.game.workingCopies.flush(r2);
  const stamp = a.game.workingCopies.savedStamp(id)!;
  const configured = a.library.configuration();
  const draft = configured;
  const first = await a.game.applySavedConfiguration(draft, [stamp]);
  expect(first.ok, first.message).toBe(true);
  const original = a.game.getAppliedContent()!;
  const originalQuery = a.game.openAppliedContentQuery()!;
  const current = a.game.workingCopies.get(id)!;
  const r3 = a.game.workingCopies.writeFrom(current, [
    { path: oldPath, text: null }, { path: nextPath, text: definition, create: true },
  ]);
  await a.game.workingCopies.flush(r3);
  const moved = a.game.workingCopies.savedStamp(id)!;
  const result = await a.game.applySavedConfiguration(a.library.configuration(), [moved]);
  expect(result.ok, result.message).toBe(true);
  expect(result.unchanged).toBeUndefined();
  const adopted = await a.adoption.read();
  const source = adopted?.head.sources.find(row => row.recordId === id);
  expect(source).toMatchObject({ kind: 'saved', head: moved.head });
  if (source?.kind !== 'saved') throw new Error('not an author source');
  expect(source.files.some(file => file.path === nextPath)).toBe(true);
  expect(source.files.some(file => file.path === oldPath)).toBe(false);
  const next = a.game.getAppliedContent()!;
  expect(next.contentRevision).toBe(original.contentRevision);
  expect(next.generation).not.toBe(original.generation);
  expect(next.adoptionId).not.toBe(original.adoptionId);
  expect(next.reportId).not.toBe(original.reportId);
  expect(a.game.openAppliedContentQuery()).not.toBe(originalQuery);
  expect(a.game.registry.items.get(item)?.name).toBe('原值');
});

it('reports a committed adoption when the new driver cannot activate, without reviving the old game', async () => {
  const a = await startup();
  const previous = (await a.adoption.read())!;
  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  a.game.start();
  const oldRegistry = a.game.registry;
  const once = vi.spyOn(GameInstance.prototype, 'resumeAfterAuthoring').mockImplementationOnce(() => { throw new Error('driver fault'); });
  try {
    const plan = a.library.configuration();
    const changed = { ...plan, enabledIds: plan.enabledIds.filter(id => !id.startsWith('gameplay-b@')) };
    const result = await a.game.applySavedConfiguration(changed, []);
    expect(result).toMatchObject({ ok: false, committed: true, recoverable: false, phase: 'record-applied-version' });
    expect(result.message).toContain('已写入');
    expect(a.game.registry).not.toBe(oldRegistry);
    expect(a.game.running).toBe(false);
    expect(a.game.isPackInteractionBlocked()).toBe(true);
    expect(() => a.game.tick()).toThrow();
    expect(a.game.devLog.getEntries().some(row => row.level === 'error' && row.message.includes('driver fault'))).toBe(true);
    const durable = (await a.adoption.read())!;
    expect(durable.head.adoptionId).not.toBe(previous.head.adoptionId);
    const reopened = await startup();
    expect(reopened.game.getAppliedContent()?.adoptionId).toBe(durable.head.adoptionId);
    expect(reopened.game.getRunningPackId('gameplay-b')).toBeUndefined();
  } finally { once.mockRestore(); }
});

it('keeps legacy readout, load, reset and synchronous reload off the attached formal facade', async () => {
  const a = await startup();
  const temporary = createAppRuntimeWithLibrary();
  product.push(temporary);
  temporary.game.applyEnabledPacks();
  expect(temporary.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  temporary.game.tick();
  const oldFormat = temporary.game.save();
  expect(oldFormat.version).not.toBe('5.0.0');
  temporary.game.load(oldFormat);
  expect(temporary.game.state.totalFrames).toBe(1);

  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  a.game.tick();
  await a.game.persistProgress();
  const before = await a.adoption.read();
  const state = a.game.state;
  const registry = a.game.registry;
  const configuration = a.library.configuration();
  const scope = a.game.getAppliedContent();
  const commands = createGameCommands(a.game);
  for (const forbidden of [
    () => a.game.save(),
    () => a.game.load(oldFormat),
    () => a.game.reset(),
    () => commands.save(),
    () => commands.load(oldFormat),
    () => commands.reset(),
    () => a.game.init([]),
    () => a.game.reload([]),
    () => a.game.reloadPreservingState([]),
    () => a.game.applyEnabledPacks(),
    () => a.game.restoreAppliedWorkspace(),
  ]) expect(forbidden).toThrow('正式会话');
  expect(a.game.state).toBe(state);
  expect(a.game.registry).toBe(registry);
  expect(a.game.state.totalFrames).toBe(1);
  expect(a.game.getAppliedContent()).toEqual(scope);
  expect(a.library.configuration()).toEqual(configuration);
  expect(await a.adoption.read()).toEqual(before);
  // Current commands still work, and use the typed official storage path.
  a.game.tick();
  await a.game.persistProgress();
  expect(checkpointFrame((await a.adoption.read())!.progress.checkpoint)).toBe(2);
});

it.each([false, true])('blocks an unproven adoption until a cold authoritative reopen (committed = %s)', async written => {
  const a = await startup();
  const before = (await a.adoption.read())!;
  const registry = a.game.registry;
  const adopt = AdoptionStore.prototype.adopt;
  const write = vi.spyOn(AdoptionStore.prototype, 'adopt').mockImplementationOnce(async function (this: AdoptionStore<unknown>, request) {
    if (written) {
      await adopt.call(this, request); // Native-style completion, but the owner never receives its result.
    } else {
      const put = IDBObjectStore.prototype.put;
      const abort = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
        const operation = put.apply(this, args);
        if (this.name === adoptionStores.head) operation.addEventListener('success', () => this.transaction.abort());
        return operation;
      });
      try { await adopt.call(this, request); }
      finally { abort.mockRestore(); }
    }
    throw new Error('adoption result was lost');
  });
  const readback = vi.spyOn(AdoptionStore.prototype, 'settle').mockRejectedValueOnce(new Error('authoritative read unavailable'));
  const plan = a.library.configuration();
  const next = { ...plan, enabledIds: plan.enabledIds.filter(id => !id.startsWith('gameplay-b@')) };
  const result = await a.game.applySavedConfiguration(next, [], true);
  expect(result).toMatchObject({ ok: false, phase: 'record-applied-version', recoverable: false, pendingOperationId: expect.any(String) });
  expect(result.committed).toBeUndefined();
  expect(a.game.registry).toBe(registry);
  expect(a.game.running).toBe(false);
  expect(a.game.isPackInteractionBlocked()).toBe(true);
  expect(() => a.game.tick()).toThrow();
  await expect(a.game.persistProgress()).rejects.toThrow();
  expect(await a.game.applySavedConfiguration(next, [], true)).toMatchObject({ ok: false });
  expect(write).toHaveBeenCalledTimes(1);
  expect(readback).toHaveBeenCalledTimes(1);
  const [operationId] = readback.mock.calls[0];
  expect(result.pendingOperationId).toBe(operationId);
  const current = (await a.adoption.read())!;
  expect(current.progress.saveRevision).toBe(before.progress.saveRevision + Number(written));
  expect(Boolean(await a.adoption.receipt(operationId))).toBe(written);
  expect(current.head.adoptionId === before.head.adoptionId).toBe(!written);
  const cold = await startup();
  expect(cold.game.getAppliedContent()?.adoptionId).toBe(current.head.adoptionId);
  expect(Boolean(cold.game.getRunningPackId('gameplay-b'))).toBe(!written);
  expect(await a.adoption.read()).toEqual(current);
  expect(write).toHaveBeenCalledTimes(1);
});

it('A0 / R2: authorized checkpoint, direct and captured mutation references cannot write after fencing', async () => {
  const a = await startup('0559-adopt-continue-r2');
  const credit = 'base:resource:credit';
  const balance = (state: typeof a.game.state) => state.resources[credit] ?? 0;
  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  a.game.tick();
  const oldState = a.game.state;
  const oldPort = a.game.mutations;
  const captured = oldPort.changeResource.bind(oldPort);
  // Base starts with credit on frame one; establish the review's zero-balance fixture.
  expect(captured(credit, -balance(oldState))).toBe(0);
  // Before the checkpoint barrier the very same instance port is legitimate.
  expect(captured(credit, 3)).toBe(3);
  expect(captured(credit, -3)).toBe(0);
  let before: typeof oldState | undefined;
  const observed = vi.fn();
  const off = a.game.eventBus.observe('resourceChanged', observed);
  let indicate!: (checkpoint: SaveCheckpoint) => void;
  const entered = new Promise<SaveCheckpoint>(resolve => { indicate = resolve; });
  let resume!: () => void;
  const held = new Promise<void>(resolve => { resume = resolve; });
  const original = AdoptionStore.prototype.adopt;
  const stop = vi.spyOn(AdoptionStore.prototype, 'adopt').mockImplementationOnce(async function (this: AdoptionStore<unknown>, request) {
    indicate(request.checkpoint);
    await held;
    return original.call(this, request);
  });
  const config = a.library.configuration();
  const changed = { ...config, enabledIds: config.enabledIds.filter(id => !id.startsWith('gameplay-b@')) };
  const switched = a.game.applyWorkspaceConfiguration(changed, false, { source: 'saved' });
  const rejected = (command: () => unknown) => { try { command(); return false; } catch { return true; } };
  let actual;
  try {
    const at = await Promise.race([entered, switched.then(result => { throw new Error('没有到达采用停点: ' + result.message); })]);
    expect(a.game.isPackInteractionBlocked()).toBe(true);
    // Material preparation is still writable. Compare at the actual fence, not before
    // already-authorized work (such as the configured Init Story) can finish.
    before = structuredClone(oldState);
    expect(checkpointFrame(at)).toBe(before.totalFrames);
    const formal = rejected(() => a.game.tick());
    const fetched = rejected(() => a.game.mutations.changeResource(credit, 7));
    const midway = balance(oldState);
    const cached = rejected(() => captured(credit, 2));
    const end = balance(oldState);
    actual = { formal, fetched, midway, cached, end };
  } finally { resume(); await switched; off(); stop.mockRestore(); }
  expect(await switched).toMatchObject({ ok: true });
  expect(a.game.state).not.toBe(oldState);
  const cold = await startup('0559-adopt-continue-r2');
  expect({ ...actual, current: balance(a.game.state), cold: balance(cold.game.state), notice: observed.mock.calls.length })
    .toEqual({ formal: true, fetched: true, midway: 0, cached: true, end: 0, current: 0, cold: 0, notice: 0 });
  expect(before).toBeDefined();
  expect(oldState).toEqual(before);
});

it('fencing aborts old async work but the same authorized game accepts new work; a peer is unaffected', async () => {
  const old = await startup('0559-fence-abort');
  const peer = await startup('0559-fence-peer');
  expect(old.game.instanceId).toBe(peer.game.instanceId);
  expect(old.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  expect(peer.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  const credit = 'base:resource:credit';
  const balance = (state: typeof old.game.state) => state.resources[credit] ?? 0;
  const oldState = old.game.state;
  const ownMutation = old.game.mutations.changeResource.bind(old.game.mutations);
  const ownResume = old.game.inits.enterInit.bind(old.game.inits);
  let reached!: () => void;
  const yielded = new Promise<void>(resolve => { reached = resolve; });
  let unblock!: () => void;
  const held = new Promise<void>(resolve => { unblock = resolve; });
  const running = old.game.advance(3, { yieldEvery: 1, yieldControl: () => { reached(); return held; } });
  await yielded;
  const oldAtFrame = oldState.totalFrames;
  const creditAtBarrier = balance(oldState);
  let during: unknown;
  const blockers = vi.spyOn(AdoptionStore.prototype, 'adopt').mockImplementationOnce(async () => {
    const hasRejected = (action: () => unknown) => { try { action(); return false; } catch { return true; } };
    during = { mut: hasRejected(() => ownMutation(credit, 7)), init: hasRejected(() => ownResume(DEFAULT_INIT_ID)),
      credit: balance(oldState), peerTick: peer.game.tick().status };
    throw new Error('confirmed no write'); // no request dispatched; settlement reads the original authoritative head
  });
  try {
    const before = await old.adoption.read();
    const config = old.library.configuration();
    const changed = { ...config, enabledIds: config.enabledIds.filter(id => !id.startsWith('gameplay-b@')) };
    expect(await old.game.applyWorkspaceConfiguration(changed, false, { source: 'saved' }))
      .toMatchObject({ ok: false, phase: 'record-applied-version', message: 'confirmed no write' });
    expect(during).toEqual({ mut: true, init: true, credit: creditAtBarrier, peerTick: 'committed' });
    expect(await old.adoption.read()).toEqual(before);
    expect(old.game.state).toBe(oldState);
    expect(old.game.isPackInteractionBlocked()).toBe(false);
    unblock();
    expect(await running).toMatchObject({ stop: 'interrupted', completed: 1 });
    expect(oldState.totalFrames).toBe(oldAtFrame);
    expect(old.game.tick()).toMatchObject({ status: 'committed' });
    expect(oldState.totalFrames).toBe(oldAtFrame + 1);
    expect(peer.game.state.totalFrames).toBe(1);
    await old.game.persistProgress();
    expect((await startup('0559-fence-abort')).game.state.totalFrames).toBe(oldAtFrame + 1);
  } finally { blockers.mockRestore(); unblock(); await running; }
});

it('settles a lost clear-progress acknowledgement from the exact durable lobby slot instead of reviving the old world', async () => {
  const a = await startup('0559-clear-lost-complete');
  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  a.game.tick();
  await a.game.persistProgress();
  const old = a.game.state;
  const port = a.game.mutations;
  const save = AdoptionStore.prototype.saveProgress;
  const stop = vi.spyOn(AdoptionStore.prototype, 'saveProgress').mockImplementationOnce(async function (this: AdoptionStore<unknown>, ...args) {
    await save.apply(this, args);
    throw new Error('clear committed, response lost');
  });
  try { await a.game.resetSavedProgress(); } finally { stop.mockRestore(); }
  expect(a.game.state).not.toBe(old);
  expect(a.game.state.activeInit).toBe('');
  expect(() => port.changeResource('base:resource:credit', 1)).toThrow();
  expect((await startup('0559-clear-lost-complete')).game.state.activeInit).toBe('');
});

it.each([false, true])('does not reopen a clear-progress attempt whose durable outcome cannot be read (written=%s)', async written => {
  const a = await startup('0559-clear-indeterminate');
  expect(a.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  await a.game.persistProgress();
  const old = a.game.state;
  const port = a.game.mutations;
  const save = AdoptionStore.prototype.saveProgress;
  const broken = vi.spyOn(AdoptionStore.prototype, 'saveProgress').mockImplementationOnce(async function (this: AdoptionStore<unknown>, ...args) {
    if (written) await save.apply(this, args);
    throw new Error('lost clear-progress acknowledgement');
  });
  const unproved = vi.spyOn(AdoptionStore.prototype, 'read').mockRejectedValueOnce(new Error('read-back unavailable'));
  try { await expect(a.game.resetSavedProgress()).rejects.toThrow('无法确认'); }
  finally { unproved.mockRestore(); broken.mockRestore(); }
  expect(a.game.state).toBe(old);
  expect(a.game.isPackInteractionBlocked()).toBe(true);
  expect(() => port.changeResource('base:resource:credit', 1)).toThrow();
  const cold = await startup('0559-clear-indeterminate');
  expect(cold.game.state.activeInit).toBe(written ? '' : DEFAULT_INIT_ID);
});

it('organizes chosen declarations before schema and links, stamps the actual current rows, and cold boots the exact adopted mix', async () => {
  const a = await startup('0640-mixed');
  const fork = await a.game.createAuthorEditingPack(a.game.getRunningPackId('base')!, 'mixed-0640');
  expect(fork.ok, fork.message).toBe(true);
  const id = fork.packRecordId!;
  const selected = { ...a.library.configuration(), enabledIds: a.library.configuration().enabledIds
    .map(record => record === a.game.getRunningPackId('base') ? id : record) };
  const originalSaved = (await a.game.readPackWorkStates([id]))[0].savedStamp!;
  const mounted = await a.game.applySavedConfiguration(selected, [originalSaved], true);
  expect(mounted, mounted.message).toMatchObject({ ok: true });
  const copy = await a.game.openAuthoringWorkingView(id);
  let exit = a.game.acquireWorkspaceAuthoring();
  try {
    const session = a.game.getAuthorContentSession()!;
    const entry={mod:'base', type:'activeStories', id:'base:activestory:shiroko_drink'} as const;
    const story={mod:'base', type:'stories', id:'base:story:shiroko_drink'} as const;
    const one = await session.read(entry);
    const two = await session.read(story);
    if (one.kind !== 'ready' || two.kind !== 'ready') throw new Error(JSON.stringify([one,two]));
    const current = a.game.workingCopies.get(id)!;
    const documents = new Map([one.source.path, two.source.path].map(path => [path,
      JSON.parse(workingFileText(current, current.baseline.find(file => file.path === path)!)) as Record<string, any>]));
    const firstStory = documents.get(two.source.path)!;
    const firstEntry = documents.get(one.source.path)!;
    const character = { mod:'base', type:'characters', id:'shiroko' } as const;
    const c2 = await session.choose(character, 'lastRunnable');
    if (c2.kind !== 'ready') throw new Error(JSON.stringify(c2));
    const characterFile = documents.get(c2.source.path) ?? JSON.parse(workingFileText(current, current.baseline.find(file=>file.path===c2.source.path)!));
    documents.set(c2.source.path, characterFile);
    characterFile.characters.find((row: {id:string})=>row.id===character.id).name = 'C3-to-ignore';
    const item = a.game.registry.items.keys().next().value!;
    const itemKey={mod:'base',type:'items',id:item} as const;
    const d2 = await session.read(itemKey);
    if (d2.kind !== 'ready') throw new Error(JSON.stringify(d2));
    const itemFile = documents.get(d2.source.path) ?? JSON.parse(workingFileText(current, current.baseline.find(file=>file.path===d2.source.path)!));
    documents.set(d2.source.path, itemFile);
    itemFile.items.find((row:{id:string})=>row.id===item).name = 'D3-current';
    firstStory.stories.find((row:{id:string})=>row.id===story.id).name = 'B3-fat-frozen';
    const a3 = firstEntry.activeStories.find((row:{id:string})=>row.id===entry.id);
    a3.openingTitle='A3-not-preparable';
    a3.activation={kind:'random',weight:1}; // local Entry schema will reject it before any link can rescue it
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); // no unrelated idle autosave while inspecting trial
    const draft = a.game.workingCopies.writeFrom(current, [...documents].map(([path, data]) => ({path,text:JSON.stringify(data)})), [{
      path:two.source.path,table:'stories',id:story.id,field:'name',baseRevision:current.revision,original:'"B3-fat-frozen"',raw:'unaccepted input',
    }]);
    const oldPlayer = (await a.adoption.read())!.head.adoptionId;
    const oldAuthorHead = (await a.store.readAuthorPack(id))!.head;
    const priorEntry = await a.store.readAuthorLastRunnable(id, entry);
    const priorCharacter = await a.store.readAuthorLastRunnable(id, character);
    const priorThing = await a.store.readAuthorLastRunnable(id, itemKey);

    const invalid = await a.game.createWorkingStoryAuthoringPreview(draft, entry.id);
    expect(invalid.ok).toBe(false);
    expect(await a.store.readAuthorLastRunnable(id,itemKey)).toEqual(priorThing);
    const choice = await session.choose(entry, 'baseline');
    expect(choice).toMatchObject({kind:'ready',mode:'baseline'});
    const expired = await a.game.createWorkingStoryAuthoringPreview(draft, entry.id,
      {path:one.source.path,kind:'entry',id:entry.id,current:()=>false});
    expect(expired.ok).toBe(false);
    expect(await a.store.readAuthorLastRunnable(id,itemKey)).toEqual(priorThing);
    const actual = { story:'', character:undefined as unknown, item:'' };
    const bind = GameInstance.prototype.bindContent;
    const observer = vi.spyOn(GameInstance.prototype, 'bindContent').mockImplementation(function(this:GameInstance, ...args) {
      bind.apply(this, args);
      actual.story=this.registry.stories.get(story.id)?.name ?? '';
      actual.character=this.registry.characters.get(character.id);
      actual.item=this.registry.items.get(item)?.name ?? '';
    });
    const publish = a.library.recordAuthorLastRunnable.bind(a.library);
    let reached!: () => void, resume!: () => void;
    const frozen = new Promise<void>(resolve => { reached = resolve; });
    const barrier = new Promise<void>(resolve => { resume = resolve; });
    const publication = vi.spyOn(a.library, 'recordAuthorLastRunnable').mockImplementationOnce(async (rows, current) => {
      reached();
      await barrier;
      return publish(rows, current);
    });
    const preparing = a.game.createWorkingStoryAuthoringPreview(draft, entry.id);
    try {
      // Do not wait indefinitely if the actual engine rejects before reaching the prepared event.
      expect(await Promise.race([frozen.then(() => true), preparing.then(() => false)])).toBe(true);
      const future = structuredClone(firstStory);
      future.stories.find((row:{id:string})=>row.id===story.id).name = 'B4-entered-after-freeze';
      const b4 = a.game.workingCopies.writeFrom(draft,[{path:two.source.path,text:JSON.stringify(future)}]);
      expect(workingFileText(b4,b4.baseline.find(file=>file.path===two.source.path)!)).toContain('B4-entered-after-freeze');
    } finally {
      resume();
    }
    const preview = await preparing;
    publication.mockRestore();
    observer.mockRestore();
    expect(preview, preview.ok ? '' : preview.message).toMatchObject({ok:true,
      preparationNotice:expect.stringContaining('尚未提交的输入留在编辑器')});
    if (!preview.ok) return;
    const decisions = preview.preview.getDecisions();
    expect(decisions).toMatchObject({entryTitle:(one.value as {openingTitle:string}).openingTitle,
      pending:{kind:'entry',items:[{requirement:{met:false}}]}});
    expect(preview.preview.decide(decisions.pending!.id,{[entry.id]:'fail'})).toMatchObject({ok:true});
    expect(preview.preview.getView()).toBeNull();
    preview.preview.close();
    expect(actual.story).toBe('B3-fat-frozen');
    expect(actual.item).toBe('D3-current');
    expect(actual.character).not.toMatchObject({name:'C3-to-ignore'});
    expect(await a.store.readAuthorLastRunnable(id, entry)).toEqual(priorEntry);
    expect(await a.store.readAuthorLastRunnable(id, character)).toEqual(priorCharacter);
    expect(await a.store.readAuthorLastRunnable(id, story)).toMatchObject({value:{name:'B3-fat-frozen'}});
    expect(await a.store.readAuthorLastRunnable(id, itemKey)).toMatchObject({value:{name:'D3-current'}});
    expect((await a.store.readAuthorPack(id))?.head).toBe(oldAuthorHead);
    expect((await a.adoption.read())!.head.adoptionId).toBe(oldPlayer);
    expect(a.game.registry.items.get(item)?.name).not.toBe('D3-current');

    const restoredDraft = a.game.workingCopies.get(id)!;
    const recordedB3 = await a.store.readAuthorLastRunnable(id, story);
    // Once the candidate is organized, publication/notification failure still owns a real
    // detached reader; it must close even if the caller's error handler itself throws.
    const failedPublication = vi.spyOn(a.library, 'recordAuthorLastRunnable').mockRejectedValueOnce(Error('fixture receipt failure'));
    const released = vi.spyOn(GameInstance.prototype, 'dispose');
    try {
      const failedPreview = await a.game.createWorkingStoryAuthoringPreview(restoredDraft, entry.id, {
        path:one.source.path,kind:'entry',id:entry.id,current:()=>true,
        onRecordError:()=>{throw Error('fixture receipt notification failure');},
      });
      expect(failedPreview).toEqual({ok:false,message:'fixture receipt notification failure'});
      expect(released).toHaveBeenCalledTimes(1);
      expect(await a.store.readAuthorLastRunnable(id, story)).toEqual(recordedB3);
      expect(a.game.workingCopies.get(id)).toBe(restoredDraft);
      expect((await a.adoption.read())!.head.adoptionId).toBe(oldPlayer);
    } finally { released.mockRestore(); failedPublication.mockRestore(); }
    let organized!: () => void, releaseReceipt!: () => void;
    const atPublication = new Promise<void>(resolve => { organized = resolve; });
    const allowReceipt = new Promise<void>(resolve => { releaseReceipt = resolve; });
    const late = vi.spyOn(a.library, 'recordAuthorLastRunnable').mockImplementationOnce(async (rows, current) => {
      organized();
      await allowReceipt;
      return publish(rows, current);
    });
    const obsolete = a.game.createWorkingStoryAuthoringPreview(restoredDraft, entry.id);
    try {
      expect(await Promise.race([atPublication.then(()=>true),obsolete.then(()=>false)])).toBe(true);
      exit(); // The real author session closes after organization but before publication.
      expect(a.game.getAuthorContentSession()).toBeUndefined();
    } finally {
      releaseReceipt();
    }
    try {
      expect(await obsolete).toMatchObject({ok:false,message:expect.stringContaining('试播已经失效')});
      expect(await a.store.readAuthorLastRunnable(id, story)).toEqual(recordedB3);
      expect((await a.adoption.read())!.head.adoptionId).toBe(oldPlayer);
    } finally { late.mockRestore(); }
    exit = a.game.acquireWorkspaceAuthoring();
    const reopened = a.game.getAuthorContentSession()!;
    // New author session, no Entry/character tabs. Both remembered choices already
    // participate in the first candidate; current working input remains separate.
    await expect(reopened.read(entry)).resolves.toMatchObject({kind:'ready',mode:'baseline',value:one.value});
    await expect(reopened.read(character)).resolves.toMatchObject({kind:'ready',mode:'lastRunnable',value:c2.value});
    expect(reopened.choices().map(({key, mode}) => [key.id, mode])).toEqual(expect.arrayContaining([
      [entry.id,'baseline'],[character.id,'lastRunnable'],
    ]));
    expect(workingFileText(restoredDraft, restoredDraft.baseline.find(file=>file.path===two.source.path)!)).toContain('B4-entered-after-freeze');
    expect(restoredDraft.fieldInputs).toMatchObject([{id:story.id,raw:'unaccepted input'}]);
    a.game.workingCopies.writeFrom(restoredDraft,[{path:two.source.path,text:JSON.stringify(firstStory)}], []);
    const preflight = await a.game.preflightSavedConfiguration(selected, [originalSaved]);
    expect(preflight, preflight.message).toMatchObject({ok:true});
    expect(preflight.message).toContain(entry.id);
    expect(preflight.message).toContain(character.id);
    expect(await a.store.readAuthorLastRunnable(id, story)).toMatchObject({value:{name:'B3-fat-frozen'}});
    expect((await a.adoption.read())!.head.adoptionId).toBe(oldPlayer);
    const adopted = await a.game.applyWorkspaceConfiguration(selected);
    expect(adopted, adopted.message).toMatchObject({ok:true});
    const cold = await startup('0640-mixed');
    expect(cold.game.registry.stories.get(story.id)?.name).toBe('B3-fat-frozen');
    expect(cold.game.registry.items.get(item)?.name).toBe('D3-current');
    expect(cold.game.registry.characters.get(character.id)).not.toMatchObject({name:'C3-to-ignore'});
    expect(cold.game.registry.activeStories.get(entry.id)?.openingTitle).toBe((one.value as {openingTitle:string}).openingTitle);
    expect(cold.game.getAuthorContentSession()).toBeUndefined();
    const saved = await cold.game.openAuthoringWorkingView(id);
    const coldExit = cold.game.acquireWorkspaceAuthoring();
    const coldAuthor = cold.game.getAuthorContentSession()!;
    await expect(coldAuthor.read(entry)).resolves.toMatchObject({kind:'ready',mode:'baseline'});
    await expect(coldAuthor.clear(entry)).resolves.toBeUndefined();
    coldExit();
    const again = await startup('0640-mixed');
    expect(again.game.registry.activeStories.get(entry.id)?.openingTitle).toBe((one.value as {openingTitle:string}).openingTitle);
    const finalExit = again.game.acquireWorkspaceAuthoring();
    try {
      const remembered = again.game.getAuthorContentSession()!;
      await expect(remembered.read(entry)).resolves.toMatchObject({kind:'ready',mode:'current'});
      await expect(remembered.read(character)).resolves.toMatchObject({kind:'ready',mode:'lastRunnable'});
    } finally { finalExit(); }
    const disk = JSON.parse(workingFileText(saved, saved.baseline.find(file=>file.path===one.source.path)!));
    expect(disk.activeStories.find((row:{id:string})=>row.id===entry.id).openingTitle).toBe('A3-not-preparable');
  } finally { exit(); }
}, 60_000);


it('inspects exactly one formal save without restoring or writing, and rejects stale confirmed revisions',async()=>{
  const temporary=createAppRuntimeWithLibrary();product.push(temporary);
  expect(await temporary.game.inspectSavedProgress()).toEqual({status:'temporary',canSave:false,canRestore:false});
  const absent=createAppRuntimeWithLibrary();product.push(absent);
  const emptyStore=IndexedDbPackSnapshotStore.openGameLibrary('0865-missing',factory as unknown as globalThis.IDBFactory);
  absent.game.attachAdoptionStorage(emptyStore);
  expect(await absent.game.inspectSavedProgress()).toMatchObject({status:'missing',canSave:false,canRestore:false});
  const live=await startup('0865-real');
  const changes=vi.fn(),stop=live.game.onSavedProgressChange(changes);
  const lobby=await live.game.inspectSavedProgress();
  expect(lobby.status).toBe('saved');expect(lobby.summary?.initId).toBeUndefined();
  expect(lobby.summary?.packages.length).toBeGreaterThan(0);
  expect(live.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  await live.game.persistProgress();
  const first=(await live.game.inspectSavedProgress()).summary!;
  const checkpointBefore=await live.adoption.read();
  live.game.tick();
  const stillSaved=await live.game.inspectSavedProgress();
  expect(stillSaved.summary?.identity).toEqual(first.identity);
  expect(stillSaved.summary?.frames).toBe(first.frames);
  expect(live.game.state.totalFrames).toBeGreaterThan(first.frames!);
  expect((await live.adoption.read())?.progress.operationId).toBe(checkpointBefore?.progress.operationId);
  await live.game.persistProgress();
  const second=(await live.game.inspectSavedProgress()).summary!;
  expect(second.identity.adoptionId).toBe(first.identity.adoptionId);
  expect(second.identity.saveRevision).toBeGreaterThan(first.identity.saveRevision);
  expect(second.frames).toBe(live.game.state.totalFrames);
  expect(changes).toHaveBeenCalled();
  await expect(live.game.restoreProgress(first.identity)).rejects.toThrow(/存档在确认期间已更新/);
  await expect(live.game.resetSavedProgress(first.identity)).rejects.toThrow(/存档在确认期间已更新/);
  expect(live.game.state.activeInit).toBe(DEFAULT_INIT_ID);
  const bad=vi.spyOn(AdoptionStore.prototype,'read').mockRejectedValueOnce(new Error('检查失败'));
  expect(await live.game.inspectSavedProgress()).toMatchObject({status:'error',message:'检查失败',canRestore:false});
  bad.mockRestore();
  expect((await live.game.inspectSavedProgress()).summary?.identity).toEqual(second.identity);
  const write=vi.spyOn(AdoptionStore.prototype,'saveProgress').mockRejectedValueOnce(new Error('模拟保存失败'));
  await expect(live.game.persistProgress()).rejects.toThrow('模拟保存失败');
  write.mockRestore();
  expect(await live.game.inspectSavedProgress()).toMatchObject({status:'saved',summary:{identity:second.identity},lastSaveError:'模拟保存失败'});
  stop();const events=changes.mock.calls.length;
  await live.game.resetSavedProgress(second.identity);
  expect(changes.mock.calls.length).toBe(events);
  const after=(await live.game.inspectSavedProgress()).summary!;
  expect(after.initId).toBeUndefined();
  expect(after.identity.adoptionId).toBe(second.identity.adoptionId);
  expect(after.identity.saveRevision).toBeGreaterThan(second.identity.saveRevision);
  const reopened=await startup('0865-real');
  expect((await reopened.game.inspectSavedProgress()).summary?.identity).toEqual(after.identity);
},60_000);

it('reports another window revision as unavailable to this owner instead of corrupting or reading it',async()=>{
  const first=await startup('0869-peer');
  const old=(await first.game.inspectSavedProgress()).summary!;
  const second=await startup('0869-peer');
  await second.game.persistProgress();
  const newer=(await second.game.inspectSavedProgress()).summary!;
  expect(newer.identity.saveRevision).toBeGreaterThan(old.identity.saveRevision);
  expect(await first.game.inspectSavedProgress()).toMatchObject({status:'conflict',canRestore:false,canSave:false,summary:{identity:newer.identity}});
  expect((await first.adoption.read())?.progress.saveRevision).toBe(newer.identity.saveRevision);
},60_000);

it('Next pack combinations independently project the actual adoption and accept only ordered draft identities',async()=>{
  const first=await startup('next-pack-combinations');
  const facts=first.game.getPackCombinations();
  expect(facts.running.kind).toBe('formal');
  expect(facts.lastSuccessful?.adoptionId).toBe(facts.running.adoptionId);
  const head=(await first.adoption.read())!.head;
  expect(facts.lastSuccessful?.items.map(row=>row.recordId)).toEqual(head.ordered);
  expect(facts.lastSuccessful?.refill).toEqual(head.ordered);
  const selection=first.library.configuration();
  const smaller={...selection,enabledIds:selection.enabledIds.filter(id=>!id.startsWith('gameplay-b@'))};
  expect(await first.game.applyWorkspaceConfiguration(smaller,false,{source:'saved'})).toMatchObject({ok:true});
  const changed=first.game.getPackCombinations();
  expect(changed.lastSuccessful?.adoptionId).not.toBe(facts.lastSuccessful?.adoptionId);
  expect(changed.lastSuccessful?.items.map(row=>row.recordId)).toEqual(smaller.enabledIds);
  first.game.dispose();
  const reopened=await startup('next-pack-combinations');
  expect(reopened.game.getPackCombinations().lastSuccessful).toEqual(changed.lastSuccessful);
});
