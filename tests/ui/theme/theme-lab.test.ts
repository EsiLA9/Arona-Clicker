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


it('opens a unified editor theme and recipe tool without changing player theme', () => {
  const {controller, root, game} = app();
  const key='acprogram.editor-theme.v1', old=localStorage.getItem(key);
  localStorage.removeItem(key);
  try{
    controller.editor.openStoryEditor(true);
    root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="theme"]')!.click();
    const lab=document.querySelector<HTMLElement>('.theme-lab[data-editor-lab]')!;
    expect(lab).toBeTruthy();
    expect(root.querySelector('[data-editor-workspace-action="theme"]')?.getAttribute('aria-expanded')).toBe('true');
    const before=JSON.stringify(game.state.activeTheme);
    const group=[...game.registry.colorGroups.keys()][0];
    lab.querySelector<HTMLButtonElement>('[data-editor-lab-choice="'+group+'"]')!.click();
    expect(controller.activeEditorTheme()?.groupId).toBe(group);
    expect(JSON.stringify(game.state.activeTheme)).toBe(before);
    lab.querySelector<HTMLButtonElement>('[data-recipe-open]')!.click();
    expect(lab.dataset.mode).toBe('recipe');
    lab.querySelector<HTMLButtonElement>('[data-back]')!.click();
    expect(lab.dataset.mode).toBe('switch');
    lab.querySelector<HTMLButtonElement>('[data-editor-lab-choice=""]')!.click();
    expect(controller.activeEditorTheme()?.selection).toBe('initial');
    lab.querySelector<HTMLButtonElement>('[data-close]')!.click();
    expect(root.querySelector('[data-editor-workspace-action="theme"]')?.getAttribute('aria-expanded')).toBe('false');
  } finally {
    controller.destroy(); root.remove(); game.dispose();
    if(old===null)localStorage.removeItem(key);else localStorage.setItem(key,old);
  }
});
