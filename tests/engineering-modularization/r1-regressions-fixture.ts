import { declarationOrder } from '../../src/data-services/datapack/declarations';
import { writeZipArchive } from '../../src/data-services/archive/archive-writer';
import type { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import type { StoredPack } from '../../src/data-services/datapack/pack-manager';
// Shared setup for the split happy-dom authoring regression suites.
import { updateScope } from '../../src/data-services/datapack/manifest-scope';
import { afterEach, expect, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { type PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';
import { workingFileText, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { UIController } from '../../src/ui/controller/controller';
import * as workingCopyModule from '../../src/data-services/datapack/working-copy';
import '../../src/ui/runtime/service-definitions';

/** For scenarios explicitly exercising multi-table source files, provide that authored layout. */
export async function openSingleFileFixture(game: AronaClickerRuntime, recordId:string, source:StoredPack) {
  const images = await Promise.all(source.images.map(async ({ path, url }) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Fixture asset unavailable: ' + path);
    return { path, content: new Uint8Array(await response.arrayBuffer()) };
  }));
  const zip = await writeZipArchive({entries:[
    {path:'datapack.json',content:JSON.stringify({...source.manifest,formatVersion:2,definitions:['content.json'],order:declarationOrder(source.datapack)})},
    {path:'content.json',content:JSON.stringify(source.datapack)},
    ...images,
  ]});
  return game.openPackWorkingCopy(recordId,new Blob([new Uint8Array(zip)]));
}

export function declareFixtureFiles(copy: PackWorkingCopy): void {
  const root = copy.baseline.find(file => file.path === 'datapack.json')!;
  const manifest = JSON.parse(workingCopyModule.workingFileText(copy, root));
  const updated = updateScope({ ...manifest, definitions: [], order: {} }, copy.baseline.map(file => ({
    path: file.path, after: workingCopyModule.workingFileText(copy, file),
  })));
  Object.assign(root, { content: JSON.stringify(updated) });
}

export function controlledStore() {
  let fail!: (error: Error) => void;
  let complete!: () => void;
  let entered!: () => void;
  const writing = new Promise<void>(resolve => { entered = resolve; });
  const snapshots: PackManagerSnapshot[] = [];
  const save = vi.fn(async (snapshot: PackManagerSnapshot) => { snapshots.push(snapshot); });
  save.mockImplementationOnce(snapshot => new Promise<void>((resolve, reject) => {
    complete = () => { snapshots.push(snapshot); resolve(); };
    fail = reject;
    entered();
  }));
  return {
    writing, snapshots, save,
    fail: () => fail(new Error('store unavailable')),
    complete: () => complete(),
    store: { load: async () => null, save, clear: async () => {} },
  };
}

export function app() {
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const controller = new UIController(game, root, undefined, configuration);
  const click = (selector: string) => {
    const button = document.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull();
    button!.click();
  };
  return { game, configuration, library, root, controller, click };
}

export function loadEditingPack(game: ReturnType<typeof createAppRuntimeWithLibrary>['game'],
  library: ReturnType<typeof createAppRuntimeWithLibrary>['library'], originalId: string, editingId: string) {
  const current = library.configuration();
  expect(game.applyPackConfiguration({ ...current,
    enabledIds: current.enabledIds.map(id => id === originalId ? editingId : id) }).ok).toBe(true);
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  localStorage.clear();
});
