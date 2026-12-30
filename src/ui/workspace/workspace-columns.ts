import { patchEditorDOM } from './editor-dom';
import { refreshLegacyHostVisual } from '../presentation/presentation-service';
import type { UIContext } from '../runtime/context';
import { captureFocusWithin, restoreFocusWithin } from '../interaction/focus';
import { bindColumnActions } from './column-actions';
import { renderWorkspaceColumn, renderWorkspaceFrame, workspaceColumns, workspaceScope, columnInstanceId, syncWorkspaceSlotIntent } from '../components/shared/workspace-frame';
import type { WorkspaceColumnSpec, WorkspaceFrameSpec } from './workspace-frame-contracts';
import { captureWorkspaceColumnScroll, restoreWorkspaceColumnScroll } from '../interaction/workspace-scroll';

export interface ColumnToken { readonly owner: symbol; readonly instanceId: string; readonly generation: number }
interface MountedColumn {
  node: HTMLElement;
  ctx: UIContext;
  spec: WorkspaceColumnSpec;
  markup: string;
  token: ColumnToken;
  cleanup: () => void;
  afterContentUpdate?: () => void;
  workspaceBack?: (() => void) | null;
}

function chatStreamIdentity(host: HTMLElement): string {
  const stream = host.dataset.flowStreamKey?.trim();
  if (stream) return stream;
  const owner = host.closest<HTMLElement>('[data-chat-owner]')?.dataset.chatOwner?.trim();
  return owner ? `conversation:${owner}` : 'chat:global';
}

export interface ColumnMountOptions {
  onBack?: (() => void) | null;
}
export interface ColumnMutationHooks {
  beforeReplace?: (root: HTMLElement) => void;
  afterReplace?: (root: HTMLElement) => void;
}

export interface FrameContentPolicy {
  prepare?: (frame: HTMLElement) => void;
  /** Optional in-place content patch for the same semantic binding (e.g. an active text editor). */
  patch?: (current: HTMLElement, next: HTMLElement, beforeRemove: (root: HTMLElement) => void) => void;
  beforeRemove?: (root: HTMLElement) => void;
}

/** Keyed DOM ownership only. Scheduling and business commands stay with the caller. */
export class WorkspaceColumns {
  private readonly mounted = new Map<string, MountedColumn>();
  private generation = 0;
  private readonly owner = Symbol('workspace-columns');

  constructor(private readonly hooks: ColumnMutationHooks = {}) {}

  token(instanceId: string): ColumnToken | undefined { return this.mounted.get(instanceId)?.token; }
  isCurrent(token: ColumnToken): boolean {
    return token.owner === this.owner && this.mounted.get(token.instanceId)?.token.generation === token.generation;
  }
  node(instanceId: string): HTMLElement | undefined { return this.mounted.get(instanceId)?.node; }
  spec(instanceId: string): WorkspaceColumnSpec | undefined { return this.mounted.get(instanceId)?.spec; }
  ids(): string[] { return [...this.mounted.keys()]; }

  private create(ctx: UIContext, scope: string, spec: WorkspaceColumnSpec): HTMLElement {
    const template = document.createElement('template');
    template.innerHTML = renderWorkspaceColumn(ctx, spec, scope);
    return template.content.firstElementChild as HTMLElement;
  }

  private bind(node: HTMLElement, ctx: UIContext, scope: string, spec: WorkspaceColumnSpec,
    workspaceBack: (() => void) | null = null, mounts = this.mounted): MountedColumn {
    const id = columnInstanceId(scope, spec);
    const record: MountedColumn = { node, ctx, spec, workspaceBack, markup: renderWorkspaceColumn(ctx, spec, scope), token: { owner: this.owner, instanceId: id, generation: ++this.generation }, cleanup: () => {} };
    const back = (event: Event): void => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest(record.spec.backSelector ?? '[data-column-back], [data-workspace-back]');
      if (!button || button.closest('[data-column-instance]') !== node) return;
      const action = record.spec.onBack === undefined ? record.workspaceBack : record.spec.onBack;
      event.preventDefault();
      event.stopImmediatePropagation();
      action?.();
    };
    node.addEventListener('click', back, true);
    const unbindActions = bindColumnActions(node, () => record.spec.actions ?? {});
    const lifetime = new AbortController();
    let binding: ReturnType<NonNullable<WorkspaceColumnSpec['bind']>>;
    try {
      binding = spec.bind?.(node, lifetime.signal);
    } catch (error) {
      lifetime.abort();
      node.removeEventListener('click', back, true);
      unbindActions();
      throw error;
    }
    const dispose = typeof binding === 'function' ? binding : binding?.dispose.bind(binding);
    record.afterContentUpdate = typeof binding === 'object' && binding
      ? binding.afterContentUpdate?.bind(binding)
      : undefined;
    record.cleanup = () => { lifetime.abort(); node.removeEventListener('click', back, true); unbindActions(); dispose?.(); };
    this.backVisibility(record);
    mounts.set(id, record);
    return record;
  }

  /** Bind a connected candidate frame without replacing any active column records. */
  prepareFrame(frame: HTMLElement, ctx: UIContext, spec: WorkspaceFrameSpec, reportCleanup: (error: unknown) => void,
    retainedColumnIds?: ReadonlySet<string>) {
    const pending = new Map<string, MountedColumn>();
    const scope = workspaceScope(spec);
    const discard = (): void => {
      for (const record of [...pending.values()].reverse()) {
        try { record.cleanup(); } catch (error) { reportCleanup(error); }
      }
      pending.clear();
    };
    try {
      for (const column of workspaceColumns(spec)) {
        if (column.visible === false) continue;
        const id = columnInstanceId(scope, column);
        if (retainedColumnIds?.has(id)) continue;
        const node = [...frame.children].find(child => (child as HTMLElement).dataset.columnInstance === id) as HTMLElement | undefined;
        if (!node) throw new Error(`缺少工作台栏位：${id}`);
        this.bind(node, ctx, scope, column, spec.onBack, pending);
      }
    } catch (error) {
      discard();
      throw error;
    }
    return {
      discard,
      commit: () => {
        for (const [id, record] of pending) this.mounted.set(id, record);
        pending.clear();
      },
    };
  }

  private backVisibility(record: MountedColumn): void {
    // Navigation belongs to this mount, including explicit disabling via null.
    const action = record.spec.onBack === undefined ? record.workspaceBack : record.spec.onBack;
    record.node.querySelectorAll<HTMLElement>(record.spec.backSelector ?? '[data-column-back], [data-workspace-back]').forEach(node => { node.hidden = !action; });
  }

  /** Attach to string-rendered game DOM; no second render or scheduling system. */
  adopt(root: ParentNode, ctx: UIContext, spec: WorkspaceFrameSpec): void {
    for (const column of workspaceColumns(spec).filter(item => item.visible !== false)) {
      const id = columnInstanceId(workspaceScope(spec), column);
      const node = [...root.querySelectorAll<HTMLElement>('[data-column-instance]')].find(item => item.dataset.columnInstance === id);
      if (!node) continue;
      const current = this.mounted.get(id);
      if (current?.node === node && current.spec.bindingKey === column.bindingKey && current.spec.definitionId === column.definitionId) {
        current.spec = column;
        current.ctx = ctx;
        current.workspaceBack = spec.onBack;
        this.backVisibility(current);
      } else {
        current?.cleanup();
        this.bind(node, ctx, workspaceScope(spec), column, spec.onBack);
      }
    }
    this.releaseDetached();
  }

  /** Reorder and resize existing keyed roots; render only new or changed content. */
  mount(root: HTMLElement, ctx: UIContext, spec: WorkspaceFrameSpec, content: FrameContentPolicy = {}): void {
    const columns = workspaceColumns(spec).filter(item => item.visible !== false);
    const template = document.createElement('template');
    template.innerHTML = renderWorkspaceFrame(ctx, { ...spec, columns });
    const nextFrame = template.content.firstElementChild as HTMLElement;
    content.prepare?.(nextFrame);
    const beforeRemove = (node: HTMLElement) => { content.beforeRemove?.(node); this.hooks.beforeReplace?.(node); };
    const nextColumns = new Map([...nextFrame.children].flatMap(node => {
      const column = node as HTMLElement;
      return column.dataset.columnInstance ? [[column.dataset.columnInstance, column] as const] : [];
    }));
    let frame = [...root.children].find(node => node.getAttribute('data-workspace-instance') === workspaceScope(spec)) as HTMLElement | undefined;
    if (!frame) {
      this.releaseWithin(root);
      beforeRemove(root);
      root.replaceChildren(nextFrame);
      frame = nextFrame;
      this.adopt(root, ctx, spec);
      this.hooks.afterReplace?.(root);
      return;
    }
    // A caller may mount onto string-rendered DOM. Register its existing roots
    // before reconciliation so they are updated rather than duplicated.
    const scope = workspaceScope(spec);
    for (const column of columns) {
      const id = columnInstanceId(scope, column);
      const registered = this.mounted.get(id)?.node;
      const node = (registered?.parentElement === frame ? registered : [...frame.children]
        .find(item => item.getAttribute('data-column-instance') === id)) as HTMLElement | undefined;
      if (!node || this.mounted.get(id)?.node === node) continue;
      this.mounted.get(id)?.cleanup();
      this.bind(node, ctx, scope, column, spec.onBack);
    }
    const active = document.activeElement instanceof HTMLElement && frame.contains(document.activeElement) ? document.activeElement : null;
    const expected = new Set(columns.map(column => columnInstanceId(workspaceScope(spec), column)));
    const overlayNodes = [...frame.children].filter(node => !node.hasAttribute('data-column-instance'));
    const nextOverlays = [...nextFrame.children].filter(node => !node.hasAttribute('data-column-instance'));
    const retainOverlay = overlayNodes.map(node => node.outerHTML).join('') === nextOverlays.map(node => node.outerHTML).join('');
    const seen = new Set<string>();
    for (const node of [...frame.children]) {
      const id = node.getAttribute('data-column-instance');
      if (id && expected.has(id) && (seen.has(id) || this.mounted.get(id)?.node !== node)) {
        beforeRemove(node as HTMLElement);
        node.remove();
        continue;
      }
      if (id) seen.add(id);
      if (id && expected.has(id)) continue;
      if (!id && retainOverlay) continue;
      beforeRemove(node as HTMLElement);
      if (id) this.release(id);
      node.remove();
    }
    columns.forEach((column, index) => {
      const id = columnInstanceId(workspaceScope(spec), column);
      let current = this.mounted.get(id);
      if (current && current.node.parentElement !== frame) { this.release(id); current = undefined; }
      if (current) {
        current.ctx = ctx;
        current.workspaceBack = spec.onBack;
        const markup = renderWorkspaceColumn(ctx, column, workspaceScope(spec));
        if (content.patch || current.markup !== markup || current.spec.bindingKey !== column.bindingKey || current.spec.definitionId !== column.definitionId) {
          this.writeColumn(current, column, ctx, spec.onBack, nextColumns.get(id), content);
        } else { current.spec = column; current.workspaceBack = spec.onBack; this.backVisibility(current); }
      } else {
        const node = nextColumns.get(id) ?? this.create(ctx, scope, column);
        frame!.append(node);
        this.bind(node, ctx, workspaceScope(spec), column, spec.onBack);
        this.hooks.afterReplace?.(node);
      }
      const node = this.mounted.get(id)!.node;
      if (frame!.children[index] !== node) frame!.insertBefore(node, frame!.children[index] ?? null);
    });
    for (const attribute of ['class', 'data-layout', 'data-responsive', 'data-composition']) {
      const value = nextFrame.getAttribute(attribute);
      if (value === null) frame.removeAttribute(attribute);
      else if (frame.getAttribute(attribute) !== value) frame.setAttribute(attribute, value);
    }
    frame.style.gridTemplateColumns = nextFrame.style.gridTemplateColumns;
    if (!retainOverlay) for (const child of nextOverlays) frame.append(child);
    if (active?.isConnected && document.activeElement !== active) active.focus({ preventScroll: true });
  }

  mountColumn(root: HTMLElement, ctx: UIContext, instanceId: string, spec: WorkspaceColumnSpec, options: ColumnMountOptions = {}): void {
    const slash = instanceId.lastIndexOf('/');
    const scope = slash >= 0 ? instanceId.slice(0, slash) : 'embedded';
    const key = slash >= 0 ? decodeURIComponent(instanceId.slice(slash + 1)) : instanceId;
    this.releaseWithin(root);
    this.hooks.beforeReplace?.(root);
    const column = { ...spec, key, onBack: options.onBack === undefined ? spec.onBack : options.onBack };
    const node = this.create(ctx, scope, column);
    root.replaceChildren(node);
    this.bind(node, ctx, scope, column);
    this.hooks.afterReplace?.(node);
  }

  update(instanceId: string, spec: WorkspaceColumnSpec, token?: ColumnToken, ctx?: UIContext, onBack?: (() => void) | null, content: FrameContentPolicy = {}): boolean {
    const current = this.mounted.get(instanceId);
    if (!current || (token && (token.instanceId !== instanceId || !this.isCurrent(token)))) return false;
    const scope = instanceId.slice(0, instanceId.lastIndexOf('/'));
    if (columnInstanceId(scope, spec) !== instanceId) return false;
    this.writeColumn(current, spec, ctx ?? current.ctx, onBack === undefined ? current.workspaceBack : onBack, undefined, content);
    return true;
  }

  private writeColumn(current: MountedColumn, spec: WorkspaceColumnSpec, ctx: UIContext,
    workspaceBack?: (() => void) | null, prepared?: HTMLElement, content: FrameContentPolicy = {}): void {
    const scope = current.token.instanceId.slice(0, current.token.instanceId.lastIndexOf('/'));
    const next = prepared ?? this.create(ctx, scope, spec);
    if (!prepared) content.prepare?.(next);
    const sameBinding = current.spec.bindingKey === spec.bindingKey && current.spec.definitionId === spec.definitionId;
    if(!sameBinding&&spec.rebindPreservingDOM&&current.spec.rebindPreservingDOM
      &&current.spec.definitionId===spec.definitionId
      &&current.markup===renderWorkspaceColumn(ctx,{...spec,bindingKey:current.spec.bindingKey},scope)){
      current.cleanup();
      const binding=next.getAttribute('data-column-binding');
      if(binding===null)current.node.removeAttribute('data-column-binding');else current.node.setAttribute('data-column-binding',binding);
      this.bind(current.node,ctx,scope,spec,workspaceBack);
      return;
    }
    const focus = captureFocusWithin(current.node);
    const scroll = captureWorkspaceColumnScroll(current.node);
    // Chat is an independent FlowScroll surface, not a generic workspace scroll owner.
    const chat = new Map([...current.node.querySelectorAll<HTMLElement>('.chat-stream')]
      .map(host => [chatStreamIdentity(host), host.scrollTop]));
    const beforeRemove = (node: HTMLElement) => { content.beforeRemove?.(node); this.hooks.beforeReplace?.(node); };
    let root = current.node;
    if (sameBinding) {
      const patch=content.patch ?? (root.querySelector('[data-editor-owned-content]') ? patchEditorDOM : undefined);
      if (patch) {
        patch(root, next, beforeRemove);
        const slot = root.querySelector(':scope > .presentation-host-content > .workspace-column__slot');
        if (slot) {
          const previousIntent=root.dataset.uiHostIntent;
          const host=syncWorkspaceSlotIntent(slot);
          if (host && !ctx.next && host.dataset.uiHostIntent!==previousIntent) refreshLegacyHostVisual(ctx,host);
        }
      }
      else {
        beforeRemove(root);
        for (const attribute of [...root.attributes]) if (!next.hasAttribute(attribute.name)) root.removeAttribute(attribute.name);
        for (const attribute of [...next.attributes]) if (root.getAttribute(attribute.name) !== attribute.value) root.setAttribute(attribute.name, attribute.value);
        root.replaceChildren(...[...next.childNodes]);
      }
      current.ctx = ctx;
      current.spec = spec;
      current.workspaceBack = workspaceBack;
      current.markup = renderWorkspaceColumn(ctx, spec, scope);
      this.backVisibility(current);
      current.afterContentUpdate?.();
    } else {
      beforeRemove(root);
      current.cleanup();
      root.replaceWith(next);
      root = next;
      this.bind(root, ctx, scope, spec, workspaceBack);
    }
    this.hooks.afterReplace?.(root);
    restoreWorkspaceColumnScroll(root, scroll);
    for (const host of root.querySelectorAll<HTMLElement>('.chat-stream')) {
      const position = chat.get(chatStreamIdentity(host));
      if (position !== undefined) host.scrollTop = position;
    }
    restoreFocusWithin(root, focus);
  }

  release(instanceId: string): void {
    const record = this.mounted.get(instanceId);
    this.mounted.delete(instanceId);
    record?.cleanup();
  }
  releaseWithin(root: HTMLElement, reportCleanup?: (error: unknown) => void): void {
    for (const [id, item] of this.mounted) {
      if (!root.contains(item.node)) continue;
      try { this.release(id); } catch (error) {
        if (!reportCleanup) throw error;
        reportCleanup(error);
      }
    }
  }
  releaseDetached(): void {
    for (const [id, item] of this.mounted) if (!item.node.isConnected) this.release(id);
  }
  dispose(): void {
    let error: unknown;
    let failed = false;
    for (const id of [...this.mounted.keys()].reverse()) {
      try { this.release(id); } catch (cause) { if (!failed) error = cause; failed = true; }
    }
    if (failed) throw error;
  }
}
