// @vitest-environment happy-dom
import '../../../src/ui/runtime/service-definitions';
import { ModalManager } from '../../../src/ui/interaction/modal';
import { EditorApplication } from '../../../src/ui/editor-application/application';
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

async function fixture(authoring = true, seedCatalog?: (library: ReturnType<typeof createAppRuntimeWithLibrary>['library']) => void) {
  const { game, library } = createAppRuntimeWithLibrary();
  runtimes.push(game);
  if (authoring) {
    const storage = { load: async () => null, save: async () => {}, clear: async () => {},
      loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
    await library.restore(storage);
    await game.workingCopies.restore(storage);
  }
  loadDefaultDatapack(game);
  seedCatalog?.(library);
  expect(game.inits.enterInit(OFFICE)).toBe(true);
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

it.each(['destroy', 'leave', 'leave-and-return', 'repaint'] as const)('owns the delayed new-game result through %s', async change => {
  const game = await fixture(false);
  let settled!: () => void;
  vi.spyOn(game, 'hasPersistentSession', 'get').mockReturnValue(true);
  const reset = vi.spyOn(game, 'resetSavedProgress').mockImplementation(() => new Promise<void>(resolve => { settled = resolve; }));
  const ctrl = controllerFor(game);
  ctrl.mount();
  ctrl.navigateToService('saves');
  ctrl.render();
  const notice = vi.spyOn(ctrl.toast, 'show');
  const resetButton = () => ctrl.root.querySelector<HTMLButtonElement>('[data-saves-action="reset"]')!;
  await vi.waitFor(()=>expect(resetButton()?.disabled).toBe(false));
  resetButton().click();
  expect(reset).not.toHaveBeenCalled();
  document.querySelector<HTMLButtonElement>('[data-modal-action="saves-confirm"]')!.click();
  expect(reset).toHaveBeenCalledTimes(1);

  if (change === 'destroy') ctrl.destroy();
  else if (change === 'leave' || change === 'leave-and-return') {
    ctrl.navigateToService('settings');
    ctrl.render();
    if (change === 'leave-and-return') {
      ctrl.navigateToService('saves');
      ctrl.render();
    }
  } else {
    // A redraw does not disown the action or let a fresh button issue a duplicate.
    ctrl.render();
    resetButton().click();
    document.querySelector<HTMLButtonElement>('[data-modal-action="saves-confirm"]')?.click();
    expect(reset).toHaveBeenCalledTimes(1);
  }

  settled();
  await new Promise<void>(resolve => setImmediate(resolve));
  expect(reset).toHaveBeenCalledTimes(1);
  if (change === 'repaint') {
    expect(ctrl.panelState.service).toBe('game');
    expect(ctrl.root.querySelectorAll('[data-next-selector-page]')).toHaveLength(1);
    expect(notice).toHaveBeenCalledWith('已彻底重置，回到世界线选择', 'info');
    return;
  }
  expect(ctrl.root.querySelector('[data-next-selector-page]')).toBeNull();
  expect(notice).not.toHaveBeenCalledWith('已彻底重置，回到世界线选择', 'info');
  if (change === 'destroy') expect(ctrl.root.childElementCount).toBe(0);
  else expect(ctrl.panelState.service).toBe(change === 'leave' ? 'settings' : 'saves');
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
  const acquire = vi.spyOn(game, 'acquireWorkspaceAuthoring');
  left.editor.openWorldBrowser(true); right.editor.openWorldBrowser(true);
  expect(left.editor.workbench.isOpen && right.editor.workbench.isOpen).toBe(true);
  expect(acquire).toHaveBeenCalledTimes(2);
  const survivingShell = right.root.querySelector('[data-editor-workspace]');
  returnToGame(left);
  expect(left.editor.workbench.isOpen).toBe(false);
  expect(left.root.querySelector('[data-editor-workspace]')).toBeNull();
  expect(right.editor.workbench.isOpen).toBe(true);
  expect(right.root.querySelector('[data-editor-workspace]')).toBe(survivingShell);
  left.destroy();
  returnToGame(right);
  expect(right.editor.workbench.isOpen).toBe(false);
  expect(right.root.querySelector('[data-next-area-page]')).not.toBeNull();
});

it('returns to a read-only session without requiring an adoption port', async () => {
  const game = await fixture(false);
  const ctrl = controllerFor(game);
  ctrl.mount(); ctrl.editor.openWorldBrowser(true);
  expect(ctrl.host.adoption).toBeUndefined();
  const adopt = vi.spyOn(game, 'applyWorkspaceConfiguration');
  returnToGame(ctrl);
  expect(ctrl.editor.workbench.isOpen).toBe(false);
  expect(adopt).not.toHaveBeenCalled();
  expect(ctrl.root.querySelector('[data-next-area-page]')).not.toBeNull();
});

it('does not restore a modal, notice, shell or inert flag from an exit result after the host was disposed', async () => {
  let pendingPack!: string;
  const game = await fixture(true, library => {
    pendingPack = library.createEmptyEditing({ modId: 'exit-pending', versionId: '1' }).pack.id;
  });
  let rejectApply!: (error: Error) => void;
  const apply = vi.spyOn(game, 'applyWorkspaceConfiguration').mockImplementation(() => new Promise((_, reject) => { rejectApply = reject; }));
  const left = controllerFor(game), right = controllerFor(game);
  left.mount(); right.mount();
  left.editor.openWorldBrowser(true); right.editor.openWorldBrowser(true);
  const draft = left.packConfiguration.read()!;
  expect(left.packConfiguration.move(draft.revision, game.getPackCatalog().entries, pendingPack, true, 1)).toBe('moved');
  left.openWorkspaceAdoption(true);
  const button = () => document.querySelector<HTMLButtonElement>('[data-modal-action="apply-datapack"]')!;
  await vi.waitFor(() => expect(button()?.disabled).toBe(false));
  button().click();
  expect(apply).toHaveBeenCalledTimes(1);
  expect(left.root.inert).toBe(true);
  left.destroy();
  rejectApply(new Error('old exit failure'));
  await vi.waitFor(() => expect(left.root.inert).toBe(false));
  await Promise.resolve();
  expect(left.root.childElementCount).toBe(0);
  expect(right.editor.workbench.isOpen).toBe(true);
  expect(document.body.textContent).not.toContain('old exit failure');
});

it.each(['back', 'destroy', 'paused'])('preserves the surviving player driver when the author leaves via %s', async mode => {
  const game = await fixture();
  const player = controllerFor(game), author = controllerFor(game);
  player.mount(); author.mount();
  if (mode === 'paused') game.stop(); else game.start();
  const running = game.running;
  expect(running).toBe(mode !== 'paused');
  author.editor.openWorldBrowser(true);
  expect(author.editor.workbench.isOpen).toBe(true);
  expect(game.running).toBe(false);
  const before = game.state.totalFrames;
  if (mode === 'back') returnToGame(author); else author.destroy();
  expect(player.root.isConnected).toBe(true);
  expect(game.running).toBe(running);
  if (running) {
    await vi.waitFor(() => expect(game.state.totalFrames).toBeGreaterThan(before), { timeout: 2500 });
  }
});

it('waits for the last editor and honors a deliberate driver stop during authoring', async () => {
  const game = await fixture();
  const player = controllerFor(game), first = controllerFor(game), second = controllerFor(game);
  player.mount(); first.mount(); second.mount(); game.start();
  first.editor.openWorldBrowser(true); second.editor.openWorldBrowser(true);
  expect(game.running).toBe(false);
  first.destroy(); first.destroy();
  expect(game.running).toBe(false);
  returnToGame(second);
  expect(game.running).toBe(true);
  second.editor.openWorldBrowser(true);
  game.stop();
  returnToGame(second);
  expect(game.running).toBe(false);
});


it('retires the game before the production shutdown callback releases authoring', async () => {
  const game = await fixture();
  const player = controllerFor(game), author = controllerFor(game);
  player.mount(); author.mount(); game.start();
  author.editor.openWorldBrowser(true);
  const oldDriver = vi.spyOn(game.sessionService, 'start');
  expect(game.running).toBe(false);
  game.dispose(() => {
    // Same ownership order as the host pagehide and startup failure callbacks:
    // UI disposal must happen without letting the last release revive this owner.
    author.destroy();
    expect(player.root.isConnected).toBe(true);
    expect(game.running).toBe(false);
    player.destroy();
  });
  expect(oldDriver).not.toHaveBeenCalled();
  expect(game.running).toBe(false);
});

it.each([false, true])('authorizing a candidate (new test = %s) only restores the appropriate owner', async startNewTest => {
  const game = await fixture();
  const player = controllerFor(game), author = controllerFor(game);
  player.mount(); author.mount(); game.start();
  const original = game.instanceId;
  const oldDriver = vi.spyOn(game.sessionService, 'start');
  author.editor.openWorldBrowser(true);
  const applied = await game.applyWorkspaceConfiguration(game.getPackConfiguration(), startNewTest);
  expect(applied.ok, applied.message).toBe(true);
  expect(game.instanceId).not.toBe(original);
  expect(game.running).toBe(false);
  author.destroy();
  expect(oldDriver).not.toHaveBeenCalled();
  expect(game.running).toBe(!startNewTest);
});

it('unwinds a partial subscription registration before a retry on that same live host',async()=>{
  const game=await fixture(false),ctrl=controllerFor(game);
  const observed=game.eventBus.observe.bind(game.eventBus);
  let calls=0;
  const observe=vi.spyOn(game.eventBus,'observe').mockImplementation((type,handler,options)=>{
    if(++calls===3)throw new Error('partial subscription');
    return observed(type,handler,options);
  });
  expect(()=>ctrl.bindEvents()).toThrow('partial subscription');
  observe.mockRestore();
  const refresh=vi.spyOn(ctrl,'refreshChatPanel');
  game.eventBus.publishObservation({type:'storyPlaybackChanged',owner:null});
  await Promise.resolve();
  expect(refresh).not.toHaveBeenCalled();
  ctrl.bindEvents();ctrl.bindEvents();
  ctrl.mount();
  game.eventBus.publishObservation({type:'storyPlaybackChanged',owner:null});
  await Promise.resolve();
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('cleans an early constructor attachment failure and allows the next host on the same root',async()=>{
  const game=await fixture(false);
  const root=document.body.appendChild(document.createElement('main'));roots.push(root);
  const install=vi.spyOn(EditorApplication.prototype,'installAuthorMarkdown').mockImplementationOnce(()=>{throw new Error('early attach failure');});
  const error=vi.spyOn(console,'error').mockImplementation(()=>{});
  expect(()=>new UIController(game,root)).toThrow('early attach failure');
  expect(error).not.toHaveBeenCalled();
  install.mockRestore();
  const ctrl=controllerFor(game,root);
  ctrl.mount();
  expect(root.childElementCount).toBeGreaterThan(0);
});

it('reports a real cleanup fault once, finishes later cleanups and preserves the constructor error',async()=>{
  const game=await fixture(false),root=document.body.appendChild(document.createElement('main'));roots.push(root);
  root.append(document.createElement('aside'));
  const failure=new Error('construction interrupted'),cleanupFailure=new Error('modal cleanup failed');
  vi.spyOn(EditorApplication.prototype,'installAuthorMarkdown').mockImplementationOnce(()=>{throw failure;});
  const dispose=ModalManager.prototype.dispose;
  vi.spyOn(ModalManager.prototype,'dispose').mockImplementationOnce(function(this:ModalManager){dispose.call(this);throw cleanupFailure;});
  const logged=vi.spyOn(console,'error').mockImplementation(()=>{});
  let thrown:unknown;try{new UIController(game,root);}catch(error){thrown=error;}
  expect(thrown).toBe(failure);
  expect(logged.mock.calls).toEqual([['界面资源释放失败',cleanupFailure]]);
  expect(root.childElementCount).toBe(0);
  const replacement=controllerFor(game,root);replacement.mount();expect(root.childElementCount).toBeGreaterThan(0);
});
