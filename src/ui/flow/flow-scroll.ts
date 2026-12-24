// ============================================================
// ui/flow/flow-scroll.ts — 按流实例工作的滚动状态
// 状态按「流实例键」保存，而不是按 DOM 元素：普通 Chat 的 `.chat-stream`
// 每次全量 render 都会换节点，Map 的 feed 由 patchMapDOM 保留；两者都必须
// 用同一份流状态恢复阅读位置。观察器仍绑定真实宿主元素。
// ============================================================

import { FLOW_ENTRY_KEY_ATTRIBUTE } from './flow-entry';

/** 距底部 24px 内视为贴底：新内容到达时跟随，否则保持阅读位置。 */
const BOTTOM_TOLERANCE = 24;

/** 未显式提供流实例键时的缺省槽位（单流宿主）。 */
const DEFAULT_STREAM_KEY = 'default';

/** 宿主最小形状：真实 HTMLElement 与其测试替身都满足。 */
export interface FlowScrollHost {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  querySelectorAll(selector: string): ArrayLike<Element>;
  addEventListener(type: 'scroll', listener: () => void): void;
  removeEventListener(type: 'scroll', listener: () => void): void;
  getBoundingClientRect?(): { readonly top: number };
}

export type FlowScrollMode = 'ratio' | 'anchor';

export interface FlowRestoreOptions {
  /** `ratio` 供普通 Chat 保留原比例行为；`anchor` 供 Map 按条目恢复阅读位置。 */
  readonly mode: FlowScrollMode;
  /** 有新内容且原本贴底：滚到底。 */
  readonly follow?: boolean;
  /** A fresh live conversation opens on its latest content, not the DOM's default scrollTop. */
  readonly initialFollow?: boolean;
  /** 显式强制滚到底（切回聊天等）。 */
  readonly force?: boolean;
  /** 流实例键；缺省为单流槽位。 */
  readonly streamKey?: string;
}

interface AnchorState {
  readonly key: string;
  readonly index: number;
  /** 锚点条目顶边相对宿主顶边的偏移。 */
  readonly offset: number;
}

interface StreamState {
  atBottom: boolean;
  ratio: number;
  scrollTop: number;
  anchor: AnchorState | null;
}

interface Observation {
  readonly listener: () => void;
  readonly observer: ResizeObserver;
}

interface FlowScrollbarGeometry {
  readonly height: number;
  readonly travel: number;
  readonly range: number;
}

interface FlowScrollbarBinding {
  readonly host: HTMLElement;
  readonly root: HTMLElement;
  readonly track: HTMLElement;
  readonly thumb: HTMLElement;
  readonly listeners: AbortController;
  readonly onScroll: () => void;
  readonly observer?: ResizeObserver;
  readonly observedChildren: Element[];
  drag?: { pointerId: number; startY: number; scrollTop: number };
}

function stateOf(): StreamState {
  return { atBottom: true, ratio: 1, scrollTop: 0, anchor: null };
}

function maxScroll(host: FlowScrollHost): number {
  return Math.max(0, host.scrollHeight - host.clientHeight);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function entryKey(element: Element): string | null {
  return element.getAttribute(FLOW_ENTRY_KEY_ATTRIBUTE);
}

function entryElements(host: FlowScrollHost): Element[] {
  if (typeof host.querySelectorAll !== 'function') return [];
  return Array.from(host.querySelectorAll(`[${FLOW_ENTRY_KEY_ATTRIBUTE}]`))
    .filter(element => typeof element.getBoundingClientRect === 'function');
}

/** 记录当前阅读锚点：视口内最上方仍可见的条目；全部在上方时取最后一条。 */
function captureAnchor(host: FlowScrollHost): AnchorState | null {
  if (typeof host.getBoundingClientRect !== 'function') return null;
  const hostTop = host.getBoundingClientRect().top;
  const elements = entryElements(host);
  if (elements.length === 0) return null;
  for (let index = 0; index < elements.length; index += 1) {
    const rect = elements[index].getBoundingClientRect();
    if (rect.bottom > hostTop) {
      const key = entryKey(elements[index]);
      if (!key) continue;
      return { key, index, offset: rect.top - hostTop };
    }
  }
  const last = elements[elements.length - 1];
  const key = entryKey(last);
  if (!key) return null;
  return { key, index: elements.length - 1, offset: last.getBoundingClientRect().top - hostTop };
}

/** 锚点仍存在则原样使用；被回收时退到同索引附近的稳定条目。 */
function resolveAnchor(host: FlowScrollHost, anchor: AnchorState): { element: Element; offset: number } | null {
  const elements = entryElements(host);
  if (elements.length === 0) return null;
  const byKey = elements.find(element => entryKey(element) === anchor.key);
  if (byKey) return { element: byKey, offset: anchor.offset };
  const fallback = elements[Math.min(anchor.index, elements.length - 1)];
  return { element: fallback, offset: anchor.offset };
}

/**
 * 每个流实例独立持有滚动状态；实例可以同时服务普通 Chat 与 Map
 * （各自的 streamKey 不同），互不影响。
 */
export class FlowScroll {
  private readonly states = new Map<string, StreamState>();
  /** 正在观察的宿主：WeakMap 不可遍历，reset 需要显式列表。 */
  private readonly observations = new WeakMap<FlowScrollHost, Observation>();
  private observedHosts: FlowScrollHost[] = [];
  /** Chat 流的视觉滑条独立于阅读状态；Map feed 只调用 capture/restore，不会创建滑条。 */
  private readonly scrollbars = new Map<HTMLElement, FlowScrollbarBinding>();

  private scrollbarGeometry(binding: FlowScrollbarBinding): FlowScrollbarGeometry | undefined {
    const height = binding.host.clientHeight;
    const range = binding.host.scrollHeight - height;
    const rect = binding.track.getBoundingClientRect();
    const trackHeight = binding.track.clientHeight || rect.height || binding.root.clientHeight || height;
    if (height <= 0 || range <= 0 || trackHeight <= 0) return;
    const thumbHeight = Math.min(trackHeight, Math.max(Math.min(24, trackHeight), height * height / binding.host.scrollHeight));
    return { height: thumbHeight, travel: trackHeight - thumbHeight, range };
  }

  private refreshScrollbar(binding: FlowScrollbarBinding): void {
    const size = this.scrollbarGeometry(binding);
    binding.root.toggleAttribute('data-flow-scrollbar-overflow', Boolean(size));
    if (!size) {
      const pointerId = binding.drag?.pointerId;
      binding.drag = undefined;
      if (pointerId !== undefined && binding.thumb.hasPointerCapture?.(pointerId)) binding.thumb.releasePointerCapture(pointerId);
      binding.root.removeAttribute('data-flow-scrollbar-visible');
      binding.thumb.style.height = '0px';
      binding.thumb.style.transform = 'translateY(0px)';
      return;
    }
    const progress = clamp(binding.host.scrollTop / size.range, 0, 1);
    binding.thumb.style.height = `${size.height}px`;
    binding.thumb.style.transform = `translateY(${progress * size.travel}px)`;
  }

  private observeScrollbarContent(binding: FlowScrollbarBinding): void {
    if (!binding.observer) return;
    binding.observer.disconnect();
    binding.observedChildren.length = 0;
    binding.observer.observe(binding.host);
    for (const child of binding.host.children) {
      binding.observedChildren.push(child);
      binding.observer.observe(child);
    }
  }

  private updateScrollbarVisibility(binding: FlowScrollbarBinding, event: PointerEvent): void {
    if (!this.scrollbarGeometry(binding) || event.pointerType === 'touch') {
      binding.root.removeAttribute('data-flow-scrollbar-visible');
      return;
    }
    if (binding.drag) {
      binding.root.setAttribute('data-flow-scrollbar-visible', '');
      return;
    }
    const target = event.target;
    binding.root.toggleAttribute('data-flow-scrollbar-visible', target instanceof Node && binding.root.contains(target));
  }

  private disposeScrollbar(binding: FlowScrollbarBinding, unwrap: boolean): void {
    const { host, root } = binding;
    if (binding.drag && binding.thumb.hasPointerCapture?.(binding.drag.pointerId)) {
      binding.thumb.releasePointerCapture(binding.drag.pointerId);
    }
    binding.drag = undefined;
    binding.listeners.abort();
    binding.observer?.disconnect();
    host.removeEventListener('scroll', binding.onScroll);
    host.classList.remove('flow-scroll-region__viewport');
    if (unwrap && host.parentElement === root) root.replaceWith(host);
    else root.remove();
    this.scrollbars.delete(host);
  }

  private mountScrollbar(host: FlowScrollHost): FlowScrollbarBinding | undefined {
    if (typeof HTMLElement === 'undefined' || !(host instanceof HTMLElement) || !host.classList.contains('chat-stream')) return;
    for (const [oldHost, binding] of this.scrollbars) {
      if (!oldHost.isConnected || !binding.root.isConnected) this.disposeScrollbar(binding, false);
    }
    const existing = this.scrollbars.get(host);
    if (existing && existing.root.contains(host)) return existing;
    if (existing) this.disposeScrollbar(existing, false);
    const parent = host.parentElement;
    if (!parent) return;

    const root = document.createElement('div');
    root.className = 'flow-scroll-region';
    host.classList.add('flow-scroll-region__viewport');

    const track = document.createElement('div');
    track.className = 'flow-scroll-region__track';
    track.setAttribute('aria-hidden', 'true');
    const thumb = document.createElement('div');
    thumb.className = 'flow-scroll-region__thumb';
    track.append(thumb);
    parent.insertBefore(root, host);
    root.append(host, track);

    const listeners = new AbortController();
    let binding!: FlowScrollbarBinding;
    binding = {
      host, root, track, thumb, listeners,
      onScroll: () => this.refreshScrollbar(binding),
      observer: typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => this.refreshScrollbar(binding)),
      observedChildren: [],
    };
    this.scrollbars.set(binding.host, binding);

    const options = { signal: listeners.signal };
    binding.host.addEventListener('scroll', binding.onScroll, options);
    root.addEventListener('pointermove', event => this.updateScrollbarVisibility(binding, event as PointerEvent), { ...options, capture: true });
    root.addEventListener('pointerleave', () => {
      if (!binding.drag) root.removeAttribute('data-flow-scrollbar-visible');
    }, options);
    root.addEventListener('wheel', event => {
      const wheel = event as WheelEvent;
      const size = this.scrollbarGeometry(binding);
      if (!track.contains(wheel.target instanceof Node ? wheel.target : null) || !size) return;
      const multiplier = wheel.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : wheel.deltaMode === WheelEvent.DOM_DELTA_PAGE ? binding.host.clientHeight : 1;
      const before = binding.host.scrollTop;
      const after = clamp(before + wheel.deltaY * multiplier, 0, size.range);
      if (after === before) return;
      binding.host.scrollTop = after;
      if (wheel.cancelable) wheel.preventDefault();
      this.refreshScrollbar(binding);
    }, { ...options, capture: true, passive: false });
    thumb.addEventListener('pointerdown', event => {
      const pointer = event as PointerEvent;
      const size = this.scrollbarGeometry(binding);
      if (pointer.button !== 0 || !size?.travel || pointer.pointerType === 'touch') return;
      pointer.preventDefault();
      binding.drag = { pointerId: pointer.pointerId, startY: pointer.clientY, scrollTop: binding.host.scrollTop };
      root.setAttribute('data-flow-scrollbar-visible', '');
      thumb.setPointerCapture?.(pointer.pointerId);
    }, options);
    thumb.addEventListener('pointermove', event => {
      const pointer = event as PointerEvent;
      if (binding.drag?.pointerId !== pointer.pointerId) return;
      const size = this.scrollbarGeometry(binding);
      if (!size?.travel) return;
      binding.host.scrollTop = clamp(binding.drag.scrollTop + (pointer.clientY - binding.drag.startY) * size.range / size.travel, 0, size.range);
      this.refreshScrollbar(binding);
    }, options);
    const endDrag = (event: Event): void => {
      const pointer = event as PointerEvent;
      if (binding.drag?.pointerId !== pointer.pointerId) return;
      const pointerId = binding.drag.pointerId;
      binding.drag = undefined;
      if (thumb.hasPointerCapture?.(pointerId)) thumb.releasePointerCapture(pointerId);
      this.updateScrollbarVisibility(binding, pointer);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) thumb.addEventListener(type, endDrag, options);
    this.observeScrollbarContent(binding);
    this.refreshScrollbar(binding);
    return binding;
  }

  private refreshScrollbarFor(host: FlowScrollHost): void {
    if (typeof HTMLElement === 'undefined' || !(host instanceof HTMLElement)) return;
    const binding = this.scrollbars.get(host);
    if (binding) this.refreshScrollbar(binding);
  }

  private stateFor(streamKey: string): StreamState {
    const existing = this.states.get(streamKey);
    if (existing) return existing;
    const state = stateOf();
    this.states.set(streamKey, state);
    return state;
  }

  /** 重建 DOM 前调用：记录比例、贴底标记与阅读锚点，并断开旧观察器。 */
  capture(host: FlowScrollHost, streamKey: string = DEFAULT_STREAM_KEY): void {
    this.disconnect(host);
    const state = this.stateFor(streamKey);
    state.scrollTop = host.scrollTop;
    const max = maxScroll(host);
    if (max <= 0) {
      state.ratio = 1;
      state.atBottom = true;
      state.anchor = null;
      return;
    }
    state.ratio = host.scrollTop / max;
    state.atBottom = host.scrollTop + host.clientHeight >= host.scrollHeight - BOTTOM_TOLERANCE;
    state.anchor = captureAnchor(host);
  }

  /** 重建 DOM 后调用：贴底跟随、比例恢复或锚点恢复。 */
  restore(host: FlowScrollHost, options: FlowRestoreOptions): void {
    // Attach the layout-neutral overlay before measuring or restoring the reading position.
    this.mountScrollbar(host);
    const key = options.streamKey ?? DEFAULT_STREAM_KEY;
    const previous = this.states.get(key);
    if (!previous && !options.initialFollow && !options.force) return;
    const state = previous ?? this.stateFor(key);
    const max = maxScroll(host);
    // 跟随只在原本贴底时成立；用户上翻时“有新内容”不改变阅读位置。
    const follow = state.atBottom && Boolean(options.follow || !previous && options.initialFollow);
    if (follow || options.force) {
      state.ratio = 1;
      state.atBottom = true;
      host.scrollTop = max;
      this.refreshScrollbarFor(host);
      return;
    }
    if (options.mode === 'ratio') {
      host.scrollTop = state.ratio * max;
      this.refreshScrollbarFor(host);
      return;
    }
    // 无几何信息（测试替身 / 未布局）时按原值恢复，交给浏览器自身夹取。
    if (!state.anchor || typeof host.getBoundingClientRect !== 'function') {
      host.scrollTop = state.scrollTop;
      this.refreshScrollbarFor(host);
      return;
    }
    const anchor = resolveAnchor(host, state.anchor);
    if (!anchor) {
      host.scrollTop = state.scrollTop;
      this.refreshScrollbarFor(host);
      return;
    }
    const hostTop = host.getBoundingClientRect().top;
    host.scrollTop = clamp(host.scrollTop + (anchor.element.getBoundingClientRect().top - hostTop) - anchor.offset, 0, max);
    this.refreshScrollbarFor(host);
  }

  /**
   * 观察宿主内图片撑开高度；只在贴底时跟随。
   * 宿主本身尺寸固定，内容撑高不会触发自身 resize，因此观察 `<img>`。
   */
  observe(host: FlowScrollHost, streamKey: string = DEFAULT_STREAM_KEY): void {
    this.disconnect(host);
    const state = this.stateFor(streamKey);
    const scrollbar = this.mountScrollbar(host);
    if (scrollbar) this.observeScrollbarContent(scrollbar);
    if (!state.atBottom) return;
    if (typeof ResizeObserver === 'undefined' || typeof host.querySelectorAll !== 'function') return;
    const images = Array.from(host.querySelectorAll('img'));
    if (images.length === 0) return;
    const listener = (): void => {
      const max = maxScroll(host);
      state.atBottom = max <= 0 || host.scrollTop + host.clientHeight >= host.scrollHeight - BOTTOM_TOLERANCE;
    };
    host.addEventListener('scroll', listener);
    const observer = new ResizeObserver(() => {
      if (!state.atBottom) return;
      host.scrollTop = maxScroll(host);
    });
    for (const image of images) observer.observe(image);
    this.observations.set(host, { listener, observer });
    this.observedHosts.push(host);
  }

  /** 断开指定宿主的观察器与 scroll 监听。 */
  disconnect(host: FlowScrollHost): void {
    const observation = this.observations.get(host);
    if (observation) {
      host.removeEventListener('scroll', observation.listener);
      observation.observer.disconnect();
      this.observations.delete(host);
    }
    this.observedHosts = this.observedHosts.filter(observed => observed !== host);
  }

  /** 会话重置：断开全部宿主并清空快照。 */
  /** Release one retired flow host without forgetting its stream position. */
  release(host: FlowScrollHost): void {
    this.disconnect(host);
    if (typeof HTMLElement !== 'undefined' && host instanceof HTMLElement) {
      const binding=this.scrollbars.get(host);
      if(binding)this.disposeScrollbar(binding,true);
    }
  }
  reset(): void {
    for (const host of [...this.observedHosts]) this.disconnect(host);
    this.observedHosts = [];
    for (const binding of [...this.scrollbars.values()]) this.disposeScrollbar(binding, true);
    this.states.clear();
  }
}
