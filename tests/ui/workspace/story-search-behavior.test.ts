// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import type { StoryDef } from '../../../src/data-services/contracts/story';
import { workingDefinitionFiles } from '../../../src/data-services/datapack/working-definitions';
import { workingFileText } from '../../../src/data-services/datapack/working-copy';
import { UIController } from '../../../src/ui/controller/controller';
import { naviResults, type NaviRow } from '../../../src/ui/workspace/author-navi';
import { storySearchResults, storySearchToken, searchStorySubject } from '../../../src/ui/workspace/story-search';
import { editorLayout } from '../../../src/ui/workspace/editor-workspace';
import '../../../src/ui/runtime/service-definitions';

it('separates exact reference fields from display text and keeps equal resource IDs bound to their own source', () => {
  const id = 'test:story:arrival';
  const reference = 'test:story:follow_up';
  const def = { id, name: '来信', nodes: [
    { id:'dialog', type:'talklet', content: { kind:'narration', text: reference } },
    { id:'transfer', type:'transfer', transfer: { kind:'goto', storyId: reference } },
  ] } as unknown as StoryDef;
  const subject = { resourceKey: 'record-a', sourceKey: 'pack:a', id, kind: 'story' as const, label: def.name, definition: def };
  const other = { ...subject, resourceKey: 'record-b', sourceKey: 'pack:b', definition: { ...def, nodes: [] } };
  const both = storySearchResults([subject, other, subject], reference);
  expect([...both.keys()]).toEqual(['record-a', 'record-b']);
  expect(both.get('record-a')?.map(hit => hit.nodeId)).toEqual(['dialog']);
  expect(both.get('record-b')).toEqual([]);
  expect(searchStorySubject(subject, storySearchToken('ref:' + reference)).map(hit => hit.nodeId)).toEqual(['transfer']);
  expect(searchStorySubject(subject, storySearchToken('ref:test:story:follow'))).toEqual([]);
  const rows: NaviRow[] = [subject, other].map(s => ({ kind: 'story', label: s.label, value: s.id, source: s.sourceKey,
    path: '', storySearch: s }));
  expect(naviResults(rows, 'story', reference).map(row => row.source)).toEqual(['pack:a']);
  expect(naviResults(rows, 'story', 'ref:' + reference).map(row => row.source)).toEqual(['pack:a']);
});

it('cycles live authored Story matches via the retained request contract and invalidates after editing', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  const root = document.body.appendChild(document.createElement('main'));
  const previousLayout = editorLayout.state;
  let ctrl: UIController | undefined;
  try {
    await library.restore(store);
    await game.workingCopies.restore(store);
    const original = library.configuration();
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const edit = library.createEditingPack(base.id, undefined, 'search-behavior').pack;
    const configured = game.applyPackConfiguration({
      enabledIds: original.enabledIds.map(id => id === base.id ? edit.id : id), order: library.configuration().order,
    });
    expect(configured.ok).toBe(true);
    await configured.persistence;
    const copy = await game.openPackWorkingCopy(edit.id);
    const story = base.datapack.stories!.find(s => s.nodes.filter(node => node.type === 'talklet').length >= 3)!;
    const [first, second, third] = story.nodes.filter(node => node.type === 'talklet');
    const file = workingDefinitionFiles(copy, ['stories']).find(f => f.rows.some(r => r.id === story.id))!;
    const needle = '试验搜索-精确正文';
    const update = async (ids: readonly string[]) => {
      const latest = game.workingCopies.get(edit.id)!;
      const physical = latest.baseline.find(f => f.path === file.path)!;
      const json = JSON.parse(workingFileText(latest, physical));
      const value = json.stories.find((s: StoryDef) => s.id === story.id);
      value.nodes = story.nodes.map(n => n.type !== 'talklet' ? n : { ...n,
        content: { ...n.content, text: ids.includes(n.id) ? needle + ' · ' + n.id : n.content.text } });
      await game.workingCopies.flush(game.workingCopies.writeFrom(latest, [{ path: file.path, text: JSON.stringify(json) }]));
    };
    await update([first.id, second.id]);
    ctrl = new UIController(game, root, undefined, configuration);
    ctrl.enterInit('base:init:schale_office');
    ctrl.editor.openStoryEditor(true);
    const controller = ctrl;
    await vi.waitFor(() => expect(root.querySelector('[data-editor-explorer-tree-only] .editor-directory-tree')).toBeTruthy());
    expect(root.querySelector('[data-editor-explorer-control="source"],[data-editor-explorer-query]')).toBeNull();
    const service = controller.editor.workbench.explorer;
    const type = (value: string) => service.setQuery('story','stories',value);
    const openResult = () => controller.editor.storyEditor.openResourceRequest({
      origin: 'explorer-placement',
      resource: { providerKey:'story',kind:'story',id:story.id,resourceKey:JSON.stringify(['story',story.id,'pack:'+edit.id]) },
      sourceKey:'pack:'+edit.id,search:{channel:'stories',query:needle},
    });
    const current = () => root.querySelector<HTMLElement>('[data-story-search-current]');
    type(needle);
    service.rememberQuery('story','stories');
    expect(service.snapshot('story').recentQueries?.stories).toContain(needle);
    await vi.waitFor(() => {controller.flushUIUpdates(); expect(openResult()).toBe(true);}, {timeout:5000});
    await vi.waitFor(() => expect(current()?.dataset.storySearchNode).toBe(first.id));
    const tab = controller.editor.browseInstances.active!.id;
    expect(openResult()).toBe(true);
    await vi.waitFor(() => expect(current()?.dataset.storySearchNode).toBe(second.id));
    expect(controller.editor.browseInstances.active?.id).toBe(tab);
    expect(openResult()).toBe(true);
    await vi.waitFor(() => expect(current()?.dataset.storySearchNode).toBe(first.id));

    await update([third.id]);
    expect(openResult()).toBe(true);
    await vi.waitFor(() => expect(current()?.dataset.storySearchNode).toBe(third.id));
    type('');
    expect(service.query('story','stories')).toBe('');
    expect(root.querySelector('[data-editor-search-history]')).toBeNull();
    expect(root.querySelectorAll('.editor-directory-scroll-body')).toHaveLength(1);
  } finally {
    ctrl?.destroy(); game.dispose(); root.remove();
    editorLayout.setMode(previousLayout.mode); editorLayout.setView(previousLayout.view);
    localStorage.clear();
  }
}, 20_000);
