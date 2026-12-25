// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { app } from '../../engineering-modularization/r1-regressions-fixture';

it('keeps a single session tool and reports a failed switch without changing selection', () => {
  const {controller, root, game} = app();
  const remove = vi.spyOn(window, 'removeEventListener');
  try {
    controller.openThemeLab();
    controller.openThemeLab();
    expect(document.querySelectorAll('body > aside.theme-lab')).toHaveLength(1);
    const lab = document.querySelector('aside.theme-lab')!;
    const next = lab.querySelector<HTMLButtonElement>('[data-pipeline="next"]')!;
    // The mounted lab asks its appearance owner, not the controller convenience method.
    const request = vi.spyOn(controller.appearance, 'requestThemePipeline').mockImplementationOnce(() => {
      expect(next.disabled).toBe(true);
      next.click();
      throw Error('fixture failure');
    });
    next.click();
    expect(request).toHaveBeenCalledTimes(1);
    expect(controller.nextTheme).toBe(false);
    expect(next.getAttribute('aria-pressed')).toBe('false');
    expect(lab.querySelector('[data-error]')?.textContent).toContain('fixture failure');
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
