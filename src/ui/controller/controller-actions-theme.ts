// ============================================================
// ui/controller-actions-theme.ts — UI 控制器：主题选择与实体主题槽事件
// ============================================================

import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { ToastLevel } from '../components/shared/toast';

export interface ThemeActionHost {
  readonly root: ParentNode;
  ownsAction(element:Element):boolean;
  readonly commands: Pick<GameCommands,'activateTheme'|'activateCustomTheme'|'setEntityThemeSlot'>;
  readonly toast: { show(text:string,level?:ToastLevel):void };
  openLab():void;
  requestUserTheme(trigger:Element):void;
  applyEditorTheme(intent:{kind:'color-group';groupId:string|null}|{kind:'custom'}):boolean|undefined;
  refreshTheme():void;
  clearServiceTheme():void;
  scheduleRender():void;
}

/** 绑定主题交互事件（render 后调用）。 */
export function bindThemeActions(ctrl: ThemeActionHost, scope: ParentNode = ctrl.root): void {
  scope.querySelectorAll<HTMLButtonElement>('[data-theme-lab]').forEach(button => {
    button.onclick = () => {
      if(!ctrl.ownsAction(button))return;
      ctrl.root.querySelector<HTMLButtonElement>('[data-theme-float-close]')?.click();
      ctrl.openLab();
    };
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-open-user-theme]').forEach(button => {
    button.onclick = () => {if(ctrl.ownsAction(button))ctrl.requestUserTheme(button);};
  });
  // 主题切换：激活某色彩组（统一走 ownership 闸门，null = 恢复默认）。
  scope.querySelectorAll<HTMLButtonElement>('[data-activate-group]').forEach(button => {
    button.onclick = () => {
      if(!ctrl.ownsAction(button))return;
      const groupId = button.dataset.activateGroup || null;
      const editorChanged = ctrl.applyEditorTheme({ kind: 'color-group', groupId });
      if (editorChanged !== undefined) {
        if (editorChanged) ctrl.refreshTheme();
        return;
      }
      if (!ctrl.commands.activateTheme(groupId)) {
        ctrl.toast.show('该色彩组尚未解锁', 'error');
        return;
      }
      ctrl.clearServiceTheme();
      ctrl.toast.show(groupId ? '主题已切换' : '已恢复默认主题', 'success');
      ctrl.scheduleRender();
    };
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-activate-custom-theme]').forEach(button => {
    button.onclick = () => {
      if(!ctrl.ownsAction(button))return;
      const customThemeId = button.dataset.activateCustomTheme;
      const editorChanged = ctrl.applyEditorTheme({ kind: 'custom' });
      if (editorChanged !== undefined) {
        if (editorChanged) ctrl.refreshTheme();
        return;
      }
      if (!customThemeId || !ctrl.commands.activateCustomTheme(customThemeId)) {
        ctrl.toast.show('用户自定义主题不可用', 'error');
        return;
      }
      ctrl.clearServiceTheme();
      ctrl.toast.show('已应用用户自定义主题', 'success');
      ctrl.scheduleRender();
    };
  });
  // 实体主题槽：选定 Area / 学生的当前主题来源（载荷 = {entityKey, slot} JSON）
  scope.querySelectorAll<HTMLButtonElement>('[data-entity-theme-select]').forEach(button => {
    button.onclick = () => {
      if(!ctrl.ownsAction(button))return;
      const raw = button.dataset.entityThemeSelect;
      if (!raw) return;
      try {
        const { entityKey, slot } = JSON.parse(raw);
        ctrl.commands.setEntityThemeSlot(entityKey, slot);
        ctrl.scheduleRender();
      } catch {
        ctrl.toast.show('无效的主题选择', 'error');
      }
    };
  });
}
