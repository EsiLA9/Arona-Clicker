import type { EditorWorkspaceTheme } from './editor-workspace-appearance';
import type { EditorReturn } from './editor-return';
import { createEditorBrowseInstanceManager, type EditorBrowseInstanceState, type WorkbenchToolState } from './editor-browse-instances';
import { EditorExplorerService } from './editor-explorer-service';
import { createEditorWorkspaceColumn, createEditorWorkspaceFrame } from './editor-workspace-frame';
import { editorLayout, editorToolIcon, editorWorkspaceEdges, type EditorLayoutState, type EditorWorkspaceChrome, type EditorWorkspaceView } from './editor-workspace';
import type { WorkspaceColumnSpec } from '../components/shared/workspace-frame';
import type { UIContext } from '../runtime/context';
import type { BrowseInstance, BrowseInstancePreparation, BrowseInstanceSnapshot } from './browse-instance-manager';
import type { EditorExplorerStateSnapshot } from './editor-explorer-service';
import { createEditorExplorerColumn, type EditorExplorerProvider } from './editor-explorer-column';

export const editorExplorerTypes = [
  { id: 'datapacks', name: 'Datapacks', icon: editorToolIcon('pack') },
  { id: 'story', name: 'Storys', get icon() { return storyWorkIcon; } },
  { id: 'world', name: 'IAS', icon: editorToolIcon('locate') },
] as const;

export type EditorExplorerType = string;

export interface WorkbenchExplorerRegistration {
  readonly id: EditorExplorerType;
  readonly name: string;
  readonly icon: string;
  provider(ctx: UIContext): EditorExplorerProvider;
}

export interface WorkbenchToolProvider {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  create(): WorkbenchToolState;
  project(ctx: UIContext, state: WorkbenchToolState): EditorWorkbenchBusinessProjection;
  dispose?(state: WorkbenchToolState): void;
}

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
export interface EditorWorkbenchCompositionContext {
  readonly activeExplorerType: EditorExplorerType;
  readonly explorers: readonly Pick<WorkbenchExplorerRegistration, 'id' | 'name' | 'icon'>[];
  readonly tools?: readonly Pick<WorkbenchToolProvider, 'id' | 'name' | 'icon'>[];
  readonly explorerState: EditorExplorerStateSnapshot;
  readonly browseInstances: BrowseInstanceSnapshot<unknown>;
  readonly layout: Readonly<EditorLayoutState>;
}

const storyWorkIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h4.5A2.5 2.5 0 0 1 10 6.5V17a3.2 3.2 0 0 0-2.5-1.3H3zm14 0h-4.5A2.5 2.5 0 0 0 10 6.5V17a3.2 3.2 0 0 1 2.5-1.3H17z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

export function createEditorWorkbenchChrome(context: EditorWorkbenchCompositionContext,
  business?: EditorWorkbenchBusinessChrome): EditorWorkspaceChrome {
  const active = context.browseInstances.instances.find(instance => instance.id === context.browseInstances.activeBrowseInstanceId);
  return {
    layout: context.layout, edges: editorWorkspaceEdges(['left', 'center', 'right']),
    temporaryView: business?.temporaryView ?? false, viewOverride: business?.viewOverride,
    instancesVisible: business?.instancesVisible,
    workTypes: [
      ...context.explorers.map(({ id, name, icon }) => ({ id, name, icon, active: active?.kind !== 'tool' && context.activeExplorerType === id })),
      ...(context.tools ?? []).map(tool => ({ ...tool, active: active?.providerKey === tool.id })),
    ],
    instances: context.browseInstances.instances.map(instance => ({
      id: instance.id, title: instance.presentation.title,
      typeLabel: instance.presentation.typeLabel, label: instance.presentation.title,
      icon: instance.presentation.icon, status: instance.presentation.status,
      active: instance.id === context.browseInstances.activeBrowseInstanceId,
      ...(instance.kind === 'tool' ? { locatable: false } : {}),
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
  private transitioning = false;
  private readonly tools = new Map<string, WorkbenchToolProvider>();
  private readonly explorers = new Map<string, WorkbenchExplorerRegistration>();
  private projectedActive?: string;
  private activationGeneration = 0;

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
    const activationGeneration = this.activationGeneration;
    this.transitioning = true;
    try {
      run();
    } catch (error) {
      if (!committed()) {
        const previous = new Set(instances.instances.map(instance => instance.id));
        const discarded = this.browseInstances.snapshot().instances.filter(instance => !previous.has(instance.id));
        this.browseInstances.restoreTransition(instances);
        this.activeExplorerType = explorer;
        this.current = session;
        this.projectedActive = projectedActive;
        this.activationGeneration = activationGeneration;
        for (const instance of discarded) {
          try { this.disposeTool(instance); } catch (cleanupError) { reportCleanup(cleanupError); }
        }
        try { rollback(); } catch (rollbackError) { reportCleanup(rollbackError); }
      }
      throw error;
    } finally {
      this.transitioning = false;
    }
  }

  registerTool(tool: WorkbenchToolProvider): void {
    if (this.tools.has(tool.id) || this.explorers.has(tool.id)) throw new Error(`工作类型已注册：${tool.id}`);
    this.tools.set(tool.id, tool);
  }

  registerExplorer(explorer: WorkbenchExplorerRegistration): void {
    if (this.tools.has(explorer.id) || this.explorers.has(explorer.id)) throw new Error(`工作类型已注册：${explorer.id}`);
    this.explorers.set(explorer.id, explorer);
  }

  tool(key: string): WorkbenchToolProvider | undefined { return this.tools.get(key); }
  navigation(key: string): WorkbenchExplorerRegistration | undefined { return this.explorers.get(key); }

  explorerColumn(ctx: UIContext, type = this.activeExplorerType): WorkspaceColumnSpec {
    const explorer = this.navigation(type);
    if (!explorer) throw new Error(`找不到工作台导航：${type}`);
    return createEditorExplorerColumn(ctx, type, this.explorer, explorer.provider(ctx));
  }

  projectTool(ctx: UIContext, instance: BrowseInstance<EditorBrowseInstanceState> | undefined) {
    return instance?.kind === 'tool'
      ? this.tool(instance.providerKey)?.project(ctx, instance.state as WorkbenchToolState)
      : undefined;
  }

  openTool(tool: WorkbenchToolProvider, prepare: () => BrowseInstancePreparation<unknown>) {
    const existing = this.browseInstances.findReusable(tool.id, tool.id);
    if (existing) return this.browseInstances.activate(existing.id, prepare);
    let state: WorkbenchToolState | undefined;
    const opened = this.browseInstances.createPrepared(() => ({ ok: true, value: {
      kind: 'tool', providerKey: tool.id, reuseKey: tool.id, state: state = tool.create(),
      presentation: { title: tool.name, icon: tool.icon },
    } }), true, prepare);
    if (!opened.ok && state) tool.dispose?.(state);
    return opened;
  }

  disposeTool(instance: BrowseInstance<EditorBrowseInstanceState>): void {
    if (instance.kind === 'tool') this.tool(instance.providerKey)?.dispose?.(instance.state as WorkbenchToolState);
  }

  get session(): EditorWorkbenchExternalSession | undefined { return this.current; }
  get isOpen(): boolean { return Boolean(this.current); }
  get activeTheme(): EditorWorkspaceTheme | undefined { return this.current?.theme; }

  composition(): EditorWorkbenchCompositionContext {
    return {
      activeExplorerType: this.activeExplorerType, explorers: this.explorers.size ? [...this.explorers.values()] : editorExplorerTypes,
      tools: [...this.tools.values()], explorerState: this.explorer.snapshot(this.activeExplorerType),
      browseInstances: this.browseInstances.snapshot(), layout: editorLayout.state,
    };
  }

  /** Compose only the common frame and chrome; provider columns/commands are read from this call's live projection. */
  project(ctx: UIContext, input?: EditorWorkbenchBusinessProjection | EditorExplorerProvider,
    providedBusiness?: EditorWorkbenchBusinessProjection): EditorWorkbenchProjection {
    const composition = this.composition();
    const activeId = composition.browseInstances.activeBrowseInstanceId;
    if (activeId !== this.projectedActive) {
      this.projectedActive = activeId;
      this.activationGeneration++;
    }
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
    const columns = [businessLeft ?? temporaryColumn ?? (fallback
      ? createEditorExplorerColumn(ctx, this.activeExplorerType, this.explorer, fallback) : this.explorerColumn(ctx)),
      businessColumns.find(column => column.slot === 'center') ?? createEditorWorkspaceColumn(ctx, { key: 'editor-content', slot: 'center', bindingKey: 'empty-workbench',
        workspaceOwner: 'editor-workbench', hostId: 'editor-content', themeScope: 'center.editor', title: '内容',
        content: '<p class="editor-workbench-empty" role="status">从左侧目录打开资源，或切换工作类型。</p>' }),
      businessColumns.find(column => column.slot === 'right') ?? createEditorWorkspaceColumn(ctx, { key: 'editor-inspector', slot: 'right', bindingKey: 'empty-workbench',
        workspaceOwner: 'editor-workbench', hostId: 'editor-inspector', themeScope: 'right.editor', title: '属性',
        visible: editorLayout.state.mode === 'advanced', content: '' })];
    const chrome = createEditorWorkbenchChrome(composition, business);
    return { context: composition, chrome, frame: createEditorWorkspaceFrame('editor-workbench', columns) };
  }

  enter(session: EditorWorkbenchExternalSession): boolean {
    if (this.current) return false;
    this.current = session;
    return true;
  }

  leave(): EditorWorkbenchExternalSession | undefined {
    const session = this.current;
    this.current = undefined;
    this.projectedActive = undefined;
    return session;
  }
}
