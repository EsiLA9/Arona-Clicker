import { UiEventSubscriptions } from './ui-event-subscriptions';
import { collectedCharacterCount } from '../components/character/character-history';
import { characterFacts } from '../presentation/character-facts';
// ============================================================
// ui/controller-events.ts — UI 控制器：EventBus 订阅
// 从 controller.ts 拆出：mount 内事件驱动订阅（揭示刷新 / 奖励排队 /
//   池 gate 解锁 / 移动通知 / 聊天流清理与演出文本）
// ============================================================

import { createUIContext } from '../runtime/context';
import type {RuntimeUiReadModel} from '../../arona-clicker/contracts/runtime/ui-read-model';
import type {createRuntimeUiHost} from '../../arona-clicker/runtime/runtime-ui-host';
import type {GameEvent} from '../../engine/types/events';
import type {PanelState} from '../workspace/panel-state';
import type {GamePageKey,NextPagePart} from '../workspace/game-page-contracts';
import type {UIBehaviorId} from '../update/ui-update-types';
import type {ModalManager} from '../interaction/modal';
import type {PopoverManager} from '../interaction/popovers';
import type {OwnedNotice} from '../presentation/chat-surface-coordinator';
import type {ChatStream} from '../presentation/chat-stream';
import type {NextThemeSession} from './next-theme-session';
import type {AreaPageOwner} from '../pages/area';
import type {CharacterPageOwner} from '../pages/contacts';
import type {ShopPageOwner} from '../pages/shop';
import type {StoryPageOwner} from '../pages/story';
import type {RecordsPageOwner} from '../pages/records';

export interface UiObservationPort{
  readonly game:RuntimeUiReadModel;readonly events:ReturnType<typeof createRuntimeUiHost>['events'];
  readonly root:HTMLElement;readonly started:boolean;readonly nextTheme:boolean;readonly panelState:PanelState;
  readonly modal:ModalManager;readonly popovers:Pick<PopoverManager,'refreshEconomyWhenChanged'>;
  readonly chat:Pick<ChatStream,'activeChatTexts'|'clearAll'|'clearAllTexts'|'pushToVariant'|'showBanner'|'pushChatText'|'clearChatText'>;
  readonly pendingRewardChats:OwnedNotice[];readonly pendingTravelChats:OwnedNotice[];
  readonly themeSession:Pick<NextThemeSession,'invalidateEntity'>;
  readonly areaPage:Pick<AreaPageOwner,'storyRefresh'>;readonly characterPage:Pick<CharacterPageOwner,'cultivationChanged'>;
  readonly storyPage:Pick<StoryPageOwner,'present'|'bindLifecycle'>;readonly shopPage:Pick<ShopPageOwner,'refreshFacts'>;
  readonly recordsPage:Pick<RecordsPageOwner,'requestAchievementRefresh'>;
  applyUIBehavior(behavior:UIBehaviorId,key:string,reason:string):unknown;
  isNextPageMounted(...keys:readonly GamePageKey[]):boolean;isNextPlayPageMounted():boolean;
  nextPageNeedsFactRefresh(type:GameEvent['type']):boolean;
  refreshMountedNextGamePage(ctx:undefined,parts?:readonly NextPagePart[],factsOnly?:boolean):boolean;
  refreshCurrentAreaNav(reason:string):boolean;refreshCharacterColumns(id:string):boolean;
  refreshChatPanel(id?:string):void;refreshEntityPresentation(key:string):boolean;
  refreshPanels(parts:NextPagePart[]):void;refreshRevealIfChanged():void;
  refreshSelectorGraph():void;
  returnFromAreaWorkspace(areaId?:string):boolean;isContentRefreshBatchActive():boolean;scheduleRender():void;
}


/** EventBus 订阅实现；经 UIController.bindEvents() 持有对应释放函数。 */
export function bindEvents(ctrl: UiObservationPort): () => void {
  const subscriptions=new UiEventSubscriptions();
  const subscribe=(register:()=>()=>void)=>subscriptions.subscribe(register);
  const present=(event:{type:string;replayId?:string;runId?:string},apply:()=>void):void=>
    ctrl.storyPage.present(event,()=>!subscriptions.disposed,apply);
  const on: typeof ctrl.events.observe = (type, handler) =>
    subscribe(() => ctrl.events.observe(type, event => present(event, () => handler(event))));
  let characterCollectionQueued = false;
  const refreshCharacterCollectionOnce = () => {
    if (characterCollectionQueued) return;
    characterCollectionQueued = true;
    queueMicrotask(() => {
      characterCollectionQueued = false;
      if (subscriptions.disposed) return;
      const liveCount = ctrl.root.querySelector('[data-records-character-count]');
      if (liveCount) {
        const count = String(collectedCharacterCount(ctrl.game));
        if (liveCount.textContent !== count) liveCount.textContent = count;
      }
      ctrl.recordsPage.requestAchievementRefresh();
    });
  };
  const {scheduleAreaStoryQuickRefresh,scheduleStoryMovementRefresh}=ctrl.areaPage.storyRefresh(()=>!subscriptions.disposed);
  subscribe(()=>ctrl.storyPage.bindLifecycle(on,()=>!subscriptions.disposed,scheduleStoryMovementRefresh));

  const pendingResources = new Set<string>();
  let resourcesQueued = false;
  function queueResourceDisplay(resourceId: string): void {
    pendingResources.add(resourceId);
    if (resourcesQueued) return;
    resourcesQueued = true;
    queueMicrotask(() => {
      resourcesQueued = false;
      if (subscriptions.disposed) { pendingResources.clear(); return; }
      const key = pendingResources.size === 1 ? pendingResources.values().next().value! : '*';
      pendingResources.clear();
      ctrl.applyUIBehavior('resource.value', key, 'fact.resource');
      ctrl.applyUIBehavior('spot.click', '*', 'fact.click-availability');
      if (ctrl.started) {
        // Contacts have no resource prices or Area travel gates. Character and story events own their changes.
        if(ctrl.isNextPageMounted('contacts'))return;
        const gates=ctrl.game.reachableAreaIds().some(areaId => ctrl.game.world.areas.get(areaId)?.enterCondition);
        // Match the price/shortage projection to the same coalesced resource wave
        // as its balance. The retained ledger patches only the affected rows.
        if(ctrl.isNextPlayPageMounted())ctrl.refreshMountedNextGamePage(undefined,gates?['left','right']:['right'],true);
        else if(ctrl.isNextPageMounted('shop'))ctrl.shopPage.refreshFacts('fact.shop-balance');
        else if(gates)ctrl.refreshCurrentAreaNav('resource-area-gates');
      }
    });
  }

  // EventBus 广播 → 揭示条件判断 → 变化则反射到 UI（无需玩家交互才刷新）
  const bindFactObservation=()=>{
  subscribe(() => ctrl.events.observeAny(event => present(event, () => {
    if (event.type === 'storyPlaybackChanged') return;
    if (event.type === 'resourceChanged') {
      queueResourceDisplay(event.resource);
      ctrl.popovers.refreshEconomyWhenChanged(event.resource);
    } else if (event.type === 'tick' || event.type === 'spotLevelChanged' || event.type === 'flagChanged'
      || event.type === 'itemCollected' || event.type === 'affectorRuntimeChanged' || event.type === 'areaEntered') {
      ctrl.popovers.refreshEconomyWhenChanged();
    }
    if(ctrl.started&&ctrl.nextPageNeedsFactRefresh(event.type))ctrl.scheduleRender();
    if (event.type === 'areaEntered' && ctrl.returnFromAreaWorkspace(event.areaId)) {
      ctrl.scheduleRender();
    }
    if (event.type === 'resourceChanged'
      || event.type === 'spotProduced'
      || event.type === 'itemCollected'
      || event.type === 'tick' || event.type === 'initEntered' || event.type === 'areaEntered'
      || event.type === 'areaDefinitionChanged' || event.type === 'initDefinitionChanged' || event.type === 'storyCompleted'
      || event.type === 'spotLevelChanged') {
      // Read committed facts after the synchronous event stack, including nested milestone effects.
      ctrl.recordsPage.requestAchievementRefresh();
    }
    // 生产类高频事件由 refreshLight 覆盖数值，不参与揭示评估
    if (event.type === 'tick' || event.type === 'spotProduced') return;
    // Area 定义 / 拓扑有专门的当前 Area 判断；不在通用揭示入口重复刷新，
    // 否则非当前 Area 的事件也会先触发一次全局揭示比对。
    if (event.type === 'areaDefinitionChanged' || event.type === 'areaTopologyChanged') {
      if (ctrl.isContentRefreshBatchActive()) return;
      return;
    }
    if (event.type === 'areaMapDefinitionChanged') {
      if (!ctrl.isContentRefreshBatchActive() && ctrl.panelState.areaMapSession) ctrl.scheduleRender();
      return;
    }
    ctrl.refreshRevealIfChanged();
    if (event.type === 'areaEntered' || event.type === 'storyCompleted') scheduleAreaStoryQuickRefresh();
  })));
  };
  bindFactObservation();
  let selectorGraphQueued=false;
  on('affectorRuntimeChanged',()=>{
    if(selectorGraphQueued)return;
    selectorGraphQueued=true;
    queueMicrotask(()=>{
      selectorGraphQueued=false;
      if(!subscriptions.disposed)ctrl.refreshSelectorGraph();
    });
  });
  const bindPresentationAndCharacter=()=>{
  on('themeChanged', () => ctrl.scheduleRender());
  on('entityThemeChanged', event => {
    if(event.type==='entityThemeChanged'){
      if(ctrl.nextTheme)ctrl.themeSession.invalidateEntity(event.entityKey);
      if(ctrl.isNextPlayPageMounted()&&(event.entityKey.startsWith('area:')||event.entityKey.startsWith('spot:')||event.entityKey.startsWith('variant:')&&ctrl.panelState.workspace?.type==='contacts')&&ctrl.refreshEntityPresentation(event.entityKey))return;
    }
    ctrl.scheduleRender();
  });
  on('entityPresentationChanged', event => {
    if (event.type !== 'entityPresentationChanged') return;
    if(ctrl.nextTheme)ctrl.themeSession.invalidateEntity(event.entityKey);
    ctrl.refreshEntityPresentation(event.entityKey);
    if (event.entityKey.startsWith('variant:')) refreshCharacterCollectionOnce();
  });
  on('userThemeChanged', () => ctrl.scheduleRender());
  // 当前 Area 的拓扑热更新后，左侧「可前往区域」必须立即重新读取最新邻接关系。
  // 其它 Area 的定义变化不影响当前导航，避免无关变更触发面板刷新。
  on('areaDefinitionChanged', event => {
    if (event.type !== 'areaDefinitionChanged' || !ctrl.started) return;
    if (ctrl.isContentRefreshBatchActive()) return;
    if (ctrl.game.getView().currentAreaId !== event.areaId) return;
    ctrl.refreshPanels(['left']);
  });
  on('areaTopologyChanged', event => {
    if (event.type !== 'areaTopologyChanged' || !ctrl.started) return;
    if (ctrl.isContentRefreshBatchActive()) return;
    if (!event.areaIds.includes(ctrl.game.getView().currentAreaId ?? '')) return;
    ctrl.refreshPanels(['left']);
  });
  // 池 gate 解锁 → 奖励样式通知（如「日程表攻防」开启深夜闲聊）
  on('poolGateChanged', event => {
    if (event.type !== 'poolGateChanged' || !event.available) return;
    const ctx = createUIContext(ctrl.game);
    ctrl.pendingRewardChats.push(`解锁闲聊池 · ${ctx.nameOf('pool', event.poolId)}`);
  });
  // Story 的 travelToArea effect 移动（notice=true）→ 「移动到了 XX」迷你条目
  //（REWARD 风格、无小字符）。进 travel 队列：render 时先于剧情内容入流
  on('storyAreaTraveled', event => {
    if (event.type !== 'storyAreaTraveled' || event.runId) return;
    const ctx = createUIContext(ctrl.game);
    const text = `移动到了 ${ctx.nameOf('area', event.areaId)}`;
    ctrl.pendingTravelChats.push({ text, owner: event.owner === undefined ? ctrl.panelState.conversationVariantId : event.owner, timestamp: Date.now() });
  });
  on('initEntered', event => {
    if (event.type === 'initEntered') refreshCharacterCollectionOnce();
  });
  on('characterAcquired', event => {
    if (event.type !== 'characterAcquired') return;
    ctrl.characterPage.cultivationChanged(event.variantId);
    refreshCharacterCollectionOnce();
  });
  // 好感跨级 → 该角色对话空间聊天流 reward 风格提示行（第一迭代唯一升级播报）
  on('characterProgressChanged', event => {
    if (event.type !== 'characterProgressChanged') return;
    ctrl.characterPage.cultivationChanged(event.variantId);
    refreshCharacterCollectionOnce();
    if (event.domain !== 'affection') return;
    if (!((event.after ?? 0) > (event.before ?? 0))) return;
    const name = ctrl.game.rosterSystem.getVariant(event.variantId)?.displayName ?? event.variantId;
    ctrl.chat.pushToVariant(ctrl.panelState, event.variantId, {
      kind: 'reward',
      text: `与 ${name} 的羁绊提升至 Lv.${event.after}`,
    });
    if (ctrl.started && ctrl.panelState.conversationVariantId === event.variantId) ctrl.refreshChatPanel(event.variantId);
    else if(ctrl.started&&ctrl.isNextPlayPageMounted()&&ctrl.panelState.workspace?.type==='contacts')ctrl.refreshCharacterColumns(event.variantId);
  });
  };
  bindPresentationAndCharacter();
  const bindTalkletPresentation=()=>{
  // 聊天流演出服务（Talklet）：清理全部聊天内容
  on('chatFlowCleared', event => {
    if (event.type !== 'chatFlowCleared') return;
    const replay = ctrl.panelState.storyReplay;
    if (event.replayId && replay?.replayId === event.replayId) {
      replay.entries.length = 0;
      replay.chatTexts.length = 0;
    } else if (!event.replayId) ctrl.chat.clearAll(ctrl.panelState, event.owner ?? null);
  });
  // 聊天流演出服务（Talklet）：删除全部可变位置的演出文本（保留聊天历史）
  on('chatTextClearedAll', event => {
    if (event.type === 'chatTextClearedAll') {
      if (event.replayId) ctrl.chat.activeChatTexts(ctrl.panelState, event.owner, event.replayId).length = 0;
      else ctrl.chat.clearAllTexts(ctrl.panelState, event.owner);
    }
  });
  // Story 开始前默认清理：避免中途进入（如羁绊卡片 startCardStory）时残留上一场的演出文本
  // 开幕标题横幅（showOpeningTitle 效果呼出）：挂到当前活跃流；标题优先级
  // effect.value → entry.openingTitle → StoryDef.name。发起方管线随后必 render，此处只写状态
  on('openingTitleShown', event => {
    if (event.type !== 'openingTitleShown' || event.runId) return;
    const convId = event.owner === undefined ? ctrl.panelState.conversationVariantId : event.owner;
    const view = convId ? ctrl.game.getStoryView(convId) : ctrl.game.getView().currentStory;
    let title = event.title;
    if (!title && view) {
      const entry = ctrl.game.registry.storyEntries.get(view.storyId);
      title = entry?.openingTitle ?? ctrl.game.registry.stories.get(view.storyDefId)?.name;
    }
    if (!title) return;
    ctrl.chat.showBanner(convId ?? '#global', title);
  });
  // 聊天流演出服务（Talklet）：显示演出专用文本（临时 id + 百分比坐标，可嵌入标准 Talklet）
  on('chatTextShown', event => {
    if (event.type !== 'chatTextShown') return;
    ctrl.chat.pushChatText(ctrl.panelState, {
      id: event.id,
      runId: event.runId,
      replayId: event.replayId,
      sourceOwner: event.owner,
      cardRequest: event.cardRequest,
      text: event.text,
      talklet: event.talklet,
      x: event.x ?? 0,
      y: event.y ?? 1,
      align: event.align ?? 'left',
      kind: event.kind,
      style: event.style,
      title: event.title,
      buttonText: event.buttonText,
      targetStoryId: event.targetStoryId,
      timestamp: Date.now(),
    }, event.owner, event.replayId);
    if (!event.runId) ctrl.refreshChatPanel();
  });
  // 聊天流演出服务（Talklet）：按临时 id 擦除演出专用文本
  on('chatTextCleared', event => {
    if (event.type !== 'chatTextCleared') return;
    ctrl.chat.clearChatText(ctrl.panelState, event.id, event.owner, event.replayId);
    if (!event.runId) ctrl.refreshChatPanel();
  });
  };
  bindTalkletPresentation();
  return ()=>subscriptions.dispose();
}
