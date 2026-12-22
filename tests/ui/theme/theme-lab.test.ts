// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { app } from '../../engineering-modularization/r1-regressions-fixture';
import { openThemeLab } from '../../../src/ui/controller/theme-lab';

it('keeps a single session tool and reports a failed switch without changing selection', () => {
  const {controller, root, game} = app();
  const remove = vi.spyOn(window, 'removeEventListener');
  try {
    openThemeLab(controller);
    openThemeLab(controller);
    expect(document.querySelectorAll('body > aside.theme-lab')).toHaveLength(1);
    const lab = document.querySelector('aside.theme-lab')!;
    const next = lab.querySelector<HTMLButtonElement>('[data-pipeline="next"]')!;
    const render = vi.spyOn(controller, 'render').mockImplementationOnce(() => {
      expect(next.disabled).toBe(true);
      next.click();
      throw Error('fixture failure');
    }).mockImplementationOnce(() => {});
    next.click();
    expect(render).toHaveBeenCalledTimes(2);
    expect(controller.nextTheme).toBe(false);
    expect(next.getAttribute('aria-pressed')).toBe('false');
    expect(lab.querySelector('[data-error]')?.textContent).toContain('fixture failure');
    lab.querySelector<HTMLButtonElement>('[data-close]')!.click();
    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(lab.isConnected).toBe(false);
    openThemeLab(controller);
    controller.destroy();
    expect(document.querySelector('.theme-lab')).toBeNull();
  } finally {
    remove.mockRestore();
    controller.destroy();
    root.remove();
    game.dispose();
  }
});
