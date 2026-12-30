// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';
import { createDevNavigation, devNavigationRequestFromHash, devNavigationRequestFromSearch } from '../../../src/ui/development/dev-navigation';
import { setEditorWorkspaceView } from '../../../src/ui/workspace/editor-workspace';
import type { SurfaceStyleLoader } from '../../../src/ui/utilities/surface-styles';
import '../../../src/ui/runtime/service-definitions';

const cleanup: Array<() => void> = [];
function setup(styles?: SurfaceStyleLoader) {
  localStorage.clear();
  const { game, configuration } = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const controller = new UIController(game, root, styles, configuration);
  cleanup.push(() => { controller.destroy(); game.dispose(); root.remove(); });
  return { game, root, controller, nav: createDevNavigation(controller.developmentNavigationPort()) };
}
afterEach(() => { cleanup.splice(0).forEach(dispose => dispose()); localStorage.clear(); });

it('decodes short debug links without treating ID characters as commands', () => {
  expect(devNavigationRequestFromHash('#story/mod:a%2Fb%23c%3Fx%25?source=pack:test%2B1')).toEqual({
    page: 'story-editor', target: { kind: 'story', id: 'mod:a/b#c?x%' }, source: 'pack:test+1',
  });
  expect(devNavigationRequestFromHash('#entry/a?source=x&source=y')).toEqual({ page: '__invalid__' });
  expect(devNavigationRequestFromHash('#area/%ZZ')).toEqual({ page: '__invalid__' });
  expect(devNavigationRequestFromHash('#unrelated')).toBeUndefined();
});

it('replays a resource URL and returns to the exact live tab without creating a duplicate', async () => {
  const { nav, controller } = setup();
  const story = [...controller.game.registry.stories.values()][0]!;
  expect(await nav.navigate('#story/' + story.id)).toMatchObject({ ok: true });
  const link = nav.current().url!;
  expect(await nav.navigate(link)).toMatchObject({ ok: true, current: { resource: { id: story.id } } });
  const origin = nav.instances().find(row => row.active)!;
  expect(origin.url).toBe('#tab/' + origin.id);
  const area = [...controller.game.registry.areas.values()][0]!;
  expect(await nav.navigate('#area/' + area.id)).toMatchObject({ ok: true, current: { resource: { id: area.id } } });
  const count = nav.instances().length;
  expect(nav.current().instanceId).not.toBe(origin.id);
  expect(await nav.navigate(origin.url)).toMatchObject({ ok: true, current: { instanceId: origin.id } });
  expect(nav.instances()).toHaveLength(count);
  expect(nav.instances().find(row => row.active)).toMatchObject({ id: origin.id, recent: 1 });
  expect(await nav.navigate('#tab/missing')).toMatchObject({ ok: false, code: 'invalid-target', current: { instanceId: origin.id } });
});

it('uses the exact World source from the URL and never opens the runtime winner for a missing source', async () => {
  const { game, controller, nav } = setup();
  const pack = game.getRunningPackId?.('base');
  const entity = [...controller.game.registry.inits.values()].find(init => controller.game.registry.initOwnerOf?.(init.id) === 'base')!;
  expect(pack).toBeTruthy();
  expect(entity).toBeTruthy();
  expect(devNavigationRequestFromSearch('?devPage=world-editor&source=pack:missing')).toEqual({ page: '__invalid__' });
  const request = (source: string) => devNavigationRequestFromSearch('?' + new URLSearchParams({
    devPage: 'world-editor', kind: 'init', id: entity.id, source,
  }));
  expect(await nav.navigate(request('pack:'))).toMatchObject({ ok: false, code: 'invalid-request' });
  expect(await nav.navigate(request('pack:missing'))).toMatchObject({ ok: false, code: 'invalid-target' });
  expect(controller.editor.workbench.isOpen).toBe(false);
  expect(controller.editor.browseInstances.snapshot().instances).toHaveLength(0);
  expect(await nav.navigate(request('pack:' + pack))).toMatchObject({ ok: true,
    current: { status: 'ready', resource: { provider: 'world', kind: 'init', id: entity.id, source: 'pack:' + pack } } });
  expect(controller.editor.browseInstances.snapshot().instances).toHaveLength(1);
});

it('does not dispatch a delayed Story command after a real rail switch', async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const { controller, nav, root } = setup(surface => surface === 'story' ? gate : undefined);
  controller.editor.openWorldBrowser(true);
  const world = controller.editor.browseInstances.active;
  const story = [...controller.game.registry.stories.values()][0]!;
  const dispatch = vi.spyOn(controller.editor.storyEditor, 'navigateToTarget');
  const waiting = nav.navigate({ page: 'story-editor', target: { kind: 'story', id: story.id }, source: '' });
  expect(nav.current().status).toBe('navigating');
  root.querySelector<HTMLButtonElement>('[data-editor-work-type=datapacks]')!.click();
  expect(controller.editor.workbench.activeExplorerType).toBe('datapacks');
  release();
  expect(await waiting).toMatchObject({ ok: false, code: 'superseded', current: { status: 'ready' } });
  expect(dispatch).not.toHaveBeenCalled();
  expect(controller.editor.browseInstances.active).toBe(world);
  expect(controller.editor.workbench.activeExplorerType).toBe('datapacks');
  expect(controller.editor.browseInstances.snapshot().instances).toHaveLength(1);
});

it('opens a requested Entry directly and preserves it when an older stylesheet load rejects', async () => {
  let rejectOld!: (reason: Error) => void;
  const old = new Promise<void>((_resolve, reject) => { rejectOld = reject; });
  let loads = 0;
  const { controller, nav } = setup(surface => surface === 'story' && ++loads === 1 ? old : undefined);
  const story = [...controller.game.registry.stories.values()][0]!;
  const entry = [...controller.game.registry.storyEntries.values()][0]!;
  const a = nav.navigate({ page: 'story-editor', target: { kind: 'story', id: story.id } });
  const b = await nav.navigate({ page: 'story-editor', target: { kind: 'entry', id: entry.id }, source: '' });
  expect(b).toMatchObject({ ok: true, current: { resource: { provider: 'story', kind: 'entry', id: entry.id, source: '' } } });
  const active = controller.editor.browseInstances.active;
  rejectOld(new Error('late stylesheet rejection'));
  expect(await a).toMatchObject({ ok: false, code: 'superseded', current: { resource: { id: entry.id } } });
  expect(controller.editor.browseInstances.active).toBe(active);
  expect(controller.editor.browseInstances.snapshot().instances).toHaveLength(1);
});

it('returns across World, Story, and Entry with exact original label, query, unfold state and view', async () => {
  const { controller, nav, root } = setup();
  controller.editor.openWorldBrowser(true);
  const world = controller.editor.browseInstances.active!;
  const explorer = controller.editor.workbench.explorer;
  explorer.setQuery('world', 'world', 'unrelated filter');
  explorer.setExpanded('world', 'existing-open', true);
  expect(root.querySelector('[data-editor-workspace-view-select]')).toBeNull();
  setEditorWorkspaceView(root.querySelector<HTMLElement>('[data-editor-workspace]')!, ['left','right'], 'focus');
  const story = [...controller.game.registry.stories.values()][0]!;
  const entry = [...controller.game.registry.storyEntries.values()][0]!;
  expect(await nav.navigate({ page: 'story-editor', target: { kind: 'story', id: story.id }, source: '' })).toMatchObject({ ok: true });
  const storyTab = controller.editor.browseInstances.active!;
  expect(storyTab.id).not.toBe(world.id);
  explorer.setQuery('story', 'stories', 'must not matter to explicit reveal');
  explorer.setExpanded('story', 'story-user-open', true);
  expect(await nav.navigate({ page: 'story-editor', target: { kind: 'entry', id: entry.id }, source: '' })).toMatchObject({ ok: true });
  expect(controller.editor.browseInstances.active?.id).not.toBe(storyTab.id);
  const back = () => root.querySelector<HTMLButtonElement>('[data-editor-workspace-action=return-location]')!;
  expect(back().disabled).toBe(false);
  back().click();
  expect(controller.editor.browseInstances.active?.id).toBe(storyTab.id);
  expect(explorer.query('story', 'stories')).toBe('must not matter to explicit reveal');
  expect(explorer.isExpanded('story', 'story-user-open')).toBe(true);
  back().click();
  expect(controller.editor.browseInstances.active?.id).toBe(world.id);
  expect(controller.editor.workbench.activeExplorerType).toBe('world');
  expect(explorer.query('world', 'world')).toBe('unrelated filter');
  expect(explorer.isExpanded('world', 'existing-open')).toBe(true);
  expect(explorer.snapshot('story').reveal).toBeUndefined();
  expect(root.querySelector<HTMLElement>('[data-editor-workspace]')?.dataset.editorWorkspaceView).toBe('focus');
  expect(back().disabled).toBe(true);
  expect(controller.editor.returnWorkbenchLocation()).toBe(false);
});

it('rejects a lost placement before publishing the candidate, retaining route, mounted tab and selection', async () => {
  const { controller, nav, root } = setup();
  controller.editor.openWorldBrowser(true);
  const before = controller.editor.browseInstances.snapshot();
  const left = root.querySelector('[data-editor-explorer-pane]');
  const story = [...controller.game.registry.stories.values()][0]!;
  const baseProjection = controller.editor.workbench.explorerColumn.bind(controller.editor.workbench);
  const projection = vi.spyOn(controller.editor.workbench, 'explorerColumn').mockImplementation((...params) => {
    const spec = baseProjection(...params);
    return params[1] === 'story' ? { ...spec, revealedPlacement: undefined } : spec;
  });
  try {
    expect(await nav.navigate({ page: 'story-editor', target: { kind: 'story', id: story.id }, source: '' }))
      .toMatchObject({ ok: false, code: 'navigation-incomplete' });
    expect(controller.editor.browseInstances.snapshot()).toEqual(before);
    expect(controller.editor.workbench.activeExplorerType).toBe('world');
    expect(root.querySelector('[data-editor-explorer-pane]')).toBe(left);
    expect(controller.editor.returnWorkbenchLocation()).toBe(false);
  } finally { projection.mockRestore(); }
});
