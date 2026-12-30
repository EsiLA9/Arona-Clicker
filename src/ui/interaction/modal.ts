// ============================================================
// ui/modal.ts — 弹窗母版（ModalManager）
//
// 供全站复用的模态弹窗：遮罩 + 面板 + 标题 + 内容体 + 底部操作区。
// 用法：
//   const modal = new ModalManager();
//   modal.open({ title, body, footer?, onClose? });
//   modal.close();
//
// 关闭方式：右上角 ×、点击遮罩、Esc（dismissable 为 false 时禁用 Esc/遮罩）。
// 挂载于 body 级（同 floating-tooltip），不随 #app 重建而丢失。
// ============================================================

import {bindOverlayScrollbars,renderOverlayViewport,type OverlayScrollbarGroup} from './overlay-scrollbar';

export interface ModalCandidate {
  readonly template?:ModalOptions['template'];
  root:HTMLElement; panel:HTMLElement; previous?:HTMLElement;
  opener:()=>HTMLElement|null|undefined;
  publish:()=>void;
}
export interface ModalOptions {
  /** Business template, not author content. Bind actions while the panel is still detached. */
  template?:'spot-gacha';
  bind?:(panel:HTMLElement)=>void;
  mount?:(candidate:ModalCandidate)=>void;
  id?: string;
  /** 标题（自动转义）。 */
  title?: string;
  /** 内容体 HTML。 */
  body: string;
  /** 底部操作区 HTML（如确认/取消按钮）。 */
  footer?: string;
  /** 面板最大宽度（px）。 */
  width?: number;
  /** 仅用于需要专用布局的弹窗面板。 */
  panelClass?: string;
  /** 编辑器工作台外观；普通游戏弹窗保持默认样式。 */
  appearance?: 'editor';
  overlayScrollbar?: boolean;
  /** 是否可关闭（Esc + 遮罩点击）。默认 true。 */
  dismissable?: boolean;
  /** Supply a replacement trigger if the original is reconstructed on close. */
  returnFocus?: () => HTMLElement | null | undefined;
  /** Explicit business presentation origin; independent of transient document focus. */
  presentationOpener?: () => HTMLElement | null | undefined;
  /** Author-side unconfirmed candidate; never denotes a file write or a game modal. */
  authorInput?: {recordId?:string;pending():boolean};
  onClose?: (reason: 'close' | 'replace' | 'dispose') => void;
  onAction?: (action: string) => void;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]!));
}

// Explicit editor and specialized panels keep their own appearance.
function isGameModal(opts: ModalOptions): boolean {
  return opts.appearance !== 'editor' && !opts.template
    && (!opts.panelClass || opts.panelClass === 'next-spot-payment');
}
function usesModalScrollbar(opts: ModalOptions): boolean {
  return opts.overlayScrollbar || isGameModal(opts) || !opts.panelClass && opts.appearance !== 'editor';
}

/** 渲染弹窗骨架（供复用/测试）。 */
export function renderModalShell(opts: ModalOptions): string {
  const width = opts.width ? ` style="max-width:${opts.width}px"` : '';
  const title = opts.title ? escapeHtml(opts.title) : '';
  const dismissable = opts.dismissable ?? true;
  const panelClass = opts.panelClass ? ` ${opts.panelClass}` : '';
  const game = isGameModal(opts);
  const editorClass = opts.appearance === 'editor' ? ' editor-modal-panel' : '';
  const gameClass = game ? ' game-modal-panel' : '';
  const editorOverlayClass = opts.appearance === 'editor' ? ' editor-modal-overlay' : '';
  const editorHeadClass = opts.appearance === 'editor' ? ' editor-modal-head' : '';
  const editorBodyClass = opts.appearance === 'editor' ? ' editor-modal-body' : '';
  const editorFootClass = opts.appearance === 'editor' ? ' editor-modal-foot' : '';
  const overlayClass = opts.panelClass === 'user-theme-modal' ? ' modal-overlay-user-theme' : '';
  const headClass = opts.panelClass === 'user-theme-modal' ? ' modal-head-user-theme' : '';
  // Bespoke editor dialogs own their internal panes; ordinary dialogs share the floating bar.
  const body = usesModalScrollbar(opts)
    ? renderOverlayViewport('modal-body' + editorBodyClass,'',opts.body)
    : `<div class="modal-body${editorBodyClass}">${opts.body}</div>`;
  return `
    <div class="modal-overlay${overlayClass}${editorOverlayClass}${game ? ' game-modal-overlay' : ''}" ${dismissable ? 'data-modal-overlay' : ''}>
      <section class="modal-panel${editorClass}${gameClass}${panelClass}" role="dialog" aria-modal="true" tabindex="-1"${title ? ` aria-label="${title}"` : ''}${width}>
        <header class="modal-head${headClass}${editorHeadClass}" ${opts.panelClass === 'user-theme-modal' ? 'data-user-theme-drag' : ''}>
          <span class="eyebrow">${title}</span>
          <button class="modal-close icon-button${opts.appearance === 'editor' ? ' editor-modal-close' : ''}" aria-label="关闭" title="关闭">${game || opts.overlayScrollbar ? '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>' : '×'}</button>
        </header>
        ${body}
        ${opts.footer ? `<footer class="modal-foot${editorFootClass}">${opts.footer}</footer>` : ''}
      </section>
    </div>`;
}

type Presentation = {
  readonly root: HTMLElement;
  readonly panel: HTMLElement;
  readonly options: ModalOptions;
  /** Includes the previous modal's fallback when a lower modal closes first. */
  readonly openers: readonly (() => HTMLElement | null | undefined)[];
  readonly related: Set<HTMLElement>;
  readonly authorInput?: ModalOptions['authorInput'];
  readonly authorComposing: Set<Element>;
  readonly presentationOpeners?: readonly (() => HTMLElement | null | undefined)[];
  lastFocus?: HTMLElement;
  scrollbars?: OverlayScrollbarGroup;
};

const stacks = new WeakMap<Document, Presentation[]>();
const pendingAuthor=(view:Presentation)=>!!view.authorInput&&(view.authorComposing.size>0||view.authorInput.pending());
/** Inspect the actual editor modal stack, including a nested child. */
export function hasUnconfirmedAuthorInput(recordId?:string,doc:Document|undefined=globalThis.document):boolean{
  return !!doc&&(stacks.get(doc)??[]).some(view=>pendingAuthor(view)&&(!recordId||view.authorInput?.recordId===recordId));
}
const focusSelector = 'button, input:not([type=hidden]), select, textarea, a[href], summary, [contenteditable]:not([contenteditable=false]), [tabindex]';
const owns = (view: Presentation, node: Node) => view.panel.contains(node)
  || [...view.related].some(root => root.contains(node));
const top = (doc: Document) => { const stack = stacks.get(doc); return stack?.[stack.length - 1]; };

function available(el: HTMLElement): boolean {
  if (!el.isConnected || el.matches(':disabled') || el.closest('[hidden], [inert]')) return false;
  for (let item: HTMLElement | null = el; item; item = item.parentElement) {
    const style = item.ownerDocument.defaultView?.getComputedStyle(item);
    if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse') return false;
    if (item !== el && item.matches('details:not([open])') && !item.querySelector(':scope > summary')?.contains(el)) return false;
  }
  return true;
}

function tabbables(view: Presentation): HTMLElement[] {
  return [view.panel, ...view.related].flatMap(root => [...root.querySelectorAll<HTMLElement>(focusSelector)])
    .filter(el => (el.tabIndex >= 0 || el.matches('summary,[contenteditable]:not([contenteditable=false])') && !el.hasAttribute('tabindex')) && available(el))
    .sort((a, b) => (a.tabIndex > 0 ? a.tabIndex : Infinity) - (b.tabIndex > 0 ? b.tabIndex : Infinity));
}

function focus(el: HTMLElement): void { el.focus({ preventScroll: true }); }
function focusWithin(view: Presentation, remember: boolean): void {
  const candidate = (remember ? view.lastFocus : undefined)
    ?? view.panel.querySelector<HTMLElement>('[data-modal-initial-focus], [autofocus]');
  focus(candidate && available(candidate) ? candidate : tabbables(view)[0] ?? view.panel);
}

function nativeDialogOpen(doc: Document): boolean {
  // A native dialog in the browser top layer already owns its own keyboard/focus.
  return !!doc.querySelector('dialog[open]') && (() => {
    try { return !!doc.querySelector('dialog:modal'); } catch { return false; }
  })();
}

/** Keyboard ownership query used by non-modal auxiliaries; no DOM selector guesses. */
export function modalOwnsEscape(document:Document):boolean {
  return Boolean(top(document))||nativeDialogOpen(document);
}

export class ModalManager {
  private current?: Presentation;
  private readonly listeners = new AbortController();
  private generation = 0;
  private listening = false;

  constructor(private readonly paintGamePanel?: (panel: HTMLElement) => void) {}

  private readonly onKeydown = (event: KeyboardEvent): void => {
    const view = this.current;
    if (!view || !this.isTop(view.panel, event)) return;
    if (event.key === 'Escape' && (view.options.dismissable ?? true)) {
      event.preventDefault();
      this.close();
    } else if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const controls = tabbables(view);
      const active = view.root.ownerDocument.activeElement;
      const before = controls.indexOf(active as HTMLElement);
      const next = before < 0 ? (event.shiftKey ? controls.length - 1 : 0)
        : (before + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
      event.preventDefault();
      focus(controls[next] ?? view.panel);
    }
  };

  private readonly onFocus = (event: FocusEvent): void => {
    const view = this.current;
    const target = event.target;
    if (!view || top(view.root.ownerDocument) !== view || !(target instanceof HTMLElement)
      || nativeDialogOpen(view.root.ownerDocument)) return;
    if (owns(view, target)) view.lastFocus = target;
    else focusWithin(view, true);
  };

  /** Open a body-level portal and return the actual panel owned by this call. */
  open(opts: ModalOptions): HTMLElement {
    if (this.listeners.signal.aborted) throw new Error('Modal manager is disposed');
    if(this.current&&pendingAuthor(this.current))throw new Error('请先确认或取消当前编辑候选。');
    const intent = ++this.generation;
    const doc = document;
    const before = top(doc), previous = this.current;
    const active = doc.activeElement instanceof HTMLElement && doc.activeElement !== doc.body ? doc.activeElement : null;
    const inherited = previous && active && owns(previous, active) ? previous.openers
      : [...(active ? [() => active] : []), ...(before?.openers ?? [])];
    const root = doc.createElement('div');
    root.className = 'app-modal is-open';
    root.innerHTML = renderModalShell(opts);
    const panel = root.querySelector<HTMLElement>('.modal-panel')!;
    panel.dataset.themeHostId='modal';
    const view: Presentation = { root, panel, options: opts,
      openers: opts.returnFocus ? [...inherited, opts.returnFocus] : inherited,
      presentationOpeners:opts.presentationOpener?[opts.presentationOpener]:undefined, related: new Set(),
      authorInput:opts.authorInput&&{...opts.authorInput,recordId:opts.authorInput.recordId??before?.authorInput?.recordId},
      authorComposing:new Set() };
    if(view.authorInput){
      root.addEventListener('compositionstart',event=>{
        if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement)view.authorComposing.add(event.target);
      },true);
      root.addEventListener('compositionend',event=>{if(event.target instanceof Element)view.authorComposing.delete(event.target);},true);
    }

    if(opts.template)root.dataset.modalTemplate=opts.template;
    opts.bind?.(panel);
    root.addEventListener('click', event => {
      if (this.current !== view || top(doc) !== view || !(event.target instanceof Element)||view.authorComposing.size) return;
      const close = event.target.closest('.modal-close');
      if (close && panel.contains(close) && !close.matches(':disabled')) { this.close(); return; }
      const action = event.target.closest<HTMLElement>('[data-modal-action]');
      if (action && panel.contains(action) && !action.matches(':disabled')) {
        view.options.onAction?.(action.dataset.modalAction!);
        return;
      }
      if (event.target.matches('[data-modal-overlay]')) this.close();
    });
    const stack = stacks.get(doc) ?? [];
    if (!stacks.has(doc)) stacks.set(doc, stack);
    const publish=()=>{
      if(intent!==this.generation||this.listeners.signal.aborted)throw Error('modal-intent-expired');
      // Until append succeeds the old view and all its listeners remain live.
      doc.body.append(root);
      const index=previous?stack.indexOf(previous):-1;
      if(index>=0)stack.splice(index,1);
      this.current=view;stack.push(view);
      if(previous)previous.root.remove();
    };
    try{
      if(opts.mount)opts.mount({root,panel,template:opts.template,previous:previous?.root,opener:()=>this.resolveOpener(view),publish});
      else {
        if (isGameModal(opts)) this.paintGamePanel?.(panel);
        publish();
      }
      if (this.current===view && usesModalScrollbar(opts)) view.scrollbars=bindOverlayScrollbars(root,true);
    }catch(error){
      view.scrollbars?.dispose();
      root.remove();const index=stack.indexOf(view);if(index>=0)stack.splice(index,1);
      if(this.current===view){this.current=previous;if(previous){doc.body.append(previous.root);stack.push(previous);}if(active?.isConnected)focus(active);}
      throw error;
    }
    if (!this.listening) {
      this.listening = true;
      doc.addEventListener('keydown', this.onKeydown, { signal: this.listeners.signal });
      doc.addEventListener('focusin', this.onFocus, { signal: this.listeners.signal });
    }
    previous?.scrollbars?.dispose();
    previous?.options.onClose?.('replace');
    if(this.current===view&&intent===this.generation)focusWithin(view,false);
    return panel;
  }

  /** Presentation follows the opening host rather than the body placement.
   * Resolve an existing replacement trigger when the original is reconstructed. */
  private resolveOpener(view:Presentation):HTMLElement|null|undefined {
    if(!view.presentationOpeners)return;
    for(const resolve of view.presentationOpeners){
      const el=resolve();if(el?.isConnected&&!owns(view,el))return el;
    }
    return null;
  }
  closeIfOriginLost():boolean{
    if(!this.current||this.resolveOpener(this.current)!==null)return false;
    this.close();return true;
  }
  presentationOpener(target:Node):HTMLElement|null|undefined {
    const view=this.current;if(!view||!(view.root===target||owns(view,target)))return;
    return this.resolveOpener(view);
  }
  /** Register a separately positioned, session-bound control surface (e.g. theme layers). */
  include(panel: HTMLElement, surface: HTMLElement): ()=>void {
    const view=this.current;
    if (view?.panel === panel && surface.ownerDocument === panel.ownerDocument) view.related.add(surface);
    return ()=>view?.related.delete(surface);
  }

  /** The auxiliary surface receives Escape only while its owning presentation is active. */
  isTop(panel: HTMLElement, event?: KeyboardEvent): boolean {
    return !event?.defaultPrevented && !event?.isComposing && top(panel.ownerDocument)?.panel === panel
      && !nativeDialogOpen(panel.ownerDocument);
  }

  close(): void {
    if(this.current?.authorComposing.size)return;
    ++this.generation;
    const view = this.current;
    if (view) this.release(view, 'close', true);
  }

  /** Accepted page replacement must not run a user-close render or focus its retired source. */
  closeForNavigation():void {
    ++this.generation;
    if(this.current)this.release(this.current,'replace',false);
  }

  isOpen(): boolean { return !!this.current; }

  owns(target: Node): boolean { return !!this.current && owns(this.current, target); }

  dispose(): void {
    this.generation++;
    this.listeners.abort();
    const view = this.current;
    if (view) this.release(view, 'dispose', true);
  }

  private release(view: Presentation, reason: 'close' | 'replace' | 'dispose', restore: boolean): void {
    const doc = view.root.ownerDocument;
    const stack = stacks.get(doc)!;
    const wasTop = top(doc) === view;
    this.current = undefined;
    stack.splice(stack.indexOf(view), 1);
    const exposed = top(doc);
    view.scrollbars?.dispose();
    view.root.remove();
    try { view.options.onClose?.(reason); }
    finally {
      // Cleanup can render, pick a more appropriate focus target, or open a new modal.
      if (restore && wasTop && top(doc) === exposed && !nativeDialogOpen(doc)) {
        const active = doc.activeElement;
        if (!(active instanceof HTMLElement) || active === doc.body || !available(active) || exposed && !owns(exposed, active)) {
          const returnTo = view.openers.map(resolve => resolve()).find(el => el && available(el) && (!exposed || owns(exposed, el)));
          if (returnTo) focus(returnTo);
          else if (exposed) focusWithin(exposed, true);
        }
      }
    }
  }
}
