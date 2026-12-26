import type { PanelState } from '../workspace/panel-state';
import type { ContactsWorkspaceState,StoryWorkspaceState,WorkspaceState } from '../workspace/workspace-state';

type ContactWorkspace=ContactsWorkspaceState|StoryWorkspaceState|{readonly type:Exclude<WorkspaceState['type'],'contacts'|'story'>};
export interface ContactActionPort {
  readonly root:HTMLElement;
  readonly state:Pick<PanelState,'storyGate'> & {readonly workspace?:ContactWorkspace};
  modalOpen():boolean;
  valid(id:string):boolean;
  blocked():boolean;
  deliverSelection(id:string):void;
  selectContactsVariant(id:string):boolean;
  openCharacterWorkspace(id:string):boolean;
  disposeWorkspace():void;
  refreshPanels(panels:Array<'left'|'center'|'right'>):void;
  render():void;
}

const nextContactBindings = new WeakSet<HTMLElement>();

/** Incremental roster patches may provide the button itself rather than its parent. */
function contactTargets<T extends HTMLElement>(scope: ParentNode, selector: string): T[] {
  const targets = [...scope.querySelectorAll<T>(selector)];
  if(scope instanceof HTMLElement && scope.matches(selector) && scope.closest('[data-next-area-page]'))targets.unshift(scope as T);
  return targets;
}
function bindNextContactOnce(button:HTMLElement):boolean {
  if(nextContactBindings.has(button))return false;
  nextContactBindings.add(button);return true;
}
function nextContactEnabled(ctrl:ContactActionPort,button:HTMLElement):boolean {
  return button.isConnected&&ctrl.root.contains(button)&&!button.matches(':disabled,[aria-disabled="true"]');
}
/** 绑定通讯录 / 角色面板、招募入口与角色成长事件（render 后调用）。 */
export function bindContactsActions(ctrl: ContactActionPort, scope: ParentNode = ctrl.root): void {
  // --- 通讯录 / 角色（Character 重构 UI） ---
  contactTargets<HTMLButtonElement>(scope,'[data-select-variant]').forEach(button => {
    if(!bindNextContactOnce(button))return;
    button.addEventListener('click',()=>{
      const id=button.dataset.selectVariant,w=ctrl.state.workspace;
      if(!id||!nextContactEnabled(ctrl,button)||w?.type!=='contacts'||!ctrl.valid(id)||ctrl.blocked()||ctrl.modalOpen())return;
      if(w.selectedVariantId===id&&w.conversationVariantId===id)return;
      if(!ctrl.selectContactsVariant(id))return;
      ctrl.state.storyGate=null;
      ctrl.deliverSelection(id);
      ctrl.refreshPanels(['left','center','right']);
    });
  });
  contactTargets<HTMLElement>(scope,'[data-character-workspace-leave], [data-contacts-workspace-leave]').forEach(button => {
    if(!bindNextContactOnce(button))return;
    button.addEventListener('click', () => {
      if(!nextContactEnabled(ctrl,button)||ctrl.blocked()||ctrl.modalOpen())return;
      ctrl.disposeWorkspace();
    });
  });
  contactTargets<HTMLButtonElement>(scope,'[data-next-character-inspect]').forEach(button=>{
    if(!bindNextContactOnce(button))return;
    button.addEventListener('click',()=>{
      const id=button.dataset.nextCharacterInspect,w=ctrl.state.workspace;
      if(!id||!nextContactEnabled(ctrl,button)||w?.type!=='contacts'||w.selectedVariantId!==id||!ctrl.valid(id)||ctrl.blocked()||ctrl.modalOpen())return;
      if(ctrl.openCharacterWorkspace(id))ctrl.render();
    });
  });
}
