import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { PanelState } from '../workspace/panel-state';
import type { ContactsWorkspaceState,StoryWorkspaceState,WorkspaceState } from '../workspace/workspace-state';

type ContactWorkspace=ContactsWorkspaceState|StoryWorkspaceState|{readonly type:Exclude<WorkspaceState['type'],'contacts'|'story'>};
export interface ContactActionPort {
  readonly root:HTMLElement;
  readonly state:Pick<PanelState,'leftTab'|'centerTab'|'rightTab'|'conversationVariantId'|'selectedVariantId'|'storyGate'> & {readonly workspace?:ContactWorkspace};
  readonly commands:Pick<GameCommands,'activateStorySpace'|'triggerAffectionPush'|'markChatRead'>;
  modalOpen():boolean;
  valid(id:string):boolean;
  blocked():boolean;
  isOwned(id:string):boolean;
  hasStory(id:string):boolean;
  readyStepCount(id:string):number;
  selectContactsVariant(id:string):boolean;
  openCharacterWorkspace(id:string):boolean;
  disposeWorkspace():void;
  forceToBottom():void;
  refreshPanels(panels:Array<'left'|'center'|'right'>):void;
  refreshWorkspace():void;
  render():void;
}

/**
 * 打开对话空间即推：队列非空且无进行中演出时立即推送就绪队列顶
 * （§2 轴 B 进入即推 / §3 尾巴强制优先）。"正在输入"节奏由页级打字提示承担（§4）。
 */
function pushReadyTop(ctrl: ContactActionPort, variantId: string,activate=true): void {
  if(activate)ctrl.commands.activateStorySpace(variantId);
  if (!ctrl.isOwned(variantId)) return;
  if (ctrl.hasStory(variantId)) return; // 沙盒有进行中演出：直接恢复，不打断
  if (ctrl.readyStepCount(variantId) <= 0) return;
  ctrl.commands.triggerAffectionPush(variantId);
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
    const next=!!button.closest('[data-next-area-page]');
    if(next&&!bindNextContactOnce(button))return;
    button.addEventListener('click', () => {
      const selectedVariantId = button.dataset.selectVariant;
      if (!selectedVariantId) return;
      if(next){
        const w=ctrl.state.workspace;
        if(!nextContactEnabled(ctrl,button)||w?.type!=='contacts'||!ctrl.valid(selectedVariantId)||ctrl.blocked()||ctrl.modalOpen())return;
        if(w.selectedVariantId===selectedVariantId&&w.conversationVariantId===selectedVariantId)return;
      }
      if (ctrl.state.workspace?.type === 'contacts') {
        if(!ctrl.selectContactsVariant(selectedVariantId))return;
      } else {
        if(!ctrl.openCharacterWorkspace(selectedVariantId))return;
        ctrl.state.leftTab = 'contacts';
        ctrl.state.rightTab = 'character';
      }
      ctrl.state.storyGate = null; // 换流后浮层失效（owner 已不属于当前流）
      if(!next)ctrl.forceToBottom();
      // 未读即推：队列非空时立即送达队列顶（打字节奏由剧情首条 talk 页承担）
      const variantId = ctrl.state.conversationVariantId;
      if (variantId&&(!next||variantId===selectedVariantId)) pushReadyTop(ctrl, variantId,!next);
      if (ctrl.state.workspace?.type === 'contacts') ctrl.refreshPanels(['left', 'center', 'right']);
      else if (ctrl.state.workspace) ctrl.refreshWorkspace();
      else ctrl.refreshPanels(['left', 'center', 'right']);
    });
  });
  contactTargets<HTMLElement>(scope,'[data-character-workspace-leave], [data-contacts-workspace-leave]').forEach(button => {
    const next=!!button.closest('[data-next-area-page]');
    if(next&&!bindNextContactOnce(button))return;
    button.addEventListener('click', () => {
      if(next&&(!nextContactEnabled(ctrl,button)||ctrl.blocked()||ctrl.modalOpen()))return;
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
  // 对话空间返回键：回到一般聊天（并取消左侧该学生的 active 选中态）
  scope.querySelector('[data-conversation-back]')?.addEventListener('click', () => {
    ctrl.commands.activateStorySpace(null);
    if (ctrl.state.workspace?.type === 'contacts') {
      ctrl.state.workspace.conversationVariantId = null;
      ctrl.state.conversationVariantId = null;
      ctrl.state.storyGate = null;
      ctrl.forceToBottom();
      ctrl.refreshPanels(['left', 'center']);
      return;
    }
    if (ctrl.state.workspace?.type === 'story') {
      ctrl.state.workspace.conversationOwner = null;
      ctrl.state.workspace.mode = 'overview';
      ctrl.state.conversationVariantId = null;
      ctrl.state.storyGate = null;
      ctrl.forceToBottom();
      ctrl.refreshPanels(['left', 'center']);
      return;
    }
    ctrl.state.conversationVariantId = null;
    ctrl.state.selectedVariantId = null;
    ctrl.state.centerTab = 'chat';
    ctrl.state.storyGate = null; // 换流后浮层失效（owner 已不属于当前流）
    ctrl.forceToBottom();
    ctrl.refreshPanels(['left', 'center', 'right']);
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-mark-read]').forEach(button => {
    button.addEventListener('click', () => {
      ctrl.commands.markChatRead(button.dataset.markRead!);
      ctrl.refreshPanels(['left', 'center']);
    });
  });
}
