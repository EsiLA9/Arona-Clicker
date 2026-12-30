import {hasUnconfirmedAuthorInput} from '../interaction/modal';
import { contentIdKey } from '../../data-services/authoring/content-id';
import type { AuthorContentSelection } from '../../data-services/authoring/author-content-session';
import { AuthorDeclarationControls, authorChoiceTitle, contentModeLabel, type AuthorContentVersionPort } from './author-declaration-controls';
import { resolveAuthorSemanticReference } from './author-semantic-reference';
import { readAuthorRelations, resolveAuthorRelationOpen } from './neo-author-relations';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import { entityRoutes } from './entity-routes';
import { authorVersionAction, authorVersionCommands, AuthorFileVersionSelection, hasAuthorFileVersionTarget, type AuthorFileVersionTarget, type AuthorFileView } from './author-file-versions';
import type { EditorWorkspaceTheme } from './editor-workspace-appearance';
import type { EditorReturn } from './editor-return';
import type { EditorResourceOpenRequest } from './editor-resource-request';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { createEditorBrowseInstanceManager, type EditorBrowseInstanceState, type WorkbenchToolState } from './editor-browse-instances';
import { EditorExplorerService } from './editor-explorer-service';
import { createEditorWorkspaceColumn, createEditorWorkspaceFrame } from './editor-workspace-frame';
import { editorLayout, editorToolIcon, editorWorkspaceEdges, type EditorLayoutState, type EditorWorkspaceChrome, type EditorWorkspaceRailItem, type EditorWorkspaceView } from './editor-workspace';
import { renderEditorRibbonCommand, type EditorRibbonGroup } from './editor-ribbon';
import type { WorkspaceColumnSpec, WorkspaceSlot } from './workspace-frame-contracts';
import type { AuthorWorkbenchClosePlan } from './author-workbench-close';
import type { UIContext } from '../runtime/context';
import type { BrowseInstance, BrowseInstanceId, BrowseInstancePreparation, BrowseInstanceSeed, BrowseInstanceSnapshot, BrowseInstanceTarget, BrowseInstanceReusePreparation } from './browse-instance-manager';
import {browseSourceChanged,noteBrowseSource} from './runtime-pack-source';
import type { EditorExplorerStateSnapshot } from './editor-explorer-service';
import { createEditorExplorerColumn, type EditorExplorerProvider } from './editor-explorer-column';

export const editorExplorerTypes = [
  { id: 'datapacks', name: entityRoutes.datapacks.label, icon: editorToolIcon('pack') },
  { id: 'story', name: entityRoutes.story.label, get icon() { return storyWorkIcon; } },
  { id: 'world', name: entityRoutes.world.label, icon: editorToolIcon('locate') },
] as const;

export type EditorExplorerType = string;
type InstanceSequence = 'instances-recent' | 'instances-all';
export function isInstanceSequence(type: string): type is InstanceSequence {
  return type === 'instances-recent' || type === 'instances-all';
}
type InstanceDescription = {
  id: BrowseInstanceId;
  target?: BrowseInstanceTarget;
  presentation: BrowseInstance<EditorBrowseInstanceState>['presentation'];
};

export interface WorkbenchExplorerRegistration {
  readonly id: EditorExplorerType;
  readonly name: string;
  readonly icon: string;
  provider(ctx: UIContext): EditorExplorerProvider;
}

interface WorkbenchRecordProvider {
  /** Only commands registered by the active provider participate in delegated dispatch. */
  readonly commands?: ReadonlyMap<string, (trigger: HTMLButtonElement) => void>;
  /** Only source and logical address. Never persist provider state, inputs or write handles. */
  describeRecord?(instance: BrowseInstance<EditorBrowseInstanceState>): string[] | undefined;
  restoreRecord?(address: string[]): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined;
}

export interface WorkbenchToolProvider extends WorkbenchRecordProvider {
  supportsNeo?(state:WorkbenchToolState):boolean;
  readonly documentOnly?: boolean;
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  create(): WorkbenchToolState;
  open?(request: EditorResourceOpenRequest): boolean;
  restore?(target: BrowseInstanceTarget): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined;
  duplicate?(instance: BrowseInstance<EditorBrowseInstanceState>): boolean;
  project(ctx: UIContext, state: WorkbenchToolState, slots?: readonly WorkspaceSlot[], fileView?: AuthorFileView): EditorWorkbenchBusinessProjection;
  hasPendingInput?(state: WorkbenchToolState, recordId?: string): boolean;
  hasComposingInput?(state: WorkbenchToolState): boolean;
  closePlan?(state: WorkbenchToolState): AuthorWorkbenchClosePlan | undefined;
  observeWorkingSource?(state: WorkbenchToolState, source: PackWorkingCopy): void;
  fileVersions?(ctx: UIContext, state: WorkbenchToolState): AuthorFileVersionTarget | undefined;
  locate?(instance: BrowseInstance<EditorBrowseInstanceState>, ctx: UIContext): EditorWorkbenchPlacement | undefined;
  dispose?(state: WorkbenchToolState): void;
}

export type WorkbenchPreparation = (
  rollback: (undo: () => void) => void,
  prepareLeave: () => BrowseInstancePreparation<unknown>,
  restoredActiveId?: BrowseInstanceId,
) => void;

export interface WorkbenchDocumentProvider extends WorkbenchRecordProvider {
  hasPendingInput?(instance: BrowseInstance<EditorBrowseInstanceState>, recordId?: string): boolean;
  hasComposingInput?(instance: BrowseInstance<EditorBrowseInstanceState>): boolean;
  confirmClose?(instance: BrowseInstance<EditorBrowseInstanceState>): boolean;
  closedLast?(): void;
  beforeLeave?(instance: BrowseInstance<EditorBrowseInstanceState>): BrowseInstancePreparation<unknown>;
  didActivate?(instance: BrowseInstance<EditorBrowseInstanceState>): void;
  didLeave?(instance: BrowseInstance<EditorBrowseInstanceState>): void;
  dispose?(instance: BrowseInstance<EditorBrowseInstanceState>): void;
  endSession?(): void;
  readonly id: string;
  open?(request: EditorResourceOpenRequest): boolean;
  restore?(target: BrowseInstanceTarget): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined;
  prepare?(instance: BrowseInstance<EditorBrowseInstanceState>, rollback: (undo: () => void) => void, allowUnavailable: boolean): void;
  project(ctx: UIContext, instance: BrowseInstance<EditorBrowseInstanceState>, slots?: readonly WorkspaceSlot[],
    fileView?: AuthorFileView): EditorWorkbenchBusinessProjection | undefined;
  back?(instance: BrowseInstance<EditorBrowseInstanceState>): void;
  fileVersions?(ctx: UIContext, instance: BrowseInstance<EditorBrowseInstanceState>): AuthorFileVersionTarget | undefined;
  /** A current model already needed to locate the version may also serve the subsequent projection. */
  prepareVersionProjection?(ctx: UIContext, instance: BrowseInstance<EditorBrowseInstanceState>): {
    target: AuthorFileVersionTarget | null;
    project(view: AuthorFileView): EditorWorkbenchBusinessProjection;
  };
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
  readonly ribbon?: readonly EditorRibbonGroup[];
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
  readonly typeLocatorProviders?: ReadonlySet<string>;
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
    instanceSequence: isInstanceSequence(context.activeExplorerType) ? context.activeExplorerType : undefined,
    workTypes: createEditorWorkbenchRail(context.activeExplorerType, context.explorers, context.tools),
    instances: context.browseInstances.instances.map(instance => ({
      id: instance.id, title: instance.presentation.title,
      typeLabel: instance.presentation.typeLabel, label: instance.presentation.title,
      icon: instance.presentation.icon, status: instance.presentation.status,
      active: instance.id === context.browseInstances.activeBrowseInstanceId,
      typeLocatable: instance.target?.view !== 'blank' && Boolean(context.typeLocatorProviders?.has(instance.providerKey)),
      ...(instance.kind === 'tool' || instance.target?.view === 'blank' ? { locatable: false } : {}),
    })),
    canDuplicate: business?.canDuplicate ?? false,
    ribbon: business?.ribbon ?? [], status: business?.status ?? '尚未打开浏览实例',
  };
}

const pendingProvider = 'workbench-unavailable';

function unavailableTab(target: Extract<BrowseInstanceTarget, { view: 'record' }>, reason: string): BrowseInstanceSeed<EditorBrowseInstanceState> {
  return { kind: 'tool', providerKey: pendingProvider, target, presentation: { title: target.kind + ' · 暂不可用' },
    state: { tool: { target, reason } } };
}

/** Owns one advanced-editor session and its shared instance manager. Geometry remains in EditorLayoutService. */
export class EditorWorkbench {
  readonly browseInstances = createEditorBrowseInstanceManager();
  readonly explorer = new EditorExplorerService();
  private explorerType: EditorExplorerType = 'story';
  private directoryType: EditorExplorerType = 'story';
  private readonly recentlyClosed: InstanceDescription[] = [];
  get activeExplorerType() { return this.explorerType; }
  set activeExplorerType(type: EditorExplorerType) {
    this.explorerType = type;
    if (!isInstanceSequence(type)) this.directoryType = type;
  }
  explorerToggleTarget(type: EditorExplorerType): EditorExplorerType {
    return isInstanceSequence(type) && this.activeExplorerType === type ? this.directoryType : type;
  }
  private current?: EditorWorkbenchExternalSession;
  private fileVersionSelection = new AuthorFileVersionSelection();
  private fileVersionOwner?: BrowseInstanceId;
  private fileVersionOwnerSource?:string;
  private declarationControls?: AuthorDeclarationControls;
  private transitionDeclarationControls?: AuthorDeclarationControls;
  private choiceNotice = '';
  private observeChoices?: { session: AuthorContentVersionPort; release: () => void };
  /** A DOM owner receipt, not another source of chosen versions. */
  private choiceRibbon?: { readonly session: AuthorContentVersionPort; readonly choices: readonly AuthorContentSelection[]; readonly token: string };
  private choiceRibbonGeneration = 0;
  private fileViewGeneration = 0;
  private lastFileViewGeneration = 0;
  needsAuthorVersionSession = false;
  private transitioning = false;
  private readonly ribbonOwner = ++nextRibbonOwner;
  private readonly documents = new Map<string, WorkbenchDocumentProvider>();
  private readonly tools = new Map<string, WorkbenchToolProvider>();
  private readonly explorers = new Map<string, WorkbenchExplorerRegistration>();
  private projectedActive?: string;
  private activationGeneration = 0;
  private issuedGeneration = 0;
  private loadedDescriptions = false;

  constructor(tools: readonly WorkbenchToolProvider[] = [], explorers: readonly WorkbenchExplorerRegistration[] = [],
    private readonly currentAuthorIndex?: () => AuthoringProjectIndex | undefined,
    private readonly refreshVersionView?: (controlsOnly?: boolean) => void,
    private readonly getContentSession?: () => AuthorContentVersionPort | undefined) {
    this.registerTool({
      id: pendingProvider, documentOnly: true, name: '暂不可用', icon: '',supportsNeo:()=>true,
      create() { throw new Error('需要原始资源地址。'); },
      project(ctx, state) {
        const { target, reason } = state.tool as { target: { kind: string; id: string }; reason: string };
        return { status: reason, canDuplicate: false, columns: [createEditorWorkspaceColumn(ctx, {
          slot: 'center', key: 'editor-content', bindingKey: pendingProvider, title: '暂不可用',
          workspaceOwner: 'editor-workbench', hostId: pendingProvider, themeScope: 'center.editor',
          content: '<p role="status">' + ctx.escapeHtml(reason) + '</p><code>' + ctx.escapeHtml(target.kind + ' · ' + target.id)
            + '</code><p><button type="button" class="mini-action" data-editor-workspace-action="retry-resource">重试</button> '
            + '<button type="button" class="mini-action" data-editor-workspace-action="close-resource">关闭标签</button></p>',
        })] };
      },
    });
    for (const tool of tools) this.registerTool(tool);
    for (const explorer of explorers) this.registerExplorer(explorer);
  }

  private intentGeneration = 0;
  get intent(): number { return this.intentGeneration; }
  invalidateIntent(): number { return ++this.intentGeneration; }

  private prepareActiveLeave(): BrowseInstancePreparation<unknown> {
    const active = this.browseInstances.active;
    if (this.current && hasUnconfirmedAuthorInput()) return {ok:false,message:'请先确认或取消当前编辑候选。'};
    if (this.current && active && this.hasComposingInput(active)) return { ok: false, message: '请先完成当前输入法组字。' };
    const provider = this.current && active && active.kind !== 'tool' ? this.document(active.providerKey) : undefined;
    return active && provider?.beforeLeave ? provider.beforeLeave(active) : { ok: true, value: undefined };
  }

  /** Leave validation may persist a draft, but does not retire the current document. */
  leaveForNavigation(): boolean {
    if (this.departing) return true;
    return this.prepareActiveLeave().ok;
  }

  private departing?: { active?: BrowseInstance<EditorBrowseInstanceState>; provider?: WorkbenchDocumentProvider };

  /** Only projection hides the workbench while the target is being built. Its live
   * document, save session and owning resources survive until acknowledgement. */
  stageNavigationLeave(): void {
    if (!this.current || this.departing) return;
    const active=this.browseInstances.active;
    this.departing={active,provider:active&&active.kind!=='tool'?this.document(active.providerKey):undefined};
  }

  cancelNavigationLeave(): void { this.departing=undefined; }

  commitNavigationLeave(report: (error:unknown)=>void): void {
    const leaving=this.departing;
    this.departing=undefined;
    if (leaving?.active) {
      try { leaving.provider?.didLeave?.(leaving.active); } catch (error) { report(error); }
    }
  }

  /** Host staging is synchronous. Only the mount acknowledgement publishes side effects. */
  switchView(prepare: WorkbenchPreparation, host: {
    verify(): void;
    mount(commit: () => void, verify: () => void): void;
    restore(): void;
    committed(): void;
    report(error: unknown): void;
    deferDescriptions: boolean;
    preserveMounts: boolean;
  }): void {
    if (this.transitioning) throw new Error('工作台正在切换，请稍后重试。');
    const intent = this.invalidateIntent();
    const verify = () => {
      if (intent !== this.intent) throw new Error('工作台目标已变化。');
      host.verify();
    };
    const prior = this.browseInstances.active;
    const provider = prior && prior.kind !== 'tool' ? this.document(prior.providerKey) : undefined;
    const leaving = () => this.prepareActiveLeave();
    const entering = !this.current;
    const mode = editorLayout.state.mode;
    const undo: Array<() => void> = [];
    const cleanup = (action: () => void) => { try { action(); } catch (error) { host.report(error); } };
    let installed = false;
    const commit = () => {
      if (installed || !this.transitioning || this.intent !== intent) return;
      installed = true;
      if (!host.deferDescriptions) cleanup(() => this.saveDescriptions());
      if (entering && this.current) editorLayout.rememberSurface(true);
      const next = this.browseInstances.active;
      if (!host.preserveMounts && prior && (prior.id !== next?.id || prior.target !== next?.target)) {
        cleanup(() => provider?.didLeave?.(prior));
      }
      cleanup(host.committed);
      if (next && next.kind !== 'tool') cleanup(() => this.document(next.providerKey)?.didActivate?.(next));
    };
    try {
      this.transition(() => {
        const restored = entering && !host.deferDescriptions
          ? this.restoreDescriptions(target => this.seedForDescription(target)) : undefined;
        prepare(action => undo.push(action), leaving, restored);
        verify();
        host.mount(commit, verify);
        if (!installed) throw new Error('工作台目标未能挂载。');
      }, () => installed, () => {
        if (editorLayout.state.mode !== mode) editorLayout.setMode(mode);
        cleanup(host.restore);
        for (const action of undo.reverse()) cleanup(action);
      }, host.report);
    } catch (error) {
      if (!installed) throw error;
      host.report(error);
    }
  }

  endSession(host: {
    destroying: boolean;
    beforeLeave(): void;
    releaseSources(): void;
    returnTo(session: EditorWorkbenchExternalSession): void;
    releaseLease(): void;
    report(error: unknown): void;
  }): void {
    const session = this.current;
    if (!session) return;
    if (!host.destroying) editorLayout.rememberSurface(false);
    this.invalidateIntent();
    const actions = [host.beforeLeave, () => this.leave(),
      ...Array.from(this.documents.values(), provider => () => provider.endSession?.()),
      host.releaseSources, () => this.explorer.clearTransientState(), () => host.returnTo(session), host.releaseLease];
    for (const action of actions) {
      try { action(); } catch (error) { host.report(error); }
    }
  }

  get transitionInProgress(): boolean { return this.transitioning; }

  transition(run: () => void, committed: () => boolean, rollback: () => void, reportCleanup: (error: unknown) => void): void {
    if (this.transitioning) throw new Error('工作台正在切换，请稍后重试。');
    const instances = this.browseInstances.captureTransition();
    const explorer = this.activeExplorerType;
    const directory = this.directoryType;
    const session = this.current;
    const projectedActive = this.projectedActive;
    const previousGeneration = this.activationGeneration;
    const previousFileView = { selection: this.fileVersionSelection, owner: this.fileVersionOwner, source:this.fileVersionOwnerSource,generation: this.fileViewGeneration };
    const previousDeclarationControls = this.declarationControls;
    const previousNeedsAuthorVersionSession = this.needsAuthorVersionSession;
    const previousChoiceRibbon = this.choiceRibbon;
    this.transitionDeclarationControls = previousDeclarationControls;
    this.transitioning = true;
    try {
      run();
    } catch (error) {
      if (!committed()) {
        const previous = new Map(instances.instances.map(instance => [instance.id, instance]));
        const discarded = this.browseInstances.snapshot().instances.filter(instance => {
          const prior = previous.get(instance.id);
          return !prior || prior.providerKey !== instance.providerKey || prior.target?.view === 'blank' && prior.target !== instance.target
            || prior.state!==instance.state&&browseSourceChanged(prior.packHint,instance.packHint);
        });
        this.browseInstances.restoreTransition(instances);
        this.activeExplorerType = explorer;
        this.directoryType = directory;
        this.current = session;
        this.projectedActive = projectedActive;
        // The previous Ribbon is still mounted. Restore its authorization without
        // ever re-issuing the generation used by the failed candidate.
        this.activationGeneration = previousGeneration;
        this.fileVersionSelection = previousFileView.selection;
        this.fileVersionOwner = previousFileView.owner;
        this.fileVersionOwnerSource=previousFileView.source;
        this.fileViewGeneration = previousFileView.generation;
        this.replaceDeclarationControls(previousDeclarationControls);
        this.needsAuthorVersionSession = previousNeedsAuthorVersionSession;
        this.choiceRibbon = previousChoiceRibbon;
        for (const instance of discarded) {
          try { this.disposeInstance(instance); } catch (cleanupError) { reportCleanup(cleanupError); }
        }
        try { rollback(); } catch (rollbackError) { reportCleanup(rollbackError); }
      }
      throw error;
    } finally {
      if (committed()) {
        for (const prior of instances.instances) {
          const current = this.browseInstances.get(prior.id);
          if (!current || (prior.target?.view === 'blank' && prior.target !== current.target)
            || prior.state!==current.state&&browseSourceChanged(prior.packHint,current.packHint)) {
            try { this.disposeInstance(prior); } catch (cleanupError) { reportCleanup(cleanupError); }
          }
        }
      }
      if (this.declarationControls !== previousDeclarationControls) {
        try { previousDeclarationControls?.dispose(); } catch (error) { reportCleanup(error); }
      }
      this.transitionDeclarationControls = undefined;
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

  registerDocument(provider: WorkbenchDocumentProvider) {
    const existing = this.documents.has(provider.id) ? 'document' : this.tools.has(provider.id) ? 'tool' : undefined;
    if (existing) throw new Error(`工作台 Provider 冲突：${provider.id} 已注册为 ${existing}，不能再注册为 document`);
    this.documents.set(provider.id, provider);
    const current = () => this.documents.get(provider.id) === provider;
    return { current, release: () => {
      if (this.transitioning || !current() || this.browseInstances.snapshot().instances.some(
        instance => instance.providerKey === provider.id)) return false;
      return this.documents.delete(provider.id);
    } };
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
    if (target.view === 'record' && provider?.restoreRecord) {
      const address: unknown = JSON.parse(target.id);
      if (Array.isArray(address) && address.every(value => typeof value === 'string')) return provider.restoreRecord(address);
      throw new SyntaxError('无效的工作台资源地址');
    }
    return provider?.restore?.(target) ?? (tool && !tool.documentOnly && target.view === 'blank' ? this.toolSeed(tool) : undefined);
  }

  private canRebindSource(instance:BrowseInstance<EditorBrowseInstanceState>):boolean {
    if(this.hasPendingInput(instance))return false;
    const pending=this.closePlan(instance);
    pending?.cancelWait?.();
    return !pending;
  }

  /** Existing source-bound drafts are not transplanted. A clean logical view may use a freshly prepared seed. */
  openContentTarget(seed:BrowseInstanceSeed<EditorBrowseInstanceState>,
    prepare:(target:BrowseInstance<EditorBrowseInstanceState>)=>BrowseInstancePreparation<unknown>,
    reuse?:BrowseInstanceReusePreparation<EditorBrowseInstanceState>) {
    const old=this.browseInstances.findReusable(seed.providerKey,seed.reuseKey,seed.packHint);
    if(old&&browseSourceChanged(old.packHint,seed.packHint)){
      const current=noteBrowseSource(seed,old.packHint);
      if(!this.canRebindSource(old))return this.browseInstances.createPrepared(()=>({ok:true,value:current}),true,prepare);
      return this.browseInstances.openTarget(current,prepare,(_old,next)=>({ok:true,value:next}));
    }
    return this.browseInstances.openTarget(seed,prepare,reuse);
  }

  sourceReplacement(instance:BrowseInstance<EditorBrowseInstanceState>):BrowseInstanceSeed<EditorBrowseInstanceState>|undefined {
    if(!instance.packHint)return;
    const target=this.instanceDescription(instance).target;
    const seed=target&&this.seedForDescription(target);
    if(seed?.providerKey===instance.providerKey&&seed.reuseKey===instance.reuseKey
      &&browseSourceChanged(instance.packHint,seed.packHint)&&this.canRebindSource(instance))return noteBrowseSource(seed,instance.packHint);
  }

  activateContent(id:BrowseInstanceId,prepare:(target:BrowseInstance<EditorBrowseInstanceState>)=>BrowseInstancePreparation<unknown>){
    const old=this.browseInstances.get(id),next=old&&this.sourceReplacement(old);
    return old&&next?this.browseInstances.rebind(old,next,prepare):this.browseInstances.activate(id,prepare);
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
    if (!provider) return false;
    provider.prepare?.(instance, rollback, allowUnavailable);
    return true;
  }

  private supportsNeo(instance: BrowseInstance<EditorBrowseInstanceState> | undefined): boolean {
    // The home is a legitimate empty Story selection, not an unsupported
    // declaration. Directory management already owns a specialized workbench
    // projection, independent of Story entity forms.
    return instance?.providerKey === 'pack-management' || instance?.providerKey === 'story-directory' || (instance?.providerKey === 'world'
      && ['init','area','spot'].includes(instance.presentation.kind ?? '')) || (instance?.providerKey === 'story'
      && (instance.target?.view === 'blank' || instance.presentation.kind === 'story' || instance.presentation.kind === 'entry'))
      || Boolean(instance?.kind==='tool'&&'tool' in instance.state&&this.tool(instance.providerKey)?.supportsNeo?.(instance.state));
  }

  projectActive(ctx: UIContext, slots?: readonly WorkspaceSlot[]): EditorWorkbenchBusinessProjection | undefined {
    const active = this.browseInstances.active;
    if (editorLayout.state.neo && !this.supportsNeo(active)) {
      this.replaceDeclarationControls(undefined);
      return {
        status: active ? '此声明尚未接入 NEO' : 'NEO', canDuplicate: false, fileVersions: null,
        columns: (['center', 'right'] as const).map(slot => {
          const key = 'editor-neo-' + slot;
          return {
            ...createEditorWorkspaceColumn(ctx, { slot, key, bindingKey: active?.id ?? 'empty',
              workspaceOwner: 'editor-workbench', hostId: key, themeScope: slot + '.editor', title: '',
              content: active && slot === 'center'
                ? '<p class="editor-author-hint" role="status">「'+ctx.escapeHtml(active.presentation.title)+'」尚未提供 NEO 编辑页。原作者数据未改变；可关闭该实例或浏览其他已接入声明。</p>' : '' }),
            header: '',
          };
        }),
      };
    }
    if (!active) { this.replaceDeclarationControls(undefined); return; }
    if (active.kind === 'tool') return this.projectTool(ctx, active, slots);
    const provider = this.document(active.providerKey);
    const prepared = provider?.prepareVersionProjection?.(ctx, active);
    this.prepareFileVersionSelection(ctx, active, prepared?.target);
    const view = this.authorFileView(active);
    return this.withAuthorFileView(ctx, view, prepared?.project(view) ?? provider?.project(ctx, active, slots, view), Boolean(provider?.fileVersions));
  }

  authorFileView(instance = this.browseInstances.active): AuthorFileView {
    const generation = this.fileViewGeneration;
    const owner = this.current;
    this.prepareProjection();
    const activation = this.activationGeneration;
    const layout = editorLayout.state.mode;
    const neo = editorLayout.state.neo;
    const active = instance && instance === this.browseInstances.active && instance.id === this.fileVersionOwner;
    const binding = active && editorLayout.state.mode === 'advanced' ? this.declarationControls : undefined;
    const declaration = binding?.view();
    const item = active && !binding && editorLayout.state.mode === 'advanced' ? this.fileVersionSelection.current() : undefined;
    const historical = item && { source: item.source, recordId: item.target.copy.recordId, path: item.target.path, document: item.document };
    const referenceOwner = !historical && declaration?.mode === 'current' && !declaration.blocked && !declaration.unavailable ? binding?.referenceOwner() : undefined;
    let authorIndex: AuthoringProjectIndex | undefined;
    let hasReadIndex = false;
    const semanticReference = referenceOwner && this.currentAuthorIndex && { resolve: (tables: readonly string[], id: string) => {
      if (!hasReadIndex) { hasReadIndex = true; authorIndex = this.currentAuthorIndex?.(); }
      return resolveAuthorSemanticReference(authorIndex, referenceOwner, tables, id);
    } } || undefined;
    let relationIndex:AuthoringProjectIndex|undefined;
    let relationProjection:ReturnType<typeof readAuthorRelations>|undefined;
    return { generation, declaration, historical, semanticReference,
      relations: () => {
        const index=this.currentAuthorIndex?.();
        if(!relationProjection||index!==relationIndex){
          relationProjection=readAuthorRelations(index,declaration,referenceOwner,!!historical);
          relationIndex=index;
        }
        return relationProjection;
      },
      relationTarget: encoded => resolveAuthorRelationOpen(this.currentAuthorIndex?.(), declaration, referenceOwner, !!historical, generation, encoded),
      canWrite: () => !historical
      && (!binding || (declaration?.mode === 'current' && !declaration.blocked && this.declarationControls === binding
        && this.getContentSession?.() === binding.session && !binding.session.selection(binding.key,binding.referenceOwnerStamp()) && !binding.session.restoration(binding.referenceOwner(), binding.key)))
      && Boolean(owner && instance) && this.current === owner
      && this.browseInstances.active?.id === instance?.id && this.browseInstances.active?.state === instance?.state
      && this.activationGeneration === activation && this.fileViewGeneration === generation && editorLayout.state.mode === layout
      && editorLayout.state.neo === neo };
  }

  private withAuthorFileView(ctx: UIContext, view: AuthorFileView, business: EditorWorkbenchBusinessProjection | undefined,
    authorDocument: boolean) {
    if (!business || !authorDocument) return business;
    if (view.declaration?.blocked) return { ...business, columns: business.columns.map(column => column.slot === 'left' ? column : {
      ...column, bindingKey: 'author-mode-metadata:' + view.generation, actions: undefined, bind: undefined,
      header: undefined, footer: undefined, bodyOverlay: undefined,
      content: '<p role="status">' + ctx.escapeHtml(view.declaration?.unavailable?.message ?? '正在加载…') + '</p>',
    }) };
    if (!view.historical) return { ...business, columns: business.columns.map(column => column.slot === 'left' ? column : {
      ...column, bindingKey: `${column.bindingKey ?? column.key}:working-source:${this.activationGeneration}:${view.generation}`,
    }) };
    const status = business.status + this.fileVersionSelection.notice(ctx);
    return { ...business, status, columns: business.columns.map(column => column.slot === 'left' ? column : {
      ...column,
      bindingKey: `${column.bindingKey ?? column.key}:file-history:${view.generation}:${view.historical?.document ? 'ready' : 'loading'}`,
    }) };
  }

  private replaceDeclarationControls(next: AuthorDeclarationControls | undefined): void {
    const old = this.declarationControls;
    if (old === next) return;
    this.declarationControls = next;
    if (old !== this.transitionDeclarationControls) old?.dispose();
  }

  private activeFileVersions(ctx: UIContext): AuthorFileVersionTarget | undefined {
    const active = this.browseInstances.active;
    if (!active) return;
    return active.kind === 'tool' && 'tool' in active.state
      ? this.tool(active.providerKey)?.fileVersions?.(ctx, active.state)
      : this.document(active.providerKey)?.fileVersions?.(ctx, active);
  }

  private prepareFileVersionSelection(ctx: UIContext, instance: BrowseInstance<EditorBrowseInstanceState>, prepared?: AuthorFileVersionTarget | null): void {
    if (instance !== this.browseInstances.active) return;
    if (this.fileVersionOwner !== instance.id||this.fileVersionOwnerSource!==instance.packHint?.recordId) {
      this.fileVersionOwner = instance.id;
      this.fileVersionOwnerSource=instance.packHint?.recordId;
      this.fileVersionSelection = new AuthorFileVersionSelection();
      this.replaceDeclarationControls(undefined);
      this.fileViewGeneration = ++this.lastFileViewGeneration;
    }
    const target = prepared === undefined ? this.activeFileVersions(ctx) : prepared;
    const session = this.getContentSession?.();
    this.needsAuthorVersionSession = editorLayout.state.mode === 'advanced' && Boolean(target?.contentId) && !session;
    if (editorLayout.state.mode !== 'advanced' || !target?.contentId || !session) {
      if (this.declarationControls) this.fileViewGeneration = ++this.lastFileViewGeneration;
      this.replaceDeclarationControls(undefined);
      return;
    }
    const declarationTarget = { ...target, contentId: target.contentId };
    const old = this.declarationControls;
    if (old?.session === session && old.encoded === contentIdKey(target.contentId) && old.matches(target)) {
      old.updateTarget(declarationTarget);
      return;
    }
    this.fileVersionSelection.clear();
    this.fileViewGeneration = ++this.lastFileViewGeneration;
    const workspace = this.current;
    const stillBound = (): boolean => this.declarationControls === binding && this.getContentSession?.() === session
      && this.current === workspace && editorLayout.state.mode === 'advanced' && this.browseInstances.active?.id === instance.id && this.browseInstances.active?.state === instance.state;
    const binding = new AuthorDeclarationControls(session, declarationTarget, stillBound, sourceChanged => {
      if (!stillBound()) return;
      if (sourceChanged) this.fileViewGeneration = ++this.lastFileViewGeneration;
      this.refreshVersionView?.(!sourceChanged);
    });
    this.replaceDeclarationControls(binding);
    binding.attach();
  }

  private readActiveFileVersion(instance: BrowseInstance<EditorBrowseInstanceState>, target: AuthorFileVersionTarget,
    source: 'baseline', refresh: () => void, showLoading: boolean): void {
    const choice = this.fileVersionSelection;
    this.fileViewGeneration = ++this.lastFileViewGeneration;
    const token = this.activeRibbonToken();
    const stillMounted = () => this.browseInstances.active?.id === instance.id
      && this.browseInstances.active?.state === instance.state && this.fileVersionSelection === choice
      && this.activeRibbonToken() === token;
    choice.choose(source, { ...target, isCurrent: () => stillMounted() && target.isCurrent() },
      () => { if (stillMounted()) refresh(); }, showLoading);
  }

  private activeCommand(button: HTMLButtonElement) {
    const active = this.browseInstances.active;
    const action = button.dataset.authoringAction;
    if (!active || !action) return;
    const provider = active.kind === 'tool' ? this.tool(active.providerKey) : this.document(active.providerKey);
    return provider?.commands?.get(action);
  }

  ownsCommand(button: HTMLButtonElement) {
    return button.dataset.editorWorkspaceAction === 'author-file-version' || Boolean(this.activeCommand(button));
  }

  dispatchCommand(ctx: UIContext, button: HTMLButtonElement, current: () => boolean, refresh: () => void) {
    if (this.transitioning || !this.current || !button.isConnected || button.disabled || button.hidden) return;
    if (button.dataset.editorWorkspaceAction === 'author-file-version') {
      return this.changeActiveFileVersion(ctx, button, current, refresh);
    }
    if (!current() || button.getAttribute('aria-disabled') === 'true') return;
    if (button.closest('.editor-workspace__ribbon') && !this.guardRibbonCommand(button)) return;
    this.activeCommand(button)?.(button);
  }

  changeActiveFileVersion(ctx: UIContext, trigger: HTMLButtonElement, isActive: () => boolean, refresh: () => void): string | undefined {
    if(hasUnconfirmedAuthorInput())return '请先确认或取消当前编辑候选。';
    const clear = trigger.dataset.authorVersionClear;
    if (clear !== undefined) return this.clearRibbonChoice(trigger, clear, refresh);
    const instance = this.browseInstances.active;
    if (!instance || !isActive() || trigger.disabled || !this.guardRibbonCommand(trigger)) return;
    const action = authorVersionAction(trigger);
    if (this.declarationControls) return this.declarationControls.change(action);
    const choice = this.fileVersionSelection;
    const refreshOwner = () => {
      if (this.browseInstances.active?.id === instance.id && this.browseInstances.active?.state === instance.state
        && this.fileVersionSelection === choice) refresh();
    };
    if (action === 'use') {
      void choice.use(refreshOwner);
      return;
    }
    if (action === 'cancel') { choice.cancel(refreshOwner); return; }
    if (action === 'current') {
      this.fileViewGeneration = ++this.lastFileViewGeneration;
      choice.clear();
      refreshOwner();
      return;
    }
    if (action !== 'baseline') return;
    const target = this.activeFileVersions(ctx);
    if (!hasAuthorFileVersionTarget(target) || target.contentId || !target.isCurrent()) return;
    const blocked = target.historyBlocked?.();
    if (blocked) return blocked;
    if (choice.current()?.waiting) return;
    this.readActiveFileVersion(instance, target, action, refresh, true);
  }

  reflectFileVersionView(shell: HTMLElement): void {
    const ribbon = shell.querySelector<HTMLElement>('.editor-workspace__ribbon');
    if (!ribbon || !ribbon.querySelector('[data-author-version="current"]')) this.fileVersionSelection.clear();
    if (ribbon) {
      if (this.declarationControls) this.declarationControls.reflect(shell);
      else this.fileVersionSelection.reflect(ribbon);
    }
    const modern = this.declarationControls?.view();
    shell.toggleAttribute('data-author-file-history', Boolean(modern
      ? modern.mode !== 'current' || modern.blocked : this.fileVersionSelection.current()));
  }

  private clearRibbonChoice(trigger: HTMLButtonElement, encoded: string, refresh: () => void): string | undefined {
    if (!this.guardRibbonCommand(trigger)) return;
    const receipt = this.choiceRibbon!;
    const choice = receipt.choices.find(item => contentIdKey(item.key) === encoded);
    if (!choice) return;
    if (this.declarationControls?.encoded === encoded && this.declarationControls.referenceOwner()===choice.source.recordId) return this.declarationControls.clear();
    void receipt.session.clear(choice.key,choice.source).then(problem => {
      if (this.getContentSession?.() !== receipt.session) return;
      this.choiceNotice = problem ?? '';
      refresh();
    });
  }

  private renderRibbonChoices(ctx: UIContext): EditorRibbonGroup | undefined {
    const session = this.getContentSession?.();
    if (this.observeChoices?.session !== session) {
      this.observeChoices?.release();
      this.observeChoices = session && { session, release: session.subscribeChanges(() => {
        const choices = session.selections(this.declarationControls?.referenceOwnerStamp());
        const rendered = this.choiceRibbon?.choices ?? [];
        if (this.getContentSession?.() === session
          && (choices.length !== rendered.length || choices.some((choice, i) => choice !== rendered[i]))) {
          this.refreshVersionView?.();
        }
      }) };
    }
    const choices = session?.selections(this.declarationControls?.referenceOwnerStamp());
    if (!session || !choices?.length) { this.choiceRibbon = undefined; this.choiceNotice = ''; return; }
    const before = this.choiceRibbon;
    if (!before || before.session !== session || choices.length !== before.choices.length
      || choices.some((choice, i) => choice !== before.choices[i])) {
      this.choiceRibbon = { session, choices, token: `${this.ribbonOwner}:choices:${++this.choiceRibbonGeneration}` };
    }
    const { token } = this.choiceRibbon!;
    const e = ctx.escapeHtml;
    const target = 'editor-ribbon-choices-' + this.ribbonOwner;
    const list = '<div id="' + target + '" class="editor-author-choice-list" data-author-version-choices'
      + ' data-editor-key="ribbon-choices" popover="auto" role="region" aria-label="已选版本">'
      + '<strong>已选版本</strong>'
      + (this.choiceNotice ? '<p role="alert">' + e(this.choiceNotice) + '</p>' : '')
      + choices.map(choice => {
        const address = contentIdKey(choice.key);
        const name = authorChoiceTitle(choice);
        const label = contentModeLabel[choice.mode] + (choice.kind === 'unavailable' ? ' · 读取失败' : '');
        return '<div class="editor-author-choice-row" data-editor-key="' + e('ribbon-choice:' + address) + '"><span title="'
          + e(choice.key.mod + ' · ' + choice.key.id + ' · ' + choice.source.label) + '">' + e(name + ' · ' + label) + '</span>'
          + renderEditorRibbonCommand(ctx, { kind: 'clear-version', id: 'clear-version:' + token + ':' + address,
            address, owner: token, label: '切回当前', ariaLabel: '将 ' + name + ' 切回当前编辑' }) + '</div>';
      }).join('') + '</div>';
    return { id: 'selected-versions', label: '已选版本', items: [
      { kind: 'popover', id: 'ribbon-choices-toggle', icon: 'pack', size: 'prominent', label: '已选版本 · ' + choices.length, target },
      { kind: 'slot', id: 'selected-versions', html: list },
    ] };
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
    if (this.transitioning || !control.isConnected || !control.closest('.editor-workspace__ribbon')
      || control.matches(':disabled, [aria-disabled="true"]')) return false;
    const receiptToken = control.getAttribute(ribbonOwnerAttribute);
    const encoded = control.dataset.authorVersionClear;
    if (encoded !== undefined) {
      const receipt = this.choiceRibbon;
      if (!this.current || !receipt || receipt.token !== receiptToken || receipt.session !== this.getContentSession?.()) return false;
      const choice = receipt.choices.find(item => contentIdKey(item.key) === encoded);
      return !!choice && receipt.session.selection(choice.key,choice.source) === choice;
    }
    const token = this.activeRibbonToken();
    return !!token && receiptToken === token;
  }

  private activeRibbonToken(): string | undefined {
    const active = this.browseInstances.active;
    if (!this.current || !active || !(active.kind === 'tool' ? this.tool(active.providerKey) : this.document(active.providerKey))) return;
    this.prepareProjection();
    return `${this.ribbonOwner}:${this.activationGeneration}:${this.fileViewGeneration}`;
  }

  tool(key: string): WorkbenchToolProvider | undefined { return this.tools.get(key); }
  navigation(key: string): WorkbenchExplorerRegistration | undefined {
    if (isInstanceSequence(key)) return {
      id: key, name: key === 'instances-recent' ? '最近关闭' : '全部实例',
      icon: editorToolIcon(key === 'instances-recent' ? 'trash' : 'list'),
      provider: ctx => ({ describe: () => this.describeInstanceSequence(ctx, key) }),
    };
    return this.explorers.get(key);
  }

  private instanceDescription(instance: BrowseInstance<EditorBrowseInstanceState>): InstanceDescription {
    const provider = instance.kind === 'tool' ? this.tool(instance.providerKey) : this.document(instance.providerKey);
    let target: BrowseInstanceTarget | undefined;
    try {
      const address = provider?.describeRecord?.(instance);
      target = address ? { view: 'record', kind: instance.providerKey, id: JSON.stringify(address) }
        : durableWorkbenchTarget(instance.target);
    } catch { /* Keep an unavailable row instead of keeping a stale provider state. */ }
    return { id: instance.id, target, presentation: { ...instance.presentation } };
  }

  prepareClosed(instance: BrowseInstance<EditorBrowseInstanceState>): () => void {
    const description = this.instanceDescription(instance);
    return () => {
      this.recentlyClosed.unshift(description);
      this.recentlyClosed.splice(40);
    };
  }

  private resolveInstanceDescription(entry: InstanceDescription): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined {
    try {
      const seed = entry.target && this.seedForDescription(entry.target);
      return seed && (entry.target?.view === 'blank' || Boolean(seed.packHint) || seed.presentation.title === entry.presentation.title) ? seed : undefined;
    } catch { return; }
  }

  recentlyClosedSeed(id: string): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined {
    const entry = this.recentlyClosed.find(item => item.id === id);
    return entry && this.resolveInstanceDescription(entry);
  }

  forgetClosed(id: string): void {
    const index = this.recentlyClosed.findIndex(item => item.id === id);
    if (index >= 0) this.recentlyClosed.splice(index, 1);
  }

  private describeInstanceSequence(ctx: UIContext, type: InstanceSequence): ReturnType<EditorExplorerProvider['describe']> {
    const recent = type === 'instances-recent';
    const title = recent ? '最近关闭' : '全部实例';
    const entries = recent ? this.recentlyClosed : this.browseInstances.snapshot().instances.map(instance => this.instanceDescription(instance));
    const e = ctx.escapeHtml;
    const rows = entries.map(entry => {
      const live = !recent && this.browseInstances.get(entry.id);
      const enabled = entry.target ? !!this.resolveInstanceDescription(entry) : !!live;
      const active = !!live && live.id === this.browseInstances.activeId;
      const label = entry.presentation.title;
      const icon = entry.presentation.icon?.trimStart().startsWith('<svg') ? entry.presentation.icon : editorToolIcon('open');
      return '<li data-editor-key="instance-sequence:'+e(entry.id)+'"'+(active?' data-active-resource="true"':'')+'><div class="editor-directory-heading">'
        +'<button type="button" class="editor-directory-row" data-editor-workspace-action="'+(recent?'reopen-instance':'activate')+'" data-editor-instance="'+e(entry.id)+'"'
        +(enabled?'':' disabled aria-disabled="true"')+' title="'+e(label+(enabled?'':' · 内容不存在或已改名'))+'" aria-pressed="'+active+'">'
        +icon+'<span class="editor-directory-name">'+e(label)+'</span></button></div></li>';
    }).join('');
    return { title, treeOnly: true, panes: [{ key: type, title, scrollKey: type, listKey: type,
      list: rows ? '<ul class="editor-directory-tree editor-instance-sequence">'+rows+'</ul>'
        : '<p class="editor-explorer-empty">'+(recent?'没有最近关闭的实例':'没有打开的实例')+'</p>' }] };
  }

  explorerColumn(ctx: UIContext, type = this.activeExplorerType, defer = false): ReturnType<typeof createEditorExplorerColumn> {
    const explorer = this.navigation(type);
    if (!explorer) throw new Error(`找不到工作台导航：${type}`);
    const provider = explorer.provider(ctx);
    return createEditorExplorerColumn(ctx, type, this.explorer, provider, defer && provider.pending ? explorer.name : undefined);
  }

  projectTool(ctx: UIContext, instance: BrowseInstance<EditorBrowseInstanceState> | undefined, slots?: readonly WorkspaceSlot[]) {
    if (instance?.kind !== 'tool' || (editorLayout.state.neo && !this.supportsNeo(instance))) return;
    this.prepareFileVersionSelection(ctx, instance);
    const view = this.authorFileView(instance);
    const provider = this.tool(instance.providerKey);
    return this.withAuthorFileView(ctx, view, provider?.project(ctx, instance.state as WorkbenchToolState, slots, view), Boolean(provider?.fileVersions));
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

  needsSourceRestore(): boolean {
    return !this.loadedDescriptions && Boolean(readWorkbenchDescriptions()?.tabs.some(({ target }) =>
      target.view === 'record' && (this.document(target.kind) ?? this.tool(target.kind))?.restoreRecord));
  }

  pendingResource() {
    const active = this.browseInstances.active;
    return active?.providerKey === pendingProvider && active.target?.view === 'record'
      ? { active, target: active.target } : undefined;
  }

  resolveSource(target: Extract<BrowseInstanceTarget, { view: 'record' }>) {
    try {
      return this.seedForDescription(target) ?? unavailableTab(target, '未找到原资源，请检查来源后重试。');
    } catch {
      return unavailableTab(target, '读取来源失败，原地址已保留。');
    }
  }

  stageSourceRestore() {
    return this.restoreDescriptions(target => target.view === 'record'
      && (this.document(target.kind) ?? this.tool(target.kind))?.restoreRecord
      ? unavailableTab(target, '正在读取作者来源…') : this.seedForDescription(target));
  }

  pendingSources() {
    return this.browseInstances.snapshot().instances.filter(instance =>
      instance.providerKey === pendingProvider && instance.target?.view === 'record'
      && (this.document(instance.target.kind) ?? this.tool(instance.target.kind))?.restoreRecord);
  }

  restoreDescriptions(seedFor: (target: BrowseInstanceTarget) => BrowseInstanceSeed<EditorBrowseInstanceState> | undefined) {
    if (this.loadedDescriptions || this.browseInstances.snapshot().instances.length) return;
    const session = readWorkbenchDescriptions();
    if (!session) return;
    const restored = session.tabs.flatMap(tab => {
      const target = tab.target;
      let seed;
      try {
        seed = seedFor(target);
        if (!seed && target.view === 'record') {
          const known = this.document(target.kind) ?? this.tool(target.kind);
          seed = unavailableTab(target, known ? '未找到原资源或来源尚未就绪。' : '对应工具尚未加载。');
        }
      } catch (error) {
        if (target.view !== 'record' || error instanceof SyntaxError) return [];
        seed = unavailableTab(target, '读取来源失败，原地址已保留。');
      }
      return seed && this.browseInstances.restoreSeed(tab.id, seed) ? [tab.id] : [];
    });
    return restored.find(id => id === session.activeId) ?? restored.at(-1);
  }

  saveDescriptions(): void {
    this.loadedDescriptions = true;
    const snapshot = this.browseInstances.snapshot();
    const tabs = snapshot.instances.flatMap(instance => {
      const provider = instance.kind === 'tool' ? this.tool(instance.providerKey) : this.document(instance.providerKey);
      const address = provider?.describeRecord?.(instance);
      const target = address ? { view: 'record', kind: instance.providerKey, id: JSON.stringify(address) }
        : durableWorkbenchTarget(instance.target);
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

  disposeInstance(instance: BrowseInstance<EditorBrowseInstanceState>): void {
    if (instance.kind === 'tool') this.tool(instance.providerKey)?.dispose?.(instance.state as WorkbenchToolState);
    else this.document(instance.providerKey)?.dispose?.(instance);
  }

  hasPendingInput(instance: BrowseInstance<EditorBrowseInstanceState>, recordId?: string): boolean {
    return instance.kind === 'tool'
      ? this.tool(instance.providerKey)?.hasPendingInput?.(instance.state as WorkbenchToolState, recordId) ?? false
      : this.document(instance.providerKey)?.hasPendingInput?.(instance, recordId) ?? false;
  }

  hasComposingInput(instance: BrowseInstance<EditorBrowseInstanceState>): boolean {
    return instance.kind === 'tool'
      ? this.tool(instance.providerKey)?.hasComposingInput?.(instance.state as WorkbenchToolState) ?? false
      : this.document(instance.providerKey)?.hasComposingInput?.(instance) ?? false;
  }

  closePlan(instance: BrowseInstance<EditorBrowseInstanceState>): AuthorWorkbenchClosePlan | undefined {
    return instance.kind === 'tool' ? this.tool(instance.providerKey)?.closePlan?.(instance.state as WorkbenchToolState)
      : this.document(instance.providerKey)?.closePlan?.(instance);
  }

  get session(): EditorWorkbenchExternalSession | undefined { return this.departing ? undefined : this.current; }
  get isOpen(): boolean { return Boolean(this.session); }
  get activeTheme(): EditorWorkspaceTheme | undefined { return this.session?.theme; }

  rail(): readonly EditorWorkspaceRailItem[] {
    return createEditorWorkbenchRail(this.activeExplorerType, this.explorers.size ? this.explorers.values() : editorExplorerTypes,
      [...this.tools.values()].filter(tool => !tool.documentOnly));
  }

  composition(): EditorWorkbenchCompositionContext<EditorBrowseInstanceState> {
    return {
      activeExplorerType: this.activeExplorerType, explorers: this.explorers.size ? [...this.explorers.values()] : editorExplorerTypes,
      tools: [...this.tools.values()].filter(tool => !tool.documentOnly), explorerState: this.explorer.snapshot(this.activeExplorerType),
      browseInstances: this.browseInstances.snapshot(), layout: editorLayout.state,
      typeLocatorProviders: new Set([...this.documents.values(), ...this.tools.values()].filter(provider => provider.locate).map(provider => provider.id)),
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
    const declaration = versions?.contentId ? this.declarationControls : undefined;
    const ribbon: EditorRibbonGroup[] = [];
    if (token) {
      ribbon.push(...(business?.ribbon ?? []).map(group => ({ ...group, owner: token })));
      if (declaration) {
        ribbon.push({ id: 'declaration-versions', label: '声明版本', layout: 'versions', owner: token, items: authorVersionCommands() });
      } else if (hasAuthorFileVersionTarget(versions) && !versions.contentId) {
        ribbon.push({ id: 'file-versions', label: '文件版本', layout: 'versions', owner: token,
          items: authorVersionCommands(versions, { baselineOnly: true }) });
      }
    }
    const choices = editorLayout.state.neo || business?.temporaryView ? undefined : this.renderRibbonChoices(ctx);
    if (choices) ribbon.push(choices);
    const owned = business && { ...business, status: business.status + (declaration?.status(ctx) ?? '') };
    const chrome = { ...createEditorWorkbenchChrome(composition, owned), ribbon, ribbonNotice: declaration ? '<div data-author-confirmation-slot></div>' : undefined };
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
    this.departing = undefined;
    this.projectedActive = undefined;
    this.fileVersionSelection.clear();
    this.replaceDeclarationControls(undefined);
    this.choiceRibbon = undefined;
    this.observeChoices?.release();
    this.observeChoices = undefined;
    this.choiceNotice = '';
    this.fileVersionOwner = undefined;
    this.fileVersionOwnerSource=undefined;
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
