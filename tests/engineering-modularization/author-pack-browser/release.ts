import type { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import type { PackManagerSnapshot, StoredPack } from '../../../src/data-services/datapack/pack-manager';
import type { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import type { preparePackImport } from '../../../src/data-services/datapack/pack-authoring-source';
import type { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import type { createRuntimeUiHost } from '../../../src/arona-clicker/runtime/runtime-ui-host';
import type { createRuntimeUiReadModel } from '../../../src/arona-clicker/runtime/runtime-ui-read-model';
import type { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import type { ImportExportService } from '../../../src/ui/utilities/import-export';
import type { changeWorkingDefinitions, createWorkingDefinitionFile, removeWorkingDefinitionFile, workingDefinitionFiles } from '../../../src/data-services/datapack/working-definitions';
import type { readWorkingProject, workingFileText } from '../../../src/data-services/datapack/working-copy';
import type { openPackWorkingFiles } from '../../../src/ui/workspace/pack-working-files';
import type { ModalManager } from '../../../src/ui/interaction/modal';
import type { prepareLibraryImport } from '../../../src/data-services/datapack/pack-editable-archive';
import type JSZip from 'jszip';

export async function exerciseRelease(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, readArchive: typeof prepareLibraryImport) {
  function check(value: unknown, message: string): asserts value {
    if (!value) throw new Error(message);
  }
  const open = async (key: string) => {
    const store = Store.openGameLibrary(key);
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    const runtime = new Runtime({ packageLibrary: library });
    await runtime.restorePackManager(store);
    await runtime.workingCopies.restore(store);
    return { store, library, runtime };
  };
  const owner = await open('release-work');
  const install = async (modName: string, files: Record<string, unknown>, dependencies: string[] = [], version = '1-edit') => {
    const manifest = { formatVersion: 2 as const, definitions: Object.keys(files).filter(path => path.endsWith('.json') && !path.startsWith('.author/')),
      order: Object.fromEntries(Object.values(files).flatMap(doc => (doc as { items?: { id: string }[] }).items?.map(item => ['items', [item.id]]) ?? [])), modName, name: modName, version, dependencies };
    const input = Object.entries({ 'datapack.json': manifest, ...files }).map(([path, value]) => ({
      path, kind: (path.endsWith('.json') ? 'json' : path.endsWith('.svg') ? 'asset' : 'other') as 'json' | 'asset' | 'other',
      bytes: new Blob([path.endsWith('.json') ? JSON.stringify(value) : String(value)]),
    }));
    return owner.runtime.registerEditableArchive({ manifest, baselineManifest: manifest, files: input, baseline: input,
      recovery: [], sourceRecordId: modName, sourceRevision: 0 }, version);
  };
  const mark = async (recordId: string, files: Record<string, string>) => {
    const view = await owner.library.previewAuthorFilePack(recordId);
    const path = '.author/release.json';
    const previous = view.files.find(file => file.path === path);
    return owner.library.saveAuthorFilePack(view, { expected: view.root!, files: [{
      path, expectedFileRevision: previous?.fileRevision ?? null,
      file: { path, kind: 'json', bytes: new Blob([JSON.stringify({ files })]) },
    }] });
  };
  const failure = async (id: string, pattern: RegExp) => {
    try { await owner.runtime.exportAuthorArchive(id, 'runtime'); }
    catch (error) { check(pattern.test(String(error)), String(error)); return; }
    throw new Error('Release should have failed: ' + pattern);
  };
  try {
    const itemPath = 'items/token.json';
    const item = { items: [{ id: 'release-dep:item:token', name: 'Token', description: '', rarity: 'common', type: 'key', maxStack: 1 }] };
    const picPath = 'pics/icon.json';
    const image = 'assets/icon.svg';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
    const notes = 'notes/design.md';
    const sharedNotes = 'assets/review.md';
    const fixed = '.author/groups/sample.json';
    const dropPath = 'dropTables/reward.json';
    const target = await install('release-target', {
      [dropPath]: { dropTables: [{ id: 'release-target:droptable:reward', maxRolls: 1,
        entries: [{ itemId: 'release-dep:item:token', weight: 1, min: 1, max: 1 }] }] },
      [picPath]: { pics: [{ id: 'release-target:item(pic):icon', src: 'zip:' + image }] },
      [image]: svg, [notes]: '# Design', [sharedNotes]: '# Review', [fixed]: { id: 'sample' },
    }, ['release-dep']);
    await failure(target, /缺少依赖.*release-dep/);
    const dep = await install('release-dep', { [itemPath]: item });
    await install('release-dep', { [itemPath]: item }, [], 'alternate');
    await failure(target, /依赖 release-dep 有多个版本/);
    const plan = { enabledIds: [dep, target], order: owner.runtime.getPackConfiguration().order };
    const first = await owner.runtime.applyWorkspaceConfiguration(plan, true);
    check(first.ok && owner.runtime.registry.dropTables.has('release-target:droptable:reward'), first.message);
    const firstRuntime = await owner.runtime.exportAuthorArchive(target, 'runtime');
    const firstZip = await readArchive(new Blob([new Uint8Array(firstRuntime.bytes)]));
    check(firstZip.kind === 'runtime' && firstZip.prepared.files.map(file => file.path).sort().join()
      === [dropPath, picPath, image, 'datapack.json'].sort().join(), 'default projection did not keep entities and asset bytes');
    check(await firstZip.prepared.files.find(file => file.path === image)?.bytes.text() === svg, 'asset bytes changed');
    const stopped = await owner.runtime.applyWorkspaceConfiguration({ ...plan, enabledIds: [dep] }, true);
    check(stopped.ok && !owner.runtime.getRunningPackId('release-target'), stopped.message);
    await install('unrelated-broken', { 'invalid.json': { bad: true } });

    // Release projection is a library-owned operation. An inactive record remains
    // publishable, not an available editor source. Keep the boundary explicit.
    check(!owner.runtime.getEditorPackSources().some(source => source.packRecordId === target), 'Stopped source became editable');
    await owner.runtime.previewAuthorFilePack(target).then(() => { throw new Error('Stopped source preview unexpectedly permitted'); }, error => { check(String(error).includes('未正式采用'), String(error)); });
    await mark(target, { [image]: 'exclude' });
    await failure(target, /pics\/icon.json#\/pics\/0\/src.*assets\/icon.svg/);
    await mark(target, { [notes]: 'allow' });
    await failure(target, /notes\/design.md.*assets\//);
    await mark(dep, { [itemPath]: 'exclude' });
    const targetRoot = await mark(target, { [sharedNotes]: 'allow', [notes]: 'exclude', [fixed]: 'allow' });
    await failure(target, /dropTables\/reward.json#.*release-dep:item:token.*release-dep@.*items\/token.json 已排除/);
    await mark(dep, { [itemPath]: 'allow' });

    const pin = owner.library.pinAuthorFiles.bind(owner.library);
    const peer = await open('release-work');
    try {
      owner.library.pinAuthorFiles = async ids => {
        const snapshots = await pin(ids);
        const view = snapshots.get(target)!;
        const marked = view.files.find(file => file.path === '.author/release.json')!;
        await peer.library.saveAuthorFilePack(view, { expected: view.root!, files: [{
          path: marked.path, expectedFileRevision: marked.fileRevision,
          file: { path: marked.path, kind: 'json', bytes: new Blob([JSON.stringify({ files: { [sharedNotes]: 'exclude' } })]) },
        }] });
        return snapshots;
      };
      const [state] = await owner.runtime.readPackWorkStates([target]);
      const release = await owner.runtime.exportAuthorArchive(target, 'runtime', { savedRevision: targetRoot.head, savedStamp: state.savedStamp! });
      check(release.savedRevision === targetRoot.head && release.report && release.report.inputs.some(input => input.recordId === dep && input.savedRevision === 2),
        'release report ignored the fixed dependency revision');
      const report = release.report.inputs.find(input => input.recordId === target)!;
      check(report.decisions.some(row => row.path === fixed && row.action === 'exclude' && row.reason === 'fixed')
        && report.decisions.some(row => row.path === sharedNotes && row.action === 'include' && row.reason === 'marked')
        && report.decisions.some(row => row.path === notes && row.action === 'exclude' && row.reason === 'marked'),
      'author decisions are missing from the report');
      owner.library.pinAuthorFiles = pin;
      const prepared = await readArchive(new Blob([new Uint8Array(release.bytes)]));
      check(prepared.kind === 'runtime' && prepared.prepared.files.some(file => file.path === sharedNotes)
        && !prepared.prepared.files.some(file => file.path.startsWith('.author/') || file.path === itemPath),
      'after-pin save replaced the release projection or bundled a dependency');
      const dependency = await owner.runtime.exportAuthorArchive(dep, 'runtime');
      const dependencyZip = await readArchive(new Blob([new Uint8Array(dependency.bytes)]));
      check(dependencyZip.kind === 'runtime', 'dependency must be importable');
      const fresh = await open('release-clean-import');
      try {
        const importedDep = await fresh.runtime.registerZipSource(dependencyZip.prepared);
        const importedTarget = await fresh.runtime.registerZipSource(prepared.prepared);
        const active = await fresh.runtime.applyWorkspaceConfiguration({
          enabledIds: [importedDep, importedTarget], order: fresh.runtime.getPackConfiguration().order,
        }, true);
        check(active.ok && fresh.runtime.registry.items.has('release-dep:item:token')
          && fresh.runtime.registry.dropTables.has('release-target:droptable:reward'), active.message);
      } finally { fresh.runtime.dispose(); await fresh.store.close(); }

      const editable = await owner.runtime.exportAuthorArchive(target, 'editing');
      const archive = await readArchive(new Blob([new Uint8Array(editable.bytes)]));
      check(archive.kind === 'editable' && [notes, sharedNotes, fixed, '.author/release.json']
        .every(path => archive.prepared.files.some(file => file.path === path)), 'editing archive lost author files');
      const legacy = await install('release-legacy', {
        'identity.json': { name: 'release-legacy', version: '1-edit' },
        'inventory.json': { items: [{ ...item.items[0], id: 'release-legacy:item:token' }] },
        [image]: svg, [sharedNotes]: '# Release note',
      }, [], '1-edit');
      await mark(legacy, { [sharedNotes]: 'allow' });
      const exportedLegacy = await owner.runtime.exportAuthorArchive(legacy, 'runtime');
      const parsedLegacy = await readArchive(new Blob([new Uint8Array(exportedLegacy.bytes)]));
      check(parsedLegacy.kind === 'runtime' && parsedLegacy.prepared.parsed.datapack.items[0]?.id === 'release-legacy:item:token'
        && parsedLegacy.prepared.files.map(file => file.path).sort().join() === [image, sharedNotes, 'inventory.json', 'identity.json', 'datapack.json'].sort().join()
        && parsedLegacy.prepared.parsed.manifest.definitions?.includes('inventory.json'),
      'release lost the declared file layout');
      const converted = await owner.runtime.convertAuthorPackToNormal(legacy);
      check(converted.ok && converted.report?.inputs[0]?.recordId === legacy
        && owner.runtime.getPackCatalog().entries.some(row => row.id === converted.packRecordId && row.editingMode === 'normal'),
      'ordinary-copy did not use the same release report and ZIP');
      const releasedId = converted.packRecordId!;
      check((await owner.store.readAuthorPack(releasedId))?.source.kind === 'released-archive'
        && owner.runtime.getPackCatalog().entries.find(row => row.id === releasedId)?.localCopy === 'release', 'release provenance was lost');
      const review = await owner.runtime.reviewPackRemoval(releasedId);
      check(review.allowed, 'released copy was protected unexpectedly');
      await owner.runtime.removePackFromDirectory(releasedId, { expectedToken: review.token });
      check(!await owner.store.readAuthorPack(releasedId) && await owner.store.readAuthorPack(legacy),
        'removing released copy changed its source');
      check(!(await owner.store.load())?.packs.some(row => row.id === releasedId), 'released copy reappeared in durable directory');
      const malformedId = await install('bad-annotation', { '.author/release.json': { files: { 'datapack.json': 'maybe' } } });
      await failure(malformedId, /\.author\/release.json.*datapack.json.*allow/);
    } finally {
      owner.library.pinAuthorFiles = pin;
      peer.runtime.dispose();
      await peer.store.close();
    }
  } finally { owner.runtime.dispose(); await owner.store.close(); }
}

