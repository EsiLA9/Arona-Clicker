import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { StoryQueryPort } from '../../arona-clicker/contracts/story/story-query';
import type { PanelState } from '../workspace/panel-state';
import type { WorkspaceRoute } from '../workspace/workspace-router';
import type { ToastLevel } from '../components/shared/toast';
import type { ChatEntry } from '../flow/flow-entry';
import { travelErrorText } from '../components/shared/errors';
import { storyErrorText } from '../components/story/story';

export interface AreaActionPort {
  readonly root: HTMLElement;
  readonly state: Pick<PanelState,'service'|'workspaceNavigation'|'conversationVariantId'|'centerTab'|'storyGate'>;
  hasWorkspace():boolean;
  allowed(intent:'attemptAreaTravel'|'openAreaOverview'):boolean;
  currentAreaId():string|null;
  areaName(id:string):string|undefined;
  playback:StoryQueryPort['getPlaybackView'];
  deliveries:StoryQueryPort['getAreaStoryDeliveries'];
  activeChannel:StoryQueryPort['getActiveStoryChannel'];
  readonly commands:Pick<GameCommands,'travelToArea'|'acceptAreaStoryDelivery'|'recordUiDiagnostic'>;
  toast(message:string,level?:ToastLevel):void;
  pushTravel(notice:{text:string;owner:string|null;timestamp:number;afterStoryOutput:ChatEntry['afterStoryOutput']}):void;
  refreshPanels(parts:Array<'left'|'center'|'right'>):void;
  refreshChatPanel():void;
  enterWorkspaceRoute(route:Extract<WorkspaceRoute,{kind:'area'}>):boolean;
  returnFromAreaWorkspace():boolean;
  returnFromAreaWorkspaceForStory(owner:string|null):boolean;
  /** Next accepts a character delivery into its actual contact conversation; Legacy retains its route. */
  openDeliveryConversation(owner:string):boolean|undefined;
  render():void;
  deliverPendingRewardsBeforeStory():void;
  scheduleRender():void;
  forceToBottom():void;
}
/** 首次渲染和局部替换后的区域按钮共享同一条移动命令。 */
export function bindAreaTravelButton(ctrl: AreaActionPort, button: HTMLButtonElement): void {
  button.addEventListener('click', () => {
    // aria-disabled 行（当前 Area / 锁定 Area）不可移动
    if (!button.isConnected || button.getAttribute('aria-disabled') === 'true') return;
    if (!ctrl.allowed('attemptAreaTravel')) return;
    const areaId = button.dataset.area!;
    const owner = ctrl.state.conversationVariantId;
    const before = ctrl.playback(owner);
    const timestamp = Date.now();
    const afterStoryOutput = { epoch: before.epoch, sequence: before.entries.at(-1)?.sequence ?? 0 };
    const result = ctrl.commands.travelToArea(areaId);
    if (result.status === 'committed') {
      const area = ctrl.areaName(result.result.areaId);
      ctrl.toast(`已前往 ${area ?? areaId}`, 'success');
      // 与 Talklet 的 travelToArea（notice=true）一致：在聊天流显示「移动到了 XX」迷你条目。
      // 进 travel 队列：移动触发的剧情与通知在同一次 render，通知必须先于剧情内容入流
      ctrl.pushTravel({ text: `移动到了 ${area ?? areaId}`, owner, timestamp, afterStoryOutput });
    } else {
      ctrl.toast(result.status === 'indeterminate' ? '无法确认移动结果，请重新打开游戏核对。'
        : `无法移动：${result.detail ? travelErrorText[result.detail.error] : '本次移动没有提交，可以检查后重试。'}`, 'error');
    }
    ctrl.refreshPanels(['left', 'center', 'right']);
    ctrl.refreshChatPanel();
  });
}

export function bindAreaActions(ctrl:AreaActionPort,scope:ParentNode=ctrl.root):void {
  scope.querySelectorAll<HTMLButtonElement>('[data-area-workspace-open]').forEach(button => {
    button.addEventListener('click', () => {
      if (!ctrl.allowed('openAreaOverview')) return;
      const areaId = button.dataset.areaWorkspaceOpen;
      if (!areaId || ctrl.currentAreaId() !== areaId) return;
      const currentRoute = ctrl.state.workspaceNavigation?.current;
      if (currentRoute?.kind === 'area' && currentRoute.areaId === areaId) return;
      if(ctrl.enterWorkspaceRoute({ kind: 'area', areaId }))ctrl.render();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-area-workspace-leave]').forEach(button => {
    button.addEventListener('click', () => {
      if (ctrl.returnFromAreaWorkspace()) ctrl.render();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-area-story-accept], [data-area-story-quick-enter]').forEach(button => {
    button.addEventListener('click', () => {
      if (!button.isConnected || !ctrl.root.contains(button) || button.disabled) return;
      const quickEnter = button.hasAttribute('data-area-story-quick-enter');
      const storyEntryId = quickEnter ? button.dataset.areaStoryQuickEnter : button.dataset.areaStoryAccept;
      const route = ctrl.state.workspaceNavigation?.current;
      const currentAreaId = ctrl.currentAreaId();
      if (!storyEntryId || !currentAreaId) return;
      if (!ctrl.allowed('openAreaOverview')) return;
      if (quickEnter) {
        if (ctrl.state.service !== 'game' || ctrl.hasWorkspace() || (route?.kind ?? 'game') !== 'game') return;
      } else if (route?.kind !== 'area' || route.areaId !== currentAreaId) return;
      const delivery = ctrl.deliveries(currentAreaId)
        .find(candidate => (candidate.id ?? candidate.entryId) === storyEntryId);
      if (!delivery || button.dataset.areaStoryEntry && button.dataset.areaStoryEntry !== delivery.entryId
        || button.dataset.areaStorySpot && button.dataset.areaStorySpot !== delivery.spotId) {
        ctrl.toast('这条区域故事已无法接取，请返回区域列表后重试', 'error');
        return;
      }

      const result = ctrl.commands.acceptAreaStoryDelivery(storyEntryId, currentAreaId);
      if (!result.success) {
        ctrl.commands.recordUiDiagnostic(`区域故事接取失败：${storyErrorText[result.error] ?? result.error}`, {
          source: 'story',
          level: 'warning',
          details: result.error,
        });
        ctrl.toast(`接取失败：${storyErrorText[result.error] ?? result.error}`, 'error');
        return;
      }

      // A continuation may already have routed through its own scene nodes.
      if (ctrl.activeChannel() || ctrl.state.workspaceNavigation?.current !== route) {
        ctrl.deliverPendingRewardsBeforeStory();
        ctrl.scheduleRender();
        ctrl.forceToBottom();
        return;
      }
      if(delivery.owner){
        const opened=ctrl.openDeliveryConversation(delivery.owner);
        if(opened!==undefined){
          ctrl.deliverPendingRewardsBeforeStory();
          if(opened)ctrl.render();else ctrl.scheduleRender();
          ctrl.forceToBottom();
          return;
        }
      }
      ctrl.state.conversationVariantId = delivery.owner;
      ctrl.deliverPendingRewardsBeforeStory();
      if (quickEnter) {
        ctrl.state.centerTab = 'chat';
        ctrl.state.storyGate = null;
        ctrl.refreshPanels(['left', 'center']);
      } else {
        if (!ctrl.returnFromAreaWorkspaceForStory(delivery.owner)) return;
        ctrl.render();
      }
      ctrl.forceToBottom();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-area]').forEach(button => bindAreaTravelButton(ctrl, button));
}
