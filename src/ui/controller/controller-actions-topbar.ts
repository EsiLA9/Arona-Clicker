// Topbar template binds intent, not the application controller or a renderer.
import type { ModalOptions } from '../interaction/modal';
import { bindOverlayDrag } from '../interaction/overlay-drag';

import type {WorkspaceServicePage} from '../workspace/workspace-router';
export type TopbarService='game'|WorkspaceServicePage;

export interface TopbarNavigationPort {
  captureCurrent():()=>boolean;
  openNextSystemService(service:Exclude<TopbarService,'game'>):boolean;
  returnFromNextSystemService():boolean;
  hasWorkspace():boolean;
  disposeWorkspace():void;
  navigateToService(service:TopbarService):boolean;
  setRightTab(tab:string):void;
  render():void;
  nextSystemReturnService():string|undefined;
  currentService():string|undefined;
  hasUnappliedDatapackDraft():boolean;
  resetDatapackDraft():void;
  modal:{open(options:ModalOptions):HTMLElement;close():void};
}

/** Shared service decision; render and workspace ownership are callbacks from the mounted application. */
export function navigateFromTopbar(ctrl:TopbarNavigationPort,service:TopbarService,rightTab?:string):void{
  const switchService=()=>{
    if(service!=='game'&&ctrl.openNextSystemService(service))return;
    if(service==='game'&&ctrl.returnFromNextSystemService())return;
    if(ctrl.hasWorkspace())ctrl.disposeWorkspace();
    if(!ctrl.navigateToService(service))return;
    if(rightTab)ctrl.setRightTab(rightTab);
    ctrl.render();
  };
  const target=service==='game'?ctrl.nextSystemReturnService()??service:service;
  if(ctrl.currentService()==='datapack'&&target!=='datapack'&&target!=='settings'&&ctrl.hasUnappliedDatapackDraft()){
    const current=ctrl.captureCurrent();
    ctrl.modal.open({
      title:'还有未应用的数据包修改',
      body:'<p>当前数据包草案尚未应用。离开后可以继续保留草案，也可以放弃这些修改。</p>',
      footer:'<button class="modal-close">继续编辑</button><button class="toolbar-button" data-modal-action="keep-pack-draft">保留草案并离开</button><button class="toolbar-button" data-modal-action="discard-pack-draft">放弃修改并离开</button>',
      onAction:action=>{
        if(!current()||action!=='discard-pack-draft'&&action!=='keep-pack-draft')return;
        if(action==='discard-pack-draft')ctrl.resetDatapackDraft();
        ctrl.modal.close();switchService();
      }
    });
    return;
  }
  switchService();
}

export interface TopbarActionPort {
  readonly root:HTMLElement;
  ownsAction(element:Element):boolean;
  requestEditor(surface:'story'|'world-editor',trigger:Element):void;
  bindDatapack(scope:ParentNode):void;
  bindRuntimeEditor(scope:ParentNode):void;
  syncRuntimeEditor():void;
  navigate(service:TopbarService):void;
  openWorldLines():void;
  requestCollection(trigger:Element):void;
  toggleThemeFloat(open?:false):void;
  moveThemeFloat(position:{x:number;y:number}):void;
  modal:{open(options:ModalOptions):HTMLElement};
  resetSavedGame():void;
}

/** Local idempotent listener lease: a retained tool can be rebound without executing a command twice. */
const clickLease=new WeakMap<Element,AbortController>();
function click(element:Element|null,action:(event:Event)=>void):void{
  if(!element)return;
  clickLease.get(element)?.abort();
  const lease=new AbortController();clickLease.set(element,lease);
  element.addEventListener('click',action,{signal:lease.signal});
}

export function bindTopBarActions(ctrl:TopbarActionPort,scope:ParentNode=ctrl.root):void{
  const bind=(element:Element|null,action:(event:Event)=>void)=>click(element,event=>{if(element&&ctrl.ownsAction(element))action(event);});
  for(const [id,surface] of [['#story-editor-launch','story'],['#world-editor-launch','world-editor']] as const){
    bind(scope.querySelector(id),event=>ctrl.requestEditor(surface,event.currentTarget as Element));
  }
  ctrl.bindDatapack(scope);ctrl.bindRuntimeEditor(scope);
  scope.querySelectorAll<HTMLButtonElement>('[data-service]').forEach(button=>bind(button,()=>{
    const service=button.dataset.service as TopbarService|undefined;
    if(service&&button.isConnected&&ctrl.root.contains(button))ctrl.navigate(service);
  }));
  scope.querySelectorAll<HTMLButtonElement>('[data-topbar-action="inventory"]').forEach(button=>bind(button,()=>ctrl.navigate('inventory')));
  bind(scope.querySelector('[data-topbar-action="world-lines"]'),()=>ctrl.openWorldLines());
  bind(scope.querySelector('#collection-modal'),event=>ctrl.requestCollection(event.currentTarget as Element));
  bind(scope.querySelector('#theme-palette-btn'),()=>ctrl.toggleThemeFloat());
  bind(scope.querySelector('[data-theme-float-close]'),event=>{event.stopPropagation();ctrl.toggleThemeFloat(false);});
  const panel=scope.querySelector<HTMLElement>('[data-theme-float]'),head=scope.querySelector<HTMLElement>('[data-theme-float-head]');
  if(panel&&head)bindOverlayDrag(panel,head,(nx,ny)=>{
    if(!ctrl.ownsAction(panel))return;
    const win=panel.ownerDocument.defaultView;
    const x=Math.max(0,Math.min((win?.innerWidth??window.innerWidth)-80,nx));
    const y=Math.max(0,Math.min((win?.innerHeight??window.innerHeight)-40,ny));
    panel.style.left=x+'px';panel.style.top=y+'px';panel.style.right='auto';
    ctrl.moveThemeFloat({x,y});
  });
  bind(scope.querySelector('#help-modal'),()=>ctrl.modal.open({
    title:'关于 AronaClicker',
    body:`
        <p>什亭之匣内的联邦搜查部模拟器。经营设施、调度学生、推进剧情。</p>
        <p>操作：<br>· 左侧面板切换 Area / 世界线<br>· 中间为聊天演出<br>· 右侧为设施与强化<br>· 悬停资源条 / 设施可查看详情</p>
        <p>本弹窗为通用弹窗母版的示例用法：<code>modal.open({ title, body, footer, onClose })</code>。</p>`,
    footer:'<button class="primary-button modal-close">知道了</button>',
  }));
  bind(scope.querySelector('#new-game'),event=>{
    if(event.currentTarget instanceof Node&&ctrl.root.contains(event.currentTarget))ctrl.resetSavedGame();
  });
  ctrl.syncRuntimeEditor();
}
