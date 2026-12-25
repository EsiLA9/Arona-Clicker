import type { UIContext } from '../runtime/context-contracts';
import type { GamePageResolution } from './game-page-contracts';
import type { WorkspaceColumns } from './workspace-columns';
import type { WorkspaceFrameSpec } from './workspace-frame-contracts';
import { workspaceScope } from '../components/shared/workspace-frame';
import { gamePageKey } from './game-page-policy';
import { applyNextPagePaint, buildNextPagePaint } from './game-page-theme';

interface WorkbenchMountHooks {
  open:boolean;
  commit?:()=>void;
  verify?:()=>void;
  retainExplorer:boolean;
  reportCleanup(error:unknown):void;
  beforeCommit():void;
  refreshExplorer(root:HTMLElement|undefined):void;
}
/** Preparation/adoption of a detached frame, using the original WorkspaceColumns
 * and NextPageHost callbacks. No application/renderer state is duplicated. */
export interface PageMountPorts {
  root:HTMLElement;
  context:UIContext;
  page:GamePageResolution;
  frames:Map<string,WorkspaceFrameSpec>;
  previousFrames:ReadonlyMap<string,WorkspaceFrameSpec>;
  columns:Pick<WorkspaceColumns,'node'|'prepareFrame'|'releaseWithin'|'mount'|'adopt'>;
  workbench:WorkbenchMountHooks;
  renderMarkup():string;
  failPreparation(error:unknown):never;
  prepareMount():void;
  commitMount(root:HTMLElement|undefined):void;
  recoverMount(error:unknown):never;
  publishWorkbenchChrome():void;
}
export function mountWorkspacePage(ports:PageMountPorts):void{
    const {page,context}=ports;
    const template = ports.root.ownerDocument.createElement('template');
    let nextRoot:HTMLElement|undefined;
    try{
      template.innerHTML=ports.renderMarkup();
      if(page.renderer==='next'){
        const root=template.content.firstElementChild;
        if(!(root instanceof HTMLElement)||template.content.childElementCount!==1)throw Error('Next 页面必须提供一个独立根元素');
        root.dataset.gamePageRenderer='next';
        root.dataset.nextPageRoot='';
        if(root.dataset.gamePageKey!==gamePageKey(page.route))root.dataset.gamePageKey=gamePageKey(page.route);
        applyNextPagePaint(root,buildNextPagePaint(context));
        nextRoot=root;
      }
    }catch(error){
      if(page.renderer==='next'){
        ports.frames.clear();for(const [id,frame] of ports.previousFrames)ports.frames.set(id,frame);
        ports.failPreparation(error);
      }
      throw error;
    }
    const nextWorkbenchFrame = template.content.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
    const mountedExplorer = ports.columns.node('editor-workbench/editor-explorer');
    const candidateWorkbenchFrame = ports.root.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
    const retainedWorkbenchFrame = !ports.workbench.commit && ports.workbench.open && mountedExplorer && candidateWorkbenchFrame?.contains(mountedExplorer)
      ? candidateWorkbenchFrame : null;
    const workbenchFrame = ports.frames.get('editor-workbench');
    let stagedWorkbench: ReturnType<WorkspaceColumns['prepareFrame']> | undefined;
    let stagedExplorer: HTMLElement | undefined;
    if (ports.workbench.commit) {
      if (!nextWorkbenchFrame || !workbenchFrame) throw new Error('无法准备工作台栏位。');
      if (ports.workbench.retainExplorer && mountedExplorer) {
        const nextExplorer = nextWorkbenchFrame.querySelector<HTMLElement>('[data-column-instance="editor-workbench/editor-explorer"]');
        if (nextExplorer && nextExplorer.dataset.columnBinding === mountedExplorer.dataset.columnBinding) stagedExplorer = nextExplorer;
      }
      const location = ports.root.ownerDocument.createComment('workbench frame');
      nextWorkbenchFrame.replaceWith(location);
      nextWorkbenchFrame.hidden = true;
      (candidateWorkbenchFrame?.parentElement ?? ports.root).append(nextWorkbenchFrame);
      try {
        stagedWorkbench = ports.columns.prepareFrame(nextWorkbenchFrame, context, workbenchFrame, error => ports.workbench.reportCleanup(error),
          stagedExplorer?.dataset.columnInstance ? new Set([stagedExplorer.dataset.columnInstance]) : undefined);
      } finally {
        nextWorkbenchFrame.hidden = false;
        location.replaceWith(nextWorkbenchFrame);
      }
      try {
        ports.workbench.verify?.();
        ports.workbench.beforeCommit();
      } catch (error) {
        stagedWorkbench.discard();
        throw error;
      }
    }
    let replaced=false;
    try {
      // Complete the handoff admission before taking any node from the active
      // workbench. Every prepared candidate column has an explicit discard path.
      ports.prepareMount();
      if (stagedExplorer && mountedExplorer) stagedExplorer.replaceWith(mountedExplorer);
      if (nextWorkbenchFrame && retainedWorkbenchFrame) nextWorkbenchFrame.replaceWith(retainedWorkbenchFrame);
      ports.columns.releaseWithin(ports.root, ports.workbench.commit ? error => ports.workbench.reportCleanup(error) : undefined);
      ports.root.replaceChildren(template.content);replaced=true;
      try{ports.commitMount(nextRoot);}
      catch(error){ports.recoverMount(error);}
      ports.publishWorkbenchChrome();
      stagedWorkbench?.commit();
    } catch(error) {
      stagedWorkbench?.discard();
      if(!replaced){ports.frames.clear();for(const [id,frame] of ports.previousFrames)ports.frames.set(id,frame);}
      throw error;
    }
    ports.workbench.commit?.();
    if (workbenchFrame) {
      const host = ports.root.querySelector<HTMLElement>('[data-editor-workspace-frame-host]');
      if (host) {
        if (retainedWorkbenchFrame) ports.columns.mount(host, context, workbenchFrame);
        else if (!stagedWorkbench || stagedExplorer) ports.columns.adopt(host, context, workbenchFrame);
        if (stagedExplorer) ports.workbench.refreshExplorer(mountedExplorer);
        const frames = [...host.querySelectorAll<HTMLElement>(':scope > [data-workspace-instance="editor-workbench"]')];
        for (const duplicate of frames.slice(1)) {
          ports.columns.releaseWithin(duplicate);
          duplicate.remove();
        }
      }
    }
    for (const frame of ports.frames.values()) {
      if (workspaceScope(frame) !== 'editor-workbench') ports.columns.adopt(ports.root, context, frame);
    }
}
