// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';

const OFFICE = 'base:init:schale_office';
const roots: HTMLElement[] = [];
const controllers: UIController[] = [];
const runtimes: ReturnType<typeof createAppRuntimeWithLibrary>['game'][] = [];

function controllerFor(game: typeof runtimes[number], root = document.body.appendChild(document.createElement('main'))) {
  roots.push(root);
  const controller = new UIController(game, root);
  controllers.push(controller);
  return controller;
}

async function fixture(authoring = true) {
  const { game, library } = createAppRuntimeWithLibrary();
  runtimes.push(game);
  if (authoring) {
    const storage = { load: async () => null, save: async () => {}, clear: async () => {},
      loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
    await library.restore(storage);
    await game.workingCopies.restore(storage);
  }
  loadDefaultDatapack(game);
  expect(game.inits.resumeInit(OFFICE)).toBe(true);
  return game;
}

function returnToGame(ctrl: UIController): void {
  const back = ctrl.root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="back"]');
  expect(back).not.toBeNull();
  back!.click();
}

afterEach(() => {
  controllers.splice(0).reverse().forEach(ctrl => ctrl.destroy());
  runtimes.splice(0).reverse().forEach(game => game.dispose());
  roots.splice(0).forEach(root => root.remove());
  vi.restoreAllMocks();
  localStorage.clear();
});

it('mounts each host once, drops queued work after destroy, and lets a fresh host mount on the same root', async () => {
  const game = await fixture();
  const left = controllerFor(game), right = controllerFor(game);
  const leftRender = vi.spyOn(left, 'render'), rightRender = vi.spyOn(right, 'render');
  left.mount(); left.mount(); right.mount();
  expect(leftRender).toHaveBeenCalledTimes(1);
  expect(rightRender).toHaveBeenCalledTimes(1);
  const leftRefresh = vi.spyOn(left, 'refreshChatPanel'), rightRefresh = vi.spyOn(right, 'refreshChatPanel');
  const playback = () => game.eventBus.publishObservation({ type: 'storyPlaybackChanged', owner: null });
  playback();
  await Promise.resolve();
  expect(leftRefresh).toHaveBeenCalledTimes(1);
  expect(rightRefresh).toHaveBeenCalledTimes(1);
  playback();
  left.scheduleRender();
  left.destroy(); left.destroy();
  await Promise.resolve();
  expect(leftRefresh).toHaveBeenCalledTimes(1);
  expect(rightRefresh).toHaveBeenCalledTimes(2);
  expect(leftRender).toHaveBeenCalledTimes(1);
  expect(left.root.childElementCount).toBe(0);
  const fresh = controllerFor(game, left.root);
  fresh.mount();
  const freshRefresh = vi.spyOn(fresh, 'refreshChatPanel');
  playback();
  await Promise.resolve();
  expect(freshRefresh).toHaveBeenCalledTimes(1);
  expect(rightRefresh).toHaveBeenCalledTimes(3);
});

it('releases subscriptions and bootstrap handles when mount throws, even if a cleanup fails', async () => {
  const game = await fixture();
  const broken = controllerFor(game), good = controllerFor(game);
  good.mount();
  const release = vi.fn();
  broken.ownBootstrapCleanup(release);
  broken.ownBootstrapCleanup(() => { throw new Error('cleanup failed'); });
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  const brokenRefresh = vi.spyOn(broken, 'refreshChatPanel');
  const goodRefresh = vi.spyOn(good, 'refreshChatPanel');
  vi.spyOn(broken, 'render').mockImplementation(() => {
    broken.toast.show('pending during failure');
    game.eventBus.publishObservation({ type: 'storyPlaybackChanged', owner: null });
    throw new Error('mount failed');
  });
  expect(() => broken.mount()).toThrow('mount failed');
  await Promise.resolve();
  expect(release).toHaveBeenCalledTimes(1);
  expect(logged).toHaveBeenCalledWith('界面资源释放失败', expect.objectContaining({ message: 'cleanup failed' }));
  expect(document.body.textContent).not.toContain('pending during failure');
  expect(brokenRefresh).not.toHaveBeenCalled();
  expect(goodRefresh).toHaveBeenCalledTimes(1);
});

it('keeps another editor session and the runtime checkpoint when one host exits, and releases only on the last real back click', async () => {
  const game = await fixture();
  const left = controllerFor(game), right = controllerFor(game);
  left.mount(); right.mount();
  const begin = vi.spyOn(game, 'beginWorkspaceAuthoring'), end = vi.spyOn(game, 'endWorkspaceAuthoring');
  left.openWorldBrowser(true); right.openWorldBrowser(true);
  expect(left.workbench.isOpen && right.workbench.isOpen).toBe(true);
  expect(begin).toHaveBeenCalledTimes(1);
  const survivingShell = right.root.querySelector('[data-editor-workspace]');
  returnToGame(left);
  expect(left.workbench.isOpen).toBe(false);
  expect(left.root.querySelector('[data-editor-workspace]')).toBeNull();
  expect(end).not.toHaveBeenCalled();
  expect(right.workbench.isOpen).toBe(true);
  expect(right.root.querySelector('[data-editor-workspace]')).toBe(survivingShell);
  left.destroy();
  expect(end).not.toHaveBeenCalled();
  returnToGame(right);
  expect(right.workbench.isOpen).toBe(false);
  expect(end).toHaveBeenCalledTimes(1);
  expect(right.root.querySelector('[data-workspace-frame="game"]')).not.toBeNull();
});

it('retains the visible editor and explains the failure when the runtime has no writable authoring port', async () => {
  const game = await fixture(false);
  const ctrl = controllerFor(game);
  ctrl.mount(); ctrl.openWorldBrowser(true);
  const shell = ctrl.root.querySelector('[data-editor-workspace]');
  returnToGame(ctrl);
  expect(ctrl.workbench.isOpen).toBe(true);
  expect(ctrl.root.querySelector('[data-editor-workspace]')).toBe(shell);
  expect(document.body.textContent).toContain('当前运行环境缺少工作文件应用能力');
});

it('does not restore a modal, notice, shell or inert flag from an exit result after the host was disposed', async () => {
  const game = await fixture();
  let rejectApply!: (error: Error) => void;
  const apply = vi.spyOn(game, 'applyWorkspaceConfiguration').mockImplementation(() => new Promise((_, reject) => { rejectApply = reject; }));
  const left = controllerFor(game), right = controllerFor(game);
  left.mount(); right.mount();
  left.openWorldBrowser(true); right.openWorldBrowser(true);
  left.closeEditorWorkspace(true);
  expect(apply).toHaveBeenCalledTimes(1);
  expect(left.root.inert).toBe(true);
  left.destroy();
  rejectApply(new Error('old exit failure'));
  await vi.waitFor(() => expect(left.root.inert).toBe(false));
  await Promise.resolve();
  expect(left.root.childElementCount).toBe(0);
  expect(right.workbench.isOpen).toBe(true);
  expect(document.body.textContent).not.toContain('old exit failure');
});
