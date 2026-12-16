import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { CHECKPOINT_VERSION, type SaveCheckpoint } from '../../../src/arona-clicker/contracts/runtime/save-checkpoint';
import type { CommandOutcome } from '../../../src/arona-clicker/contracts/runtime/command-outcome';
import { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import { writeZipArchive, type ArchiveEntry } from '../../../src/data-services/archive/archive-writer';
import { preparePackImport } from '../../../src/data-services/datapack/pack-authoring-source';
import { parsePackFromZipBuffer } from '../../../src/data-services/datapack/pack-parser';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { activityFiles, COVER_SPOT, coverFiles, EXPECTED, ID, mainFiles, MOVED_SPOT } from './fixture';

const originalDebug = console.debug;
beforeEach(() => { console.debug = () => {}; });
afterEach(() => { console.debug = originalDebug; });

async function open(factory: IDBFactory, namespace: string, allowLiveAssets = true) {
  let mayReadLiveAssets = allowLiveAssets;
  const product = createAppRuntimeWithLibrary();
  const store = IndexedDbPackSnapshotStore.openGameLibrary(namespace, factory);
  await product.library.restore(store);
  product.game.attachAdoptionStorage(store, async path => {
    if (!mayReadLiveAssets) throw new Error('A fixed adoption must not need a live asset on reopen: ' + path);
    const bytes = await readFile('.' + path);
    return 'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + bytes.toString('base64');
  });
  const started = await product.game.bootAdoptedSession();
  mayReadLiveAssets = true; // A future explicit adoption may pin a new set.
  return { ...product, store, started, command: createGameCommands(product.game), db:store.openAdoption<SaveCheckpoint>() };
}
type Product = Awaited<ReturnType<typeof open>>;

function currentWorld(checkpoint: SaveCheckpoint) {
  expect(checkpoint.version).toBe(CHECKPOINT_VERSION);
  expect(checkpoint).not.toHaveProperty('playerState');
  const { selection } = checkpoint;
  if (selection.kind !== 'world') throw new Error('Expected a real saved world');
  const world = checkpoint.worlds.find(row => row.worldProgressId === selection.worldProgressId);
  if (!world || world.initId !== selection.initId) throw new Error('Saved world does not match active selection');
  expect(checkpoint.clock).toMatchObject({mode:'paused',offlineEligible:false});
  return world;
}

function committed<T,D>(outcome:CommandOutcome<T,D>) {
  if (outcome.status !== 'committed') throw new Error('Command did not commit: ' + JSON.stringify(outcome));
  return outcome;
}

async function importZip(product:Product, entries: readonly ArchiveEntry[]) {
  return product.game.registerZipSource(await preparePackImport(new Blob([new Uint8Array(await writeZipArchive({ entries }))])));
}

function plan(product: Product, ...packIds: string[]) {
  const { order } = product.library.configuration();
  const base = order.find(id => id.startsWith('base@'));
  if (!base) throw new Error('Missing compiled Base package');
  return { order, enabledIds: [base,...packIds] };
}

async function savedStamp(product: Product, recordId: string) {
  const stamp = (await product.game.readPackWorkStates([recordId]))[0]?.savedStamp;
  if (!stamp) throw new Error('Missing exact saved author receipt');
  return stamp;
}

function applied(product: Product) {
  const current = product.game.getAppliedContent();
  if (!current) throw new Error('No active adopted content');
  return current;
}

function actualSpot(product: Product, name: string, winningRecord: string, physicalPath?: string) {
  const adopted = applied(product);
  expect(product.game.registry.spots.get(ID.spot)?.name).toBe(name);
  const query = product.game.openAppliedContentQuery();
  expect(query?.scope).toEqual(adopted);
  const effective = query?.effective({ table:'spots', key:ID.spot });
  if (effective?.status !== 'ok' || effective.value.status !== 'one') throw new Error('No exact effective Spot: ' + JSON.stringify(effective));
  expect(effective.value.row.recordId).toBe(winningRecord);
  expect(effective.value.row.status).toBe('effective');
  if (physicalPath !== undefined) expect(effective.value.row.source).toMatchObject({ kind:'file',path:physicalPath,writable:false });
  return adopted;
}

function storedText(edition: 'r2'|'r3'|'invalid', path: string): string {
  const entry = coverFiles(edition).find(row => row.path === path);
  if (typeof entry?.content !== 'string') throw new Error('Fixture does not have JSON: ' + path);
  return entry.content;
}

async function close(product: Product) {
  product.game.dispose();
  await product.store.close();
}

it('0576 product: r1/r2/r3 produce 10/13/17; edits, export, refusal and reopen never leak between independent sessions', async () => {
  expect(globalThis.document).toBeUndefined();
  const factory = new IDBFactory();
  const opened: Product[] = [];
  try {
    const a = await open(factory,'vertical-A');
    opened.push(a);
    const b = await open(factory,'vertical-B');
    opened.push(b);
    const mainA = await importZip(a,mainFiles());
    const mainB = await importZip(b,mainFiles());
    const source = await importZip(a,coverFiles());
    const author = await a.game.createAuthorEditingPack(source);
    expect(author.ok,author.message).toBe(true);
    const record = author.packRecordId!;
    const r1 = await savedStamp(a,record);
    const adoptedA = plan(a,mainA,record);
    const adoptedB = plan(b,mainB);
    const first = await a.game.applySavedConfiguration(adoptedA,[r1],true);
    expect(first.ok,first.message).toBe(true);
    const onlyMain = await b.game.applySavedConfiguration(adoptedB,[],true);
    expect(onlyMain.ok,onlyMain.message).toBe(true);
    expect(applied(a).adoptionId).not.toBe(applied(b).adoptionId);
    expect(a.command.startNewGame(ID.init)).toBe(true);
    expect(b.command.startNewGame(ID.init)).toBe(true);
    expect(a.game.state.resources[ID.C]).toBe(15);
    const originalA = actualSpot(a,EXPECTED.r1.name,record,COVER_SPOT);
    // Warm the user-facing Map resolver before changing any package.
    expect(a.game.mapRun.getEntryView(ID.map).name).toBe(EXPECTED.r1.name+'路线');
    const originalB = actualSpot(b,EXPECTED.M.name,mainB);
    const r1Query = a.game.openAppliedContentQuery()!;
    const bQuery = b.game.openAppliedContentQuery()!;
    const oldBrowser = a.game.runtimeContentBrowser;
    const spotRef = { definitionKind:'spots', fullId:ID.spot };
    const browserSpot = oldBrowser.getDefinition(spotRef);
    expect(browserSpot?.summary.sourceMod).toBe('vertical-cover');
    expect(oldBrowser.getReferences(spotRef).outgoing).toEqual(expect.arrayContaining([
      expect.objectContaining({value:ID.area,status:'resolved',target:{definitionKind:'areas',fullId:ID.area}}),
    ]));
    const r1Page = r1Query.list({view:'declared'},{limit:1});
    if (r1Page.status !== 'ok' || !r1Page.value.next) throw new Error('No adopted query continuation');
    const produce = (product:Product) => committed(product.command.tick()).result.productions
      .find(row => row.resource === ID.X)?.amount;
    expect(produce(a)).toBe(10);
    expect(produce(b)).toBe(10);

    const copy = await a.game.openAuthoringWorkingView(record);
    const edited = a.game.workingCopies.writeFrom(copy,[{path:COVER_SPOT,text:storedText('r2',COVER_SPOT)}]);
    await a.game.workingCopies.flush(edited);
    const r2 = await savedStamp(a,record);
    expect(r2.head).toBe(r1.head + 1);
    expect(applied(a).adoptionId).toBe(originalA.adoptionId);
    expect(a.game.registry.spots.get(ID.spot)?.name).toBe(EXPECTED.r1.name);
    expect(a.game.openAppliedContentQuery()).toBe(r1Query);
    expect(r1Query.effective({table:'spots',key:ID.spot})).toMatchObject({status:'ok',value:{row:{name:EXPECTED.r1.name}}});
    // Hold autosave at the debounce, not the IDB/ZIP boundary. The work r3,
    // exported save r2 and live r1 must coexist, with no implicit save.
    vi.useFakeTimers({toFake:['setTimeout','clearTimeout']});
    const move = a.game.workingCopies.writeFrom(edited,[
      {path:COVER_SPOT,text:null},{path:MOVED_SPOT,text:storedText('r3',MOVED_SPOT),create:true},
    ]);
    let appliedR2: ReturnType<typeof actualSpot>;
    try {
      expect(() => a.game.workingCopies.writeFrom(edited,[{path:COVER_SPOT,text:storedText('r2',COVER_SPOT)}]))
        .toThrow('作者工作会话或文件已变化');
      const scoped = (await a.game.readPackWorkStates([record]))[0];
      expect(scoped.hasUnsavedInput).toBe(true);
      expect(scoped.savedStamp).toEqual(r2);
      expect(scoped.workingStamp?.revision).toBe(move.revision);
      const pending = await a.game.openWorkingContentQuery([record],adoptedA);
      if (pending.kind !== 'ready') throw new Error('No current working report: ' + JSON.stringify(pending));
      expect(pending.query.scope).toMatchObject({kind:'working',workVector:expect.arrayContaining([scoped.workingStamp])});
      expect(pending.query.effective({table:'spots',key:ID.spot})).toMatchObject({status:'ok',value:{status:'one',row:{
        name:EXPECTED.r3.name, recordId:record, source:{kind:'file',path:MOVED_SPOT,writable:true},
      }}});
      const releaseR2 = await a.game.exportAuthorArchive(record,'runtime',{savedRevision:r2.head,savedStamp:r2});
      const parsedR2 = await parsePackFromZipBuffer(releaseR2.bytes);
      expect(parsedR2.manifest.definitions).toContain(COVER_SPOT);
      expect(parsedR2.manifest.definitions).not.toContain(MOVED_SPOT);
      expect(parsedR2.datapack.spots[0]?.name).toBe(EXPECTED.r2.name);
      expect(await savedStamp(a,record)).toEqual(r2);
      expect(actualSpot(a,EXPECTED.r1.name,record,COVER_SPOT).adoptionId).toBe(originalA.adoptionId);
      const changed = await a.game.applySavedConfiguration(adoptedA,[r2],false);
      expect(changed.ok,changed.message).toBe(true);
      appliedR2 = actualSpot(a,EXPECTED.r2.name,record,COVER_SPOT);
      expect(a.game.mapRun.getEntryView(ID.map).name).toBe(EXPECTED.r2.name+'路线');
      expect(appliedR2.adoptionId).not.toBe(originalA.adoptionId);
      // Internal read-cost probe; public consumers use only the installed query.
      expect(a.game['activeBuildReport']?.reads.find(row => row.recordId === record)?.source).toMatchObject({decodes:1});
      expect(r1Query.list({view:'declared'},{limit:1,cursor:r1Page.value.next})).toMatchObject({status:'stale'});
      expect(a.game.openAppliedContentQuery()?.list({view:'declared'},{limit:1,cursor:r1Page.value.next})).toMatchObject({status:'stale'});
      expect(oldBrowser.getDefinition(spotRef)).toBeNull();
      expect(a.game.runtimeContentBrowser.getDefinition(spotRef)?.summary.sourceMod).toBe('vertical-cover');
      expect(b.game.openAppliedContentQuery()).toBe(bQuery);
      expect(bQuery.effective({table:'spots',key:ID.spot})).toMatchObject({status:'ok',value:{row:{recordId:mainB}}});
      expect(a.game.state.resources[ID.X]).toBe(10);
      expect(produce(a)).toBe(13);
      expect(a.game.workingCopies.get(record)).toBe(move);
      expect(await savedStamp(a,record)).toEqual(r2);
    } finally {vi.useRealTimers();}

    await a.game.workingCopies.flush(move);
    const r3 = await savedStamp(a,record);
    expect(r3.head).toBe(r2.head + 1);
    expect(r3.files.map(row => row.path)).toContain(MOVED_SPOT);
    expect(r3.files.map(row => row.path)).not.toContain(COVER_SPOT);
    const stale = await a.game.applySavedConfiguration(adoptedA,[r2],false);
    expect(stale.ok).toBe(false);
    expect(applied(a).adoptionId).toBe(appliedR2.adoptionId);
    const zip = await a.game.exportAuthorArchive(record,'runtime',{savedRevision:r3.head,savedStamp:r3});
    expect(zip.savedRevision).toBe(r3.head);
    const zipContent = await parsePackFromZipBuffer(zip.bytes);
    expect(zipContent.manifest.definitions).toContain(MOVED_SPOT);
    expect(zipContent.manifest.definitions).not.toContain(COVER_SPOT);
    expect(zipContent.manifest.definitions).not.toContain('scratch/broken.json');
    expect(zipContent.datapack.spots[0]?.name).toBe(EXPECTED.r3.name);
    expect(zipContent.images[0]?.url).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(applied(a).adoptionId).toBe(appliedR2.adoptionId);
    const moved = await a.game.applySavedConfiguration(adoptedA,[r3],false);
    expect(moved.ok,moved.message).toBe(true);
    const appliedR3 = actualSpot(a,EXPECTED.r3.name,record,MOVED_SPOT);
    expect(a.game['activeBuildReport']?.reads.find(row => row.recordId === record)?.source).toMatchObject({decodes:2});
    expect(a.game.mapRun.getEntryView(ID.map).name).toBe(EXPECTED.r3.name+'路线');
    expect(produce(a)).toBe(17);
    expect(a.game.state.resources[ID.X]).toBe(40);
    expect(a.game.state.resources[ID.Q]).toBe(1);
    expect(b.game.state.resources[ID.X]).toBe(10);
    expect(b.game.state.resources[ID.Q] ?? 0).toBe(0);
    expect(applied(b).adoptionId).toBe(originalB.adoptionId);

    await a.game.persistProgress();
    const lastGood = (await a.db.read())!;
    expect(currentWorld(lastGood.progress.checkpoint).facts.resources[ID.X]).toBe(40);
    const invalid = a.game.workingCopies.writeFrom(move,[{path:MOVED_SPOT,text:storedText('invalid',MOVED_SPOT)}]);
    await a.game.workingCopies.flush(invalid);
    const badStamp = await savedStamp(a,record);
    const refused = await a.game.applySavedConfiguration(adoptedA,[badStamp],false);
    expect(refused.ok).toBe(false);
    expect(refused.message).toContain('area:missing');
    expect(applied(a).adoptionId).toBe(appliedR3.adoptionId);
    expect(await a.db.read()).toEqual(lastGood);

    await close(a);
    const cold = await open(factory,'vertical-A',false);
    opened.push(cold);
    expect(cold.started).toBe('restored');
    expect(actualSpot(cold,EXPECTED.r3.name,record,MOVED_SPOT).adoptionId).toBe(appliedR3.adoptionId);
    expect(cold.game.state.resources[ID.X]).toBe(40);
    expect(cold.game.state.resources[ID.Q]).toBe(1);
    expect(await cold.db.read()).toEqual(lastGood);
    expect(await savedStamp(cold,record)).toEqual(badStamp);
    const baseOnly = await cold.game.applySavedConfiguration(plan(cold,mainA),[],false);
    expect(baseOnly.ok,baseOnly.message).toBe(true);
    actualSpot(cold,EXPECTED.M.name,mainA);
    expect(cold.game.mapRun.getEntryView(ID.map).name).toBe(EXPECTED.M.name+'路线');
    expect(produce(cold)).toBe(10);
    expect(cold.game.state.resources[ID.X]).toBe(50);
    expect(cold.game.state.resources[ID.Q]).toBe(1);
    expect(applied(b).adoptionId).toBe(originalB.adoptionId);
  } finally { for (const item of opened.reverse()) await close(item); }
}, 35_000);

function finishStoryEntry(product: Product, entryId: string, fromCard = false) {
  vi.useFakeTimers({ toFake:['setTimeout','clearTimeout','Date'] });
  try {
    expect((fromCard ? product.command.startCardStory(entryId) : product.command.startActiveStory(entryId)).success).toBe(true);
    for (let i = 0; i < 32; i++) {
      const view = product.game.story.getPlaybackView();
      if (view.phase === 'idle') return;
      expect(view.phase).not.toBe('failed');
      if (['typing','thinking','operation','banner','finishing'].includes(view.phase)) {
        expect(vi.getTimerCount()).toBeGreaterThan(0);
        vi.advanceTimersToNextTimer();
      } else {
        expect(view.token).toBeDefined();
        const reply = view.phase === 'continue' ? product.command.continueStory(null,view.token!)
          : product.command.submitStoryInput(null,view.token!);
        expect(reply.success).toBe(true);
      }
    }
    throw new Error('Authored Story exceeded bounded fixture budget');
  } finally { vi.useRealTimers(); }
}

it.each([false,true])('0576 product: full quote, first reward and timed restore retain the same golden outcomes (trace=%s)', async trace => {
  const factory = new IDBFactory();
  const opened: Product[] = [];
  try {
    const a = await open(factory,'vertical-commerce');
    opened.push(a);
    const imported = await importZip(a,mainFiles({authorVoucher:true}));
    const authored = await a.game.createAuthorEditingPack(imported);
    expect(authored.ok,authored.message).toBe(true);
    const main = authored.packRecordId!;
    const adopted = await a.game.applySavedConfiguration(plan(a,main),[await savedStamp(a,main)],true);
    expect(adopted.ok,adopted.message).toBe(true);
    expect(a.command.startNewGame(ID.init)).toBe(true);
    const before = a.command.quoteInit(ID.J);
    expect(before).toMatchObject({status:'blocked',reason:'InsufficientFunds',payment:{
      payable:false,accounts:[{rawBefore:15,missing:{units:'5000000',scale:6}}],
    }});
    expect(a.game.state.resources[ID.C]).toBe(15);
    expect(a.game.state.unlockedInits).not.toContain(ID.J);
    finishStoryEntry(a,ID.E1);
    expect(a.game.state.resources[ID.P]).toBe(EXPECTED.firstAward);
    finishStoryEntry(a,ID.E2,true);
    expect(a.game.state.resources[ID.P]).toBe(EXPECTED.firstAward);
    expect(a.game.state.storyLog.filter(row => row.settlementStoryId === ID.H).map(row => [row.entryId,row.wasFirst]))
      .toEqual([[ID.E1,true],[ID.E2,false]]);
    finishStoryEntry(a,ID.E3);
    expect(a.game.state.resources[ID.C]).toBe(20);
    const after = a.command.quoteInit(ID.J);
    if (after.status !== 'ready') throw new Error(after.reason);
    expect(after.terms.price).toHaveLength(2);
    let seenNotice = 0;
    const secondNotice = vi.fn();
    const stopObserve = a.game.eventBus.observe('resourceChanged',event => {
      if (event.resource === ID.C && event.delta < 0) {
        expect(event).toMatchObject({ oldValue:20, newValue:0 });
        expect(a.game.state.resources[ID.C]).toBe(0);
        seenNotice++;
        throw new Error('fixture display refused debit notification');
      }
    },'vertical display');
    const stopSecond = a.game.eventBus.observe('resourceChanged',event => {
      if (event.resource === ID.C && event.delta < 0) secondNotice(event);
    },'vertical second display');
    const confirmation = {accepted:after.terms};
    const paid = committed(a.command.purchaseInit(confirmation));
    expect(paid.result.payment.accounts).toMatchObject([{rawBefore:20,rawAfter:0}]);
    expect(paid.notificationWarnings).toEqual(expect.arrayContaining([
      expect.objectContaining({observer:'host/vertical display',code:'ObserverThrown',message:'fixture display refused debit notification'}),
    ]));
    expect(a.command.lookupCommand(paid.operationId)).toMatchObject({state:'committed',operationId:paid.operationId});
    expect(a.command.purchaseInit(confirmation)).toMatchObject({status:'committed',replayed:true,operationId:paid.operationId});
    expect(a.game.state.resources[ID.C]).toBe(0);
    expect(a.game.state.unlockedInits).toContain(ID.J);
    expect(seenNotice).toBe(1);
    expect(secondNotice).toHaveBeenCalledTimes(1);
    const history = a.game.getRecentCommerce();
    expect(history).toMatchObject([{
      operationId: paid.operationId, worldProgressId:a.game.state.worldProgressId,
      display:{kind:'init.purchase',initId:ID.J,ledger:[{
        before:{units:'20000000',scale:6}, charged:{units:'20000000',scale:6}, afterDirect:{units:'0',scale:6},
      }]},
    }]);
    stopObserve();
    stopSecond();

    // E3's actual authored +5 raises C to 20. The matching Trigger,
    // not this script, schedules the independent timed gain at frame 1.
    expect(a.game.state.totalFrames).toBe(0);
    expect((a.game.state.triggersCompleted ?? []).filter(key => key.includes(ID.voucherRule))).toHaveLength(1);
    const serial = 1; // this fixture has exactly one admitted timed grant.
    const witness = trace ? a.game.startEngineWitness({targets:[
      {kind:'resource',resource:ID.X},{kind:'rule',rule:ID.productionRule},
    ]}) : undefined;
    const tickFacts: [string, number, number][] = [];
    const stopTickFacts = a.game.eventBus.observe('resourceChanged',e => {
      if (e.resource === ID.X || e.resource === ID.Q) tickFacts.push([e.resource,e.oldValue,e.newValue]);
    });
    const amount = (frame: ReturnType<Product['command']['tick']>) => committed(frame).result.productions
      .find(row => row.resource === ID.X)?.amount;
    const first = a.command.tick();
    const second = a.command.tick();
    expect([amount(first),amount(second)]).toEqual(EXPECTED.deadline.each.slice(0,2));
    expect(committed(first).result.grants.requests).toMatchObject([{serial,status:'attached'}]);
    stopTickFacts();
    expect(tickFacts).toEqual([[ID.X,0,15],[ID.X,15,30],[ID.Q,0,1]]);
    expect(a.game.state.resources[ID.Q]).toBe(1);
    if (witness) {
      const read = a.game.listEngineWitness(witness);
      if (read.status !== 'ok') throw new Error(read.why);
      const productions = read.value.records.filter(row => row.purpose === 'production');
      expect(productions.map(row => [row.frame,row.result,row.outcome])).toEqual([[1,15,'committed'],[2,15,'committed']]);
      const production = productions[1];
      const settled = production.steps.find(step => step.kind === 'settle');
      if (settled?.kind !== 'settle' || !settled.fact) throw new Error('No committed production fact');
      expect(settled).toMatchObject({resource:ID.X,before:15,after:30,actual:15});
      expect(production.steps).toEqual(expect.arrayContaining([
        expect.objectContaining({kind:'fold',operand:10,contributedBy:expect.objectContaining({
          ownerDeclaration:expect.objectContaining({recordId:main,key:ID.spot,location:expect.objectContaining({kind:'file',path:'world/sorter.json',fileRevision:expect.any(Number)})}),
        })}),
        expect.objectContaining({kind:'fold',operand:5,contributedBy:expect.objectContaining({
          serial,rule:ID.voucher,effectiveRule:expect.objectContaining({recordId:main,key:ID.voucher,location:expect.objectContaining({kind:'file',path:'rules/production.json',fileRevision:expect.any(Number)})}),
        })}),
      ]));
      const awarded = read.value.records.find(row => row.purpose === 'rule'
        && row.steps.some(step => step.kind === 'effect' && step.target === ID.Q));
      expect(awarded).toMatchObject({frame:2,operation:production.operation,outcome:'committed',fact:settled.fact});
      expect(awarded?.steps).toContainEqual(expect.objectContaining({kind:'effect',op:'addResource',target:ID.Q,delta:1,result:'changed'}));
    }
    await a.game.persistProgress();
    const atTwo = (await a.db.read())!.progress;
    const savedWorld = currentWorld(atTwo.checkpoint);
    expect(atTwo.checkpoint.global.recentCommerce).toEqual(history);
    expect(savedWorld.effects.rows).toMatchObject([{serial,remainingFrames:1}]);
    expect(savedWorld.totalFrames).toBe(2);
    await close(a);
    const reopened = await open(factory,'vertical-commerce',false);
    opened.push(reopened);
    expect(reopened.started).toBe('restored');
    if (witness) expect(reopened.game.listEngineWitness(witness)).toEqual({status:'missing',why:'expired-scope'});
    expect(reopened.game.state.resources[ID.X]).toBe(30);
    expect(reopened.game.state.resources[ID.P]).toBe(EXPECTED.firstAward);
    expect(reopened.game.state.resources[ID.C]).toBe(0);
    expect(reopened.game.state.unlockedInits).toContain(ID.J);
    expect(reopened.game.getRecentCommerce()).toEqual(history);
    expect(reopened.command.lookupCommand(paid.operationId)).toEqual({state:'unknown'});
    const coldEvent = vi.fn();
    const stopCold = reopened.game.eventBus.observeAny(coldEvent);
    expect(reopened.command.purchaseInit(confirmation)).toMatchObject({status:'rejected',reason:'StaleCommerceBinding'});
    expect(reopened.command.quoteInit(ID.J)).toMatchObject({status:'blocked',reason:'AlreadyUnlocked'});
    expect(coldEvent).not.toHaveBeenCalled();
    expect(reopened.game.state.resources[ID.C]).toBe(0);
    expect(reopened.game.getRecentCommerce()).toEqual(history);
    stopCold();
    const last = [reopened.command.tick(),reopened.command.tick(),reopened.command.tick()];
    expect(last.map(amount)).toEqual(EXPECTED.deadline.each.slice(2));
    expect(last.flatMap(frame => committed(frame).result.grants.expired)).toEqual([serial]);
    expect(last.flatMap(frame => committed(frame).result.grants.requests)).toEqual([]);
    expect(reopened.game.state.resources[ID.X]).toBe(EXPECTED.deadline.total);
    expect(reopened.game.state.resources[ID.Q]).toBe(1);
    await reopened.game.persistProgress();
    expect(currentWorld((await reopened.db.read())!.progress.checkpoint).effects.rows).toEqual([]);
  } finally { for (const item of opened.reverse()) await close(item); }
},35_000);

it('0576 product: same adopted Map and Operation continue from real saved progress and the original random cursor', async () => {
  const factory = new IDBFactory();
  const opened: Product[] = [];
  try {
    const fresh = await open(factory,'vertical-activity');
    opened.push(fresh);
    const main = await importZip(fresh,mainFiles());
    const extras = await importZip(fresh,activityFiles());
    const adoption = await fresh.game.applySavedConfiguration(plan(fresh,main,extras),[],true);
    expect(adoption.ok,adoption.message).toBe(true);
    expect(fresh.command.startNewGame(ID.init)).toBe(true);
    const initialMap = fresh.command.startMap(ID.optionalMap);
    expect(initialMap.party).toEqual([{characterId:'shiroko',variantId:'Shiroko'}]);
    expect(initialMap.currentNodeId).toBe('entry');
    const desk = fresh.command.moveMap(initialMap.runId,'desk',initialMap.step);
    const definitions = fresh.game.operationEntry.getLaunchEntries();
    expect(definitions).toEqual(expect.arrayContaining([expect.objectContaining({eventId:ID.operation})]));
    const initial = fresh.game.operationEntry.start(ID.operation,['shiroko']);
    expect(initial.currentLocationId).toBe(ID.room);
    const commitOne = {runId:initial.runId,planVersion:initial.planVersion,
      selections:[{sceneActionId:'record',targetActorIds:[]}],cards:[]};
    const accepted = fresh.game.operationEntry.commitSceneActionBatch(commitOne);
    expect(fresh.game.operationEntry.commitSceneActionBatch({...commitOne,purchases:[]})).toMatchObject({
      operationId:accepted.operationId,replayed:true,
    });
    expect(() => fresh.game.operationEntry.commitSceneActionBatch({...commitOne,
      selections:[{sceneActionId:'copy-alt',targetActorIds:[]}],
    })).toThrow('StepConflict');
    const progressed = fresh.game.operationEntry.getSnapshot()!;
    expect(progressed.eventState.tracks).toEqual({log:1});
    expect(progressed.playerRouteState.playerCost).toBe(1);
    expect(progressed.resolutions).toHaveLength(1);
    await fresh.game.persistProgress();
    const current = applied(fresh).adoptionId;
    await close(fresh);
    const cold = await open(factory,'vertical-activity',false);
    opened.push(cold);
    expect(cold.started).toBe('restored');
    expect(applied(cold).adoptionId).toBe(current);
    expect(cold.game.mapRun.getSnapshot()).toEqual(desk);
    expect(cold.game.operationEntry.getSnapshot()).toEqual(progressed);
    expect(cold.game.operationEntry.commitSceneActionBatch(commitOne)).toMatchObject({
      operationId:accepted.operationId,replayed:true,
    });
    expect(cold.game.operationEntry.getSnapshot()).toEqual(progressed);
    const end = cold.command.moveMap(initialMap.runId,'exit',desk.step);
    expect(end.currentNodeId).toBe('exit');
    cold.game.operationEntry.commitSceneActionBatch({...commitOne,planVersion:progressed.planVersion});
    const continued = cold.game.operationEntry.getSnapshot()!;
    expect(continued.eventState.tracks).toEqual({log:2});
    expect(continued.playerRouteState.playerCost).toBe(0);
    expect(continued.resolutions).toHaveLength(2);
    expect(continued.random).toEqual(progressed.random);
    expect(cold.game.state.resources[ID.C]).toBe(15);
  } finally { for (const item of opened.reverse()) await close(item); }
},35_000);

it('0576 product: optional authored map parks on withdrawal, refuses a lookalike, and resumes exact origin after a cold reopen', async () => {
  const factory = new IDBFactory();
  const opened: Product[] = [];
  try {
    const fresh = await open(factory,'vertical-parked-map');
    opened.push(fresh);
    const main = await importZip(fresh,mainFiles());
    const original = await importZip(fresh,activityFiles());
    const wrongOrigin = await importZip(fresh,activityFiles(true));
    const adopted = await fresh.game.applySavedConfiguration(plan(fresh,main,original),[],true);
    expect(adopted.ok,adopted.message).toBe(true);
    expect(fresh.command.startNewGame(ID.init)).toBe(true);
    const first = fresh.command.startMap(ID.optionalMap);
    const before = fresh.command.moveMap(first.runId,'desk',first.step);
    await fresh.game.persistProgress();
    const prior = currentWorld((await fresh.db.read())!.progress.checkpoint);
    const active = prior.map;
    expect(active.kind).toBe('active');
    const removed = await fresh.game.applySavedConfiguration(plan(fresh,main),[],false);
    expect(removed.ok,removed.message).toBe(true);
    expect(fresh.game.mapRun.getSnapshot()).toBeNull();
    const absent = (await fresh.db.read())!;
    expect(fresh.game.getDevLogs().some(row => row.level === 'warning' && row.message.includes('已保留暂停的地图活动'))).toBe(true);
    const held = currentWorld(absent.progress.checkpoint);
    expect(held.worldProgressId).toBe(prior.worldProgressId);
    expect(held.map).toEqual({kind:'held',reason:'missing-content',material:active});
    await close(fresh);
    const cold = await open(factory,'vertical-parked-map',false);
    opened.push(cold);
    expect(cold.started).toBe('restored');
    expect(cold.game.mapRun.getSnapshot()).toBeNull();
    expect(await cold.db.read()).toEqual(absent);
    const reopenedInstance = cold.game.instanceId;
    await cold.game.restoreProgress();
    expect(cold.game.instanceId).not.toBe(reopenedInstance);
    expect(cold.game.getDevLogs().some(row => row.level === 'warning' && row.details?.includes(ID.optionalMap))).toBe(true);
    expect(cold.game.mapRun.getSnapshot()).toBeNull();
    expect(await cold.db.read()).toEqual(absent);
    const lookalike = await cold.game.applySavedConfiguration(plan(cold,main,wrongOrigin),[],false);
    expect(lookalike.ok,lookalike.message).toBe(true);
    expect(cold.game.mapRun.getSnapshot()).toBeNull();
    expect(currentWorld((await cold.db.read())!.progress.checkpoint).map)
      .toEqual({kind:'held',reason:'changed-content',material:active});
    const recovered = await cold.game.applySavedConfiguration(plan(cold,main,original),[],false);
    expect(recovered.ok,recovered.message).toBe(true);
    expect(cold.game.mapRun.getSnapshot()).toEqual(before);
    expect(currentWorld((await cold.db.read())!.progress.checkpoint).map).toEqual(active);
    expect(cold.game.state.resources[ID.C]).toBe(15);
    expect(cold.command.moveMap(first.runId,'exit',before.step).currentNodeId).toBe('exit');
  } finally { for (const item of opened.reverse()) await close(item); }
},35_000);

it('publishes restored Story presentation without starting the paused world clock', async () => {
  const factory = new IDBFactory();
  const initial = await open(factory,'vertical-paused-presentation');
  let reopened:Product|undefined;
  try {
    const main = await importZip(initial,mainFiles());
    expect(await initial.game.applySavedConfiguration(plan(initial,main),[],true)).toMatchObject({ok:true});
    expect(initial.command.startNewGame(ID.init)).toBe(true);
    const frame = initial.game.state.totalFrames;
    await initial.game.persistProgress();
    await close(initial);
    reopened = await open(factory,'vertical-paused-presentation',false);
    expect(reopened.started).toBe('restored');
    expect(reopened.game.running).toBe(false);
    // Same startup boundary used by main.ts after the application's UI has mounted.
    reopened.game.startColdDriver();
    expect(reopened.game.running).toBe(false);
    finishStoryEntry(reopened,ID.E1);
    expect(reopened.game.story.getPlaybackView().phase).toBe('idle');
    finishStoryEntry(reopened,ID.E3);
    expect(reopened.game.state.resources[ID.P]).toBe(EXPECTED.firstAward);
    expect(reopened.game.state.resources[ID.C]).toBe(20);
    expect(reopened.game.state.totalFrames).toBe(frame);
    expect(reopened.game.running).toBe(false);
  } finally {
    if (reopened) await close(reopened);
    else await close(initial);
  }
},35_000);

it('0576 product: an authored terminal Operation with unpaid obligations blocks source withdrawal and cold claim is exact-once', async () => {
  const factory = new IDBFactory();
  const opened: Product[] = [];
  try {
    const a = await open(factory,'vertical-terminal-operation');
    opened.push(a);
    const main = await importZip(a,mainFiles());
    const activity = await importZip(a,activityFiles(false,true));
    expect(await a.game.applySavedConfiguration(plan(a,main,activity),[],true)).toMatchObject({ok:true});
    expect(a.command.startNewGame(ID.init)).toBe(true);
    const initial = a.game.operationEntry.start(ID.operation,['shiroko']);
    const step = (version: number, sceneActionId = 'record') => ({
      runId:initial.runId,planVersion:version,selections:[{sceneActionId,targetActorIds:[]}],
    });
    const first = step(initial.planVersion);
    expect(a.game.operationEntry.claimOutcomeReward({runId:initial.runId,planVersion:initial.planVersion})).toMatchObject({status:'rejected',reason:'NotTerminal'});
    a.game.operationEntry.commitSceneActionBatch(first);
    a.game.operationEntry.commitSceneActionBatch(step(initial.planVersion+1));
    const last = step(initial.planVersion+2);
    const result = a.game.operationEntry.commitSceneActionBatch(last);
    const terminal = a.game.operationEntry.getSnapshot()!;
    expect(terminal).toMatchObject({status:'success',eventState:{tracks:{log:3}},playerRouteState:{playerCost:0},rewardClaim:null});
    expect(() => a.game.operationEntry.commitSceneActionBatch(first)).toThrow('StepExpired');
    expect(() => a.game.operationEntry.commitSceneActionBatch(step(last.planVersion,'copy-alt'))).toThrow('StepConflict');
    await a.game.persistProgress();
    const prior = (await a.db.read())!;
    expect(currentWorld(prior.progress.checkpoint).operation).toMatchObject({kind:'terminal',data:{run:{rewardClaim:null,lastAccepted:{operationId:result.operationId}}}});
    const beforeCredit = a.game.state.resources[ID.operationReward] ?? 0;
    const refusal = await a.game.applySavedConfiguration(plan(a,main),[],false);
    expect(refusal.ok).toBe(false);
    expect(await a.db.read()).toEqual(prior);
    expect(a.game.operationEntry.getSnapshot()).toEqual(terminal);
    expect(a.game.state.resources[ID.operationReward] ?? 0).toBe(beforeCredit);
    await close(a);
    const cold = await open(factory,'vertical-terminal-operation',false);
    opened.push(cold);
    expect(cold.started).toBe('restored');
    expect(cold.game.operationEntry.commitSceneActionBatch(last)).toMatchObject({operationId:result.operationId,replayed:true});
    expect(cold.game.operationEntry.getSnapshot()).toEqual(terminal);
    const claim = {runId:terminal.runId,planVersion:terminal.planVersion};
    const credits: [number,number][] = [];
    const stop = cold.game.eventBus.observe('resourceChanged',e => {
      if (e.resource === ID.operationReward) credits.push([e.oldValue,e.newValue]);
    });
    const won = committed(cold.game.operationEntry.claimOutcomeReward(claim));
    expect(won.result).toMatchObject({terminalKind:'success',award:{rawBefore:beforeCredit,rawAfter:beforeCredit+7}});
    expect(cold.game.operationEntry.claimOutcomeReward(claim)).toMatchObject({status:'committed',operationId:won.operationId,replayed:true});
    expect(cold.game.operationEntry.claimOutcomeReward({...claim,planVersion:claim.planVersion+1})).toMatchObject({
      status:'rejected',reason:'AlreadyClaimed',detail:{operationId:won.operationId},
    });
    stop();
    expect(credits).toEqual([[beforeCredit,beforeCredit+7]]);
    await cold.game.persistProgress();
    expect(currentWorld((await cold.db.read())!.progress.checkpoint).operation).toMatchObject({
      kind:'terminal',data:{run:{rewardClaim:{operationId:won.operationId}}},
    });
    await close(cold);
    const paid = await open(factory,'vertical-terminal-operation',false);
    opened.push(paid);
    expect(paid.started).toBe('restored');
    expect(paid.game.operationEntry.claimOutcomeReward(claim)).toMatchObject({status:'committed',operationId:won.operationId,replayed:true});
    expect(paid.game.state.resources[ID.operationReward]).toBe(beforeCredit+7);
    expect(paid.game.state.resources[ID.C]).toBe(15);
  } finally { for (const item of opened.reverse()) await close(item); }
},35_000);

it('0576 P5: runs one uninterrupted world through payment, timed gain, Operation hold, cover adoption and withdrawal', async () => {
  const factory = new IDBFactory();
  const opened: Product[] = [];
  try {
    const a = await open(factory,'vertical-full-loop-A');
    opened.push(a);
    const b = await open(factory,'vertical-full-loop-B');
    opened.push(b);
    const mainA = await importZip(a,mainFiles({authorVoucher:true}));
    const mainB = await importZip(b,mainFiles());
    const v = await importZip(a,activityFiles(false,true));
    const zipO = await importZip(a,coverFiles('r3'));
    const authored = await a.game.createAuthorEditingPack(zipO);
    expect(authored.ok).toBe(true);
    const o = authored.packRecordId!;
    const r3 = await savedStamp(a,o);
    expect(await a.game.applySavedConfiguration(plan(a,mainA),[],true)).toMatchObject({ok:true});
    expect(await b.game.applySavedConfiguration(plan(b,mainB),[],true)).toMatchObject({ok:true});
    expect(a.command.startNewGame(ID.init)).toBe(true);
    expect(b.command.startNewGame(ID.init)).toBe(true);
    const originalB = applied(b);
    expect(a.command.quoteInit(ID.J)).toMatchObject({status:'blocked',reason:'InsufficientFunds'});
    finishStoryEntry(a,ID.E1);
    finishStoryEntry(a,ID.E3);
    const authorized = a.command.quoteInit(ID.J);
    if (authorized.status !== 'ready') throw new Error(authorized.reason);
    committed(a.command.purchaseInit({accepted:authorized.terms}));
    const ledger = (p:Product) => [p.game.state.totalFrames,p.game.state.resources[ID.X]??0,p.game.state.resources[ID.P]??0,
      p.game.state.resources[ID.Q]??0,p.game.state.resources[ID.C]??0];
    const production = (p:Product) => committed(p.command.tick()).result.productions.find(row=>row.resource===ID.X)?.amount;
    expect([production(a),production(a)]).toEqual([15,15]);
    expect(ledger(a)).toEqual([2,30,7,1,0]);
    await a.game.persistProgress();
    const before = currentWorld((await a.db.read())!.progress.checkpoint);
    expect(before.effects.rows).toMatchObject([{remainingFrames:1}]);

    expect(await a.game.applySavedConfiguration(plan(a,mainA,v),[],false)).toMatchObject({ok:true});
    const started = a.game.operationEntry.start(ID.operation,['shiroko']);
    const request = {runId:started.runId,planVersion:started.planVersion,selections:[{sceneActionId:'record',targetActorIds:[]}]};
    const stored = a.game.operationEntry.commitSceneActionBatch(request);
    const activeRun = a.game.operationEntry.getSnapshot()!;
    await a.game.persistProgress();
    const active = currentWorld((await a.db.read())!.progress.checkpoint).operation;
    expect(active.kind).toBe('active');
    expect(await a.game.applySavedConfiguration(plan(a,mainA),[],false)).toMatchObject({ok:true});
    expect(a.game.operationEntry.getSnapshot()).toBeNull();
    expect(currentWorld((await a.db.read())!.progress.checkpoint).operation).toEqual({kind:'held',reason:'missing-content',material:active});
    const later = await a.game.advance(3);
    expect(later.totals).toContainEqual({resource:ID.X,actual:35});
    expect(ledger(a)).toEqual([5,65,7,1,0]);
    expect(a.game.operationEntry.getSnapshot()).toBeNull();

    expect(await a.game.applySavedConfiguration(plan(a,mainA,v),[],false)).toMatchObject({ok:true});
    expect(a.game.operationEntry.getSnapshot()).toEqual(activeRun);
    expect(a.game.operationEntry.commitSceneActionBatch(request)).toMatchObject({operationId:stored.operationId,replayed:true});
    for (const offset of [1,2]) a.game.operationEntry.commitSceneActionBatch({...request,planVersion:request.planVersion+offset});
    const done = a.game.operationEntry.getSnapshot()!;
    expect(done).toMatchObject({status:'success',eventState:{tracks:{log:3}},random:activeRun.random});
    const claim = {runId:done.runId,planVersion:done.planVersion};
    const credit = committed(a.game.operationEntry.claimOutcomeReward(claim));
    expect(credit.result.award.rawAfter).toBe(credit.result.award.rawBefore+7);
    expect(ledger(a)).toEqual([5,65,7,1,0]);

    expect(await a.game.applySavedConfiguration(plan(a,mainA,v,o),[r3],false)).toMatchObject({ok:true});
    expect(actualSpot(a,EXPECTED.r3.name,o,MOVED_SPOT).adoptionId).not.toBe(originalB.adoptionId);
    expect(production(a)).toBe(17);
    expect(ledger(a)).toEqual([6,82,7,1,0]);
    expect(await a.game.applySavedConfiguration(plan(a,mainA,v),[],false)).toMatchObject({ok:true});
    expect(production(a)).toBe(10);
    expect(ledger(a)).toEqual([7,92,7,1,0]);
    expect(ledger(b)).toEqual([0,0,0,0,15]);
    expect(production(b)).toBe(10);
    expect(ledger(b)).toEqual([1,10,0,0,15]);
    expect(applied(b)).toEqual(originalB);
    await a.game.persistProgress();
    const final = currentWorld((await a.db.read())!.progress.checkpoint);
    expect(final.worldProgressId).toBe(before.worldProgressId);
    expect(final.effects.rows).toEqual([]);
    expect(final.operation).toMatchObject({kind:'terminal',data:{run:{rewardClaim:{operationId:credit.operationId}}}});
  } finally { for (const item of opened.reverse()) await close(item); }
},35_000);

it('0561 an explicitly closed query can reopen the same installed report without reviving the old read handle',async()=>{
  const product=await open(new IDBFactory(),'query-close-reopen');
  try{
    const old=product.game.openAppliedContentQuery();
    if(!old) throw new Error('Expected an actual adopted Base report');
    const page=old.list({view:'declared'},{limit:1});
    if(page.status!=='ok'||!page.value.next) throw new Error('Expected a real author projection page');
    old.close();
    expect(old.list({view:'declared'},{limit:1,cursor:page.value.next})).toMatchObject({status:'stale'});
    const opened=product.game.openAppliedContentQuery();
    expect(opened).not.toBe(old);
    expect(opened?.scope).toEqual(old.scope);
    expect(opened?.list({view:'declared'},{limit:1})).toMatchObject({status:'ok',value:{rows:page.value.rows}});
    expect(opened?.list({view:'declared'},{limit:1,cursor:page.value.next})).toMatchObject({status:'stale'});
  }finally{await close(product);}
});

it('R2 author topology: only a formally adopted, saved two-file edge publishes both travel directions', async () => {
  const p = await open(new IDBFactory(), 'r2-author-topology');
  const pathA = 'world/a.json', pathB = 'world/b.json', pathInit = 'world/init.json';
  const prefix = 'vertical-edges:';
  const init = prefix + 'init:library';
  const a = prefix + 'area:a', b = prefix + 'area:b';
  const area = (id: string, adjacentAreaIds: string[]) => ({
    id, initId: init, name: id, description: '', defaultSpots: [], adjacentAreaIds,
  });
  const areas = (id: string, edges: string[]) => JSON.stringify({ areas: [area(id, edges)] });
  const selected = () => p.game.state.currentAreaId;
  try {
    const source = await importZip(p, [
      { path: 'datapack.json', content: JSON.stringify({
        name: 'Vertical Edges', modName: 'vertical-edges', version: '1', formatVersion: 2, dependencies: ['base'],
        definitions: [pathInit, pathA, pathB], order: { inits: [init], areas: [a, b] },
      }) },
      { path: pathInit, content: JSON.stringify({ inits: [{ id: init, name: 'library', description: '', defaultAreas: [a, b] }] }) },
      { path: pathA, content: areas(a, []) },
      { path: pathB, content: areas(b, []) },
    ]);
    const author = await p.game.createAuthorEditingPack(source);
    expect(author.ok, author.message).toBe(true);
    const id = author.packRecordId!;
    const config = plan(p, id);
    const initial = await p.game.applySavedConfiguration(config, [await savedStamp(p, id)], true);
    expect(initial.ok, initial.message).toBe(true);
    expect(p.command.startNewGame(init)).toBe(true);
    expect(selected()).toBe(a);
    expect(p.command.travelToArea(b)).toMatchObject({ status: 'rejected' });
    expect(selected()).toBe(a);
    const copy = await p.game.openAuthoringWorkingView(id);
    const before = await savedStamp(p, id);
    const bidirectional = p.game.workingCopies.writeFrom(copy, [
      { path: pathA, text: areas(a, [b]) }, { path: pathB, text: areas(b, [a]) },
    ]);
    await p.game.workingCopies.flush(bidirectional);
    const revision = await savedStamp(p, id);
    expect(revision.head).toBe(before.head + 1);
    expect(p.command.travelToArea(b)).toMatchObject({ status: 'rejected' });
    expect(selected()).toBe(a);
    const adoption = await p.game.applySavedConfiguration(config, [revision], false);
    expect(adoption.ok, adoption.message).toBe(true);
    expect(selected()).toBe(a);
    expect(committed(p.command.travelToArea(b)).result).toMatchObject({ fromAreaId: a, areaId: b, method: 'adjacent' });
    expect(selected()).toBe(b);
    expect(committed(p.command.travelToArea(a)).result).toMatchObject({ fromAreaId: b, areaId: a, method: 'adjacent' });
    expect(selected()).toBe(a);
  } finally { await close(p); }
}, 30_000);
