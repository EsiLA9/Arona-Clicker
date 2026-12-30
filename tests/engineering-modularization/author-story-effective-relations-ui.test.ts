// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { readWorkingProject } from '../../src/data-services/datapack/working-copy';
import type { StoryDef } from '../../src/data-services/contracts/story';
import { UIController } from '../../src/ui/controller/controller';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';

it('refreshes an observed Entry’s potential calls, reverse links and Flag table when unopened files are accepted, not saved', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  const store = new IndexedDbPackSnapshotStore('effective-story-relations', undefined, undefined, new IDBFactory());
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  const old = editorLayout.state;
  let ctrl: UIController | undefined;
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    game.applyEnabledPacks();
    const base = game.getRunningPackId('base')!;
    const fork = await game.createAuthorEditingPack(base, 'effective-relations');
    expect(fork.ok, fork.message).toBe(true);
    const record = fork.packRecordId!;
    const applied = await game.applyWorkspaceConfiguration({
      enabledIds: library.configuration().enabledIds.map(id => id === base ? record : id),
      order: library.configuration().order,
    }, true);
    expect(applied.ok, applied.message).toBe(true);
    const initial = await game.openAuthoringWorkingView(record);
    const source = await readWorkingProject(initial);
    const baseStory = source.definitions.find(row => row.table === 'stories')!.value as StoryDef;
    const a = 'base:storyEntry:relations_a', x = 'base:storyEntry:relations_x', y = 'base:storyEntry:relations_y';
    const b = 'base:story:relations_b', c = 'base:story:relations_c', d = 'base:story:relations_d';
    const path = 'story/relations-observed.json', unseen = 'story/relations-unseen.json';
    const story = (id: string, target?: string, flag?: string) => ({ ...baseStory, id, name: id, nodes: [
      ...(target ? [{ id: 'goto', type: 'transfer', transfer: { mode:'goto', storyId:target } }] : []),
      ...(flag ? [{ id: 'write', type:'operation', action:{kind:'localFlag',op:'set',name:flag} }] : []),
    ] });
    const entry = (id:string, storyId:string, callsA = false) => ({
      id, storyId, activation:{kind:'active'}, triggerCondition:{logic:'and',conditions:[]}, availableInits:[],
      ...(callsA ? { followUps: [{id:'next', waitFor:{kind:'next-enter-area',areaId:'base:area:schale_main'},
        outcome:{kind:'start-story-entry',storyEntryId:a}}] } : {}),
    });
    const external = (target: string, flag: string, caller: string) => JSON.stringify({
      stories:[story(b,target),story(c,undefined,flag),story(d,undefined,flag)],
      activeStories:[entry(x,b,caller===x),entry(y,b,caller===y)],
    });
    const seeded = game.workingCopies.writeFrom(initial, [
      { path, text:JSON.stringify({activeStories:[entry(a,b)]}), create:true },
      { path:unseen, text:external(c,'before-flag',x), create:true },
    ]);
    await game.workingCopies.flush(seeded);
    game.retireLegacyAuthoring();
    ctrl = new UIController(game,root,undefined,configuration);
    ctrl.editor.openStoryEditor(true);
    await vi.waitFor(() => expect(ctrl!.editor.openAuthorDeclaration(record, 'activeStories', a)).toBe(true), {timeout:4000});
    const left = ctrl.columns.node('editor-workbench/editor-explorer');
    const inspect = () => {
      ctrl!.flushUIUpdates();
      const rel=root.querySelector('[data-editor-key="neo-relations"]');
      const ids=(role:string)=>[...rel?.querySelectorAll<HTMLElement>('[data-reference-role="'+role+'"][data-neo-navigation]')??[]]
        .map(row=>JSON.parse(row.dataset.neoNavigation!).target.id as string);
      return {
        outgoing: ids('call'),
        incoming: ids('incoming'),
        flags: root.querySelector('[data-editor-key="neo-flags"]')?.textContent,
      };
    };
    await vi.waitFor(() => expect(inspect()).toMatchObject({ outgoing:expect.arrayContaining([c]), incoming:[x], flags:expect.stringContaining('before-flag') }), {timeout:4000});
    const active = ctrl.editor.browseInstances.activeId;
    const form = root.querySelector('[data-nv-key="storyId"]');
    expect(form).not.toBeNull();
    const savedRevision=game.workingCopies.savedRevision(record);
    const accepted = game.workingCopies.writeFrom(game.workingCopies.get(record)!, [{ path:unseen, text:external(d,'after-flag',y) }]);
    expect(game.workingCopies.get(record)).toBe(accepted);
    await vi.waitFor(() => expect(inspect()).toMatchObject({ outgoing:expect.arrayContaining([d]), incoming:[y], flags:expect.stringContaining('after-flag') }), {timeout:4000});
    expect(inspect().outgoing).not.toContain(c);
    expect(inspect().flags).not.toContain('before-flag');
    expect(game.workingCopies.savedRevision(record)).toBe(savedRevision);
    expect(ctrl.editor.browseInstances.activeId).toBe(active);
    expect(ctrl.columns.node('editor-workbench/editor-explorer')).toBe(left);
    expect(root.querySelector('[data-nv-key="storyId"]')).toBe(form);
  } finally {
    ctrl?.destroy(); game.dispose(); root.remove(); editorLayout.setView(old.view); localStorage.clear(); await store.close(); vi.unstubAllGlobals();
  }
}, 30_000);
