// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { baseDatapack } from '../../../src/data/test-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import { toRgba, contrastRatio } from '../../../src/engine/core/color';
import '../../../src/ui/runtime/service-definitions';

describe('header brand background text color', () => {
  let ctrl: UIController | undefined;
  let game: GameInstance | undefined;
  let style: HTMLStyleElement | undefined;
  afterEach(() => { ctrl?.destroy(); game?.stop(); style?.remove(); document.documentElement.removeAttribute('style'); localStorage.clear(); });

  it('keeps header text readable in place on dark, light and default Next canvases', () => {
    localStorage.clear(); document.body.innerHTML = '<div id="app"></div>';
    style = document.createElement('style'); style.textContent = readFileSync('src/ui/css/layout.css', 'utf8'); document.head.append(style);
    game = new GameInstance(); game.init([baseDatapack]);
    const root = document.querySelector<HTMLElement>('#app')!;
    ctrl = new UIController(game, root); ctrl.mount(); ctrl.editor.openStoryEditor(true); ctrl.render(); ctrl.flushUIUpdates();
    const brand = root.querySelector<HTMLElement>('.brand-lockup')!;
    const title = brand.querySelector('h1')!;
    for (const background of ['#101828','#f8faff',undefined]) {
      const scope = ctrl.activeEditorTheme()!;
      expect(scope.applyEditorTheme({kind:'scene',label:'测试主题',theme: {
        roleColors:background ? {bg:{kind:'literal',hex:background}} : {},
      }})).toBe(true);
      ctrl.refreshTheme();
      const vars = ctrl.themeSession.receipt(document.documentElement)!.plan!.vars;
      const expected=vars['--ink-on-canvas'];
      if(background)expect(toRgba(vars['--canvas'])).toEqual(toRgba(background));
      expect(contrastRatio(vars['--canvas'],expected)).toBeGreaterThanOrEqual(4.49);
      expect(toRgba(getComputedStyle(brand).color)).toEqual(toRgba(expected));
      expect(toRgba(getComputedStyle(title).color)).toEqual(toRgba(expected));
      expect(root.querySelector('.brand-lockup') === brand).toBe(true);
    }
  });
});
