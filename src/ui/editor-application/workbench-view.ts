import { mountEditorWorkbench } from "../workspace/editor-workbench-host";
import { findPackManagementRecord, packManagementRecordSeed } from "../workspace/editor-datapack-management";
import { patchEditorDOM } from "../workspace/editor-dom";
import { editorExplorerScroll, markMountedExplorerResource, refreshEditorExplorerColumn } from "../workspace/editor-explorer-column";
import { runtimePackAvailable } from "../workspace/runtime-pack-source";
import { worldBrowseProviderKey } from "../runtime-editor/world-browser-provider";
import { editorLayout, isEditorWorkspaceSlotVisible, reflectEditorWorkspaceChrome, reflectEditorWorkspaceRail, type EditorWorkspaceBinding, type EditorWorkspaceChrome } from "../workspace/editor-workspace";
import { captureWorkspaceScroll, restoreWorkspaceScroll, workspaceColumnScrollTargets, type WorkspaceScrollPosition } from "../interaction/workspace-scroll";
import { WorkspaceColumns } from "../workspace/workspace-columns";
import type { BrowseInstanceId } from "../workspace/browse-instance-manager";
import { renderWorkspaceFrame, workspaceColumns, columnInstanceId } from "../components/shared/workspace-frame";
import { captureFocusWithin, restoreFocusWithin, type FocusSnapshot } from "../interaction/focus";
import { openPackWorkingDefinitions } from "../workspace/pack-working-definitions";
import { createEditorWorkbenchChrome } from "../workspace/editor-workbench";
import type { createRuntimeUiHost } from '../../arona-clicker/runtime/runtime-ui-host';
import type { PackCatalogEntry } from '../../arona-clicker/contracts';
import type { ContentId } from '../../data-services/authoring/content-id';
import type { AuthorFileActions } from '../workspace/author-file-actions';
import type { WorkbenchContentRuntime } from '../workspace/pack-working-files';
import type { DatapackWorkspaceSelection } from '../workspace/datapack-workspace-state';
import type { EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import type { StoryDirectoryBrowseState } from '../story-editor/directory-instance';
import type { BrowseInstance, BrowseInstanceSeed, BrowseInstanceTarget } from '../workspace/browse-instance-manager';
import type { EditorBrowseInstanceState } from '../workspace/editor-browse-instances';
import type { StoryEditorController } from '../story-editor/controller';
import type { EditorWorkbench, EditorWorkbenchProjection, WorkbenchPreparation, EditorExplorerType } from '../workspace/editor-workbench';
import type { WorkspaceColumnSpec, WorkspaceFrameSpec } from '../workspace/workspace-frame-contracts';
import type { PopoverManager } from '../interaction/popovers';
import type { ToastService } from '../components/shared/toast';
import type { UIContext } from '../runtime/context';
import type { WorkbenchLocation } from './location';
import { releaseUiResources } from '../controller/ui-session-lifetime';

interface EditorViewPort {
  root:HTMLElement;
  workbench:EditorWorkbench;
  browseInstances:EditorWorkbench['browseInstances'];
  storyEditor:StoryEditorController;
  columns:WorkspaceColumns;
  columnFrames:Map<string,WorkspaceFrameSpec>;
  popovers:Pick<PopoverManager,'dismissBeforeRootMutation'>;
  toast:Pick<ToastService,'show'>;
  readonly workbenchContentRuntime:WorkbenchContentRuntime|undefined;
  runtimeUi():Pick<ReturnType<typeof createRuntimeUiHost>,'packs'|'events'>;
  createPanelUIContext():UIContext;
  confirmMount(preserve:boolean):void;
  applyTheme(syncRuntime?:boolean):void;
  render():void;
  toggleThemeFloat():void;
  flushUIUpdates():void;
  closeEditorWorkspace():void;
  captureActiveWorkbenchView(ignoreFileSource?:boolean):()=>boolean;
  packInteractionBlocked():boolean;
  createAuthorFileActions():AuthorFileActions;
  createEditorWorkbenchProjection(ctx:UIContext,explorer?:WorkspaceColumnSpec):EditorWorkbenchProjection;
  ensureDatapackWorkspaceState():void;
  requestWorkbenchProjection(kind:'pack-status'|'content-change'):void;
  activeWorldTarget(ctx:UIContext):{resourceKey:string;sourceKey?:string}|undefined;
  activeDatapackTarget(ctx:UIContext):{resourceKey:string;sourceKey?:string}|undefined;
  activePackManagementSelection():DatapackWorkspaceSelection|undefined;
  packManagementEntries():readonly PackCatalogEntry[];
  activateEditorBrowseInstance(id:string,focusType?:boolean):boolean;
  closeEditorBrowseInstance(id:string):boolean;
  locateWorkbenchInstance(id:BrowseInstanceId,destination:'type'|'path'):boolean;
  locateActiveEditorResource(destination:'type'|'path'):boolean;
  transitionWorkbench(prepare:WorkbenchPreparation,preserveMounts?:boolean,disposeClosed?:()=>void,placement?:WorkbenchLocation,deferDescriptions?:boolean):boolean;
  resolveWorkbenchSources(pending:readonly BrowseInstance<EditorBrowseInstanceState>[],retry?:boolean):void;
  workbenchDescriptionSeed(target:BrowseInstanceTarget):BrowseInstanceSeed<EditorBrowseInstanceState>|undefined;
  prepareWorkbenchTarget(target:BrowseInstance<EditorBrowseInstanceState>,rollback:(undo:()=>void)=>void,allowUnavailable?:boolean):void;
  dispatchEditorResource(request:EditorResourceOpenRequest):boolean;
  openAuthorContent(content:ContentId,options?:{ownerRecordId?:string;path?:string;locate?:boolean}):boolean;
  openAuthorMaintenance(id:string):boolean;
  openStoryDirectoryResource(resource:StoryDirectoryBrowseState['management']['resource'],target?:StoryDirectoryBrowseState['management']['archiveTarget']):boolean;
  openWorkbenchHome(target:Extract<BrowseInstanceTarget,{view:'blank'}>):boolean;
  openWorkbenchToolRecord(seed:BrowseInstanceSeed<EditorBrowseInstanceState>,duplicate?:true):boolean;
  returnWorkbenchLocation():boolean;
  setActiveEditorExplorer(type:EditorExplorerType,search?:{pane:string;channel:string},defer?:boolean):boolean;
}

/** Owns mounted workbench shell, local focus, scroll and region lifecycle. */
export class EditorWorkbenchView {
  constructor(private readonly port:EditorViewPort){}
  private pipelineScroll?: { instance: string | undefined; record: string | undefined; positions: Map<string, WorkspaceScrollPosition>; applied: Map<string, number> };
  publishChrome(chrome:EditorWorkspaceChrome|undefined):void{this.appliedWorkbenchChrome=chrome;}
  release():void{const binding=this.editorWorkbenchBinding;this.editorWorkbenchBinding=undefined;binding?.abort();}
  bindEditorWorkbench(): void {
    const shell=this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    this.editorWorkbenchBinding?.abort();this.editorWorkbenchBinding=undefined;
    if(!shell)return;
    const abort=new AbortController();this.editorWorkbenchBinding=abort;
    const packQuery=this.port.runtimeUi().packs;
    mountEditorWorkbench(shell,{
      root:this.port.root,
      reflect:shell=>this.port.workbench.reflectFileVersionView(shell),
      ownsCommand:command=>this.port.workbench.ownsCommand(command),
      dispatchCommand:command=>{
        const blocked=this.port.workbench.dispatchCommand(this.port.createPanelUIContext(),command,this.port.captureActiveWorkbenchView(true),()=>this.refreshWorkbenchFileView());
        if(blocked)this.port.toast.show(blocked,'error');
      },
      guardRibbon:control=>this.port.workbench.guardRibbonCommand(control),
      rememberFocus:frame=>{
        if(this.port.workbench.transitionInProgress)return;
        const id=this.port.browseInstances.activeId,focus=this.captureDocumentFocus(frame);
        if(id&&focus)this.workbenchFocus.set(id,focus);
      },
      observePack:changed=>packQuery.onPackOrganizationChange?.(changed),
      observeWorld:changed=>{
        const releases:(()=>void)[]=[];
        try{
          for(const event of ['initDefinitionChanged','areaDefinitionChanged','spotDefinitionChanged'] as const)releases.push(this.port.runtimeUi().events.observe(event,changed));
          return releases;
        }catch(error){releaseUiResources(releases.reverse());throw error;}
      },
      changed:kind=>this.port.requestWorkbenchProjection(kind),
      layoutBinding:()=>{
        const storyRoute=this.port.workbench.isOpen&&this.port.browseInstances.active?.providerKey==='story';
        const binding:Pick<EditorWorkspaceBinding,'onBeforeViewChange'|'onViewChange'>=storyRoute?this.port.storyEditor.workspaceViewBinding():{};
        return {
          onBeforeViewChange:(from,to)=>{
            if(binding.onBeforeViewChange)binding.onBeforeViewChange(from,to);
            else{this.captureActiveWorkbenchScroll();editorExplorerScroll(this.port.columns.node('editor-workbench/editor-explorer'),'capture');}
          },
          onPipelineChange:()=>{
            // Both package views use the same draft, selection and named scroll regions.
            const selection=this.port.activePackManagementSelection();
            const instance=this.port.browseInstances.activeId ?? undefined, record=selection?.selectedPackId ?? undefined;
            if (!selection) { this.pipelineScroll=undefined; this.port.render(); return; }
            const previous=this.pipelineScroll, positions=new Map<string,WorkspaceScrollPosition>();
            for (const [key,node] of this.workbenchScrollTargets()) {
              const prior=previous?.instance===instance && previous?.record===record ? previous?.positions.get(key) : undefined;
              const current=captureWorkspaceScroll(node), max=Math.max(0,node.scrollHeight-node.clientHeight);
              // A shorter view may clamp the requested offset. If the reader hasn't moved,
              // carry that request back even when scrollbars/fonts have since changed the extent.
              const unmoved=previous?.applied.get(key)===current.top;
              positions.set(key,prior && (unmoved || prior.top>max && Math.abs(current.top-max)<1) ? prior : current);
            }
            this.port.render(); this.restoreWorkbenchScroll(positions);
            this.pipelineScroll={instance,record,positions,applied:new Map(this.workbenchScrollTargets().map(([key,node])=>[key,node.scrollTop]))};
          },
          onModeChange:()=>{
            editorLayout.rememberSurface(true);
            if(storyRoute)this.port.storyEditor.onWorkbenchModeChange();else this.port.render();
          },
          onViewChange:view=>{
            if(binding.onViewChange)binding.onViewChange(view);
            else{this.restoreActiveWorkbenchScroll();editorExplorerScroll(this.port.columns.node('editor-workbench/editor-explorer'),'restore');}
          },
          onToggleTheme:()=>{this.port.toggleThemeFloat();},
          onExit:()=>this.port.closeEditorWorkspace(),
        };
      },
      closeInstance:id=>{this.port.closeEditorBrowseInstance(id);},
      activateInstance:(id,focusType)=>{this.port.activateEditorBrowseInstance(id,focusType);},
      reopenInstance:id=>{
        const seed=this.port.workbench.recentlyClosedSeed(id);
        if(!seed||this.port.packInteractionBlocked())return;
        const ok=this.port.transitionWorkbench((rollback,prepareLeave)=>{
          const prepare=(candidate:BrowseInstance<EditorBrowseInstanceState>)=>{
            const leaving=prepareLeave();
            if(leaving.ok)this.port.prepareWorkbenchTarget(candidate,rollback,false);
            return leaving;
          };
          const opened=seed.target?.view==='blank'?this.port.browseInstances.openBlank(seed,prepare)
            :this.port.workbench.openContentTarget(seed,prepare);
          if(!opened.ok)throw new Error(opened.message);
        });
        if(ok){
          this.port.workbench.forgetClosed(id);
          refreshEditorExplorerColumn(this.port.columns.node('editor-workbench/editor-explorer'),false);
        }
      },
      hasPending:()=>Boolean(this.port.workbench.pendingResource()),
      pendingAction:action=>{
        const pending=this.port.workbench.pendingResource();
        if(!pending)return;
        if(action==='close-resource')this.port.closeEditorBrowseInstance(pending.active.id);
        else if(this.port.workbench.pendingSources().includes(pending.active))this.port.resolveWorkbenchSources([pending.active],true);
        else this.port.transitionWorkbench(rollback=>{
          const seed=this.port.workbenchDescriptionSeed(pending.target);
          if(!seed||!this.port.browseInstances.resolvePending(pending.active,seed,candidate=>{
            this.port.prepareWorkbenchTarget(candidate,rollback);return {ok:true,value:undefined};
          }))throw new Error('原资源仍不可用，请检查来源或工具。');
        });
      },
      locateInstance:(id,destination)=>{
        if(this.port.workbench.isOpen&&!this.port.locateWorkbenchInstance(id as BrowseInstanceId,destination))this.port.toast.show('当前资源在该导航中没有可定位的位置。','error');
      },
      openDefinitions:(recordId,table,id)=>{
        const runtime=this.port.workbenchContentRuntime;
        if(!runtime){this.port.toast.show('工作文件存储不可用。','error');return;}
        const instanceId=this.port.browseInstances.activeId,manage=this.port.activePackManagementSelection(),revision=packQuery.getRunningPackRevision?.();
        const available=()=>this.port.browseInstances.activeId===instanceId&&(manage?this.port.activePackManagementSelection()===manage&&manage.selectedPackId===recordId&&!this.port.packInteractionBlocked():runtimePackAvailable(packQuery,recordId,revision));
        openPackWorkingDefinitions(this.port.createAuthorFileActions(),runtime,recordId,table,id,available);
      },
      directory:action=>{
        if(action==='browse')this.port.openStoryDirectoryResource(this.port.storyEditor.directoryTools.directoryRootResource());
        else{
          const request=this.port.storyEditor.directoryTools.directoryArchiveRequest();
          if(!request||!this.port.openStoryDirectoryResource(request.resource,request.target))this.port.toast.show('无法归档当前文档；目录内容与文档草稿均已保留。','error');
        }
      },
      home:kind=>{this.port.openWorkbenchHome({view:'blank',kind});},
      review:id=>{
        if(id&&this.port.activePackManagementSelection()?.selectedPackId===id)this.port.openAuthorMaintenance(id);
        else this.port.toast.show('数据包选择已变化，请重新选择。','error');
      },
      packRecord:id=>{
        const entry=findPackManagementRecord(this.port.packManagementEntries(),id);
        if(entry)this.port.openWorkbenchToolRecord(packManagementRecordSeed(id,entry));
        else this.port.toast.show('数据包记录已不可用。','error');
      },
      tool:id=>this.port.workbench.tool(id)?.id,
      explorer:id=>this.port.workbench.navigation(id)?.id,
      activateExplorer:id=>this.port.setActiveEditorExplorer(id,undefined,true),
      restoreExplorerScroll:()=>editorExplorerScroll(this.port.columns.node('editor-workbench/editor-explorer'),'restore'),
      exit:()=>this.port.closeEditorWorkspace(),
      semanticReference:encoded=>{
        const view=this.port.workbench.authorFileView();let target:unknown;
        try{target=JSON.parse(encoded);}catch{return;}
        if(Array.isArray(target)&&target[1]==='relation'){
          const relation=view.relationTarget?.(encoded);
          if(!relation||!this.port.openAuthorContent(relation.content,{ownerRecordId:relation.owner,path:relation.path}))
            this.port.toast.show('无法打开同版引用声明；原标签未改变。','error');
          return;
        }
        if(!(view.declaration?view.declaration.mode==='current'||view.declaration.choice:view.historical)
          ||!Array.isArray(target)||target.length!==3||target[0]!==view.generation||!Array.isArray(target[1])
          ||target[1].some(table=>typeof table!=='string')||typeof target[2]!=='string')return;
        const [tables,id]=[target[1] as string[],target[2]],result=view.semanticReference?.resolve(tables,id);
        if(result?.kind!=='one'||!this.port.openAuthorContent(result.content,{ownerRecordId:result.owner}))this.port.toast.show('无法打开引用目标；原标签未改变。','error');
      },
      returnLocation:()=>{if(!this.port.returnWorkbenchLocation())this.port.toast.show('上一工作台位置已不可返回；当前窗口未改变。','error');},
      duplicateOrLocate:action=>{
        const handled=action==='duplicate'?this.port.workbench.duplicateActive():this.port.browseInstances.active?.providerKey===worldBrowseProviderKey&&this.port.locateActiveEditorResource('type');
        if(!handled)this.port.toast.show('当前资源无法执行此操作。','error');else if(action==='duplicate')this.port.flushUIUpdates();
      },
      resource:request=>{this.port.dispatchEditorResource(request);},
    },abort);
  }

  readonly workbenchScroll = new Map<BrowseInstanceId, Map<string, WorkspaceScrollPosition>>();

  readonly workbenchFocus = new Map<BrowseInstanceId, FocusSnapshot>();

  captureDocumentFocus(frame: Element) {
    if (document.activeElement?.closest('[data-column-instance="editor-workbench/editor-explorer"]')) return null;
    return captureFocusWithin(frame);
  }

  private workbenchScrollTargets() {
    const shell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!shell) return [];
    return [...shell.querySelectorAll<HTMLElement>('[data-workspace-instance="editor-workbench"] > [data-column-instance]')]
      .filter(column => column.dataset.columnInstance !== 'editor-workbench/editor-explorer' &&
        (!column.classList.contains('workspace-column--right') || isEditorWorkspaceSlotVisible(shell, 'right')) &&
        (!column.classList.contains('workspace-column--left') || isEditorWorkspaceSlotVisible(shell, 'left')))
      .flatMap(column => [...workspaceColumnScrollTargets(column)]);
  }

  private rememberWorkbenchScroll(cache: Map<string, WorkspaceScrollPosition>): void {
    for (const [key, node] of this.workbenchScrollTargets()) cache.set(key, captureWorkspaceScroll(node));
  }

  restoreWorkbenchScroll(cache: ReadonlyMap<string, WorkspaceScrollPosition>): void {
    for (const [key, node] of this.workbenchScrollTargets()) {
      const position = cache.get(key);
      if (position) restoreWorkspaceScroll(node, position);
    }
  }

  captureActiveWorkbenchScroll(): void {
    if (!this.port.workbench.isOpen || this.port.root.querySelector('[data-author-file-history]')) return;
    const id = this.port.browseInstances.activeId;
    if (!id) return;
    const scroll = this.workbenchScroll.get(id) ?? new Map<string, WorkspaceScrollPosition>();
    this.rememberWorkbenchScroll(scroll);
    this.workbenchScroll.set(id, scroll);
  }

  restoreActiveWorkbenchScroll(): void {
    if (this.port.root.querySelector('[data-author-file-history]')) return;
    const id = this.port.browseInstances.activeId;
    const scroll = id && this.workbenchScroll.get(id);
    if (scroll) this.restoreWorkbenchScroll(scroll);
    else if (id) for (const [, node] of this.workbenchScrollTargets()) node.scrollTop = 0;
  }

  reportWorkbenchCleanup(error: unknown): void {
    console.error('工作台挂载清理失败', error);
  }

  private appliedWorkbenchChrome?: EditorWorkspaceChrome;

  reflectWorkbenchChrome(ctx: UIContext, shell: HTMLElement, chrome: EditorWorkspaceChrome): boolean {
    if (!reflectEditorWorkspaceChrome(ctx, shell, chrome, node => this.port.popovers.dismissBeforeRootMutation(node))) return false;
    this.appliedWorkbenchChrome = chrome;
    this.port.workbench.reflectFileVersionView(shell);
    return true;
  }

  installWorkbenchRegions(commit: () => void, verifySource: () => void, preserveMounts: boolean, retainExplorer: boolean,
    locatedExplorer?: WorkspaceColumnSpec, revealKey?: string): boolean {
    const shell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    const host = shell?.querySelector<HTMLElement>('[data-editor-workspace-frame-host]');
    const current = host?.querySelector<HTMLElement>(':scope > [data-workspace-instance="editor-workbench"]');
    if (!shell || !host || !current || (['documents', 'header', 'rail', 'status'] as const)
      .some(name => !shell.querySelector(`[data-editor-workspace-${name}]`))) return false;

    const beforeRemove = (node: HTMLElement) => this.port.popovers.dismissBeforeRootMutation(node);
    const ctx = this.port.createPanelUIContext();
    const previousFrame = this.port.columnFrames.get('editor-workbench');
    if (preserveMounts && !locatedExplorer) {
      verifySource();
      const chrome = createEditorWorkbenchChrome(this.port.workbench.composition(), this.appliedWorkbenchChrome);
      reflectEditorWorkspaceChrome(ctx, shell, chrome, beforeRemove, ['documents']);
      commit();
      this.port.workbench.reflectFileVersionView(shell);
      return true;
    }

    const explorerId = 'editor-workbench/editor-explorer';
    const previousExplorer = this.port.columns.node(explorerId);
    const explorerSpec = retainExplorer ? this.port.columns.spec(explorerId) : undefined;
    let frame: WorkspaceFrameSpec;
    let chrome: EditorWorkspaceChrome | undefined;
    if (preserveMounts && locatedExplorer && previousFrame) {
      frame = { ...previousFrame, columns: workspaceColumns(previousFrame).map(column => column.slot === 'left' ? locatedExplorer : column) };
    } else {
      this.port.ensureDatapackWorkspaceState();
      const projection = this.port.createEditorWorkbenchProjection(ctx, locatedExplorer ?? explorerSpec);
      ({ frame, chrome } = projection);
    }
    const projectionLeft = workspaceColumns(frame).find(column => column.slot === 'left');
    const keepExplorer = Boolean(!locatedExplorer && explorerSpec === projectionLeft && previousExplorer && current.contains(previousExplorer));

    const retained = new Set<string>();
    if (keepExplorer) retained.add(explorerId);
    if (preserveMounts) for (const column of workspaceColumns(frame)) {
      const id = columnInstanceId('editor-workbench', column);
      if (column.slot !== 'left' && this.port.columns.node(id)?.parentElement === current) retained.add(id);
    }
    const template = document.createElement('template');
    const candidates = workspaceColumns(frame).map(column => retained.has(columnInstanceId('editor-workbench', column))
      ? { ...column, content: '', header: '', footer: undefined } : column);
    template.innerHTML = renderWorkspaceFrame(ctx, { ...frame, columns: candidates });
    const candidate = template.content.firstElementChild as HTMLElement;
    candidate.hidden = true;
    host.append(candidate);
    let staged: ReturnType<WorkspaceColumns['prepareFrame']>;
    try {
      staged = this.port.columns.prepareFrame(candidate, ctx, frame, error => this.reportWorkbenchCleanup(error), retained);
    } catch (error) {
      candidate.remove();
      throw error;
    }
    try {
      verifySource();
      if (revealKey && ![...candidate.querySelectorAll<HTMLElement>('[data-editor-reveal-target]')]
        .some(row => row.dataset.editorPlacementKey === revealKey && !row.closest('[data-editor-explorer-pane][hidden]'))) {
        throw new Error('已解析的目录位置未挂载；保留当前位置。');
      }
      for (const column of [...current.children] as HTMLElement[]) {
        if (!retained.has(column.dataset.columnInstance ?? '')) beforeRemove(column);
      }
      for (const name of ['header', 'documents', 'rail', 'status']) {
        if (!preserveMounts) beforeRemove(shell.querySelector<HTMLElement>(`[data-editor-workspace-${name}]`)!);
      }
    } catch (error) {
      staged.discard();
      candidate.remove();
      throw error;
    }

    for (const column of [...current.children] as HTMLElement[]) {
      const id = column.dataset.columnInstance;
      if (id && retained.has(id)) continue;
      if (id) {
        try { this.port.columns.release(id); } catch (error) { this.reportWorkbenchCleanup(error); }
      }
      column.remove();
    }
    for (const [index, node] of [...candidate.children].entries()) {
      const id = (node as HTMLElement).dataset.columnInstance;
      const next = id && retained.has(id) ? this.port.columns.node(id)! : node;
      if (current.children[index] !== next) current.insertBefore(next, current.children[index] ?? null);
    }
    for (const attribute of [...candidate.attributes]) {
      if (attribute.name !== 'hidden' && current.getAttribute(attribute.name) !== attribute.value) {
        current.setAttribute(attribute.name, attribute.value);
      }
    }
    candidate.remove();
    staged.commit();
    this.port.columns.adopt(host, ctx, frame);
    this.port.columnFrames.set('editor-workbench', frame);
    this.port.confirmMount(preserveMounts);
    commit();
    if (!preserveMounts && chrome) {
      this.reflectWorkbenchChrome(ctx, shell, chrome);
      this.bindEditorWorkbench();
    } else {
      reflectEditorWorkspaceRail(shell, this.port.workbench.rail());
      reflectEditorWorkspaceChrome(ctx, shell, createEditorWorkbenchChrome(this.port.workbench.composition(), this.appliedWorkbenchChrome), beforeRemove, ['documents']);
      this.port.workbench.reflectFileVersionView(shell);
    }
    if (keepExplorer && !preserveMounts) {
      const type = this.port.workbench.activeExplorerType;
      if (type === 'world') markMountedExplorerResource(previousExplorer, this.port.activeWorldTarget(ctx));
      else if (type === 'datapacks') markMountedExplorerResource(previousExplorer, this.port.activeDatapackTarget(ctx));
      else refreshEditorExplorerColumn(previousExplorer, false);
    }
    this.port.applyTheme(false);
    return true;
  }

  refreshWorkbenchToolColumns(panels: Array<'left' | 'center' | 'right'>): void {
    const ctx = this.port.createPanelUIContext();
    const frame = this.port.columnFrames.get('editor-workbench');
    if (!frame) { this.port.render(); return; }
    const project = this.port.workbench.projectTool(ctx, this.port.browseInstances.active, panels);
    if (!project) return;
    const updated = new Map(project.columns.map(column => [column.slot, column]));
    const hasChangedSlots = panels.some(slot => slot !== 'left' && updated.has(slot) !== workspaceColumns(frame)
      .some(column => column.slot === slot && column.bindingKey !== 'empty-workbench'));
    if (hasChangedSlots) { this.port.render(); return; }
    this.port.columnFrames.set('editor-workbench', { ...frame, columns: workspaceColumns(frame).map(column => updated.get(column.slot) ?? column) });
    for (const column of updated.values()) {
      const id = columnInstanceId('editor-workbench', column);
      if (!this.port.columns.update(id, column, this.port.columns.token(id), ctx)) { this.port.render(); return; }
    }
    const shell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (shell) this.port.workbench.reflectFileVersionView(shell);
  }

  refreshWorkbenchFileView(): void {
    const ctx = this.port.createPanelUIContext();
    const shell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    const host = shell?.querySelector<HTMLElement>('[data-editor-workspace-frame-host]');
    const activeId = this.port.browseInstances.activeId;
    if (!shell || !host) return;
    if (!activeId) { this.port.render(); return; }
    const wasHistorical = shell.hasAttribute('data-author-file-history');
    const { generation, historical, declaration } = this.port.workbench.authorFileView();
    const inHistory = Boolean(historical || declaration && declaration.mode !== 'current');
    const entering = !wasHistorical && inHistory;
    const returning = wasHistorical && !inHistory;
    if (entering) this.captureActiveWorkbenchScroll();
    const ribbonFocus = shell.querySelector('.editor-workspace__ribbon')?.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.authorVersion : undefined;
    if (!this.port.storyEditor.isOpen() || !this.port.storyEditor.refresh(ctx)) {
      const explorerId = 'editor-workbench/editor-explorer';
      const { frame, chrome } = this.port.createEditorWorkbenchProjection(ctx, this.port.columns.spec(explorerId));
      this.port.columns.mount(host, ctx, frame, {
        patch: (mounted, next, beforeRemove) => {
          if (mounted.dataset.columnInstance !== explorerId) patchEditorDOM(mounted, next, beforeRemove);
        },
      });
      this.port.columnFrames.set('editor-workbench', frame);
      this.reflectWorkbenchChrome(ctx, shell, chrome);
    }
    shell.dataset.authorFileViewGeneration = String(generation);
    if (returning) {
      this.restoreActiveWorkbenchScroll();
      const frame = host.querySelector('[data-workspace-instance="editor-workbench"]');
      if (frame && restoreFocusWithin(frame, this.workbenchFocus.get(activeId) ?? null)) return;
    }
    if (ribbonFocus && document.activeElement === document.body) {
      const active = [...shell.querySelectorAll<HTMLButtonElement>('.editor-workspace__ribbon [data-author-version]')]
        .find(button => button.dataset.authorVersion === ribbonFocus && !button.disabled && !button.hidden);
      active?.focus({ preventScroll: true });
    }
  }

  private editorWorkbenchBinding?: AbortController;
}
