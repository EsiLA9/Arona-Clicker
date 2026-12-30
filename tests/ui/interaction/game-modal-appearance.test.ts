// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { ModalManager, type ModalCandidate } from '../../../src/ui/interaction/modal';

it('decorates only ordinary game portals, before publication, without changing confirmation and focus semantics', () => {
  const trigger = document.body.appendChild(document.createElement('button'));
  const paint = vi.fn((panel: HTMLElement) => {
    expect(panel.isConnected).toBe(false);
    panel.style.setProperty('--game-paper', '#fff');
  });
  const modal = new ModalManager(paint);
  const confirmed = vi.fn();
  try {
    trigger.focus();
    const panel = modal.open({ title: '使用物品', body: '<p>使用一件？</p>',
      footer: '<button class="primary-button" data-modal-action="confirm">使用</button>',
      onAction: confirmed });
    expect(panel.matches('.game-modal-panel')).toBe(true);
    expect(panel.querySelector('.modal-head button svg')).not.toBeNull();
    expect(panel.querySelector('.overlay-scrollbar')).not.toBeNull();
    expect(paint).toHaveBeenCalledTimes(1);
    panel.querySelector<HTMLButtonElement>('[data-modal-action]')!.click();
    expect(confirmed).toHaveBeenCalledWith('confirm');
    panel.querySelector<HTMLButtonElement>('.modal-head button')!.click();
    expect(document.activeElement).toBe(trigger);

    const editor = modal.open({ appearance: 'editor', title: '作者文件', body: '内容' });
    expect(editor.matches('.editor-modal-panel:not(.game-modal-panel)')).toBe(true);
    expect(paint).toHaveBeenCalledTimes(1);
    const specialized = modal.open({ panelClass: 'user-theme-modal', title: '主题', body: '内容' });
    expect(specialized.matches('.game-modal-panel')).toBe(false);
    expect(paint).toHaveBeenCalledTimes(1);
    const explicit = vi.fn(({ publish }: ModalCandidate) => publish());
    const paid = modal.open({ panelClass: 'next-spot-payment', body: '支付方式', mount: explicit });
    expect(paid.matches('.game-modal-panel')).toBe(true);
    expect(explicit).toHaveBeenCalledTimes(1);
    expect(paint).toHaveBeenCalledTimes(1);
  } finally {
    modal.dispose();
    trigger.remove();
  }
});
