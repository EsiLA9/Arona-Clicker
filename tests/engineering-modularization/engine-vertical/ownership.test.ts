import 'fake-indexeddb/auto';
import { IDBDatabase, IDBFactory } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import type { SaveCheckpoint } from '../../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { MapRunService } from '../../../src/arona-clicker/services/map/map-run-service';
import { writeZipArchive, type ArchiveEntry } from '../../../src/data-services/archive/archive-writer';
import { AdoptionStore, durableHead, type DurableHead } from '../../../src/data-services/datapack/adoption-store';
import { buildContent, type ContentInput } from '../../../src/data-services/datapack/content-build';
import { preparePackImport } from '../../../src/data-services/datapack/pack-authoring-source';
import type { ParsedPack } from '../../../src/data-services/datapack/pack-parser';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { EventBus } from '../../../src/engine/core/event-bus';
import { TICK_INTERVAL_MS } from '../../../src/engine/system/tick-system';
import { cond } from '../../../src/engine/types';
import { activityFiles, coverFiles, EXPECTED, ID, mainFiles, parseFixture } from './fixture';

beforeEach(() => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.stubGlobal('BroadcastChannel', undefined); // Each scenario explicitly chooses its notice transport.
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function deferred() {
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  return { ready, release };
}

function compiled(pack: ParsedPack): ContentInput {
  return {record:{
    id: pack.manifest.modName + '@' + pack.manifest.version,
    manifest: pack.manifest, datapack: pack.datapack, images:pack.images, sourceKind:'zip', importedAt:0,
  }};
}

const baseAssets = new Map<string, Promise<string>>();
function basePicture(path: string) {
  let entry = baseAssets.get(path);
  if (!entry) {
    entry = readFile('.' + path).then(bytes => 'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + bytes.toString('base64'));
    baseAssets.set(path, entry);
  }
  return entry;
}

const openProducts = new Set<Product>();
async function open(factory: IDBFactory, namespace: string, cold = false) {
  const product = createAppRuntimeWithLibrary();
  const store = IndexedDbPackSnapshotStore.openGameLibrary(namespace, factory);
  let duringBoot = true;
  try {
    await product.library.restore(store);
    product.game.attachAdoptionStorage(store, path => {
      if (cold && duringBoot) throw new Error('Cold recovery read a source image separately: ' + path);
      return basePicture(path);
    });
    const status = await product.game.bootAdoptedSession();
    expect(status).toBe(cold ? 'restored' : 'new');
    const binding = { ...product, store, command:createGameCommands(product.game), db:store.openAdoption<SaveCheckpoint>() };
    openProducts.add(binding);
    return binding;
  } catch (error) {
    product.game.dispose();
    await store.close();
    throw error;
  } finally { duringBoot = false; }
}
type Product = Awaited<ReturnType<typeof open>>;

async function close(product: Product) {
  if (!openProducts.delete(product)) return;
  product.game.dispose();
  product.game.dispose(); // Intentionally retry disposal; no second release is allowed.
  await product.store.close();
}
afterEach(async () => {
  for (const product of [...openProducts].reverse()) await close(product);
});

async function add(product: Product, entries: readonly ArchiveEntry[]) {
  return product.game.registerZipSource(await preparePackImport(new Blob([new Uint8Array(await writeZipArchive({ entries }))])));
}
function plan(product: Product, ...ids: string[]) {
  const { order } = product.library.configuration();
  const base = order.find(id => id.startsWith('base@'));
  if (!base) throw new Error('Q2 requires real Base content');
  return {order,enabledIds:[base,...ids]};
}
async function adopt(product: Product, ids: readonly string[], newWorld = false) {
  const result = await product.game.applySavedConfiguration(plan(product,...ids),[],newWorld);
  expect(result.ok,result.message).toBe(true);
}

function durableWorld(slot: SaveCheckpoint) {
  const { selection } = slot;
  if (selection.kind !== 'world') throw new Error('Expected saved active world');
  const world = slot.worlds.find(row => row.worldProgressId === selection.worldProgressId);
  if (!world) throw new Error('Expected persisted world facts');
  return world;
}

function produce(command: ReturnType<typeof createGameCommands>) {
  const receipt = command.tick();
  if (receipt.status !== 'committed') throw new Error('Frame failed: ' + JSON.stringify(receipt));
  const row = receipt.result.productions.find(flow => flow.resource === ID.X);
  if (!row) throw new Error('Authored facility production was unobserved');
  return row.amount;
}

function finishCreditStory(product: Product) {
  expect(product.command.startActiveStory(ID.E3)).toMatchObject({success:true});
  for (let i = 0; i < 32; i++) {
    const view = product.game.story.getPlaybackView();
    if (view.phase === 'idle') return;
    if (view.phase === 'failed') throw new Error('The authored credit Story failed: ' + JSON.stringify(view));
    if (view.phase === 'continue' || view.phase === 'input') {
      const step = view.phase === 'continue' ? product.command.continueStory(null,view.token!)
        : product.command.submitStoryInput(null,view.token!);
      expect(step.success).toBe(true);
    } else {
      expect(vi.getTimerCount()).toBeGreaterThan(0);
      vi.advanceTimersToNextTimer();
    }
  }
  throw new Error('The authored credit Story did not settle');
}

function assertReleased(game: GameInstance) {
  expect(game.sessionService.running).toBe(false);
  expect(game.story.getPlaybackView().phase).toBe('idle');
  expect(game.triggerSystem.getDefinitions()).toEqual([]);
  expect(game.affectorEngine.getActiveInstances()).toEqual([]);
  expect(game.gameNumSystem.allNodes.size).toBe(0);
  expect(game.gameNumSystem.parents.size).toBe(0);
  expect(game.gameNumSystem.affectorFlowSources.size).toBe(0);
  expect(game.imageStore.size).toBe(0);
  expect(game.mapRun.getSnapshot()).toBeNull();
  expect(game.operationEntry.getSnapshot()).toBeNull();
}

it('Q2 prepared reuse: the same approved definitions power two isolated live owners; disposing one stops only its work', async () => {
  const watchedMain = mainFiles({authorVoucher:true}).map(file => {
    if (file.path !== 'world/area.json' || typeof file.content !== 'string') return file;
    const doc = JSON.parse(file.content);
    doc.areas[0].reveal = {condition:{mode:'condition',condition:cond('resource',ID.X,'>=',20)}};
    return {...file,content:JSON.stringify(doc)};
  });
  const [main, activities] = await Promise.all([parseFixture(watchedMain), parseFixture(activityFiles())]);
  const prepared = buildContent([{record:{
    id:'base@'+defaultDatapack.version,
    manifest:{modName:'base',version:defaultDatapack.version,name:defaultDatapack.name,dependencies:[]},
    datapack:defaultDatapack,images:[],sourceKind:'bundle',importedAt:0,
  }},compiled(main),compiled(activities)],'prepare');
  if (prepared.kind !== 'prepared') throw new Error(prepared.report.problems.join('\n'));
  const a = new GameInstance(), b = new GameInstance();
  try {
    vi.useFakeTimers({ toFake:['setTimeout','clearTimeout','setInterval','clearInterval'] });
    for (const owner of [a,b]) {
      owner.bindContent(prepared.content,{enterDefaultInit:false});
      owner.pics.register(main.manifest.modName,main.images);
      expect(createGameCommands(owner).startNewGame(ID.init)).toBe(true);
      expect(owner.triggerSystem.has(ID.productionRule)).toBe(true);
      expect(owner.imageStore.size).toBeGreaterThan(0);
      expect(owner.gameNumSystem.parents.size).toBeGreaterThan(0);
      expect(owner.startMap(ID.optionalMap).currentNodeId).toBe('entry');
      expect(owner.operationEntry.start(ID.operation,['shiroko']).currentLocationId).toBe(ID.room);
    }
    const aCommand = createGameCommands(a), bCommand = createGameCommands(b);
    expect(a.state.worldProgressId).not.toBe(b.state.worldProgressId);
    expect(aCommand.startActiveStory(ID.E1)).toMatchObject({success:true});
    expect(a.story.getPlaybackView().phase).not.toBe('idle');
    expect(b.story.getPlaybackView().phase).toBe('idle');
    const aFacts = vi.fn(), bFacts = vi.fn();
    a.eventBus.observe('resourceChanged',e => { if (e.resource === ID.X) aFacts(e); });
    b.eventBus.observe('resourceChanged',e => { if (e.resource === ID.X) bFacts(e); });
    const bMap = b.mapRun.getSnapshot(), bOperation = b.operationEntry.getSnapshot();
    const source = { ownerScope:{kind:'init',initId:ID.init}, family:'trigger', owner:['global',ID.voucherRule], grantKey:'voucher' } as const;
    expect(a.queueTimedAffector({ source,rule:ID.voucher,host:{kind:'spot',id:ID.spot},target:{kind:'spot',id:ID.spot},
      terms:{grantKey:'voucher',stackGroup:'voucher',policy:'independent',duration:{kind:'frames',count:3},binding:'independentOfOwner'},
    })).toMatchObject({status:'committed'});
    const timers = vi.spyOn(globalThis,'setInterval');
    a.start();
    const queuedTick = timers.mock.calls.at(-1)?.[0];
    if (typeof queuedTick !== 'function') throw new Error('No scheduled A frame driver');
    b.start();
    vi.advanceTimersByTime(TICK_INTERVAL_MS);
    expect([a.state.resources[ID.X],b.state.resources[ID.X]]).toEqual([15,10]);
    expect(a.affectorEngine.getSourceMounts(source)).toHaveLength(1);
    expect(b.affectorEngine.getSourceMounts(source)).toHaveLength(0);
    expect([aFacts.mock.calls.length,bFacts.mock.calls.length]).toEqual([1,1]);
    const latePermit = a.captureWritePermit();
    const revealWatch = a.triggerSystem.getDefinitions().find(row => row.id.includes('information-reveal')
      && row.id.includes(ID.area) && row.id.includes('condition'));
    const watchTicket = revealWatch && a.triggerSystem.ticketOf(revealWatch.id);
    if (!revealWatch || !watchTicket) throw new Error('Another test must not stand in for the authored live Watch');
    expect(b.triggerSystem.ticketOf(revealWatch.id)).toBeDefined();
    expect(b.triggerSystem.withdrawOwnedWatch(watchTicket)).toBe(false);
    const learned = (game:GameInstance) => Boolean(game.state.informationRevealProgress?.revealed
      .some(row=>row.entityKind==='area' && row.entityId===ID.area && row.target==='condition'));
    expect([learned(a),learned(b)]).toEqual([false,false]);
    a.dispose();
    a.dispose();
    assertReleased(a);
    expect(a.affectorEngine.getSourceMounts(source)).toHaveLength(0);
    expect(a.triggerSystem.withdrawOwnedWatch(watchTicket)).toBe(false);
    expect(() => latePermit()).toThrow('GameWriteOwnerRevoked');
    queuedTick(); // Deliberately run the callback captured from A's actual interval after disposal.
    const oldCredit = a.state.resources[ID.X];
    expect(() => a.mutations.changeResource(ID.X,1000)).toThrow('GameWriteOwnerRevoked');
    expect(() => a.startMap(ID.optionalMap)).toThrow();
    expect(a.state.resources[ID.X]).toBe(oldCredit);
    vi.advanceTimersByTime(TICK_INTERVAL_MS);
    await Promise.resolve();
    expect([a.state.resources[ID.X],b.state.resources[ID.X]]).toEqual([15,20]);
    expect([aFacts.mock.calls.length,bFacts.mock.calls.length]).toEqual([1,2]);
    expect([learned(a),learned(b)]).toEqual([false,true]);
    expect(b.mapRun.getSnapshot()).toEqual(bMap);
    expect(b.operationEntry.getSnapshot()).toEqual(bOperation);
    expect(b.triggerSystem.has(ID.productionRule)).toBe(true);
    expect(b.imageStore.size).toBeGreaterThan(0);
    b.dispose();
    assertReleased(b);
    expect(vi.getTimerCount()).toBe(0);
  } finally { a.dispose(); b.dispose(); }
});

it('Q2 Map retirement empties terminal state and invalidates a prepared restore without a progress write', async () => {
  const {datapack} = await parseFixture(activityFiles());
  const map = datapack.maps?.find(row => row.id === ID.optionalMap);
  if (!map) throw new Error('Q2 fixture has no authored Map');
  const recorded = vi.fn();
  const service = () => new MapRunService({resolve:id=>id===map.id ? map : null},id=>id==='Shiroko' ? 'shiroko' : undefined,recorded);
  const author = service(), pending = service(), alive = service();
  const team = [{characterId:'shiroko',variantId:'Shiroko'}];
  const start = author.start(ID.optionalMap,team);
  const desk = author.move(start.runId,'desk',start.step);
  const exit = author.move(start.runId,'exit',desk.step);
  expect(exit.status).toBe('success');
  const receipt = author.getResult(exit.runId)!;
  expect(receipt.outcome).toBe('success');
  const checkpoint = author.createSaveSnapshot();
  const plan = pending.prepareRestoreSnapshot(checkpoint);
  if (plan.status !== 'prepared') throw new Error('No valid pending Map plan: ' + JSON.stringify(plan));
  const count = recorded.mock.calls.length;
  pending.dispose();
  author.dispose();
  author.dispose();
  expect(recorded).toHaveBeenCalledTimes(count);
  expect(author.getResult(exit.runId)).toBeNull();
  expect(author.createSaveSnapshot()).toBeNull();
  expect(receipt.outcome).toBe('success'); // immutable receipt already delivered to a caller
  expect(pending.installPreparedRestore(plan.plan)).toMatchObject({status:'rejected',reason:'stale-plan'});
  expect(pending.prepareRestoreSnapshot(checkpoint)).toMatchObject({status:'rejected',reason:'stale-plan'});
  expect(pending.createSaveSnapshot()).toBeNull();
  expect(() => pending.start(ID.optionalMap,team)).toThrow('MapRunOwnerDisposed');
  expect(alive.restoreSaveSnapshot(checkpoint)).toMatchObject({status:'restored',runId:exit.runId});
  expect(alive.getResult(exit.runId)).toEqual(receipt);
  expect(recorded).toHaveBeenCalledTimes(count);
  alive.dispose();
});

function observeOwnership() {
  const games = new Set<GameInstance>();
  let boundCount = 0, retiredCount = 0;
  const released = new WeakMap<GameInstance, number>();
  const relays = new WeakMap<EventBus, { opened:number; stopped:number }>();
  const relayRows: Array<{ opened:number; stopped:number }> = [];
  const bind = GameInstance.prototype.bindContent;
  const bindProbe = vi.spyOn(GameInstance.prototype,'bindContent').mockImplementation(function(this:GameInstance,...args) {
    bind.apply(this,args);
    games.add(this);
    boundCount++;
  });
  const closeGame = GameInstance.prototype.dispose;
  const disposeProbe = vi.spyOn(GameInstance.prototype,'dispose').mockImplementation(function(this:GameInstance) {
    released.set(this,(released.get(this) ?? 0)+1);
    closeGame.call(this);
    if (games.delete(this)) { retiredCount++; assertReleased(this); }
  });
  const relayObservations = EventBus.prototype.relayObservations;
  const relayProbe = vi.spyOn(EventBus.prototype,'relayObservations').mockImplementation(function(this:EventBus, ...args) {
    let meter = relays.get(this);
    if (!meter) { meter = {opened:0,stopped:0}; relays.set(this,meter); relayRows.push(meter); }
    const row = meter;
    meter.opened++;
    const disconnect = relayObservations.apply(this,args);
    return () => { row.stopped++; disconnect(); };
  });
  function current(product: Product) {
    const owner = [...games].find(candidate => candidate.registry === product.game.registry);
    if (!owner) throw new Error('No bound GameInstance for the actual runtime registry');
    return owner;
  }
  return {games,released,relays,relayRows,current,counts:() => ({boundCount,retiredCount}),
    clearProbeHistory:() => { bindProbe.mockClear(); disposeProbe.mockClear(); relayProbe.mockClear(); }};
}

function invalidCover(): ArchiveEntry[] {
  return coverFiles('invalid').map(file => file.path !== 'datapack.json' || typeof file.content !== 'string' ? file
    : { ...file,content:JSON.stringify({...JSON.parse(file.content),version:'2'}) });
}

// Ten complete publication cycles by default, same assertions under the opt-in long sample.
const cycles = process.env.ARONA_OWNERSHIP_STRESS === '1' ? 100 : 10;
it('Q2 long-lived hosts: cover -> refuse -> withdraw -> save -> cold reopen, with continued work in the second namespace', async () => {
  const factory = new IDBFactory();
  const census = observeOwnership();
  const channels: Array<{ name:string; closes:number; messages:number }> = [];
  // Runtime-facing lifetime meter only, with no simulated peer delivery between distinct namespaces.
  vi.stubGlobal('BroadcastChannel',class {
    readonly receipt;
    onmessage?: (event: MessageEvent) => void;
    constructor(name:string) { this.receipt = {name,closes:0,messages:0}; channels.push(this.receipt); }
    postMessage() { if (this.receipt.closes) throw new Error('Message used closed channel'); this.receipt.messages++; }
    close() { this.receipt.closes++; }
  });
  const connections = new Set<IDBDatabase>();
  const connectionClose = IDBDatabase.prototype.close;
  vi.spyOn(IDBDatabase.prototype,'close').mockImplementation(function(this: IDBDatabase) {
    connections.add(this);
    connectionClose.call(this);
  });
  let a = await open(factory,'q2-kept-A');
  const b = await open(factory,'q2-kept-B');
  const bMain = await add(b,mainFiles());
  const bActivity = await add(b,activityFiles());
  await adopt(b,[bMain,bActivity],true);
  expect(b.command.startNewGame(ID.init)).toBe(true);
  b.command.startMap(ID.optionalMap);
  b.game.operationEntry.start(ID.operation,['shiroko']);
  const bMap = b.game.mapRun.getSnapshot(), bOperation = b.game.operationEntry.getSnapshot();
  const bHead = (await b.db.read())!.head;
  const bQuery = b.game.openAppliedContentQuery()!;
  const bOwner = census.current(b);
  vi.useFakeTimers({toFake:['setTimeout','clearTimeout']});
  try { finishCreditStory(b); } finally { vi.useRealTimers(); }
  const quote = b.command.quoteInit(ID.J);
  if (quote.status !== 'ready') throw new Error('Peer balance did not qualify after authored +5');
  expect(quote.terms.price).toHaveLength(2);
  const aMain = await add(a,mainFiles());
  const aActivity = await add(a,activityFiles());
  const cover = await add(a,coverFiles('r2'));
  const broken = await add(a,invalidCover());
  const base = [aMain,aActivity];
  await adopt(a,base,true);
  expect(a.command.startNewGame(ID.init)).toBe(true);
  const aMap = a.command.startMap(ID.optionalMap);
  const aOperation = a.game.operationEntry.start(ID.operation,['shiroko']);
  const worldId = a.game.state.worldProgressId;
  const bNotices = vi.fn();
  const stopB = b.game.eventBus.observe('resourceChanged',event => { if (event.resource === ID.X) bNotices(event); });
  try {
    for (let n = 0; n < cycles; n++) {
      const operation = census.current(a), permit = operation.captureWritePermit();
      const oldFacts = vi.fn(), oldRules = vi.fn();
      operation.eventBus.observeAny(oldFacts);
      operation.eventBus.on('resourceChanged',oldRules);
      const hostNamed = vi.fn(), hostAny = vi.fn();
      const offNamed = a.game.eventBus.observe('resourceChanged',event => { if (event.resource === ID.X) hostNamed(event); });
      const offAny = a.game.eventBus.observeAny(event => {
        if (event.type === 'resourceChanged' && event.resource === ID.X) hostAny(event);
      });
      const query = a.game.openAppliedContentQuery()!;
      const frameAtCover = a.game.state.totalFrames;
      try {
        await adopt(a,[...base,cover]);
        expect(census.released.get(operation)).toBe(1);
        expect(census.relays.get(operation.eventBus)).toEqual({opened:1,stopped:1});
        assertReleased(operation);
        oldFacts.mockClear(); oldRules.mockClear();
        const staleAmount = operation.state.resources[ID.X];
        expect(() => permit()).toThrow('GameWriteOwnerRevoked');
        expect(() => operation.mutations.changeResource(ID.X,1000)).toThrow('GameWriteOwnerRevoked');
        expect(operation.state.resources[ID.X]).toBe(staleAmount);
        operation.eventBus.emit({type:'resourceChanged',resource:ID.X,delta:1,oldValue:0,newValue:1});
        await Promise.resolve();
        expect(oldRules).not.toHaveBeenCalled();
        expect(oldFacts).not.toHaveBeenCalled();
        expect(hostNamed).not.toHaveBeenCalled();
        expect(hostAny).not.toHaveBeenCalled();
        expect(query.effective({table:'spots',key:ID.spot})).toMatchObject({status:'stale'});
        expect(a.game.mapRun.getEntryView(ID.map).name).toBe(EXPECTED.r2.name+'路线');
        expect(a.game.mapRun.getSnapshot()).toEqual(aMap);
        expect(a.game.operationEntry.getSnapshot()).toEqual(aOperation);

        const covered = await a.db.read();
        const failed = await a.game.applySavedConfiguration(plan(a,...base,broken),[],false);
        expect(failed).toMatchObject({ok:false,message:expect.stringContaining('area:missing')});
        expect(await a.db.read()).toEqual(covered);
        expect(a.game.state.totalFrames).toBe(frameAtCover);
        expect(produce(a.command)).toBe(13);
        expect(hostNamed).toHaveBeenCalledTimes(1);
        expect(hostAny).toHaveBeenCalledTimes(1);

        if (n === 0) expect(b.command.purchaseInit({accepted:quote.terms})).toMatchObject({status:'committed'});
        expect(produce(b.command)).toBe(10);
        expect(bNotices).toHaveBeenCalledTimes(n+1);
        expect(b.game.state.resources[ID.X]).toBe((n+1)*10);
        expect(b.game.state.resources[ID.C]).toBe(0);
        expect(b.game.openAppliedContentQuery()).toBe(bQuery);
        expect(bQuery.effective({table:'spots',key:ID.spot})).toMatchObject({status:'ok',value:{row:{recordId:bMain}}});
        expect(b.game.mapRun.getSnapshot()).toEqual(bMap);
        expect(b.game.operationEntry.getSnapshot()).toEqual(bOperation);
        expect((await b.db.read())!.head).toEqual(bHead);
      } finally { offNamed(); offAny(); }

      await adopt(a,base);
      expect(a.game.mapRun.getEntryView(ID.map).name).toBe(EXPECTED.M.name+'路线');
      expect(produce(a.command)).toBe(10);
      expect(a.game.state.resources[ID.X]).toBe((n+1)*23);
      expect(a.game.state.resources[ID.Q] ?? 0).toBe(n === 0 ? 0 : 1);
      await a.game.persistProgress();
      const last = (await a.db.read())!;
      const snapshot = durableWorld(last.progress.checkpoint);
      expect(snapshot.worldProgressId).toBe(worldId);
      expect(snapshot.totalFrames).toBe((n+1)*2);
      expect(snapshot.facts.resources[ID.X]).toBe((n+1)*23);
      await close(a);
      a = await open(factory,'q2-kept-A',true);
      expect(await a.db.read()).toEqual(last);
      expect(a.game.state.resources[ID.X]).toBe((n+1)*23);
      expect(a.game.mapRun.getSnapshot()).toEqual(aMap);
      expect(a.game.operationEntry.getSnapshot()).toEqual(aOperation);
      expect(a.game.running).toBe(false);
      expect(census.current(b)).toBe(bOwner);
      expect(census.relayRows.filter(x=>x.opened!==x.stopped)).toHaveLength(2);
      expect(channels.filter(x=>x.closes===0)).toHaveLength(2);
      // Spy call history otherwise retains large prepared argument graphs across the pressure run.
      census.clearProbeHistory();
    }
  } finally { stopB(); await close(a); await close(b); }

  const {boundCount,retiredCount} = census.counts();
  expect(census.games.size).toBe(0);
  expect(retiredCount).toBe(boundCount);
  // Includes the boot lobby owners that never bound content.
  expect(census.relayRows.length).toBeGreaterThan(boundCount);
  for (const counters of census.relayRows) expect(counters).toEqual({opened:1,stopped:1});
  expect(connections.size).toBe(cycles+2);
  expect(channels).toHaveLength(cycles+2);
  expect(channels.every(channel=>channel.closes===1)).toBe(true);
  expect(channels.filter(channel=>channel.name==='ac:progress:q2-kept-B')).toHaveLength(1);
  for (const namespace of ['q2-kept-A','q2-kept-B']) {
    await new Promise<void>((resolve,reject) => {
      const deletion = factory.deleteDatabase(namespace);
      deletion.onsuccess = () => resolve();
      deletion.onblocked = () => reject(new Error('Leaked IndexedDB connection in ' + namespace));
      deletion.onerror = () => reject(deletion.error);
    });
  }
}, cycles === 100 ? 600_000 : 90_000);

it('Q2 same namespace: two simultaneously prepared worlds can publish only one durable successor', async () => {
  const factory = new IDBFactory();
  const a = await open(factory,'q2-one-durable-slot');
  const main = await add(a,mainFiles());
  const cover = await add(a,coverFiles('r2'));
  await adopt(a,[main],true);
  expect(a.command.startNewGame(ID.init)).toBe(true);
  expect(produce(a.command)).toBe(10);
  await a.game.persistProgress();
  const before = (await a.db.read())!;
  const b = await open(factory,'q2-one-durable-slot',true);
  expect(a.store).not.toBe(b.store);
  const bound: Array<{operationId:string; expected:DurableHead|null}> = [];
  const both = deferred();
  const commit = AdoptionStore.prototype.adopt;
  const stop = vi.spyOn(AdoptionStore.prototype,'adopt').mockImplementation(async function(this:AdoptionStore<unknown>,input) {
    bound.push({operationId:input.operationId,expected:input.expected});
    if (bound.length === 2) both.release();
    await both.ready;
    return commit.call(this,input);
  });
  const contenders = [a,b].map(product => product.game.applySavedConfiguration(plan(product,main,cover),[],false));
  try {
    // Avoid waiting forever on a setup error that keeps either contender out of the storage boundary.
    await Promise.race([both.ready,...contenders.map(work => work.then(result => {
      if (bound.length !== 2) throw new Error('Contender did not enter the barrier: ' + result.message);
    }))]);
    const results = await Promise.all(contenders);
    expect(bound.map(row=>row.expected)).toEqual([durableHead(before),durableHead(before)]);
    expect(new Set(bound.map(row=>row.operationId)).size).toBe(2);
    const winner = results.findIndex(outcome=>outcome.ok);
    expect(winner).toBeGreaterThanOrEqual(0);
    expect(results.filter(outcome=>outcome.ok)).toHaveLength(1);
    const current = (await a.db.read())!;
    expect(current.progress.saveRevision).toBe(before.progress.saveRevision+1);
    expect(bound.map(row=>row.operationId)).toContain(current.head.operationId);
    expect((await Promise.all(bound.map(row=>a.db.receipt(row.operationId)))).filter(Boolean)).toHaveLength(1);
    const live = [a,b][winner], stale = [b,a][winner];
    expect(live.game.getAppliedContent()?.adoptionId).toBe(current.head.adoptionId);
    expect(stale.game.isPackInteractionBlocked()).toBe(true);
    const staleState = structuredClone(stale.game.state);
    expect(() => stale.command.tick()).toThrow('游戏版本已过期');
    expect(stale.game.state).toEqual(staleState);
    const cold = await open(factory,'q2-one-durable-slot',true);
    expect(await cold.db.read()).toEqual(current);
    expect(cold.game.state.resources[ID.X]).toBe(10);
    expect(produce(cold.command)).toBe(13);
    expect(cold.game.state.resources[ID.X]).toBe(23);
  } finally { both.release(); await Promise.allSettled(contenders); stop.mockRestore(); }
},45_000);
