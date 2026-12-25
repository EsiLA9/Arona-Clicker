import { renderWorkspaceFrame, workspaceColumns, workspaceScope, columnInstanceId } from "../components/shared/workspace-frame";
import { captureFocusWithin, restoreFocusWithin } from "../interaction/focus";
import { SemanticColumnSpec } from "../columns";
import { renderLogContent } from "../columns/chat-content";

import { WorkspaceColumns,type ColumnToken } from './workspace-columns';
import type { WorkspaceFrameSpec,WorkspaceColumnSpec } from './workspace-frame-contracts';
import { collectWorkspaceFrames } from './workspace-renderer';
import type { WorkspaceRoute } from './workspace-router';
import type { UIContext } from '../runtime/context';
import {type RegionRefreshPort} from './player-region-refresh';
import type { UIUpdateRequest,UIElementTarget,UIUpdateApplyResult } from '../update/ui-update-types';
import type { UIRefreshStats } from '../update/ui-update-runtime';
import type { UIUpdateExecutor } from '../update/ui-update-executor';
import type { PanelState } from './panel-state';
import type { ScrollManager } from '../interaction/scroll';
import type { PopoverManager } from '../interaction/popovers';
import type { UISurfaceRuntime } from '../update/ui-surface';
interface ColumnHostPort{
  root:HTMLElement;panelState:PanelState;surfaceRuntime:UISurfaceRuntime;scroll:ScrollManager;popovers:PopoverManager;
  alive():boolean;started():boolean;renderer():'legacy'|'next';route():WorkspaceRoute;
  context():UIContext;themedContext():UIContext;syncRuntimeTheme():void;applyTheme(sync:boolean):void;
  storyEditorOpen():boolean;refreshStoryEditor(ctx:UIContext):boolean;reflectFileVersion(shell:HTMLElement):void;
  decorate(frame:WorkspaceFrameSpec,column:WorkspaceColumnSpec):WorkspaceColumnSpec;
  back(frame:WorkspaceFrameSpec):WorkspaceFrameSpec['onBack'];bindColumn(node:HTMLElement):void;
  latestLogId():number;streamLength():number;
  clearLogs():void;exportLog():void;dumpEnhancementDebug():void;editorRegion(id:string):string;
  requestUIUpdate(request:UIUpdateRequest):void;applyUIElement(target:UIElementTarget,key:string,reason:string,hostId?:string,instanceId?:string):UIUpdateApplyResult;
  addMetric(metric:keyof UIRefreshStats,count:number):void;publish():void;
}

/** Owns mounted semantic columns, frame specs, local repaint and log reading position. */
export class WorkspaceColumnHost{
  readonly columns=new WorkspaceColumns({beforeReplace:root=>this.port.popovers.dismissBeforeRootMutation(root),afterReplace:root=>this.port.bindColumn(root)});
  readonly columnFrames=new Map<string,WorkspaceFrameSpec>();
  private lastLogEntryId=-1;
  constructor(private readonly port:ColumnHostPort){}
  rememberLogHead():void{this.lastLogEntryId=this.port.latestLogId();}
  collectColumns(ctx:UIContext):void{
    this.columnFrames.clear();
    ctx.workspaceColumns=frame=>{
      const columns=workspaceColumns(frame).map(column=>this.decorateLog(this.port.decorate(frame,column)));
      this.columnFrames.set(workspaceScope(frame),{...frame,columns,onBack:this.port.back(frame)});
    };
  }
  private decorateLog(column:WorkspaceColumnSpec):WorkspaceColumnSpec{
    if(column.definitionId!=='log')return column;
    const actions={...column.actions};
    const bindDefault=(selector:string,action:()=>void)=>{if(!Object.prototype.hasOwnProperty.call(column.actions??{},selector))actions[selector]=action;};
    bindDefault('[data-action="clear-log"]',()=>{this.port.clearLogs();this.refreshLogPanel(true);});
    bindDefault('[data-action="export-log"]',()=>this.port.exportLog());
    bindDefault('[data-action="dump-enh-debug"]',()=>{this.port.dumpEnhancementDebug();this.refreshLogPanel(true);});
    return {...column,actions};
  }
  registerRegions(executor:UIUpdateExecutor):void{
    executor.region(update=>update.destination.kind==='column',update=>{
      if(update.destination.kind!=='column')return {outcome:'unsupported'};
      const {instanceId,columnToken}=update.destination;
      const applied=this.refreshColumnInstances([instanceId],columnToken);
      return {outcome:applied?'applied':'not-found',reason:applied?undefined:'column-target-missing'};
    });
  }
visibleColumnEntries(definitionId: string): Array<{ id: string; root: HTMLElement }> {
    return this.columns.ids().flatMap(id => {
      const root = this.columns.node(id);
      return root?.isConnected && root.dataset.columnDefinition === definitionId ? [{ id, root }] : [];
    });
  }

refreshSemanticColumn(id: string, ctx: UIContext): boolean {
    const previous = this.columns.spec(id);
    const refresh = (previous as SemanticColumnSpec | undefined)?.semanticRefresh;
    if (!previous || !refresh) return false;
    const next = refresh(ctx);
    // Controller-bound callbacks, local back behavior and arbitrary host metadata are owned by the mount.
    const updated: SemanticColumnSpec = { ...next, ...previous, content: next.content, bindingKey: next.bindingKey, semanticRefresh: refresh };
    return this.columns.update(id, updated, this.columns.token(id), ctx);
  }

refreshSemanticColumns(entries: Array<{ id: string; root: HTMLElement }>, ctx: UIContext): boolean {
    let refreshed = true;
    for (const { id } of entries) refreshed = this.refreshSemanticColumn(id, ctx) && refreshed;
    return refreshed;
  }

refreshColumnContaining(target: Element): boolean {
    const root = target.closest<HTMLElement>('[data-column-instance]');
    const id = root?.dataset.columnInstance;
    return Boolean(id && this.refreshColumnInstances([id]));
  }

regionRefreshPort(definition:string,target:'spot.card'|'area.nav'|'enhancement.card',hostId:string,reason:string):RegionRefreshPort {
    return {columns:()=>this.visibleColumnEntries(definition),context:()=>this.port.themedContext(),
      rebuild:(rows,context)=>this.refreshSemanticColumns(rows,context),rebuildOne:(id,context)=>this.refreshSemanticColumn(id,context),
      repaint:(key,id)=>this.port.applyUIElement(target,key,reason,hostId,id)==='applied'};
  }

refreshLogPanel(force = true): void {
    if (!this.port.started()) return;
    const logs = this.visibleColumnEntries('log').flatMap(({ root }) => {
      const log = root.querySelector<HTMLElement>('.log-panel');
      return log ? [{ root, log }] : [];
    });
    if (!logs.length) return;
    const newestLogEntryId = this.port.latestLogId();
    if (!force && newestLogEntryId === this.lastLogEntryId) return;
    const context = this.port.themedContext();
    for (const { root, log } of logs) {
      const focusSnapshot = captureFocusWithin(log);
      const scrollTop = log.querySelector<HTMLElement>('.log-list')?.scrollTop ?? 0;
      this.port.popovers.dismissBeforeRootMutation(log);
      log.outerHTML = renderLogContent(context);
      const replacement = root.querySelector<HTMLElement>('.log-panel');
      if (replacement) {
        const list = replacement.querySelector<HTMLElement>('.log-list');
        if (list) list.scrollTop = scrollTop;
        restoreFocusWithin(replacement, focusSnapshot);
      }
    }
    this.lastLogEntryId = newestLogEntryId;
  }

requestColumnRefresh(instanceId: string): void {
    const hostId=this.port.editorRegion(instanceId);
    this.port.requestUIUpdate({ type: 'region', hostId, destination: { kind: 'column', instanceId, columnToken: this.columns.token(instanceId) },
      reason: 'column-change' });
  }

refreshColumnsForPanels(panels: readonly ('left' | 'center' | 'right')[]): boolean {
    const ids = [...this.columnFrames.values()].filter(frame => frame.updates !== 'external')
      .flatMap(frame => workspaceColumns(frame).filter(column => panels.some(panel => column.slot === panel || frame.panelAliases?.[panel]?.includes(column.key ?? ''))).map(column => columnInstanceId(workspaceScope(frame), column)));
    return ids.length > 0 && this.refreshColumnInstances(ids);
  }

refreshColumnInstances(ids: readonly string[], expected?: ColumnToken): boolean {
    if (!this.port.alive() || this.port.renderer()==='next' || expected && !this.columns.isCurrent(expected)) return false;
    if (this.port.storyEditorOpen() && ids.length > 0 && ids.every(id => id.startsWith('editor-workbench/'))) {
      const ctx = this.port.themedContext();
      return this.port.refreshStoryEditor(ctx);
    }
    if (!this.port.started()) return false;
    this.port.surfaceRuntime.sync(this.port.panelState);
    this.port.syncRuntimeTheme();
    const ctx = this.port.context();
    this.collectColumns(ctx);
    collectWorkspaceFrames(ctx,this.port.route(),this.port.panelState);
    const entries = [...this.columnFrames.values()].flatMap(frame => workspaceColumns(frame).map(column => ({ frame, column, id: columnInstanceId(workspaceScope(frame), column) })));
    const targets = ids.map(id => {
      const entry = entries.find(candidate => candidate.id === id);
      if (entry) return { kind: 'workspace' as const, ...entry };
      const root = this.columns.node(id);
      const spec = this.columns.spec(id) as SemanticColumnSpec | undefined;
      return root?.isConnected && spec?.semanticRefresh ? { kind: 'semantic' as const, id } : undefined;
    });
    if (targets.some(target => !target)) return false;
    this.port.scroll.captureChat(this.port.root);
    for (const target of targets) {
      if (!target) return false;
      if (target.kind === 'semantic') {
        if (!this.refreshSemanticColumn(target.id, ctx)) return false;
        continue;
      }
      const { frame, column, id } = target;
      if (!this.columns.node(id)?.isConnected) {
        const frameRoot = [...this.port.root.querySelectorAll<HTMLElement>('[data-workspace-instance]')].find(node => node.dataset.workspaceInstance === workspaceScope(frame));
        if (frameRoot?.parentElement) this.columns.mount(frameRoot.parentElement, ctx, frame);
        else {
          const pageContent = this.port.root.querySelector('.workspace-page-content');
          if (!pageContent) return false;
          const template = document.createElement('template');
          template.innerHTML = renderWorkspaceFrame(ctx, frame);
          const replacement = template.content.firstElementChild as HTMLElement;
          pageContent.append(replacement);
          this.columns.adopt(this.port.root, ctx, frame);
          for (const spec of workspaceColumns(frame)) {
            const node = this.columns.node(columnInstanceId(workspaceScope(frame), spec));
            if (node) this.port.bindColumn(node);
          }
        }
        continue;
      }
      if (!this.columns.update(id, column, this.columns.token(id), ctx, frame.onBack ?? null)) return false;
    }
    if (ids.some(id => id.startsWith('editor-workbench/'))) {
      const shell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
      if (shell) this.port.reflectFileVersion(shell);
    }
    this.port.scroll.restoreChat(this.port.root, { centerTab: this.port.panelState.centerTab, conversationVariantId: this.port.panelState.conversationVariantId, activeStreamLength: this.port.streamLength() });
    this.port.scroll.observeChatStream(this.port.root);
    if (!this.port.surfaceRuntime.isCurrent(this.port.surfaceRuntime.current())) this.port.surfaceRuntime.markMounted();
    this.port.addMetric('regionRefreshes', targets.length);
    this.port.addMetric('panelRefreshes', 1);
    this.port.publish();
    this.port.applyTheme(false);
    return true;
  }
}
