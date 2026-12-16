import type { UIContext } from '../runtime/context';
import { captureFocusWithin, restoreFocusWithin } from '../interaction/focus';
import { bindColumnActions } from './column-actions';
import { renderWorkspaceColumn, renderWorkspaceFrame, workspaceColumns, workspaceScope, columnInstanceId, type WorkspaceColumnSpec, type WorkspaceFrameSpec } from '../components/shared/workspace-frame';
import { workspaceColumnScrollTargets } from '../interaction/workspace-scroll';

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
  mount(root: HTMLElement, ctx: UIContext, spec: WorkspaceFrameSpec): void {
    const columns = workspaceColumns(spec).filter(item => item.visible !== false);
    const template = document.createElement('template');
    template.innerHTML = renderWorkspaceFrame(ctx, { ...spec, columns });
    const nextFrame = template.content.firstElementChild as HTMLElement;
    let frame = [...root.children].find(node => node.getAttribute('data-workspace-instance') === workspaceScope(spec)) as HTMLElement | undefined;
    if (!frame) {
      this.releaseWithin(root);
      this.hooks.beforeReplace?.(root);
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
      const node = [...frame.children].find(item => item.getAttribute('data-column-instance') === id) as HTMLElement | undefined;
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
      if (id && expected.has(id) && seen.has(id)) {
        this.hooks.beforeReplace?.(node as HTMLElement);
        node.remove();
        continue;
      }
      if (id) seen.add(id);
      if (id && expected.has(id)) continue;
      if (!id && retainOverlay) continue;
      this.hooks.beforeReplace?.(node as HTMLElement);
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
        if (current.markup !== markup || current.spec.bindingKey !== column.bindingKey || current.spec.definitionId !== column.definitionId) this.update(id, column, current.token, ctx);
        else { current.spec = column; current.workspaceBack = spec.onBack; this.backVisibility(current); }
      } else {
        const node = this.create(ctx, workspaceScope(spec), column);
        frame!.append(node);
        this.bind(node, ctx, workspaceScope(spec), column, spec.onBack);
        this.hooks.afterReplace?.(node);
      }
      const node = this.mounted.get(id)!.node;
      if (frame!.children[index] !== node) frame!.insertBefore(node, frame!.children[index] ?? null);
    });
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

  update(instanceId: string, spec: WorkspaceColumnSpec, token?: ColumnToken, ctx?: UIContext, onBack?: (() => void) | null): boolean {
    const current = this.mounted.get(instanceId);
    if (!current || (token && (token.instanceId !== instanceId || !this.isCurrent(token)))) return false;
    const scope = instanceId.slice(0, instanceId.lastIndexOf('/'));
    if (columnInstanceId(scope, spec) !== instanceId) return false;
    const nextCtx = ctx ?? current.ctx;
    const workspaceBack = onBack === undefined ? current.workspaceBack : onBack;
    const next = this.create(nextCtx, scope, { ...spec, key: current.spec.key ?? decodeURIComponent(instanceId.slice(instanceId.lastIndexOf('/') + 1)) });
    const sameBinding = current.spec.bindingKey === spec.bindingKey && current.spec.definitionId === spec.definitionId;
    if (sameBinding) {
      const focus = captureFocusWithin(current.node);
      const positions = new Map([...workspaceColumnScrollTargets(current.node)].map(([key, node]) => [key, node.scrollTop]));
      const chatPositions = new Map([...current.node.querySelectorAll<HTMLElement>('.chat-stream')]
        .map(host => [chatStreamIdentity(host), host.scrollTop]));
      this.hooks.beforeReplace?.(current.node);
      for (const attribute of [...current.node.attributes]) if (!next.hasAttribute(attribute.name)) current.node.removeAttribute(attribute.name);
      for (const attribute of [...next.attributes]) if (current.node.getAttribute(attribute.name) !== attribute.value) current.node.setAttribute(attribute.name, attribute.value);
      current.node.replaceChildren(...[...next.childNodes]);
      current.ctx = nextCtx;
      current.spec = spec;
      current.workspaceBack = workspaceBack;
      current.markup = renderWorkspaceColumn(nextCtx, spec, scope);
      this.backVisibility(current);
      for (const [key, node] of workspaceColumnScrollTargets(current.node)) {
        const position = positions.get(key);
        if (position !== undefined) node.scrollTop = position;
      }
      for (const host of current.node.querySelectorAll<HTMLElement>('.chat-stream')) {
        const position = chatPositions.get(chatStreamIdentity(host));
        if (position !== undefined) host.scrollTop = position;
      }
      restoreFocusWithin(current.node, focus);
      current.afterContentUpdate?.();
      this.hooks.afterReplace?.(current.node);
      return true;
    }
    const focus = captureFocusWithin(current.node);
    const positions = new Map([...workspaceColumnScrollTargets(current.node)].map(([key, node]) => [key, node.scrollTop]));
    const chatPositions = new Map([...current.node.querySelectorAll<HTMLElement>('.chat-stream')]
      .map(host => [chatStreamIdentity(host), host.scrollTop]));
    this.hooks.beforeReplace?.(current.node);
    current.cleanup();
    current.node.replaceWith(next);
    this.bind(next, nextCtx, scope, spec, workspaceBack);
    this.hooks.afterReplace?.(next);
    for (const [key, node] of workspaceColumnScrollTargets(next)) {
      const position = positions.get(key);
      if (position !== undefined) node.scrollTop = position;
    }
    for (const host of next.querySelectorAll<HTMLElement>('.chat-stream')) {
      const position = chatPositions.get(chatStreamIdentity(host));
      if (position !== undefined) host.scrollTop = position;
    }
    restoreFocusWithin(next, focus);
    return true;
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
  dispose(): void { for (const id of this.mounted.keys()) this.release(id); }
}
