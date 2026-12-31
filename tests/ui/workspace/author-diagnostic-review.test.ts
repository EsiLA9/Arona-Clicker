// @vitest-environment happy-dom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { setImmediate } from 'node:timers/promises';
import { Blob as NodeBlob } from 'node:buffer';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { createProductPackageLibrary } from '../../../src/arona-clicker/content/package-library';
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
const storyText = JSON.stringify({ stories: [{ id: story, name: 'Arrival', startContext: { type: 'area', areaId: 'scene:area:arrival' }, nodes: [] }] });

async function fixture(run: (ctx: {copy: Awaited<ReturnType<AronaClickerRuntime['openAuthoringWorkingView']>>; game: AronaClickerRuntime;
  ctrl: UIController; open: (owner?: () => boolean) => void; id: string }) => Promise<void>, bad: boolean | string = false,
  inspect?: (game: AronaClickerRuntime) => void, stories = storyText) {
  const library = createProductPackageLibrary();
  const game = new AronaClickerRuntime({ packageLibrary: library });
  const store = new IndexedDbPackSnapshotStore('ui-diagnostics', undefined, undefined, new IDBFactory());
  await game.restorePackManager(store);
  await game.workingCopies.restore(store);
  const created = await game.createEmptyAuthorEditingPack({ modId: 'scene', versionId: '1' });
  if (!created.ok || !created.packRecordId) throw Error(created.message);
  const id = created.packRecordId;
  const plan=library.configuration();
  const adopted=await game.applyWorkspaceConfiguration({enabledIds:[...plan.enabledIds,id],order:plan.order},true);
  expect(adopted.ok,adopted.message).toBe(true);
  const base = await game.openAuthoringWorkingView(id);
  const copy = game.workingCopies.writeFrom(base, [
    { path, create: true, text: typeof bad === 'string' ? bad : bad ? '{"activeStories": [' : JSON.stringify({ activeStories: [entry] }) },
    { path: 'stories/arrival.json', create: true, text: stories },
  ]);
  await game.workingCopies.flush(copy);
  const root = document.body.appendChild(document.createElement('div'));
  inspect?.(game);
  const ctrl = new UIController(game, root);
  const open = (owner = () => true) => openAuthorDiagnosticReview(ctrl.editor.createAuthorDiagnosticActions(), ctrl.workbenchContentRuntime!, id,
    library.configuration(), owner);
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
function chooseStory() {
  click('[data-diagnostic-repair]');
  const modal = select<HTMLDialogElement>('dialog[data-author-navi-dialog][open]')!;
  expect(modal).not.toBeNull();
  const search=modal.querySelector<HTMLInputElement>('input[type="search"]')!;
  search.value='Arrival';search.dispatchEvent(new Event('input',{bubbles:true}));
  const choices = [...modal.querySelectorAll<HTMLButtonElement>('[data-nv-value]')];
  choices.find(button => button.textContent?.includes(story))!.click();
  expect(select<HTMLElement>('[data-diagnostic-confirmation]')?.hidden).toBe(true);
  click('dialog[data-author-navi-dialog] [data-nv-confirm]');
}
const content = (game: AronaClickerRuntime, id: string, file = path) => {
  const copy = game.workingCopies.get(id)!;
  return workingFileText(copy, copy.baseline.find(row => row.path === file)!);
};

it('opens the exact malformed author source with no rebind to a readable sibling', async () => fixture(async ({ copy, game, id, open }) => {
  open();
  await vi.waitFor(() => expect(select('[data-diagnostic-location]')).not.toBeNull());
  const row = select('[data-diagnostic-location]')!.closest('li')!;
  expect(row.textContent).toContain('影响：');
  expect(row.textContent).toContain('下一步：');
  expect(row.querySelector('details')?.open).toBe(false);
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
  expect(select('[data-diagnostic-new-id]')).toBeNull();
  ctrl.modal.close();
  const prepare = async () => {
    open();
    await vi.waitFor(() => expect(select('[data-diagnostic-repair]')).not.toBeNull());
    chooseStory();
    expect(select('[data-diagnostic-plan]')?.textContent).toContain(path);
    expect(select('[data-diagnostic-plan]')?.textContent).toContain(story);
    expect(select('[data-diagnostic-plan]')?.textContent).not.toContain('/activeStories/0/storyId');
  };
  await prepare();
  ctrl.modal.close();
  expect(game.workingCopies.get(id)).toBe(copy);
  await prepare();
  const edited = game.workingCopies.writeFrom(copy, [{ path: 'stories/arrival.json', text: storyText + '\n' }]);
  await game.workingCopies.flush(edited);
  click('[data-diagnostic-action="accept-plan"]');
  expect(select('[data-diagnostic-review-status]')?.textContent).toContain('过期');
  expect(content(game, id)).toContain(absent);
  expect(game.workingCopies.get(id)).toBe(edited);
  ctrl.modal.close();
  await prepare();
  click('[data-diagnostic-action="accept-plan"]');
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
      click('[data-diagnostic-action="reload-report"]');
      await vi.waitFor(() => expect(select('[data-diagnostic-review-status]')?.textContent).toMatch(/这次检查发现|没有发现/));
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

it('refuses an unloaded package before opening review or reading its author content', async()=>fixture(async({game,ctrl})=>{
  const made=await game.createEmptyAuthorEditingPack({modId:'unloaded-proof',versionId:'1'});
  expect(made.ok,made.message).toBe(true);
  const id=made.packRecordId!;
  const query=vi.spyOn(game,'openWorkingContentQuery');
  const catalog=vi.spyOn(game,'getPackCatalog');
  try{
    openAuthorDiagnosticReview(ctrl.editor.createAuthorDiagnosticActions(),ctrl.workbenchContentRuntime!,id,game.getPackConfiguration(),()=>true);
    expect(select('[data-author-review-host]')).toBeNull();
    expect(query).not.toHaveBeenCalled();
    expect(catalog).not.toHaveBeenCalled();
    expect(game.workingCopies.get(id)).toBeUndefined();
  }finally{query.mockRestore();catalog.mockRestore();}
}));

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
  chooseStory();
  // Exercise the real acceptance button if it was mistakenly offered.
  if (select('[data-diagnostic-action="accept-plan"]:not(:disabled)')) {
    click('[data-diagnostic-action="accept-plan"]');
    await vi.waitFor(() => expect(select('[data-diagnostic-review-status]')?.textContent).toContain('已保存'));
  }
  expect(content(game, id)).toBe(authored);
  expect(game.workingCopies.get(id)).toBe(copy);
  expect(select('[data-diagnostic-action="accept-plan"]:not(:disabled)')).toBeNull();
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
  chooseStory();
  click('[data-diagnostic-action="accept-plan"]');
  await vi.waitFor(async () => expect(await disk()).toContain(story));
  expect((await game.previewAuthorFilePack(id)).root!.head).toBe(originalHead + 3);
}, authored));


const movedPath = 'stories/moved.json';

it.each([100, 1_000, 3_000])('collects move rows once per report for %s real Story declarations', async count => {
  const template = JSON.parse(storyText).stories[0];
  const source = JSON.stringify({ stories: Array.from({ length: count }, (_, index) =>
    ({ ...template, name: 'Searchable Story '+index, id: 'scene:story:scale_'+index })) });
  const pageVisits = vi.fn();
  await fixture(async ({ game, copy, id, open }) => {
    open();
    await vi.waitFor(() => expect(select('[data-diagnostic-ready]')).not.toBeNull());
    expect(pageVisits).not.toHaveBeenCalled(); // Diagnostics alone need no move search.
    click('[data-diagnostic-mode="move"]');
    const expectedPages = Math.ceil((count + 1) / 200); // +1 Entry in the same pinned author package
    expect(pageVisits).toHaveBeenCalledTimes(expectedPages);
    expect(document.querySelectorAll('[data-diagnostic-move-row]')).toHaveLength(40);
    const field = select<HTMLInputElement>('[data-diagnostic-move-query]')!;
    const input = (value: string) => {
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const broad = select('[data-diagnostic-move-row="0"]');
    field.dispatchEvent(new Event('compositionstart'));
    input('uncommitted composition');
    expect(select('[data-diagnostic-move-row="0"]')).toBe(broad);
    const text = 'ARRIVAL.JSON  SEARCHABLE scale_'+(count-1);
    field.value = text;
    field.dispatchEvent(new Event('compositionend'));
    const hit = select<HTMLButtonElement>('[data-diagnostic-move-row="0"]')!;
    expect(hit.textContent).toBe('Searchable Story '+(count-1));
    input(text + ' '); // Final input after composition and whitespace normalize to the same query.
    expect(select('[data-diagnostic-move-row="0"]')).toBe(hit);
    expect(pageVisits).toHaveBeenCalledTimes(expectedPages);
    hit.click();
    expect(select('[data-diagnostic-move-row="0"]')).toBe(hit);
    expect(hit.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(select('[data-diagnostic-move-path]'));
    expect(pageVisits).toHaveBeenCalledTimes(expectedPages);
    click('[data-diagnostic-mode="issues"]');
    click('[data-diagnostic-mode="move"]');
    expect(pageVisits).toHaveBeenCalledTimes(expectedPages);
    expect(select('[data-diagnostic-move-row="0"]')).toBe(hit);
    const edited = game.workingCopies.writeFrom(copy, [{ path, text:JSON.stringify({ activeStories:[{ ...entry, openingTitle:'New revision' }] }) }]);
    await game.workingCopies.flush(edited);
    input(text);
    expect(select('[data-diagnostic-move-list]')?.textContent).toContain('过期');
    expect(select('[data-diagnostic-move-row]')).toBeNull();
    expect(select<HTMLButtonElement>('[data-diagnostic-action="preview-move"]')?.disabled).toBe(true);
    expect(pageVisits).toHaveBeenCalledTimes(expectedPages);
    click('[data-diagnostic-action="reload-report"]');
    await vi.waitFor(() => expect(select('[data-diagnostic-ready]')).not.toBeNull());
    expect(select('[data-diagnostic-move-row="0"]')?.textContent).toBe('Searchable Story '+(count-1));
    expect(pageVisits).toHaveBeenCalledTimes(2 * expectedPages);
    expect(game.workingCopies.get(id)).toBe(edited);
  }, false, game => {
    const actual = game.openWorkingContentQuery.bind(game);
    vi.spyOn(game, 'openWorkingContentQuery').mockImplementation(async (...args) => {
      const result = await actual(...args);
      if (result.kind !== 'ready') return result;
      const query = result.query;
      return { ...result, query: {
        ...query,
        get closed() { return query.closed; },
        list(filter, page) {
          if (filter.view === 'declared') pageVisits(filter, page);
          return query.list(filter, page);
        },
      } };
    });
  }, source);
}, 30_000);

async function previewStoryMove(open: () => void) {
  open();
  await vi.waitFor(() => expect(select('[data-diagnostic-ready]')).not.toBeNull());
  click('[data-diagnostic-mode="move"]');
  const query = select<HTMLInputElement>('[data-diagnostic-move-query]')!;
  query.value = 'arrival';
  query.dispatchEvent(new Event('input', { bubbles: true }));
  expect(document.querySelectorAll('[data-diagnostic-move-row]')).toHaveLength(1);
  click('[data-diagnostic-move-row="0"]');
  const destination = select<HTMLInputElement>('[data-diagnostic-move-path]')!;
  destination.value = movedPath;
  destination.dispatchEvent(new Event('input', { bubbles: true }));
  click('[data-diagnostic-action="preview-move"]');
  expect(select('[data-diagnostic-plan]')?.textContent).toMatch(/stories\/arrival.json.*stories\/moved.json/);
}

it('moves one exact declaration when another file changes, then undoes only the move', async () => fixture(async ({ copy, game, open, id }) => {
  await previewStoryMove(open);
  expect(game.workingCopies.get(id)).toBe(copy);
  click('[data-diagnostic-action="clear-plan"]');
  expect(select<HTMLButtonElement>('[data-diagnostic-action="accept-plan"]')!.disabled).toBe(true);
  click('[data-diagnostic-action="preview-move"]');
  const unrelated = JSON.stringify({ activeStories:[{ ...entry, openingTitle:'另一个文件更新' }] });
  const edited = game.workingCopies.writeFrom(copy, [{ path, text:unrelated }]);
  await game.workingCopies.flush(edited);
  click('[data-diagnostic-action="accept-plan"]');
  await vi.waitFor(() => expect(select('[data-diagnostic-review-status]')?.textContent).toContain('更改已保存'));
  expect(JSON.parse(content(game, id, movedPath)).stories[0].id).toBe(story);
  expect(JSON.parse(content(game, id, 'stories/arrival.json')).stories).toEqual([]);
  expect(content(game, id)).toBe(unrelated);
  expect(game.workingCopies.get(id)?.revision).toBe(edited.revision + 1);
  const undone = game.workingCopies.undo(id)!.copy;
  expect(workingFileText(undone, undone.baseline.find(file => file.path === 'stories/arrival.json')!)).toBe(storyText);
  expect(content(game, id)).toBe(unrelated);
}));

it.each([
  ['source file', { path:'stories/arrival.json', text:storyText.replace('Arrival', 'Already revised') }],
  ['destination existence', { path:movedPath, create:true as const, text:'{"stories":[]}' }],
  ['a new duplicate of the logical target', { path:'stories/duplicate.json', create:true as const, text:storyText }],
])('requires a new move preview when %s changes', async (_name, change) => fixture(async ({ copy, game, open, id }) => {
  await previewStoryMove(open);
  const edited = game.workingCopies.writeFrom(copy, [change]);
  await game.workingCopies.flush(edited);
  click('[data-diagnostic-action="accept-plan"]');
  await vi.waitFor(() => expect(select('[data-diagnostic-review-status]')?.textContent).toContain('未写入'));
  expect(game.workingCopies.get(id)).toBe(edited);
  expect(content(game, id, 'stories/arrival.json')).toContain(story);
}));

it('does not move a declaration if its review closes during a fresh check', async () => fixture(async ({ copy, ctrl, game, open, id }) => {
  await previewStoryMove(open);
  const edited = game.workingCopies.writeFrom(copy, [{ path, text:JSON.stringify({ activeStories:[{ ...entry, openingTitle:'Updated' }] }) }]);
  await game.workingCopies.flush(edited);
  const fresh = game.openWorkingContentQuery.bind(game);
  let reached = false;
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const read = vi.spyOn(game, 'openWorkingContentQuery').mockImplementationOnce(async (...args) => {
    const opened = await fresh(...args);
    reached = true;
    await wait;
    return opened;
  });
  try {
    click('[data-diagnostic-action="accept-plan"]');
    await vi.waitFor(() => expect(reached).toBe(true));
    ctrl.modal.close();
    release();
    await setImmediate();
    expect(game.workingCopies.get(id)).toBe(edited);
    expect(content(game, id, 'stories/arrival.json')).toBe(storyText);
  } finally { release(); read.mockRestore(); }
}));
