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
