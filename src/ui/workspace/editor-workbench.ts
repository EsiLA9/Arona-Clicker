import { entityRoutes } from './entity-routes';
import { authorVersionAction, authorVersionButtons, AuthorFileVersionSelection, hasAuthorFileVersionTarget, openAuthorFileVersions, type AuthorFileVersionTarget } from './author-file-versions';
import type { EditorWorkspaceTheme } from './editor-workspace-appearance';
import type { EditorReturn } from './editor-return';
import type { EditorResourceOpenRequest } from './editor-resource-request';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { createEditorBrowseInstanceManager, type EditorBrowseInstanceState, type WorkbenchToolState } from './editor-browse-instances';
import { EditorExplorerService } from './editor-explorer-service';
import { createEditorWorkspaceColumn, createEditorWorkspaceFrame } from './editor-workspace-frame';
import { editorLayout, editorToolIcon, editorWorkspaceEdges, renderEditorToolGroup, type EditorLayoutState, type EditorWorkspaceChrome, type EditorWorkspaceRailItem, type EditorWorkspaceView } from './editor-workspace';
import type { WorkspaceColumnSpec, WorkspaceSlot } from '../components/shared/workspace-frame';
import type { AuthorWorkbenchClosePlan } from './author-workbench-close';
import type { UIContext } from '../runtime/context';
import type { BrowseInstance, BrowseInstanceId, BrowseInstancePreparation, BrowseInstanceSeed, BrowseInstanceSnapshot, BrowseInstanceTarget } from './browse-instance-manager';
import type { EditorExplorerStateSnapshot } from './editor-explorer-service';
import { createEditorExplorerColumn, type EditorExplorerProvider } from './editor-explorer-column';

export const editorExplorerTypes = [
  { id: 'datapacks', name: entityRoutes.datapacks.label, icon: editorToolIcon('pack') },
  { id: 'story', name: entityRoutes.story.label, get icon() { return storyWorkIcon; } },
  { id: 'world', name: entityRoutes.world.label, icon: editorToolIcon('locate') },
] as const;

export type EditorExplorerType = string;

export interface WorkbenchExplorerRegistration {
  readonly id: EditorExplorerType;
  readonly name: string;
  readonly icon: string;
  provider(ctx: UIContext): EditorExplorerProvider;
}

export interface WorkbenchToolProvider {
  readonly documentOnly?: boolean;
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  create(): WorkbenchToolState;
  open?(request: EditorResourceOpenRequest): boolean;
  restore?(target: BrowseInstanceTarget): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined;
  duplicate?(instance: BrowseInstance<EditorBrowseInstanceState>): boolean;
  project(ctx: UIContext, state: WorkbenchToolState, slots?: readonly WorkspaceSlot[]): EditorWorkbenchBusinessProjection;
  hasPendingInput?(state: WorkbenchToolState): boolean;
  closePlan?(state: WorkbenchToolState): AuthorWorkbenchClosePlan | undefined;
  observeWorkingSource?(state: WorkbenchToolState, source: PackWorkingCopy): void;
  fileVersions?(ctx: UIContext, state: WorkbenchToolState): AuthorFileVersionTarget | undefined;
  locate?(instance: BrowseInstance<EditorBrowseInstanceState>, ctx: UIContext): EditorWorkbenchPlacement | undefined;
  dispose?(state: WorkbenchToolState): void;
}

export interface WorkbenchDocumentProvider {
  readonly id: string;
  open?(request: EditorResourceOpenRequest): boolean;
  restore?(target: BrowseInstanceTarget): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined;
  prepare?(instance: BrowseInstance<EditorBrowseInstanceState>, rollback: (undo: () => void) => void, allowUnavailable: boolean): void;
  project(ctx: UIContext, instance: BrowseInstance<EditorBrowseInstanceState>, slots?: readonly WorkspaceSlot[]): EditorWorkbenchBusinessProjection | undefined;
  back?(instance: BrowseInstance<EditorBrowseInstanceState>): void;
  fileVersions?(ctx: UIContext, instance: BrowseInstance<EditorBrowseInstanceState>): AuthorFileVersionTarget | undefined;
  duplicate?(instance: BrowseInstance<EditorBrowseInstanceState>): boolean;
  locate?(instance: BrowseInstance<EditorBrowseInstanceState>, ctx: UIContext): EditorWorkbenchPlacement | undefined;
  closePlan?(instance: BrowseInstance<EditorBrowseInstanceState>): AuthorWorkbenchClosePlan | undefined;
}

export interface EditorWorkbenchPlacement {
  readonly type: EditorExplorerType;
  readonly resourceKey: string;
  readonly sourceKey?: string;
  readonly placement?: string;
}

let nextRibbonOwner = 0;
const ribbonOwnerAttribute = 'data-workbench-ribbon-owner';

export interface EditorWorkbenchExternalSession {
  readonly theme: EditorWorkspaceTheme;
  readonly returnTo: EditorReturn;
}

export interface EditorWorkbenchBusinessChrome {
  readonly commands: string;
  readonly status: string;
  readonly canDuplicate: boolean;
  readonly temporaryView?: boolean;
  readonly viewOverride?: EditorWorkspaceView;
  readonly instancesVisible?: boolean;
}

export interface EditorWorkbenchBusinessProjection extends EditorWorkbenchBusinessChrome {
  readonly columns: readonly WorkspaceColumnSpec[];
  /** Reuse a file target from the rendered projection; null means the current content has no exact file. */
  readonly fileVersions?: AuthorFileVersionTarget | null;
  /** Only a scoped temporary scene such as Story preview may replace the Explorer slot. */
  readonly leftColumnPolicy?: 'provider';
  readonly temporaryLeftColumn?: { readonly column: WorkspaceColumnSpec };
}

export interface EditorWorkbenchProjection {
  readonly context: EditorWorkbenchCompositionContext;
  readonly chrome: EditorWorkspaceChrome;
  readonly frame: ReturnType<typeof createEditorWorkspaceFrame>;
}

/** Short-lived read view assembled from the three authoritative services for one render/update. */
export interface EditorWorkbenchCompositionContext<TState = unknown> {
  readonly activeExplorerType: EditorExplorerType;
  readonly explorers: readonly Pick<WorkbenchExplorerRegistration, 'id' | 'name' | 'icon'>[];
  readonly tools?: readonly Pick<WorkbenchToolProvider, 'id' | 'name' | 'icon'>[];
  readonly explorerState: EditorExplorerStateSnapshot;
  readonly browseInstances: BrowseInstanceSnapshot<TState>;
  readonly layout: Readonly<EditorLayoutState>;
}

const storyWorkIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h4.5A2.5 2.5 0 0 1 10 6.5V17a3.2 3.2 0 0 0-2.5-1.3H3zm14 0h-4.5A2.5 2.5 0 0 0 10 6.5V17a3.2 3.2 0 0 1 2.5-1.3H17z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

function createEditorWorkbenchRail(activeExplorerType: EditorExplorerType,
  explorers: Iterable<Pick<WorkbenchExplorerRegistration, 'id' | 'name' | 'icon'>>,
  tools: Iterable<Pick<WorkbenchToolProvider, 'id' | 'name' | 'icon'>> = []): EditorWorkspaceRailItem[] {
  return [
    ...Array.from(explorers, ({ id, name, icon }) => ({ id, name, icon, kind: 'navigation' as const, active: id === activeExplorerType })),
    ...Array.from(tools, ({ id, name, icon }) => ({ id, name, icon, kind: 'command' as const })),
  ];
}

export function createEditorWorkbenchChrome(context: EditorWorkbenchCompositionContext,
  business?: EditorWorkbenchBusinessChrome): EditorWorkspaceChrome {
  const active = context.browseInstances.instances.find(instance => instance.id === context.browseInstances.activeBrowseInstanceId);
  return {
    layout: context.layout, edges: editorWorkspaceEdges(['left', 'center', 'right']),
    temporaryView: business?.temporaryView ?? false, viewOverride: business?.viewOverride,
    instancesVisible: business?.instancesVisible,
    workTypes: createEditorWorkbenchRail(context.activeExplorerType, context.explorers, context.tools),
    instances: context.browseInstances.instances.map(instance => ({
      id: instance.id, title: instance.presentation.title,
      typeLabel: instance.presentation.typeLabel, label: instance.presentation.title,
      icon: instance.presentation.icon, status: instance.presentation.status,
      active: instance.id === context.browseInstances.activeBrowseInstanceId,
      ...(instance.kind === 'tool' || instance.target?.view === 'blank' ? { locatable: false } : {}),
    })),
    canDuplicate: business?.canDuplicate ?? false,
    commands: business?.commands ?? '', status: business?.status ?? '尚未打开浏览实例',
  };
}

/** Owns one advanced-editor session and its shared instance manager. Geometry remains in EditorLayoutService. */
export class EditorWorkbench {
  readonly browseInstances = createEditorBrowseInstanceManager();
  readonly explorer = new EditorExplorerService();
  activeExplorerType: EditorExplorerType = 'story';
  private current?: EditorWorkbenchExternalSession;
  private readonly fileVersionSelection = new AuthorFileVersionSelection();
  private readonly historyPanelMarkup = new WeakMap<HTMLElement, string>();
  private transitioning = false;
  private readonly ribbonOwner = ++nextRibbonOwner;
  private readonly documents = new Map<string, WorkbenchDocumentProvider>();
  private readonly tools = new Map<string, WorkbenchToolProvider>();
  private readonly explorers = new Map<string, WorkbenchExplorerRegistration>();
  private projectedActive?: string;
  private activationGeneration = 0;
  private issuedGeneration = 0;
  private loadedDescriptions = false;

  constructor(tools: readonly WorkbenchToolProvider[] = [], explorers: readonly WorkbenchExplorerRegistration[] = []) {
    for (const tool of tools) this.registerTool(tool);
    for (const explorer of explorers) this.registerExplorer(explorer);
  }

  get transitionInProgress(): boolean { return this.transitioning; }

  transition(run: () => void, committed: () => boolean, rollback: () => void, reportCleanup: (error: unknown) => void): void {
    if (this.transitioning) throw new Error('工作台正在切换，请稍后重试。');
    const instances = this.browseInstances.captureTransition();
    const explorer = this.activeExplorerType;
    const session = this.current;
    const projectedActive = this.projectedActive;
    const previousGeneration = this.activationGeneration;
    this.transitioning = true;
    try {
      run();
    } catch (error) {
      if (!committed()) {
        const previous = new Map(instances.instances.map(instance => [instance.id, instance]));
        const discarded = this.browseInstances.snapshot().instances.filter(instance => {
          const prior = previous.get(instance.id);
          return !prior || prior.target?.view === 'blank' && prior.target !== instance.target;
        });
        this.browseInstances.restoreTransition(instances);
        this.activeExplorerType = explorer;
        this.current = session;
        this.projectedActive = projectedActive;
        // The previous Ribbon is still mounted. Restore its authorization without
        // ever re-issuing the generation used by the failed candidate.
        this.activationGeneration = previousGeneration;
        for (const instance of discarded) {
          try { this.disposeTool(instance); } catch (cleanupError) { reportCleanup(cleanupError); }
        }
        try { rollback(); } catch (rollbackError) { reportCleanup(rollbackError); }
      }
      throw error;
    } finally {
      if (committed()) {
        for (const prior of instances.instances) {
          const current = this.browseInstances.get(prior.id);
          if (current && prior.target?.view === 'blank' && prior.target !== current.target) {
            try { this.disposeTool(prior); } catch (cleanupError) { reportCleanup(cleanupError); }
          }
        }
      }
      this.transitioning = false;
    }
  }

  registerTool(tool: WorkbenchToolProvider): { current(): boolean; release(): boolean } {
    if (this.tools.has(tool.id) || this.explorers.has(tool.id) || this.documents.has(tool.id)) throw new Error(`工作类型已注册：${tool.id}`);
    this.tools.set(tool.id, tool);
    let installed = true;
    const current = () => installed && this.tools.get(tool.id) === tool;
    return { current, release: () => {
      if (this.transitioning || !current() || this.browseInstances.snapshot().instances.some(
        entry => entry.kind === 'tool' && entry.providerKey === tool.id)) return false;
      installed = false;
      return this.tools.delete(tool.id);
    } };
  }

  registerExplorer(explorer: WorkbenchExplorerRegistration): void {
    if (this.tools.has(explorer.id) || this.explorers.has(explorer.id)) throw new Error(`工作类型已注册：${explorer.id}`);
    this.explorers.set(explorer.id, explorer);
  }

  registerDocument(provider: WorkbenchDocumentProvider): void {
    const existing = this.documents.has(provider.id) ? 'document' : this.tools.has(provider.id) ? 'tool' : undefined;
    if (existing) throw new Error(`工作台 Provider 冲突：${provider.id} 已注册为 ${existing}，不能再注册为 document`);
    this.documents.set(provider.id, provider);
  }

  document(key: string): WorkbenchDocumentProvider | undefined { return this.documents.get(key); }

  activePlacement(ctx: UIContext): EditorWorkbenchPlacement | undefined {
    const active = this.browseInstances.active;
    if (!active) return;
    const provider = active.kind === 'tool' ? this.tool(active.providerKey) : this.document(active.providerKey);
    return provider?.locate?.(active, ctx);
  }

  openResource(request: EditorResourceOpenRequest): boolean {
    if (this.transitioning) return false;
    const provider = this.document(request.resource.providerKey) ?? this.tool(request.resource.providerKey);
    return provider?.open?.(request) ?? false;
  }

  seedForDescription(target: BrowseInstanceTarget): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined {
    const tool = this.tool(target.kind);
    const provider = this.document(target.kind) ?? tool;
    return provider?.restore?.(target) ?? (tool && !tool.documentOnly && target.view === 'blank' ? this.toolSeed(tool) : undefined);
  }

  duplicateActive(): boolean {
    const active = this.browseInstances.active;
    if (this.transitioning || !active) return false;
    const provider = active.kind === 'tool' ? this.tool(active.providerKey) : this.document(active.providerKey);
    return provider?.duplicate?.(active) ?? false;
  }

  /** Published author input also matters to pending views that are not currently mounted. */
  observeWorkingSource(source: PackWorkingCopy): void {
    for (const instance of this.browseInstances.snapshot().instances) {
      if (instance.kind === 'tool' && 'tool' in instance.state) {
        this.tool(instance.providerKey)?.observeWorkingSource?.(instance.state, source);
      }
    }
  }

  prepareDocument(instance: BrowseInstance<EditorBrowseInstanceState>, rollback: (undo: () => void) => void, allowUnavailable = true): boolean {
    if (instance.kind === 'tool') return false;
    const provider = this.document(instance.providerKey);
    if (!provider?.prepare) return false;
    provider.prepare(instance, rollback, allowUnavailable);
    return true;
  }

  projectActive(ctx: UIContext, slots?: readonly WorkspaceSlot[]): EditorWorkbenchBusinessProjection | undefined {
    const active = this.browseInstances.active;
    if (!active) return;
    return active.kind === 'tool'
      ? this.projectTool(ctx, active, slots)
      : this.document(active.providerKey)?.project(ctx, active, slots);
  }

  private activeFileVersions(ctx: UIContext): AuthorFileVersionTarget | undefined {
    const active = this.browseInstances.active;
    if (!active) return;
    return active.kind === 'tool' && 'tool' in active.state
      ? this.tool(active.providerKey)?.fileVersions?.(ctx, active.state)
      : this.document(active.providerKey)?.fileVersions?.(ctx, active);
  }

  reviewActiveFileVersions(ctx: UIContext, trigger: HTMLElement, isActive: () => boolean): void {
    const owner = this.activeRibbonToken();
    if (!owner || !isActive() || this.transitioning
      || (trigger.closest('.editor-workspace__ribbon') && !this.guardRibbonCommand(trigger))) return;
    const target = this.activeFileVersions(ctx);
    if (!hasAuthorFileVersionTarget(target)) return;
    openAuthorFileVersions({ ...target,
      isCurrent: () => isActive() && this.activeRibbonToken() === owner && target.isCurrent() }, trigger);
  }

  changeActiveFileVersion(ctx: UIContext, trigger: HTMLButtonElement, isActive: () => boolean, refresh: () => void): void {
    const owner = this.activeRibbonToken();
    if (!owner || !isActive() || trigger.disabled || !this.guardRibbonCommand(trigger)) return;
    const action = authorVersionAction(trigger);
    if (action === 'use') { void this.fileVersionSelection.use(refresh); return; }
    if (action === 'cancel') { this.fileVersionSelection.cancel(refresh); return; }
    if (action === 'current') { this.fileVersionSelection.clear(); refresh(); return; }
    if (!action) return;
    const target = this.activeFileVersions(ctx);
    if (hasAuthorFileVersionTarget(target)) this.fileVersionSelection.choose(action, { ...target,
      isCurrent: () => isActive() && this.activeRibbonToken() === owner && target.isCurrent() }, refresh);
  }

  /** The existing editor stays mounted; only the working columns are covered while viewing history. */
  reflectFileVersionView(ctx: UIContext, shell: HTMLElement): void {
    const ribbon = shell.querySelector<HTMLElement>('.editor-workspace__ribbon');
    if (!ribbon || !ribbon.querySelector('[data-author-version="current"]')) this.fileVersionSelection.clear();
    if (ribbon) this.fileVersionSelection.reflect(ribbon);
    const selection = this.fileVersionSelection.current();
    const preview = ribbon?.querySelector<HTMLButtonElement>('[data-authoring-action="preview"]');
    if (preview) {
      if (selection && !preview.disabled) {
        preview.setAttribute('data-author-version-preview-hold', '');
        preview.disabled = true;
      } else if (!selection && preview.hasAttribute('data-author-version-preview-hold')) {
        preview.removeAttribute('data-author-version-preview-hold');
        preview.disabled = false;
      }
    }
    const frame = shell.querySelector('[data-workspace-instance="editor-workbench"]');
    for (const column of frame?.querySelectorAll<HTMLElement>(':scope > :is(.workspace-column--center,.workspace-column--right)') ?? []) {
      const slot = column.querySelector<HTMLElement>('[data-workspace-column]');
      if (!slot) continue;
      let panel = slot.querySelector<HTMLElement>(':scope > [data-author-version-content]');
      if (!selection) {
        panel?.remove();
        for (const node of slot.querySelectorAll<HTMLElement>(':scope > [data-author-version-live]')) {
          node.inert = node.getAttribute('data-author-version-live') === 'already-inert';
          node.removeAttribute('data-author-version-live');
        }
        continue;
      }
      if (!panel) {
        panel = document.createElement('section');
        panel.className = 'author-version-inline';
        panel.setAttribute('data-author-version-content', '');
        panel.setAttribute('aria-label', '历史版本，只读');
        panel.addEventListener('submit', event => event.preventDefault());
        slot.append(panel);
      }
      for (const node of slot.children) {
        if (node === panel || !(node instanceof HTMLElement) || node.hasAttribute('data-author-version-live')) continue;
        node.setAttribute('data-author-version-live', node.inert ? 'already-inert' : '');
        node.inert = true;
      }
      const markup = slot.dataset.workspaceColumn === 'center'
        ? this.fileVersionSelection.notice(ctx) + this.fileVersionSelection.content(ctx)
        : '<p>历史版本仅供查看。右栏的当前编辑内容已保留；切回「当前编辑」即可继续使用。</p>';
      if (this.historyPanelMarkup.get(panel) === markup) continue;
      const template = panel.ownerDocument.createElement('template');
      template.innerHTML = markup;
      // Provider renderers carry editor bindings in their normal markup. The historical
      // lane displays that content but never exposes those bindings to the live column.
      for (const element of template.content.querySelectorAll<HTMLElement>('*')) {
        for (const attr of [...element.attributes]) if ((attr.name.startsWith('data-')
          && !attr.name.startsWith('data-author-version-')) || ['id', 'name', 'for', 'contenteditable', 'draggable', 'tabindex', 'popovertarget'].includes(attr.name)) {
          element.removeAttribute(attr.name);
        }
        if (element instanceof HTMLButtonElement || element instanceof HTMLSelectElement) element.disabled = true;
        else if (element instanceof HTMLInputElement) {
          if (['text', 'number', 'search', 'url', 'email', 'tel'].includes(element.type)) element.readOnly = true;
          else element.disabled = true;
        } else if (element instanceof HTMLTextAreaElement) element.readOnly = true;
        else if (element instanceof HTMLAnchorElement) element.removeAttribute('href');
      }
      this.historyPanelMarkup.set(panel, markup);
      panel.replaceChildren(template.content);
    }
  }

  backActive(): boolean {
    const active = this.browseInstances.active;
    if (!active || active.kind === 'tool') return false;
    const provider = this.document(active.providerKey);
    if (!provider?.back) return false;
    provider.back(active);
    return true;
  }

  guardRibbonCommand(control: HTMLElement): boolean {
    const token = this.activeRibbonToken();
    return Boolean(!this.transitioning && token && control.isConnected && control.closest('.editor-workspace__ribbon')
      && control.getAttribute(ribbonOwnerAttribute) === token
      && !control.matches(':disabled, [aria-disabled="true"]'));
  }

  private activeRibbonToken(): string | undefined {
    const active = this.browseInstances.active;
    if (!this.current || !active || !(active.kind === 'tool' ? this.tool(active.providerKey) : this.document(active.providerKey))) return;
    this.prepareProjection();
    return `${this.ribbonOwner}:${this.activationGeneration}`;
  }

  tool(key: string): WorkbenchToolProvider | undefined { return this.tools.get(key); }
  navigation(key: string): WorkbenchExplorerRegistration | undefined { return this.explorers.get(key); }

  explorerColumn(ctx: UIContext, type = this.activeExplorerType, defer = false): ReturnType<typeof createEditorExplorerColumn> {
    const explorer = this.navigation(type);
    if (!explorer) throw new Error(`找不到工作台导航：${type}`);
    const provider = explorer.provider(ctx);
    return createEditorExplorerColumn(ctx, type, this.explorer, provider, defer && provider.pending ? explorer.name : undefined);
  }

  projectTool(ctx: UIContext, instance: BrowseInstance<EditorBrowseInstanceState> | undefined, slots?: readonly WorkspaceSlot[]) {
    return instance?.kind === 'tool'
      ? this.tool(instance.providerKey)?.project(ctx, instance.state as WorkbenchToolState, slots)
      : undefined;
  }

  toolSeed(tool: WorkbenchToolProvider): BrowseInstanceSeed<EditorBrowseInstanceState> {
    return {
      kind: 'tool', providerKey: tool.id, reuseKey: 'blank', target: { view: 'blank', kind: tool.id },
      state: tool.create(), presentation: { title: tool.name, icon: tool.icon },
    };
  }

  hasSavedDescriptions(): boolean {
    return !this.loadedDescriptions && Boolean(readWorkbenchDescriptions());
  }

  restoreDescriptions(seedFor: (target: BrowseInstanceTarget) => BrowseInstanceSeed<EditorBrowseInstanceState> | undefined) {
    if (this.loadedDescriptions || this.browseInstances.snapshot().instances.length) return;
    const session = readWorkbenchDescriptions();
    if (!session) return;
    const restored = session.tabs.flatMap(tab => {
      const seed = seedFor(tab.target);
      return seed && this.browseInstances.restoreSeed(tab.id, seed) ? [tab.id] : [];
    });
    return restored.find(id => id === session.activeId) ?? restored.at(-1);
  }

  saveDescriptions(): void {
    this.loadedDescriptions = true;
    const snapshot = this.browseInstances.snapshot();
    const tabs = snapshot.instances.flatMap(instance => {
      const target = durableWorkbenchTarget(instance.target);
      return target ? [{ id: instance.id, target }] : [];
    });
    if (!tabs.length && !readWorkbenchDescriptions()) return;
    const activeId = tabs.some(tab => tab.id === snapshot.activeBrowseInstanceId)
      ? snapshot.activeBrowseInstanceId
      : snapshot.activeBrowseInstanceId && this.browseInstances.lastActiveExcept(snapshot.activeBrowseInstanceId,
        instance => tabs.some(tab => tab.id === instance.id));
    try {
      const description = JSON.stringify({ version: 1, tabs, activeId });
      if (localStorage.getItem(workbenchDescriptionKey) !== description) localStorage.setItem(workbenchDescriptionKey, description);
    }
    catch { /* Browsing continues if storage is unavailable. */ }
  }

  disposeTool(instance: BrowseInstance<EditorBrowseInstanceState>): void {
    if (instance.kind === 'tool') this.tool(instance.providerKey)?.dispose?.(instance.state as WorkbenchToolState);
  }

  hasPendingToolInput(instance: BrowseInstance<EditorBrowseInstanceState>): boolean {
    return instance.kind === 'tool'
      && (this.tool(instance.providerKey)?.hasPendingInput?.(instance.state as WorkbenchToolState) ?? false);
  }

  closePlan(instance: BrowseInstance<EditorBrowseInstanceState>): AuthorWorkbenchClosePlan | undefined {
    return instance.kind === 'tool' ? this.tool(instance.providerKey)?.closePlan?.(instance.state as WorkbenchToolState)
      : this.document(instance.providerKey)?.closePlan?.(instance);
  }

  get session(): EditorWorkbenchExternalSession | undefined { return this.current; }
  get isOpen(): boolean { return Boolean(this.current); }
  get activeTheme(): EditorWorkspaceTheme | undefined { return this.current?.theme; }

  rail(): readonly EditorWorkspaceRailItem[] {
    return createEditorWorkbenchRail(this.activeExplorerType, this.explorers.size ? this.explorers.values() : editorExplorerTypes,
      [...this.tools.values()].filter(tool => !tool.documentOnly));
  }

  composition(): EditorWorkbenchCompositionContext<EditorBrowseInstanceState> {
    return {
      activeExplorerType: this.activeExplorerType, explorers: this.explorers.size ? [...this.explorers.values()] : editorExplorerTypes,
      tools: [...this.tools.values()].filter(tool => !tool.documentOnly), explorerState: this.explorer.snapshot(this.activeExplorerType),
      browseInstances: this.browseInstances.snapshot(), layout: editorLayout.state,
    };
  }

  prepareProjection(): void {
    const active = this.browseInstances.active;
    const projectionKey = active && JSON.stringify([active.id, active.providerKey, active.kind, active.target, active.resourceKey]);
    if (projectionKey !== this.projectedActive) {
      this.projectedActive = projectionKey;
      this.activationGeneration = ++this.issuedGeneration;
    }
  }

  /** Compose shared chrome and frame from the prepared navigation and provider state. */
  project(ctx: UIContext, input?: EditorWorkbenchBusinessProjection | EditorExplorerProvider,
    providedBusiness?: EditorWorkbenchBusinessProjection, options?: {
      explorerColumn?: WorkspaceColumnSpec;
      composition?: EditorWorkbenchCompositionContext;
    }): EditorWorkbenchProjection {
    const composition = options?.composition ?? this.composition();
    const activeId = composition.browseInstances.activeBrowseInstanceId;
    const fallback = input && 'describe' in input ? input : undefined;
    const business = input && 'columns' in input ? input : providedBusiness;
    const businessColumns = business?.columns ?? [];
    const businessLeft = businessColumns.find(column => column.slot === 'left');
    if (businessLeft && business?.leftColumnPolicy !== 'provider') throw new Error('Business projection cannot provide a persistent Workbench Explorer column.');
    if (business?.temporaryLeftColumn && (!business.temporaryView || !activeId
      || business.temporaryLeftColumn.column.slot !== 'left')) {
      throw new Error('A temporary left-column override requires an owner and an active temporary view.');
    }
    const temporary = business?.temporaryLeftColumn?.column;
    const temporaryColumn = temporary && { ...temporary, bindingKey: `${temporary.bindingKey ?? temporary.key}:${activeId}:${this.activationGeneration}` };
    const columns = [businessLeft ?? temporaryColumn ?? options?.explorerColumn ?? (fallback
      ? createEditorExplorerColumn(ctx, this.activeExplorerType, this.explorer, fallback) : this.explorerColumn(ctx)),
      businessColumns.find(column => column.slot === 'center') ?? createEditorWorkspaceColumn(ctx, { key: 'editor-content', slot: 'center', bindingKey: 'empty-workbench',
        workspaceOwner: 'editor-workbench', hostId: 'editor-content', themeScope: 'center.editor', title: '内容',
        content: '<p class="editor-workbench-empty" role="status">从左侧目录打开资源，或切换工作类型。</p>' }),
      businessColumns.find(column => column.slot === 'right') ?? createEditorWorkspaceColumn(ctx, { key: 'editor-inspector', slot: 'right', bindingKey: 'empty-workbench',
        workspaceOwner: 'editor-workbench', hostId: 'editor-inspector', themeScope: 'right.editor', title: '属性',
        visible: editorLayout.state.mode === 'advanced', content: '' })];
    const token = this.activeRibbonToken();
    const versions = business && !business.temporaryView
      ? business.fileVersions === undefined ? this.activeFileVersions(ctx) : business.fileVersions ?? undefined : undefined;
    const commands = (business?.commands ?? '') + (hasAuthorFileVersionTarget(versions)
      ? renderEditorToolGroup('文件版本', authorVersionButtons(true, versions)) : '');
    const owned = business && { ...business, commands: token && commands
      // A keyed boundary prevents the reconciler from silently repurposing a retained control
      // (e.g. the Save button for a different Story tab) by mutating its ownership attribute.
      ? `<div data-editor-key="workbench-ribbon:${token}" style="display:contents">${commands.replace(
        /<(button|a|input|select)\b/gi, `<$1 ${ribbonOwnerAttribute}="${token}"`)} </div>`
      : commands };
    const chrome = createEditorWorkbenchChrome(composition, owned);
    return { context: composition, chrome, frame: createEditorWorkspaceFrame('editor-workbench', columns) };
  }

  enter(session: EditorWorkbenchExternalSession): boolean {
    if (this.current) return false;
    this.current = session;
    this.activationGeneration = ++this.issuedGeneration;
    return true;
  }

  leave(): EditorWorkbenchExternalSession | undefined {
    const session = this.current;
    this.current = undefined;
    this.projectedActive = undefined;
    this.fileVersionSelection.clear();
    this.activationGeneration = ++this.issuedGeneration;
    return session;
  }
}

const workbenchDescriptionKey = 'arona-clicker.workbench-descriptions';

function durableWorkbenchTarget(target?: Partial<BrowseInstanceTarget>): BrowseInstanceTarget | undefined {
  if (typeof target?.kind !== 'string' || !target.kind) return;
  if (target.view === 'blank') return { view: 'blank', kind: target.kind };
  if (target.view === 'record' && typeof target.id === 'string' && target.id) {
    return { view: 'record', kind: target.kind, id: target.id };
  }
}

function readWorkbenchDescriptions() {
  try {
    const session = JSON.parse(localStorage.getItem(workbenchDescriptionKey) ?? 'null');
    if (session?.version !== 1 || !Array.isArray(session.tabs)) return;
    const tabs = (session.tabs as Array<{ id?: unknown; target?: Partial<BrowseInstanceTarget> } | null>).flatMap(tab => {
      if (!tab || typeof tab.id !== 'string' || !/^browse:[\w-]{1,80}$/.test(tab.id)) return [];
      const target = durableWorkbenchTarget(tab.target);
      return target ? [{ id: tab.id as BrowseInstanceId, target }] : [];
    });
    return { tabs, activeId: typeof session.activeId === 'string' ? session.activeId : undefined };
  } catch { return; }
}
