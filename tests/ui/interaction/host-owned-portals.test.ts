// @vitest-environment happy-dom
import type { GameReadModel } from '../../../src/arona-clicker/contracts/index';
import { afterEach, expect, it, vi } from 'vitest';
import { ToastService } from '../../../src/ui/components/shared/toast';
import { DebugToast } from '../../../src/ui/components/shared/debug-toast';
import { DevLog } from '../../../src/engine/core/dev-log';
import { EventBus } from '../../../src/engine/core/event-bus';
import { createRuntimeUiHost } from '../../../src/arona-clicker/runtime/runtime-ui-host';
import { bindEvents } from '../../../src/ui/controller/controller-events';
import type { UiObservationPort } from '../../../src/ui/controller/controller-events';
import { AreaPageOwner } from '../../../src/ui/pages/area';
import { StoryPageOwner } from '../../../src/ui/pages/story';
import { ModalManager } from '../../../src/ui/interaction/modal';
import { openEditorDialog } from '../../../src/ui/components/shared/editor-dialog';
import { PopoverManager } from '../../../src/ui/interaction/popovers';

vi.mock('../../../src/ui/runtime/context', () => ({ createUIContext: () => ({}) }));
vi.mock('../../../src/ui/components/tooltip/tooltip', () => ({
  getTooltipContent: (_context: unknown, key: string) => key,
}));

type TestHost = {
  modal: ModalManager; popovers: PopoverManager;
  root: HTMLElement; panel: HTMLElement; anchor: HTMLButtonElement;
};
const hosts: TestHost[] = [];
function host(name: string): TestHost {
  const root = document.createElement('main');
  document.body.append(root);
  const modal = new ModalManager();
  const popovers = new PopoverManager(document.body, {} as GameReadModel,
    target => root.contains(target) || modal.owns(target));
  const panel = modal.open({
    title: name,
    body: `<button class="hover-wrap" data-tooltip="${name}">${name}</button>`,
  });
  popovers.bind();
  const instance = { modal, popovers, root, panel, anchor: panel.querySelector<HTMLButtonElement>('button[data-tooltip]')! };
  hosts.push(instance);
  return instance;
}
const hover = (node: Element) => node.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
const openTooltips = () => Array.from(document.querySelectorAll('.floating-tooltip.is-open'));

afterEach(() => {
  for (const { modal, popovers, root } of hosts.splice(0)) {
    popovers.dispose();
    modal.dispose();
    root.remove();
  }
  vi.useRealTimers();
});

it('scopes overlapping body listeners to each host portal and preserves the surviving host', () => {
  vi.useFakeTimers();
  const a = host('A'), b = host('B');
  hover(a.anchor);
  vi.advanceTimersByTime(80);
  expect(openTooltips().map(el => el.textContent)).toEqual(['A']);

  hover(b.anchor);
  vi.advanceTimersByTime(80);
  expect(openTooltips().map(el => el.textContent)).toEqual(['A', 'B']);
  const bTooltip = openTooltips()[1];

  a.popovers.dismissBeforeRootMutation();
  expect(openTooltips()).toEqual([bTooltip]);
  hover(a.anchor); // queue one last callback before releasing A
  a.popovers.dispose();
  a.modal.dispose();
  vi.advanceTimersByTime(200);
  expect(a.modal.owns(a.anchor)).toBe(false);
  expect(b.modal.owns(b.anchor)).toBe(true);
  expect(document.querySelectorAll('.floating-tooltip')).toHaveLength(1);
  expect(openTooltips()).toEqual([bTooltip]);
  expect(bTooltip.textContent).toBe('B');
});

it('uses Escape only for the newest visible modal, not every body host', () => {
  const a = host('A'), b = host('B');
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
  expect(a.modal.isOpen()).toBe(true);
  expect(b.modal.isOpen()).toBe(false);
});

it('releases only its own notice portal and rejects late work after disposal',()=>{
  vi.useFakeTimers();
  const a=new ToastService('editor'),b=new ToastService('debug');
  try{
    const pending=a.showProgress('A progress');
    a.show('A temporary');
    b.showProgress('B progress');
    const [portalA,portalB]=document.querySelectorAll('.toast-layer');
    const [stackA,stackB]=[portalA,portalB].map(portal=>portal.querySelector('.toast-stack')!);
    expect(stackA.id).not.toBe(stackB.id);
    expect(portalA.querySelector('.toast-collapse')?.getAttribute('aria-controls')).toBe(stackA.id);
    expect(portalB.querySelector('.toast-collapse')?.getAttribute('aria-controls')).toBe(stackB.id);
    a.dispose();pending.update(1,2);pending.finish('Too late','success');
    a.show('No resurrection');a.showProgress('No resurrection').finish('Too late','error');
    expect(vi.getTimerCount()).toBe(0);
    expect(document.querySelectorAll('.toast-layer')).toHaveLength(1);
    expect(portalB.textContent).toContain('B progress');
  }finally{a.dispose();b.dispose();}
});
it('deduplicates passive broadcasts, preserves independent receipts, and withdraws an old world',()=>{
  vi.useFakeTimers();
  let owner='world-a';
  const notice=new ToastService('broadcast',()=>owner);
  try{
    notice.show('升级完成','success');notice.show('升级完成','success');
    const root=document.querySelector('.toast-layer--broadcast')!;
    expect(root.querySelectorAll('.toast-message')).toHaveLength(1);
    expect(root.querySelector('button')).toBeNull();
    const dismiss=notice.showScoped('离线结算');notice.showScoped('离线结算');
    expect(root.querySelectorAll('.toast-message')).toHaveLength(3);
    dismiss();expect(root.querySelectorAll('.toast-message')).toHaveLength(2);
    owner='world-b';notice.show('已进入新世界');
    expect(root.textContent).toBe('已进入新世界');
    vi.advanceTimersByTime(3700);
    expect(root.querySelectorAll('.toast-message')).toHaveLength(0);
  }finally{notice.dispose();}
});

it('only projects real new diagnostics in development, with no replay or old game stack',()=>{
  vi.useFakeTimers();
  let log=new DevLog();
  const eventBus=new EventBus();
  const host=createRuntimeUiHost({get devLog(){return log;},eventBus});
  const dev=new DebugToast(true),production=new DebugToast(false);
  try{
    log.record('普通升级',{level:'success'});log.record('正常暂停',{level:'warning'});
    production.refresh(host.diagnostics);dev.refresh(host.diagnostics);
    expect(document.querySelector('.toast-layer--debug')).toBeNull();
    log.record('真实写入异常',{level:'error',source:'save',details:'operation-id'});
    dev.refresh(host.diagnostics);dev.refresh(host.diagnostics);
    expect(document.querySelectorAll('.toast-layer--debug .toast-message')).toHaveLength(1);
    expect(document.querySelector('.toast-layer--debug')?.textContent).toContain('operation-id');
    eventBus.observe('storyPlaybackChanged',()=>{throw new Error('paint-fault');});
    eventBus.publishObservation({type:'storyPlaybackChanged',owner:null});
    dev.refresh(host.diagnostics);
    expect(document.querySelector('.toast-layer--debug')?.textContent).toContain('paint-fault');
    log=new DevLog();log.record('新世界的问题',{level:'error'});
    dev.refresh(host.diagnostics);
    expect(document.querySelector('.toast-layer--debug')?.textContent).not.toContain('operation-id');
    expect(document.querySelector('.toast-layer--debug')?.textContent).toContain('新世界的问题');
  }finally{dev.dispose();production.dispose();}
});

it.each(['observe', 'observeAny'])('rolls back subscriptions and queued callbacks if %s fails', async (failure) => {
  const hit = vi.fn(() => false);
  const active = new Set<(event: { type: string }) => void>();
  let storyCallback: ((event: { type: string }) => void) | undefined;
  const observe = (type: string, handler: (event: { type: string }) => void) => {
    // Fail the next registration after Story work was queued, regardless of
    // which independent observers were registered before it.
    if (storyCallback && failure === 'observe') throw new Error('registration broke');
    active.add(handler);
    if (type === 'storyTriggered' && !storyCallback) {
      storyCallback = handler;
      storyCallback({ type }); // deliver only to its matching subscription
    }
    return () => { active.delete(handler); };
  };
  const surface = { key: 'game', generation: 1, host: Symbol('partial-mount') };
  const attemptedProjection = vi.fn();
  const readSurface = vi.fn(() => surface);
  const game={story:{isBlockingMovement:hit}};
  const ctrl = {
    game,events:{observe,observeAny(){throw new Error('registration broke');}},
    areaPage:new AreaPageOwner({read:()=>game,getCurrentSurfaceToken:readSurface,refreshObservedArea:attemptedProjection} as unknown as ConstructorParameters<typeof AreaPageOwner>[0]),
    storyPage:new StoryPageOwner({} as ConstructorParameters<typeof StoryPageOwner>[0]),
  } as unknown as UiObservationPort;
  expect(() => bindEvents(ctrl)).toThrow('registration broke');
  expect(active.size).toBe(0);
  expect(readSurface).toHaveBeenCalledTimes(1); // work was queued before registration failed
  storyCallback?.({ type: 'storyTriggered' }); // callbacks held by another dispatch snapshot are inert
  await Promise.resolve();
  expect(readSurface).toHaveBeenCalledTimes(1); // the stale callback did not queue again
  expect(hit).toHaveBeenCalledTimes(1); // registration's initial read only
  expect(attemptedProjection).not.toHaveBeenCalled();
});

const keydown = (key: string, shiftKey = false, where: EventTarget = document.activeElement ?? document) =>
  where.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));

it('focuses the modal, wraps Tab both ways and gives Escape back to the opening control', () => {
  const trigger = document.body.appendChild(document.createElement('button'));
  const outside = document.body.appendChild(document.createElement('input'));
  const modal = new ModalManager();
  try {
    trigger.focus();
    const panel = modal.open({
      title: 'Keyboard',
      body: '<input id="first" data-modal-initial-focus><input id="disabled" disabled>'
        + '<section hidden><button id="hidden">No</button></section>'
        + '<div inert><button id="inert">No</button></div>'
        + '<input id="last"><button tabindex="-1">Programmatic only</button>',
    });
    const first = panel.querySelector<HTMLInputElement>('#first')!;
    const last = panel.querySelector<HTMLInputElement>('#last')!;
    expect(document.activeElement).toBe(first);
    expect(keydown('Tab')).toBe(false);
    expect(document.activeElement).toBe(last);
    keydown('Tab');
    expect(document.activeElement).toBe(panel.querySelector('.modal-close'));
    keydown('Tab', true);
    expect(document.activeElement).toBe(last);
    outside.focus();
    expect(document.activeElement).toBe(last);
    keydown('Escape');
    expect(modal.isOpen()).toBe(false);
    expect(document.activeElement).toBe(trigger);
  } finally { modal.dispose(); outside.remove(); trigger.remove(); }
});

it('keeps two hosts independent and releases replaced and disposed presentations exactly once', () => {
  const trigger = document.body.appendChild(document.createElement('button'));
  const first = new ModalManager(), second = new ModalManager();
  const aClosed = vi.fn(), bClosed = vi.fn(), replacementClosed = vi.fn();
  try {
    trigger.focus();
    const a = first.open({ body: '<button>A</button>', onClose: aClosed });
    a.querySelector<HTMLButtonElement>('.modal-body button')!.focus();
    const b = second.open({ body: '<input data-modal-initial-focus>', onClose: bClosed });
    expect(second.isTop(b)).toBe(true);
    first.dispose();
    expect(aClosed.mock.calls).toEqual([['dispose']]);
    expect(document.activeElement).toBe(b.querySelector('input'));

    const replacement = second.open({ body: '<button id="replace-action" data-modal-action="apply"><span>Apply</span></button>',
      onClose: replacementClosed, onAction: () => second.close() });
    expect(bClosed.mock.calls).toEqual([['replace']]);
    expect(b.isConnected).toBe(false);
    expect(second.owns(b)).toBe(false);
    replacement.querySelector<HTMLElement>('#replace-action span')!.click();
    expect(replacementClosed.mock.calls).toEqual([['close']]);
    expect(document.activeElement).toBe(trigger);
    second.dispose();
    expect(replacementClosed).toHaveBeenCalledTimes(1);
  } finally { first.dispose(); second.dispose(); trigger.remove(); }
});

it('returns to a reconstructed trigger, but does not steal focus after a close callback opens another modal', () => {
  const root = document.body.appendChild(document.createElement('main'));
  let trigger = root.appendChild(document.createElement('button'));
  const modal = new ModalManager();
  try {
    trigger.focus();
    modal.open({ body: '<input>', returnFocus: () => trigger, onClose: () => {
      trigger.remove();
      trigger = root.appendChild(document.createElement('button'));
    } });
    modal.close();
    expect(document.activeElement).toBe(trigger);
    const nextClosed = vi.fn();
    modal.open({ body: '<input>', onClose: () => modal.open({ body: '<input data-modal-initial-focus id="next-focus">', onClose: nextClosed }) });
    modal.close();
    expect(modal.isOpen()).toBe(true);
    expect(document.activeElement).toBe(document.getElementById('next-focus'));
    modal.close();
    expect(nextClosed.mock.calls).toEqual([['close']]);
  } finally { modal.dispose(); root.remove(); }
});

it('only includes a floating auxiliary control surface in its own modal focus scope', () => {
  const first = new ModalManager(), second = new ModalManager();
  const auxiliary = document.body.appendChild(document.createElement('aside'));
  auxiliary.innerHTML = '<input data-layer-focus>';
  const input = auxiliary.querySelector('input')!;
  try {
    const a = first.open({ body: '<button>Open layers</button>' });
    first.include(a, auxiliary);
    input.focus();
    expect(document.activeElement).toBe(input);
    const b = second.open({ body: '<input data-modal-initial-focus>' });
    input.focus();
    expect(document.activeElement).toBe(b.querySelector('input'));
    second.close();
    expect(document.activeElement).toBe(input);
    first.close();
    expect(first.owns(input)).toBe(false);
  } finally { first.dispose(); second.dispose(); auxiliary.remove(); }
});

it('leaves the native top layer and IME in charge of Escape before auxiliary controls', () => {
  const manager = new ModalManager();
  const panel = manager.open({ body: '<input>' });
  const dialog = document.body.appendChild(document.createElement('dialog'));
  dialog.open = true;
  const query = document.querySelector.bind(document);
  const spy = vi.spyOn(document, 'querySelector').mockImplementation(selector =>
    selector === 'dialog:modal' ? dialog : query(selector));
  try {
    expect.soft(manager.isTop(panel)).toBe(false);
    dialog.open = false;
    expect(manager.isTop(panel)).toBe(true);
    const key = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, isComposing: true });
    expect(manager.isTop(panel, key)).toBe(false);
    document.dispatchEvent(key);
    expect(manager.isOpen()).toBe(true);
    expect(key.defaultPrevented).toBe(false);
  } finally { spy.mockRestore(); dialog.remove(); manager.dispose(); }
});

it('shared explicit editor dialog keeps the opener and releases its scrollbar on close', () => {
  const trigger = document.body.appendChild(document.createElement('button'));
  const modal = new ModalManager();
  try {
    trigger.focus();
    const panel = openEditorDialog(modal, { title: '共享编辑', body: '<input>', footer: '<button class="modal-close">取消</button>' }, trigger);
    const scrollbar = panel.querySelector<HTMLElement>('[data-overlay-scrollbar]')!;
    expect(panel.classList.contains('editor-dialog')).toBe(true);
    expect(scrollbar.hasAttribute('data-overlay-scrollbar-bound')).toBe(true);
    expect(document.activeElement).toBe(panel);
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(modal.isOpen()).toBe(true);
    panel.closest('.app-modal')!.querySelector<HTMLElement>('.modal-overlay')!.click();
    expect(modal.isOpen()).toBe(true);
    panel.querySelector<HTMLElement>('.modal-foot .modal-close')!.click();
    expect(modal.isOpen()).toBe(false);
    expect(scrollbar.hasAttribute('data-overlay-scrollbar-bound')).toBe(false);
    expect(document.activeElement).toBe(trigger);
  } finally { modal.dispose(); trigger.remove(); }
});
