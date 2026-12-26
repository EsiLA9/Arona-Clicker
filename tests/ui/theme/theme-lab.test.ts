// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { app } from '../../engineering-modularization/r1-regressions-fixture';

it('keeps a single session tool, exposes recipe adjustment and has no renderer switch', () => {
  const {controller, root, game} = app();
  const remove = vi.spyOn(window, 'removeEventListener');
  try {
    controller.openThemeLab();
    controller.openThemeLab();
    expect(document.querySelectorAll('body > aside.theme-lab')).toHaveLength(1);
    const lab = document.querySelector('aside.theme-lab')!;
    expect(lab.querySelector('[data-pipeline]')).toBeNull();
    lab.querySelector<HTMLButtonElement>('[data-recipe-open]')!.click();
    expect(lab.querySelector<HTMLInputElement>('[data-live-preview]')?.disabled).toBe(false);
    lab.querySelector<HTMLButtonElement>('[data-close]')!.click();
    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(lab.isConnected).toBe(false);
    controller.openThemeLab();
    controller.destroy();
    expect(document.querySelector('.theme-lab')).toBeNull();
  } finally {
    remove.mockRestore();
    controller.destroy();
    root.remove();
    game.dispose();
  }
});
