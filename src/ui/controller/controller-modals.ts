import { escapeHtml } from '../presentation/view-format';
import { renderNextEnhancementManager } from '../components/world/next-area-enhancements';
import type { GameReadModel,GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { UIContext } from '../runtime/context-contracts';
import type { ModalOptions,ModalCandidate } from '../interaction/modal';
import type { ToastLevel } from '../components/shared/toast';

export interface CommercePortalHost {
  readonly root:HTMLElement;
  readonly game:Pick<GameReadModel,'registry'>;
  readonly modal:{open(options:ModalOptions):HTMLElement;owns(node:Node):boolean};
  readonly toast:{show(text:string,level?:ToastLevel):void};
  readonly commands:Pick<GameCommands,'removeEnhancement'>;
  currentSurface():()=>boolean;
  context():UIContext;
  clearEnhancementFeedback(id:string):void;
  render():void;
}

/** 打开"当前游戏 · 强化管理"弹窗：查看 + 移除已购买的 Enhancement。 */
export function openEnhancementManager(ctrl: CommercePortalHost, decorate?: (panel:HTMLElement)=>void): void {
  const current=ctrl.currentSurface();
  const render = () => {
    const modal = ctrl.modal.open({
      title:'强化与生效效果',
      body:renderNextEnhancementManager(ctrl.context()),
      ...(decorate?{mount:({panel,publish}:ModalCandidate)=>{decorate(panel);publish();}}:{}),
      footer: `<button class="primary-button modal-close">关闭</button>`,
      onClose: reason => { if (reason === 'close') ctrl.render(); },
    });
    // 弹窗位于 body（不在 #app 内），此处动态绑定移除按钮
    modal.querySelectorAll<HTMLButtonElement>('[data-remove-enh]').forEach(btn => {
      btn.addEventListener('click', () => {
        if(btn.disabled||!btn.isConnected||!current()||!ctrl.modal.owns(btn))return;
        const enhId = btn.dataset.removeEnh!;
        const removed = ctrl.commands.removeEnhancement(enhId);
        if (removed) {
          ctrl.clearEnhancementFeedback(enhId);
          const enh = ctrl.game.registry.enhancements.get(enhId);
          ctrl.toast.show(`已移除强化 <b>${escapeHtml(enh?.name ?? enhId)}</b>`, 'info');
        }
        else ctrl.toast.show('无法移除该强化（不可撤回或当前状态已变化）','error');
        render(); // 刷新弹窗内容
      });
    });
  };
  render();
}
