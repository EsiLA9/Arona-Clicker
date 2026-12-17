// @vitest-environment happy-dom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { setImmediate } from 'node:timers/promises';
import { Blob as NodeBlob } from 'node:buffer';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { workingFileText } from '../../../src/data-services/datapack/working-copy';
import { openAuthorDiagnosticReview } from '../../../src/ui/workspace/author-diagnostic-review';
import { assertAuthorJsonRewrite, jsonSourceRange } from '../../../src/data-services/authoring/json-source';
import { UIController } from '../../../src/ui/controller/controller';

beforeEach(() => vi.stubGlobal("Blob", NodeBlob));
afterEach(() => vi.unstubAllGlobals());

const path = 'some/entry.json';
const absent = 'scene:story:absent';
const story = 'scene:story:arrival';
const entry = { id: 'scene:activestory:origin', storyId: absent, availableInits: [],
  triggerCondition: { type: 'AND', conditions: [] }, activation: { kind: 'active' } };
const storyText = JSON.stringify({ stories: [{ id: story, name: 'Arrival', startContext: { type: 'area', areaId: 'scene:area:arrival' }, stages: {}, nodes: [] }] });

async function fixture(run: (ctx: {copy: Awaited<ReturnType<AronaClickerRuntime['openAuthoringWorkingView']>>; game: AronaClickerRuntime;
  ctrl: UIController; open: (owner?: () => boolean) => void; id: string }) => Promise<void>, bad: boolean | string = false, inspect?: (game: AronaClickerRuntime) => void) {
  const library = new PackageLibrary({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
  const game = new AronaClickerRuntime({ packageLibrary: library });
  const store = new IndexedDbPackSnapshotStore('ui-diagnostics', undefined, undefined, new IDBFactory());
  await game.restorePackManager(store);
  await game.workingCopies.restore(store);
  const created = await game.createEmptyAuthorEditingPack({ modId: 'scene', versionId: '1' });
  if (!created.ok || !created.packRecordId) throw Error(created.message);
  const id = created.packRecordId;
  const base = await game.openAuthoringWorkingView(id);
  const copy = game.workingCopies.writeFrom(base, [
    { path, create: true, text: typeof bad === 'string' ? bad : bad ? '{"activeStories": [' : JSON.stringify({ activeStories: [entry] }) },
    { path: 'stories/arrival.json', create: true, text: storyText },
  ]);
  await game.workingCopies.flush(copy);
  const root = document.body.appendChild(document.createElement('div'));
  inspect?.(game);
  const ctrl = new UIController(game, root);
  const open = (owner = () => true) => openAuthorDiagnosticReview(ctrl, ctrl.workbenchContentRuntime!, id,
    { enabledIds: [id], order: library.configuration().order }, owner);
  try { await run({ copy, game, ctrl, open, id }); }
  finally { ctrl.modal.close(); ctrl.destroy(); game.dispose(); root.remove(); await store.close(); }
}
const select = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const click = (selector: string) => {
  const element = select<HTMLButtonElement>(selector);
  expect(element, selector).not.toBeNull();
  expect(element?.disabled, selector).toBe(false);
  element!.click();
};
function field(text: string) {
  const input = select<HTMLInputElement>('[data-diagnostic-new-id]')!;
  input.value = text; input.dispatchEvent(new Event('input', { bubbles: true }));
}
const content = (game: AronaClickerRuntime, id: string, file = path) => {
  const copy = game.workingCopies.get(id)!;
  return workingFileText(copy, copy.baseline.find(row => row.path === file)!);
};

it('opens the exact malformed author source with no rebind to a readable sibling', async () => fixture(async ({ copy, game, id, ctrl }) => {
  ctrl.openStoryEditor(true);
  click('[data-editor-work-type="pack-management"]');
  click(`[data-pack-select="${id}"]`);
  click(`[data-pack-diagnostic-review="${id}"]`);
  await vi.waitFor(() => expect(select('[data-diagnostic-location]')).not.toBeNull());
  const button = [...document.querySelectorAll<HTMLButtonElement>('[data-diagnostic-location]')]
    .find(node => node.parentElement?.textContent?.includes(path))!;
  expect(button).toBeDefined();
  button.click();
  await vi.waitFor(() => expect(select<HTMLSelectElement>('[data-working-file]')?.value).toBe(path));
  expect(select<HTMLTextAreaElement>('[data-working-text]')?.value).toBe('{"activeStories": [');
  expect(game.workingCopies.get(id)).toBe(copy);
}, true));

it('previews exact unresolved Entry reference, cancels without writes, refuses stale apply, and undoes the saved fix once', async () => fixture(async ({ copy, game, ctrl, open, id }) => {
  open();
  await vi.waitFor(() => expect(select('[data-diagnostic-repair]')).not.toBeNull());
  const position = select('[data-diagnostic-repair]')!.closest('li')!.querySelector<HTMLButtonElement>('[data-diagnostic-location]')!;
  position.click();
  const raw = select<HTMLTextAreaElement>('[data-working-text]')!;
  expect(raw.value.slice(raw.selectionStart, raw.selectionEnd)).toBe(JSON.stringify(absent));
  ctrl.modal.close();
  const prepare = async () => {
    open();
    await vi.waitFor(() => expect(select('[data-diagnostic-repair]')).not.toBeNull());
    click('[data-diagnostic-repair]');
    field(story);
    click('[data-diagnostic-preview]');
    expect(select('[data-diagnostic-plan]')?.textContent).toContain(path + '#/activeStories/0/storyId');
  };
  await prepare();
  ctrl.modal.close();
  expect(game.workingCopies.get(id)).toBe(copy);
  await prepare();
  const edited = game.workingCopies.writeFrom(copy, [{ path: 'stories/arrival.json', text: storyText + '\n' }]);
  await game.workingCopies.flush(edited);
  click('[data-modal-action="accept-plan"]');
  expect(select('[data-diagnostic-review-status]')?.textContent).toContain('过期');
  expect(content(game, id)).toContain(absent);
  expect(game.workingCopies.get(id)).toBe(edited);
  ctrl.modal.close();
  await prepare();
  click('[data-modal-action="accept-plan"]');
  await vi.waitFor(() => expect(select('[data-diagnostic-review-status]')?.textContent).toContain('已保存'));
  expect(content(game, id)).toContain(story);
  expect(game.workingCopies.get(id)!.revision).toBe(edited.revision + 1);
  const before = game.workingCopies.undo(id)!.copy;
  await game.workingCopies.flush(before);
  expect(content(game, id)).toContain(absent);
  expect(content(game, id, 'stories/arrival.json')).toBe(storyText + '\n');
}));

it('discards an older completed report that returns after an explicit reread', async () => {
  let firstReady = false;
  let release!: () => void;
  const waiting = new Promise<void>(ok => { release = ok; });
  await fixture(async ({ open }) => {
    open();
    try {
      await vi.waitFor(() => expect(firstReady).toBe(true));
      click('[data-modal-action="reload-report"]');
      await vi.waitFor(() => expect(select('[data-diagnostic-review-status]')?.textContent).toContain('报告 working:'));
      const newest = select('[data-diagnostic-review-status]')!.textContent;
      release(); await setImmediate();
      expect(select('[data-diagnostic-review-status]')!.textContent).toBe(newest);
    } finally { release(); vi.restoreAllMocks(); }
  }, false, game => {
    const original = game.openWorkingContentQuery.bind(game);
    vi.spyOn(game, 'openWorkingContentQuery').mockImplementationOnce(async (...args) => {
      const old = await original(...args);
      firstReady = true;
      await waiting;
      return old;
    });
  });
});

it('selects only the exact JSON Pointer, including escaped names; invalid or duplicate ancestors refuse selection', () => {
  const text = '{"a":"same","nest":[{"x/y~":"same"}]}';
  const range = jsonSourceRange(text, '/nest/0/x~1y~0')!;
  expect(range[0]).toBe(text.lastIndexOf('"same"'));
  expect(text.slice(...range)).toBe('"same"');
  expect(jsonSourceRange('{"a":{"x":1},"a":{}}', '/a/x')).toBeUndefined();
  expect(jsonSourceRange('{"a":[1,]}', '/a/0')).toBeUndefined();
  expect(jsonSourceRange(text, '/a~2')).toBeUndefined();
  expect(() => assertAuthorJsonRewrite('[{"a":1},{"a":2,"b":{"a":"x"}}]', 'normal.json')).not.toThrow();
  expect(() => assertAuthorJsonRewrite('{"nest":[{"a/b":1,"\\u0061/b":2}]}','edited.json'))
    .toThrow('[edited.json]#/nest/0/a~1b 重复属性');
  expect(() => assertAuthorJsonRewrite('{"a":1e1,"b":0.1000,"c":-200}','normal.json')).not.toThrow();
  for (const number of ['9007199254740993','1e9999','0.10000000000000001','-0']) {
    expect(() => assertAuthorJsonRewrite('{"precise":'+number+'}','edited.json')).toThrow('#/precise 数字');
  }
});

it.each([
  ['the selected field', JSON.stringify({ activeStories: [entry] }).replace('"storyId":', '"storyId":"scene:story:original","storyId":')],
  ['an unrelated nested escaped key', JSON.stringify({ activeStories: [entry] }).replace(
    '"kind":"active"', '"ki\\u006ed":"active","kind":"active"')],
])('refuses a lossy repair when %s is ambiguous, preserving the exact original bytes', async (_case, authored) => fixture(async ({ copy, game, ctrl, open, id }) => {
  open(); // Mount the real review in the selected synthetic package composition.
  await vi.waitFor(() => expect(select('[data-diagnostic-repair]')).not.toBeNull());
  click('[data-diagnostic-repair]');
  field(story);
  click('[data-diagnostic-preview]');
  // Exercise the real acceptance button if it was mistakenly offered.
  if (select('[data-modal-action="accept-plan"]:not(:disabled)')) {
    click('[data-modal-action="accept-plan"]');
    await vi.waitFor(() => expect(select('[data-diagnostic-review-status]')?.textContent).toContain('已保存'));
  }
  expect(content(game, id)).toBe(authored);
  expect(game.workingCopies.get(id)).toBe(copy);
  expect(select('[data-modal-action="accept-plan"]:not(:disabled)')).toBeNull();
  expect(select('[data-diagnostic-plan]')?.textContent).toContain(path);
  expect(select('[data-diagnostic-plan]')?.textContent).toContain('重复');
  const originalHead = (await game.previewAuthorFilePack(id)).root!.head;
  const disk = async () => (await game.previewAuthorFilePack(id)).files.find(file => file.path === path)!.bytes.text();
  expect(await disk()).toBe(authored);
  const original = select('[data-diagnostic-repair]')!.closest('li')!.querySelector<HTMLButtonElement>('[data-diagnostic-location]')!;
  original.click();
  const raw = select<HTMLTextAreaElement>('[data-working-text]')!;
  expect(raw.readOnly).toBe(false);
  expect(raw.value).toBe(authored);
  const replace = async (value: string) => {
    raw.value = value;
    raw.dispatchEvent(new Event('input', { bubbles:true }));
    click('[data-modal-action="save"]');
    await vi.waitFor(async () => expect(await disk()).toBe(value));
  };
  await replace(authored + '\n');
  expect((await game.previewAuthorFilePack(id)).root!.head).toBe(originalHead + 1);
  await replace(JSON.stringify({ activeStories: [entry] }));
  ctrl.modal.close();
  open();
  await vi.waitFor(() => expect(select('[data-diagnostic-repair]')).not.toBeNull());
  click('[data-diagnostic-repair]');
  field(story);
  click('[data-diagnostic-preview]');
  click('[data-modal-action="accept-plan"]');
  await vi.waitFor(async () => expect(await disk()).toContain(story));
  expect((await game.previewAuthorFilePack(id)).root!.head).toBe(originalHead + 3);
}, authored));
