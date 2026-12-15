import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import type { SaveData } from '../../../src/arona-clicker/contracts/runtime/save-data';
import type { CommandOutcome } from '../../../src/arona-clicker/contracts/runtime/command-outcome';
import { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import { writeZipArchive, type ArchiveEntry } from '../../../src/data-services/archive/archive-writer';
import { preparePackImport } from '../../../src/data-services/datapack/pack-authoring-source';
import { parsePackFromZipBuffer } from '../../../src/data-services/datapack/pack-parser';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { COVER_SPOT, coverFiles, EXPECTED, ID, mainFiles, MOVED_SPOT } from './fixture';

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
  return { ...product, store, started, command: createGameCommands(product.game), db:store.openAdoption<SaveData>() };
}
type Product = Awaited<ReturnType<typeof open>>;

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
  const current = adopted.report.index!.link!.chain('spots',ID.spot).slice(-1)[0]!;
  expect(adopted.report.index!.address(current)?.recordId).toBe(winningRecord);
  if (physicalPath !== undefined) expect(current.record.source.path).toBe(physicalPath);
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
    const originalB = actualSpot(b,EXPECTED.M.name,mainB);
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
    const changed = await a.game.applySavedConfiguration(adoptedA,[r2],false);
    expect(changed.ok,changed.message).toBe(true);
    const appliedR2 = actualSpot(a,EXPECTED.r2.name,record,COVER_SPOT);
    expect(appliedR2.adoptionId).not.toBe(originalA.adoptionId);
    expect(a.game.state.resources[ID.X]).toBe(10);
    expect(produce(a)).toBe(13);

    const move = a.game.workingCopies.writeFrom(edited,[
      {path:COVER_SPOT,text:null},{path:MOVED_SPOT,text:storedText('r3',MOVED_SPOT),create:true},
    ]);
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
    expect(produce(a)).toBe(17);
    expect(a.game.state.resources[ID.X]).toBe(40);
    expect(a.game.state.resources[ID.Q]).toBe(1);
    expect(b.game.state.resources[ID.X]).toBe(10);
    expect(b.game.state.resources[ID.Q] ?? 0).toBe(0);
    expect(applied(b).adoptionId).toBe(originalB.adoptionId);

    await a.game.persistProgress();
    const lastGood = await a.db.read();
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
    expect(produce(cold)).toBe(10);
    expect(cold.game.state.resources[ID.X]).toBe(50);
    expect(cold.game.state.resources[ID.Q]).toBe(1);
    expect(applied(b).adoptionId).toBe(originalB.adoptionId);
  } finally { for (const item of opened.reverse()) await close(item); }
}, 35_000);
