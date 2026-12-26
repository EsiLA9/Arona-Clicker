// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

const id = 'base:init:schale_office';
const purchase = '[data-init-purchase="' + id + '"]';
const view = '[data-init="' + id + '"]:not([data-init-confirm])';
const enter = '[data-init="' + id + '"][data-init-confirm]';

function lobby(run: (ui: UIController, game: ReturnType<typeof createAppRuntimeWithLibrary>['game']) => void) {
  const { game, configuration } = createAppRuntimeWithLibrary();
  loadDefaultDatapack(game);
  const root = document.body.appendChild(document.createElement('main'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const mute = vi.spyOn(console,'debug').mockImplementation(() => {});
  try {
    expect(game.state.activeInit).toBe('');
    ctrl.mount();
    run(ctrl, game);
  } finally {
    ctrl.destroy();
    game.dispose();
    root.remove();
    mute.mockRestore();
  }
}

function button(ui: UIController, selector: string) {
  const el = ui.root.querySelector<HTMLButtonElement>(selector);
  expect(el, selector).not.toBeNull();
  return el!;
}

it('makes the fresh lobby purchase actionable and enters only after the preview confirmation', () => lobby((ui, game) => {
  ui.selectorPage.select({kind:'init',entityId:id});
  button(ui, purchase).click();
  expect(game.state.unlockedInits).toContain(id);
  expect(game.state.activeInit).toBe('');
  button(ui, view).click();
  expect(ui.selectorPage.previewedInitId).toBe(id);
  expect(game.state.activeInit).toBe('');
  button(ui, '[data-selector-init-overview-back]').click();
  expect(ui.selectorPage.previewedInitId).toBeNull();
  button(ui, view).click();
  button(ui, enter).click();
  expect(game.state.activeInit).toBe(id);
}));

it('binds a replacement lobby to its new generation without granting detached or destroyed controls authority', () => lobby((ui, game) => {
  ui.selectorPage.select({kind:'init',entityId:id});
  const old = ui.getCurrentSurfaceToken();
  const stale = button(ui, purchase);
  ui.render();
  const now = ui.getCurrentSurfaceToken();
  expect(ui.isSurfaceCurrent(old)).toBe(false);
  expect(ui.isSurfaceCurrent(now)).toBe(true);
  expect(stale.isConnected).toBe(false);
  stale.click();
  expect(game.state.unlockedInits).not.toContain(id);
  button(ui, purchase).click();
  expect(game.state.unlockedInits).toContain(id);
  const prior = ui.getCurrentSurfaceToken();
  ui.destroy();
  expect(ui.isSurfaceCurrent(prior, false)).toBe(false);
}));

it('retains the real atlas while viewing a world line, and only confirms entry explicitly', () => lobby((ui, game) => {
  ui.requestThemePipeline(true);
  expect(ui.root.querySelector('[data-next-selector-page]')).not.toBeNull();
  expect(button(ui,'[data-selector-level-back]').disabled).toBe(true);
  ui.selectorPage.select({kind:'init',entityId:id});
  const graph=ui.root.querySelector('[data-selector-graph-viewport]');
  expect(graph).not.toBeNull();
  const toggle=button(ui,'[data-selector-workbench-toggle]');
  const icon=toggle.querySelector('svg');
  expect(icon).not.toBeNull();
  toggle.click();
  expect(toggle.getAttribute('aria-label')).toBe('展开详情');
  expect(ui.root.querySelector('[data-selector-workbench]')?.hasAttribute('hidden')).toBe(true);
  toggle.click();
  expect(toggle.getAttribute('aria-label')).toBe('收起详情');
  expect(toggle.querySelector('svg')).toBe(icon);
  button(ui,purchase).click();
  button(ui,view).click();
  expect(ui.root.querySelector('[data-next-selector-page]')?.getAttribute('data-next-selector-mode')).toBe('overview');
  expect(ui.root.querySelector('[data-next-selector-background]')?.getAttribute('data-next-selector-target')).toBe(id);
  expect(ui.root.querySelector('[data-selector-graph-viewport]')).toBe(graph);
  expect(game.state.activeInit).toBe('');
  button(ui,'[data-selector-level-back]').click();
  expect(ui.root.querySelector('[data-next-selector-page]')?.getAttribute('data-next-selector-mode')).toBe('atlas');
  expect(ui.root.querySelector('[data-selector-graph-viewport]')).toBe(graph);
  button(ui,view).click();
  button(ui,enter).click();
  expect(game.state.activeInit).toBe(id);
  expect(ui.root.querySelector('[data-next-selector-page]')).toBeNull();
  ui.requestThemePipeline(false);
}));


it('keeps selector kind, first paint and actual host identity aligned across both renderer choices',()=>lobby((ui)=>{
  ui.requestThemePipeline(true);
  expect(ui.mountedSelector).toMatchObject({kind:'selector',renderer:'next',source:'lobby',currentKind:'init'});
  const staleNode=ui.root.querySelector<SVGElement>('[data-init-select]')!;
  ui.renderGlobalEnhancementSelect();
  const identity=ui.mountedSelector!;
  expect(identity).toMatchObject({kind:'selector',renderer:'next',source:'lobby',currentKind:'global-enh'});
  const enhancement=identity.selection!.entityId;
  expect(identity.selection).toEqual({kind:'global-enh',entityId:enhancement});
  const display=ui.createNextGamePageContext().next!.input.display;
  expect(display).toMatchObject({mode:'selector',selectorKind:'global-enh',focusId:enhancement});
  expect(ui.root.querySelector('[data-next-selector-background]')?.getAttribute('data-next-selector-target')).toBe(enhancement);
  staleNode.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  expect(identity.selection).toEqual({kind:'global-enh',entityId:enhancement});
  const shell=ui.root.querySelector<HTMLElement>('[data-next-selector-page]')!;
  shell.removeAttribute('data-next-selector-page');
  expect(ui.gamePageRenderer).toBe('next');
  shell.setAttribute('data-next-selector-page','');
  ui.requestThemePipeline(false);
  expect(ui.mountedSelector).toMatchObject({kind:'selector',renderer:'legacy',source:'lobby',selection:{kind:'global-enh',entityId:enhancement}});
  expect(ui.root.querySelector('[data-next-selector-page]')).toBeNull();
  ui.requestThemePipeline(true);
  expect(ui.mountedSelector).toMatchObject({kind:'selector',renderer:'next',selection:{kind:'global-enh',entityId:enhancement}});
  expect(ui.root.querySelectorAll('[data-next-game-hud]')).toHaveLength(1);
  expect(ui.root.querySelectorAll('[data-next-selector-background]')).toHaveLength(1);
  ui.requestThemePipeline(false);
}));

it('releases a partially bound native selector and recovers Legacy without forgetting the Next preference',()=>lobby(ui=>{
  const nativeBind=ui.selectorPage.bindStage.bind(ui.selectorPage);
  const bind=vi.spyOn(ui.selectorPage,'bindStage').mockImplementationOnce(()=>{
    nativeBind();throw Error('injected native selector bind failure');
  });
  const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  try{
    ui.requestThemePipeline(true);
    expect(ui.gamePagePreference).toBe('next');
    expect(ui.mountedSelector).toMatchObject({kind:'selector',renderer:'legacy',preference:'next',source:'lobby'});
    expect(ui.gamePageRenderer).toBe('legacy');
    expect(ui.root.querySelector('[data-next-selector-page]')).toBeNull();
    expect(ui.root.querySelectorAll('.selector-shell')).toHaveLength(1);
    ui.selectorPage.select({kind:'init',entityId:id});
    button(ui,purchase).click();expect(button(ui,view)).toBeTruthy();
    ui.requestThemePipeline(false);
    ui.requestThemePipeline(true);
    expect(ui.mountedSelector?.renderer).toBe('next');
    expect(ui.root.querySelectorAll('[data-next-game-hud]')).toHaveLength(1);
    ui.requestThemePipeline(false);
  }finally{bind.mockRestore();warn.mockRestore();}
}));
