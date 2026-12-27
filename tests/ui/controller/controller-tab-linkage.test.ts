// @vitest-environment happy-dom
// ============================================================
// controller-tab-linkage.test.ts — Workspace 内容选择与导航动作
// ============================================================
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { baseDatapack } from '../../../src/data/test-datapack';
import { UIController } from '../../../src/ui/controller/controller';

import '../../../src/ui/runtime/service-definitions';
import { createUIContext } from '../../../src/ui/runtime/context';

const OFFICE = 'base:init:schale_office';
const HOSHINO = "base:variant:hoshino";

describe('Next 区域、通讯录与工作区刷新', () => {
  let game: GameInstance;
  let root: HTMLElement;
  let controller: UIController;

  beforeEach(() => {
    localStorage.clear();
    game = new GameInstance();
    game.init([baseDatapack]);
    game.inits.startNewGame(OFFICE);
    game.mutations.acquireCharacter(HOSHINO, 'gacha');
    game.storyService.resetPlayback();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.querySelector('#app')!;
    controller = new UIController(game, root);
    controller.mount();
    controller.commands.stop();
    controller.render();
  });

  afterEach(() => {
    controller.destroy();
    game.stop();
    localStorage.clear();
  });

  const clickNavigation = (destination: string) => {
    root.querySelector<HTMLButtonElement>(`[data-workspace-navigation="${destination}"]`)!.click();
  };

  it('对话返回动作恢复一般聊天流', () => {
    clickNavigation('contacts');
    root.querySelector<HTMLButtonElement>(`[data-select-variant="${HOSHINO}"]`)!.click();
    expect(root.querySelector<HTMLElement>('[data-next-contact-thread]')?.dataset.nextContactThread).toBe(HOSHINO);
    root.querySelector<HTMLButtonElement>('[data-contacts-workspace-leave]')!.click();
    expect(controller.panelState.conversationVariantId).toBeNull();
    expect(root.querySelector('[data-next-contact-thread]')).toBeNull();
    expect(root.querySelector('[data-next-area-center] .chat-pane')).not.toBeNull();
  });

  it('区域导航保留三栏，通讯录返回原区域视图', () => {
    const frame=root.querySelector<HTMLElement>('[data-next-area-page]')!;
    expect([...frame.querySelectorAll('.next-area-column')].map(n=>n.tagName)).toEqual(['ASIDE','SECTION','ASIDE']);
    expect(frame.querySelector('[data-tab]')).toBeNull();
    root.querySelector<HTMLButtonElement>('[data-area-workspace-open]')!.click();
    expect(frame.dataset.nextAreaMode).toBe('area');
    clickNavigation('contacts');
    expect(frame.dataset.nextAreaMode).toBe('contacts');
    root.querySelector<HTMLButtonElement>('[data-contacts-workspace-leave]')!.click();
    expect(frame.dataset.nextAreaMode).toBe('area');
    expect(root.querySelector('[data-next-area-page]')).toBe(frame);
    root.querySelector<HTMLButtonElement>('[data-area-workspace-leave]')!.click();
    expect(frame.dataset.nextAreaMode).toBe('chat');
  });

  it('切换右栏保留左栏与聊天流', () => {
    const left = root.querySelector('[data-next-area-left-scroll]');
    const chat = root.querySelector('.chat-stream');
    expect(left).toBeTruthy();expect(chat).toBeTruthy();
    const count = controller.getRefreshStats().fullRenders;
    root.querySelector<HTMLButtonElement>('[data-next-area-right-tab="enh"]')!.click();
    expect(controller.panelState.rightTab).toBe('enh');
    expect(root.querySelector('[data-next-area-right-tab="enh"]')?.getAttribute('aria-selected')).toBe('true');
    expect(root.querySelector('[data-next-area-left-scroll]')).toBe(left);
    expect(root.querySelector('.chat-stream')).toBe(chat);
    expect(controller.getRefreshStats().fullRenders).toBe(count);
  });

  it('keeps the activity column on chat without a log switch', () => {
    expect(root.querySelector('[data-column-action="activity:log"],.log-panel')).toBeNull();
    expect(root.querySelector('[data-next-area-mode="chat"] [data-next-area-center] .chat-pane')).toBeTruthy();
  });
  it('queues ten app notifications once and rejects a late update without writing the new page', async () => {
    controller.flushUIUpdates();
    const start=controller.getRefreshObservations().length;
    for (let i = 0; i < 10; i += 1) controller.scheduleRender();
    await Promise.resolve();
    const updates=controller.getRefreshObservations().slice(start).filter(x=>x.reason==='schedule-render');
    expect(updates.filter(x=>x.outcome==='merged'&&x.fallbackReason==='duplicate')).toHaveLength(9);
    expect(updates.filter(x=>x.outcome==='applied')).toHaveLength(1);
    const oldSurface = controller.getCurrentSurfaceToken();
    controller.requestUIUpdate({ type: 'structure', scope: 'app', reason: 'queued-old', token: oldSurface });
    controller.navigateToService('records');
    controller.render();
    const page = root.innerHTML;
    const painted = controller.getRefreshStats().fullRenders;
    await Promise.resolve();
    expect(root.innerHTML).toBe(page);
    expect(controller.getRefreshStats().fullRenders).toBe(painted);
    expect(controller.getRefreshObservations()).toContainEqual(expect.objectContaining({
      reason: 'queued-old', outcome: 'dropped', fallbackReason: 'stale-surface',
    }));
  });

  it('rejects a foreign or rebound column token without touching a real mounted column', () => {
    const otherRoot = document.body.appendChild(document.createElement('main'));
    const other = new UIController(game, otherRoot);
    try {
      const mount = (host:UIController,bindingKey:string,target = host.root.appendChild(document.createElement('section'))) => {
        host.columns.mount(target,createUIContext(game),{id:'editor',columns:[{
          key:'tools',definitionId:'tools',bindingKey,hostId:'tools',content:bindingKey,
        }]});
        return target;
      };
      const target=mount(controller,'first');
      mount(other,'first');
      const instanceId = controller.columns.ids().find(id => id.endsWith('/tools'))!;
      expect(instanceId).toBeDefined();
      const foreign = other.columns.token(instanceId);
      const original = controller.columns.token(instanceId)!;
      expect(foreign).toBeDefined();
      const request = (columnToken: typeof foreign) => controller.requestUIUpdate({
        type: 'region', destination: { kind: 'column', instanceId, columnToken }, hostId: instanceId,
      });
      const before = root.innerHTML;
      request(foreign); controller.flushUIUpdates();
      expect(root.innerHTML).toBe(before);
      mount(controller,'next',target);
      expect(controller.columns.token(instanceId)).not.toEqual(original);
      const swapped = controller.columns.node(instanceId);
      request(original); controller.flushUIUpdates();
      expect(controller.columns.node(instanceId)).toBe(swapped);
      expect(controller.getRefreshObservations().filter(x => x.fallbackReason === 'stale-column')).toHaveLength(2);
    } finally { other.destroy(); otherRoot.remove(); }
  });

});
