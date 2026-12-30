// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { baseDatapack } from '../../../src/data/test-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import { bindStoryActions } from '../../../src/ui/pages/story-actions';
import { createUIContext, type UIContext } from '../../../src/ui/runtime/context';
import { renderChatContent } from '../../../src/ui/columns/chat-content';
import { renderConversationBody } from '../../../src/ui/components/character/contacts';
import type { WorkspaceColumnSpec } from '../../../src/ui/workspace/workspace-frame-contracts';
import type { SendState } from '../../../src/arona-clicker/contracts/runtime/results';
import { WorkspaceColumns } from '../../../src/ui/workspace/workspace-columns';
import { ScrollManager } from '../../../src/ui/interaction/scroll';
import { FlowScroll } from '../../../src/ui/flow/flow-scroll';

/** The generic mount and flow contract is still shared by the workbench. */
function chatColumn(ctx: UIContext, options: {key?: string; owner: string | null;
  entries: []; sendState: SendState; actions?: WorkspaceColumnSpec['actions']}): WorkspaceColumnSpec {
  return {
    key: options.key ?? 'chat', definitionId: 'chat', bindingKey: options.owner ?? '#global',
    slot: 'center', hostId: 'centerPanel.chat', themeScope: 'center.chat', surface: 'panel', scroll: 'none',
    header: '', actions: options.actions,
    content: options.owner
      ? renderConversationBody(ctx, options.owner, options.entries, [], options.sendState, null, null, null)
      : renderChatContent(ctx, options.entries, [], options.sendState, null, null, null),
  };
}
describe('workbench columns and shared flow contracts', () => {
  let game: GameInstance;
  let ctrl: UIController;
  let root: HTMLElement;
  let runtime: WorkspaceColumns;
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    root = document.querySelector('#app')!;
    game = new GameInstance(); game.init([baseDatapack]);
    game.inits.startNewGame('base:init:schale_office');
    game.mutations.acquireCharacter("base:variant:hoshino", 'story');
    ctrl = new UIController(game, root); ctrl.started = true;
    runtime = new WorkspaceColumns();
  });
  afterEach(() => { runtime.dispose(); ctrl.destroy(); game.stop(); });

  it('rebinds an immutable owner lease with identical markup without replacing the input or duplicating handlers', () => {
    const ctx=createUIContext(game),first=vi.fn(),second=vi.fn(),released=vi.fn();
    const column=(lease:string,clicked:()=>void):WorkspaceColumnSpec=>({
      key:'author',definitionId:'author',bindingKey:lease,rebindPreservingDOM:true,
      slot:'center',hostId:'author',themeScope:'center.editor',content:'<input data-owner-input value="saved"><button data-owner-action>Run</button>',
      bind(node,signal){node.querySelector('[data-owner-action]')!.addEventListener('click',clicked,{signal});return released;}
    });
    runtime.mount(root,ctx,{id:'author',columns:[column('lease1',first)]});
    const pane=root.querySelector<HTMLElement>('[data-column-key="author"]')!,input=pane.querySelector<HTMLInputElement>('[data-owner-input]')!,button=pane.querySelector<HTMLButtonElement>('[data-owner-action]')!;
    input.focus();input.value='unsent local text';button.click();expect(first).toHaveBeenCalledTimes(1);
    runtime.mount(root,ctx,{id:'author',columns:[column('lease2',second)]});
    expect(root.querySelector('[data-column-key="author"]')).toBe(pane);expect(root.querySelector('[data-owner-input]')).toBe(input);
    expect(document.activeElement).toBe(input);expect(input.value).toBe('unsent local text');expect(released).toHaveBeenCalledTimes(1);
    button.click();expect(first).toHaveBeenCalledTimes(1);expect(second).toHaveBeenCalledTimes(1);
  });

  it('embeds two real chat columns with scoped callbacks and preserves the original theme on reorder', () => {
    const ctx = createUIContext(game);
    const sendA = vi.fn(), sendB = vi.fn();
    const a = chatColumn(ctx, { key: 'global', owner: null, entries: [], sendState: { mode: 'idle', reason: 'noStory' }, actions: { '[data-send]': sendA } });
    const b = chatColumn(ctx, { key: 'student', owner: "base:variant:hoshino", entries: [], sendState: { mode: 'idle', reason: 'noStory' }, actions: { '[data-send]': sendB } });
    runtime.mount(root, ctx, { id: 'editor', columns: [a, b] });
    const global = root.querySelector<HTMLElement>('[data-column-key="global"]')!;
    const student = root.querySelector<HTMLElement>('[data-column-key="student"]')!;
    student.querySelector<HTMLButtonElement>('[data-send]')!.click();
    expect(sendB).toHaveBeenCalledTimes(1); expect(sendA).not.toHaveBeenCalled();
    runtime.mount(root, ctx, { id: 'editor', columns: [b, a] });
    expect(root.firstElementChild?.firstElementChild).toBe(student);
    expect(root.querySelector('[data-column-key="global"]')).toBe(global);
    expect(student.dataset.themeHostId).toBe('centerPanel.chat');
    global.querySelector<HTMLButtonElement>('[data-send]')!.click();
    expect(sendA).toHaveBeenCalledTimes(1);
    const updatedSend = vi.fn();
    runtime.mount(root, ctx, { id: 'editor', columns: [b, { ...a, actions: { '[data-send]': updatedSend } }] });
    expect(root.querySelector('[data-column-key="global"]')).toBe(global);
    global.querySelector<HTMLButtonElement>('[data-send]')!.click();
    expect(updatedSend).toHaveBeenCalledTimes(1);
    expect(sendA).toHaveBeenCalledTimes(1);
  });

  it('routes native idle starts to the clicked owner even when the controller selects a different stream', () => {
    game.story.clearAllCurrentStories();
    const ctx = createUIContext(game);
    const command = vi.spyOn(game.story, 'clickSend').mockReturnValue({ type: 'idle', started: false });
    vi.spyOn(ctrl, 'refreshChatPanel').mockImplementation(() => {});
    runtime.mount(root, ctx, { id: 'mixed', columns: [
      chatColumn(ctx, { key: 'a', owner: null, entries: [], sendState: { mode: 'idle', reason: 'noStory' } }),
      chatColumn(ctx, { key: 'b', owner: "base:variant:hoshino", entries: [], sendState: { mode: 'idle', reason: 'noStory' } }),
    ] });
    bindStoryActions(ctrl.storyPage.actions(), root);
    ctrl.panelState.conversationVariantId = 'unrelated';
    root.querySelector<HTMLButtonElement>('[data-column-key="b"] [data-send]')!.click();
    expect(command).toHaveBeenLastCalledWith("base:variant:hoshino", undefined);
    root.querySelector<HTMLButtonElement>('[data-column-key="a"] [data-send]')!.click();
    expect(command).toHaveBeenLastCalledWith(undefined, undefined);
    expect(ctrl.panelState.conversationVariantId).toBe('unrelated');
  });

  it('keeps two displays of the same stream at independent reading positions', () => {
    const ctx = createUIContext(game);
    runtime.mount(root, ctx, { id: 'readers', columns: ['a', 'b'].map(key => chatColumn(ctx, { key, owner: null, entries: [], sendState: { mode: 'idle', reason: 'noStory' } })) });
    const hosts = [...root.querySelectorAll<HTMLElement>('.chat-stream')];
    for (const host of hosts) { Object.defineProperty(host, 'scrollHeight', { value: 1000 }); Object.defineProperty(host, 'clientHeight', { value: 200 }); }
    hosts[0].scrollTop = 100; hosts[1].scrollTop = 300;
    const scroll = new ScrollManager(); scroll.captureChat(root);
    hosts[0].scrollTop = 0; hosts[1].scrollTop = 0;
    scroll.restoreChat(root, { centerTab: 'chat', conversationVariantId: null, activeStreamLength: 0 });
    expect(hosts.map(host => host.scrollTop)).toEqual([100, 300]);
    scroll.reset();
  });

  it('starts an unseen Next flow at the latest message and keeps each reading anchor independent', () => {
    const scroll = new ScrollManager();
    const restore = () => scroll.restoreChat(root, { centerTab: 'chat', conversationVariantId: null, activeStreamLength: 0 });
    const flow = (owner: string, count: number, channel = '') => {
      root.innerHTML = '<section data-next-area-page data-flow-scroll-instance="game/activity"><div class="chat-pane" data-story-replay-id="' + channel +
        '"><div class="chat-stream" data-flow-stream-key="' + owner + '">' +
        Array.from({ length: count }, (_, i) => '<div data-flow-entry-key="entry:' + i + '"></div>').join('') + '</div></div></section>';
      const host = root.querySelector<HTMLElement>('.chat-stream')!;
      Object.defineProperty(host, 'scrollHeight', { value: count * 100 });
      Object.defineProperty(host, 'clientHeight', { value: 200 });
      host.getBoundingClientRect = () => new DOMRect(0, 0, 200, 200);
      [...host.children].forEach((entry, i) => { entry.getBoundingClientRect = () => new DOMRect(0, i * 100 - host.scrollTop, 200, 100); });
      restore();
      return host;
    };
    try {
      scroll.useChatOwner('run-A');
      let first = flow('conversation:A', 10);
      expect(first.scrollTop).toBe(800);
      first.scrollTop = 125;
      scroll.captureChat(root);
      first = flow('conversation:A', 14);
      expect(first.scrollTop).toBe(125);
      scroll.captureChat(root);
      const other = flow('conversation:B', 12);
      expect(other.scrollTop).toBe(1000);
      other.scrollTop = 275;
      scroll.captureChat(root);
      first = flow('conversation:A', 14);
      expect(first.scrollTop).toBe(125);
      scroll.captureChat(root);
      const isolated = flow('conversation:A', 15, 'isolated');
      expect(isolated.scrollTop).toBe(1300);
      isolated.scrollTop = 340;
      scroll.captureChat(root);
      first = flow('conversation:A', 14);
      expect(first.scrollTop).toBe(125);
      first.scrollTop = 1200;
      scroll.captureChat(root);
      first = flow('conversation:A', 16);
      expect(first.scrollTop).toBe(1400);
      scroll.captureChat(root);
      expect(flow('conversation:B', 12).scrollTop).toBe(275);
      scroll.captureChat(root);
      scroll.useChatOwner('run-A');
      expect(flow('conversation:B', 12).scrollTop).toBe(275);
      scroll.useChatOwner('run-B');
      expect(flow('conversation:B', 12).scrollTop).toBe(1000);
    } finally { scroll.reset(); }
  });
  it('follows asynchronously grown images only while the reader is at the bottom, and releases observations', () => {
    const flow = new FlowScroll();
    const callbacks: Array<() => void> = [];
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { callbacks.push(callback); }
      observe() {}
      disconnect() { disconnect(); }
    });
    let scrollListener: (() => void) | undefined;
    const host = {
      scrollTop: 0, scrollHeight: 1000, clientHeight: 200,
      querySelectorAll: (selector: string) => selector === 'img' ? [document.createElement('img')] : [],
      addEventListener: (_type: 'scroll', listener: () => void) => { scrollListener = listener; },
      removeEventListener: () => { scrollListener = undefined; },
    };
    try {
      flow.restore(host, { mode: 'anchor', initialFollow: true, follow: true });
      flow.observe(host);
      expect(host.scrollTop).toBe(800);
      host.scrollHeight = 1200;
      callbacks[0]();
      expect(host.scrollTop).toBe(1000);
      host.scrollTop = 150;
      scrollListener!();
      host.scrollHeight = 1400;
      callbacks[0]();
      expect(host.scrollTop).toBe(150);
      flow.capture(host);
      flow.observe(host);
      host.scrollTop = 1200;
      scrollListener!();
      host.scrollHeight = 1600;
      callbacks[1]();
      expect(host.scrollTop).toBe(1400);
      flow.release(host);
      expect(disconnect).toHaveBeenCalledTimes(2);
      expect(scrollListener).toBeUndefined();
    } finally {
      flow.reset();
      vi.unstubAllGlobals();
    }
  });
  it('restores every workspace scroll owner by explicit key after a column replacement', () => {
    const scroll = new ScrollManager();
    const column = () => `<section data-column-instance="scroll-snapshot/column">
      <div class="workspace-column__body"><div data-scroll-owner="content-region" data-scroll-key="resources">resources</div>
        <div data-scroll-owner="content-region" data-map-region-key="context-scroll">context</div></div>
    </section>`;
    root.innerHTML = column();
    const body = root.querySelector<HTMLElement>('.workspace-column__body')!;
    const resources = root.querySelector<HTMLElement>('[data-scroll-key="resources"]')!;
    const context = root.querySelector<HTMLElement>('[data-map-region-key="context-scroll"]')!;
    body.scrollTop = 17; resources.scrollTop = 83; context.scrollTop = 141;
    scroll.captureWorkspace(root);

    root.innerHTML = `<section data-column-instance="scroll-snapshot/column"><div class="workspace-column__body">
      <div data-scroll-owner="content-region" data-map-region-key="context-scroll">context</div>
      <div data-scroll-owner="content-region" data-scroll-key="resources">resources</div>
    </div></section>`;
    scroll.restoreWorkspace(root);
    expect(root.querySelector<HTMLElement>('.workspace-column__body')?.scrollTop).toBe(17);
    expect(root.querySelector<HTMLElement>('[data-scroll-key="resources"]')?.scrollTop).toBe(83);
    expect(root.querySelector<HTMLElement>('[data-map-region-key="context-scroll"]')?.scrollTop).toBe(141);
    scroll.reset();
  });

});
