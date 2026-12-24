import { collectedCharacterCount } from '../components/character/character-history';
import { refreshCharacterCollection } from '../components/inventory/collection-modal';
import { characterFacts } from '../presentation/character-facts';
// ============================================================
// ui/controller-events.ts — UI 控制器：EventBus 订阅
// 从 controller.ts 拆出：mount 内事件驱动订阅（揭示刷新 / 奖励排队 /
//   池 gate 解锁 / 移动通知 / 聊天流清理与演出文本）
// ============================================================

import { createUIContext } from '../runtime/context';
import { refreshRevealIfChanged } from './controller-core';
import type { UIController } from './controller';
import { refreshCultivation } from './controller-actions-contacts';
import type { StoryStartResult } from '../../arona-clicker/contracts/runtime/results';
import type { StoryStartContext } from '../../data-services/contracts/story-node';

// The engine can emit presentation facts synchronously before replayStory
// returns its receipt. Only this initiating UI waits; unrelated game events
// and already-active replay channels retain their usual delivery path.
const startingReplay = new WeakMap<UIController, Array<{ channel: string; present: () => void }>>();

export function runConfirmedStoryReplay(ctrl: UIController, run: () => StoryStartResult): StoryStartResult {
  const earlier = startingReplay.get(ctrl);
  const events: NonNullable<typeof earlier> = [];
  startingReplay.set(ctrl, events);
  let result: StoryStartResult;
  try { result = run(); }
  finally {
    if (earlier) startingReplay.set(ctrl, earlier);
    else startingReplay.delete(ctrl);
  }
  if (result.success && result.replayId) {
    ctrl.deliverPendingRewardsBeforeStory();
    for (const { channel, present } of events) if (channel === result.replayId) present();
  }
  return result;
}

export function routeToStoryContext(ctrl: UIController, context: StoryStartContext, isolated = false): void {
  if (context.type === 'chara') {
    ctrl.openContactsWorkspace(context.characterId, !isolated);
    return;
  }
  ctrl.navigateToService('game', !isolated);
  ctrl.panelState.leftTab = 'area';
  ctrl.panelState.centerTab = 'chat';
  ctrl.panelState.rightTab = 'spot';
  ctrl.panelState.selectedVariantId = null;
  ctrl.panelState.conversationVariantId = null;
}

function storyContextLabel(ctrl: UIController, context: StoryStartContext): string {
  return context.type === 'area'
    ? `Area · ${ctrl.game.registry.areas.get(context.areaId)?.name ?? context.areaId}`
    : `通讯录 · ${characterFacts(ctrl.game, { kind: 'variant', id: context.characterId }, 'scene')?.name ?? '学生'}`;
}

/** EventBus 订阅实现；经 UIController.bindEvents() 持有对应释放函数。 */
export function bindEvents(ctrl: UIController): () => void {
  let disposed = false;
  const subscriptions: (() => void)[] = [];
  const playbackOwners = new Set<string | null>();
  const playbackReplays = new Set<string>();
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    const errors: unknown[] = [];
    for (const unsubscribe of subscriptions.splice(0).reverse()) {
      try { unsubscribe(); } catch (error) { errors.push(error); }
    }
    playbackOwners.clear();
    playbackReplays.clear();
    if (errors.length) throw Object.assign(new Error('Failed to release UI event subscriptions'), { errors });
  };
  const subscribe = (register: () => () => void) => {
    try {
      const unsubscribe = register();
      subscriptions.push(unsubscribe);
      return unsubscribe;
    } catch (error) {
      try { dispose(); } catch (cleanupError) {
        throw Object.assign(new Error('Failed to bind and release UI event subscriptions'), { errors: [error, cleanupError] });
      }
      throw error;
    }
  };
  // PlaybackChanged is a wake-up: it reads the latest engine view. All other
  // isolated presentation writes belong to a specific run, not just a channel.
  const accepts=(event:{type:string;replayId?:string;runId?:string}):boolean=>{
    const channel=event.replayId;
    if(!channel||event.type==='storyPlaybackChanged')return true;
    if(!event.runId)return false;
    const current=ctrl.game.story.getReplayPlaybackView(channel)?.runId;
    if(event.type==='storyTriggered')return current===event.runId;
    const mounted=ctrl.panelState.storyReplay;
    if(mounted?.replayId!==channel||mounted.runId!==event.runId)return false;
    // On a legitimate end the engine may already have released the run.
    return event.type==='storyRunEnded'?(!current||current===event.runId):current===event.runId;
  };
  const present = (event: { type: string;replayId?:string;runId?:string }, apply: () => void): void => {
    if (disposed) return;
    const queued = startingReplay.get(ctrl);
    const channel = 'replayId' in event ? event.replayId : undefined;
    if (queued && typeof channel === 'string' && channel !== ctrl.panelState.storyReplay?.replayId) {
      queued.push({ channel, present: () => { if (!disposed&&accepts(event)) apply(); } });
    } else if(accepts(event))apply();
  };
  const on: typeof ctrl.host.events.observe = (type, handler) =>
    subscribe(() => ctrl.host.events.observe(type, event => present(event, () => handler(event))));
  let characterCollectionQueued = false;
  const refreshCharacterCollectionOnce = () => {
    if (characterCollectionQueued) return;
    characterCollectionQueued = true;
    queueMicrotask(() => {
      characterCollectionQueued = false;
      if (disposed) return;
      const liveCount = ctrl.root.querySelector('[data-records-character-count]');
      if (liveCount) {
        const count = String(collectedCharacterCount(ctrl.game));
        if (liveCount.textContent !== count) liveCount.textContent = count;
      }
      refreshCharacterCollection(ctrl.modal);
    });
  };
  // Presentation navigation that can call back into StoryService must not run
  // while notifying a just-committed domain mutation.
  const activateStorySpace = (owner: string | null, channel: string,runId?:string): void => {
    queueMicrotask(() => {
      if (!disposed && runId && ctrl.panelState.storyReplay?.replayId===channel && ctrl.panelState.storyReplay.runId===runId && ctrl.game.story.getReplayPlaybackView(channel)?.runId === runId) {
        ctrl.commands.activateStorySpace(owner, channel);
      }
    });
  };
  const closeStorySpace = (channel: string, runId?: string): void => {
    queueMicrotask(() => {
      if (disposed) return;
      const current = ctrl.game.story.getReplayPlaybackView(channel);
      if (current && (!current.runId || current.runId === runId)) ctrl.commands.cancelReplayStory(channel);
    });
  };
  let storyMovementRefreshQueued = false;
  let areaStoryQuickRefreshQueued = false;
  let playbackRefreshQueued = false;
  let storyMovementBlocked = ctrl.game.story.isBlockingMovement();
  const scheduleAreaStoryQuickRefresh = (): void => {
    if (areaStoryQuickRefreshQueued) return;
    areaStoryQuickRefreshQueued = true;
    const surface = ctrl.getCurrentSurfaceToken();
    queueMicrotask(() => {
      if (disposed) return;
      areaStoryQuickRefreshQueued = false;
      const route = ctrl.panelState.workspaceNavigation?.current;
      const areaId = ctrl.game.getView().currentAreaId;
      if(ctrl.started&&ctrl.isNextAreaPageMounted()){
        ctrl.refreshObservedRegion('area-navigation',surface);return;
      }
      if (!ctrl.started || ctrl.panelState.service !== 'game' || ctrl.panelState.workspace
        || (route?.kind ?? 'game') !== 'game' || !areaId) return;
      const column = ctrl.root.querySelector<HTMLElement>('[data-column-definition="area-navigation"]');
      if (!column) return;
      const expected = ctrl.game.story.getAreaStoryDeliveries(areaId).slice(0, 5).map(delivery => delivery.id ?? delivery.entryId);
      const actual = [...column.querySelectorAll<HTMLButtonElement>('[data-area-story-quick-enter]')]
        .map(button => button.dataset.areaStoryQuickEnter ?? '');
      if (column.dataset.columnBinding !== areaId || expected.length !== actual.length
        || expected.some((entryId, index) => entryId !== actual[index])) ctrl.refreshObservedRegion('area-navigation', surface);
    });
  };
  // Story 状态事件可能在同一同步结算里成对重入（旧 run replaced → 新 run triggered，
  // 或完成后即时推送尾巴）。等领域同步栈结束后读取最终锁状态，只在可见门控变化时更新左栏。
  const scheduleStoryMovementRefresh = (): void => {
    if (storyMovementRefreshQueued) return;
    storyMovementRefreshQueued = true;
    const surface = ctrl.getCurrentSurfaceToken();
    queueMicrotask(() => {
      if (disposed) return;
      storyMovementRefreshQueued = false;
      const next = ctrl.game.story.isBlockingMovement();
      if (next === storyMovementBlocked) return;
      storyMovementBlocked = next;
      if (ctrl.started) ctrl.refreshObservedRegion('area-navigation', surface);
    });
  };
  on('storyTriggered', event => { if (event.type === 'storyTriggered' && !event.replayId) scheduleStoryMovementRefresh(); });
  on('storyTriggered', event => {
    if (event.type !== 'storyTriggered') return;
    if (!event.replayId && ctrl.panelState.storyReplay?.completed) {
      if (ctrl.panelState.storyReplay.replayId) closeStorySpace(ctrl.panelState.storyReplay.replayId, ctrl.panelState.storyReplay.runId);
      ctrl.panelState.storyReplay = undefined;
    }
    const entry = ctrl.game.registry.storyEntries.get(event.storyId);
    const context = event.context ?? (entry ? ctrl.game.registry.stories.get(entry.storyId)?.startContext : undefined);
    if (event.isolated && event.replayId) {
      const previous = ctrl.panelState.storyReplay;
      if (previous?.completed && previous.replayId && previous.replayId !== event.replayId) {
        closeStorySpace(previous.replayId, previous.runId);
      }
      const returnWorkspace=previous?.replayId===event.replayId?previous.returnWorkspace:
        event.isReplay===true&&ctrl.panelState.workspace?.type==='story'?ctrl.panelState.workspace:undefined;
      ctrl.panelState.storyReplay = { entryId: event.storyId, owner: event.owner ?? null, context, replayId: event.replayId, runId: event.runId, isReplay: event.isReplay, returnWorkspace, entries: [], chatTexts: [] };
    }
    const replay = ctrl.panelState.storyReplay;
    if (event.replayId && replay?.entryId === event.storyId && replay.owner === (event.owner ?? null)) {
      replay.replayId = event.replayId;
      replay.runId = event.runId;
    }
    if (context && (event.replayId || entry?.travelToStartContext)) {
      if (event.replayId && replay?.replayId === event.replayId) {
        replay.context = context;
        replay.owner = context.type === 'chara' ? context.characterId : null;
      }
      routeToStoryContext(ctrl, context, !!event.replayId);
      if (event.replayId) activateStorySpace(event.owner ?? null, event.replayId,event.runId);
      if (event.replayId && replay?.replayId === event.replayId && replay.isReplay !== false) ctrl.chat.push(ctrl.panelState, { kind: 'system', text: `演出场景：${storyContextLabel(ctrl, context)}` });
      ctrl.scheduleRender();
    }
  });
  on('storyContextMoved', event => {
    if (event.type !== 'storyContextMoved') return;
    if (event.replayId) {
      const replay = ctrl.panelState.storyReplay;
      if (!replay || replay.replayId !== event.replayId) return;
      replay.context = event.context;
      replay.owner = event.owner;
    }
    routeToStoryContext(ctrl, event.context, !!event.replayId);
    if (event.replayId) activateStorySpace(event.owner ?? null, event.replayId,event.runId);
    if (event.replayId && ctrl.panelState.storyReplay?.isReplay !== false) ctrl.chat.push(ctrl.panelState, { kind: 'system', text: `演出移动：${storyContextLabel(ctrl, event.context)}` });
    ctrl.scheduleRender();
  });
  on('storyRunEnded', event => {
    if (event.type !== 'storyRunEnded') return;
    // Clear this run's overlays before dropping its channel; no second subscription
    // can mistake a now-unmounted channel for the ordinary stream.
    ctrl.chat.endRun(ctrl.panelState,event.owner,event.runId,event.replayId);
    scheduleStoryMovementRefresh();
    const replay = ctrl.panelState.storyReplay;
    if (event.replayId && replay?.replayId === event.replayId && replay.runId === event.runId) {
      if (event.reason === 'replaced' && ctrl.game.story.getReplayPlaybackView(event.replayId)?.runId) return;
      if (event.isReplay === false) {
        ctrl.panelState.storyReplay = undefined;
        closeStorySpace(event.replayId, event.runId);
        ctrl.scheduleRender();
        return;
      }
      if (event.reason === 'completed') {
        replay.completed = true;
        if (event.isReplay === true) ctrl.openStoryWorkspace({ selectedEntryId: replay.returnWorkspace?.selectedEntryId??replay.entryId, conversationOwner: replay.returnWorkspace?replay.returnWorkspace.conversationOwner:replay.owner, mode: 'overview', origin:replay.returnWorkspace });
      } else {
        closeStorySpace(event.replayId, event.runId);
        ctrl.panelState.storyReplay = undefined;
        if(event.isReplay===true&&replay.returnWorkspace)ctrl.openStoryWorkspace({selectedEntryId:replay.returnWorkspace.selectedEntryId,conversationOwner:replay.returnWorkspace.conversationOwner, mode:'overview',origin:replay.returnWorkspace});
      }
      ctrl.scheduleRender();
      return;
    }
    if (replay?.replayId || !replay?.runId || replay.runId !== event.runId) return;
    if (event.reason === 'completed') {
      replay.completed = true;
      if (event.isReplay === true) ctrl.openStoryWorkspace({ selectedEntryId: replay.returnWorkspace?.selectedEntryId??replay.entryId, conversationOwner: replay.returnWorkspace?replay.returnWorkspace.conversationOwner:replay.owner, mode: 'overview', origin:replay.returnWorkspace });
    } else ctrl.panelState.storyReplay = undefined;
    ctrl.scheduleRender();
  });
  on('storyPlaybackChanged', event => {
    if (event.type !== 'storyPlaybackChanged') return;
    if (event.replayId) playbackReplays.add(event.replayId);
    else playbackOwners.add(event.owner);
    if (playbackRefreshQueued) return;
    playbackRefreshQueued = true;
    const surface = ctrl.getCurrentSurfaceToken();
    queueMicrotask(() => {
      if (disposed) return;
      playbackRefreshQueued = false;
      for (const owner of playbackOwners) ctrl.chat.syncCurrentStory({ ...ctrl.panelState, conversationVariantId: owner }, ctrl.game);
      playbackOwners.clear();
      for (const replayId of playbackReplays) {
        const replay = ctrl.panelState.storyReplay;
        if (replay?.replayId===replayId) ctrl.chat.syncCurrentStory({ ...ctrl.panelState, conversationVariantId: replay.owner }, ctrl.game, replayId);
      }
      playbackReplays.clear();
      if (ctrl.started) ctrl.refreshObservedRegion('chat-playback', surface);
      scheduleStoryMovementRefresh();
    });
  });

  const pendingResources = new Set<string>();
  let resourcesQueued = false;
  function queueResourceDisplay(resourceId: string): void {
    pendingResources.add(resourceId);
    if (resourcesQueued) return;
    resourcesQueued = true;
    queueMicrotask(() => {
      resourcesQueued = false;
      if (disposed) { pendingResources.clear(); return; }
      const key = pendingResources.size === 1 ? pendingResources.values().next().value! : '*';
      pendingResources.clear();
      ctrl.applyUIBehavior('resource.value', key, 'fact.resource');
      ctrl.applyUIBehavior('spot.click', '*', 'fact.click-availability');
      if (ctrl.started) {
        const gates=ctrl.game.reachableAreaIds().some(areaId => ctrl.game.world.areas.get(areaId)?.enterCondition);
        // Match the price/shortage projection to the same coalesced resource wave
        // as its balance. The retained ledger patches only the affected rows.
        if(ctrl.isNextAreaPageMounted())ctrl.refreshMountedNextGamePage(undefined,gates?['left','right']:['right'],true);
        else if(ctrl.isNextShopPageMounted())ctrl.requestShopWorkspaceRefresh(['centerPanel.shop.catalog','rightPanel.shop.settlement'],'fact.shop-balance');
        else if(gates)ctrl.refreshCurrentAreaNav('resource-area-gates');
      }
    });
  }

  // EventBus 广播 → 揭示条件判断 → 变化则反射到 UI（无需玩家交互才刷新）
  subscribe(() => ctrl.host.events.observeAny(event => present(event, () => {
    if (event.type === 'storyPlaybackChanged') return;
    if (event.type === 'resourceChanged') {
      queueResourceDisplay(event.resource);
      ctrl.popovers.refreshEconomyWhenChanged(event.resource);
    } else if (event.type === 'tick' || event.type === 'spotLevelChanged' || event.type === 'flagChanged'
      || event.type === 'itemCollected' || event.type === 'affectorRuntimeChanged' || event.type === 'areaEntered') {
      ctrl.popovers.refreshEconomyWhenChanged();
    }
    if(ctrl.started&&ctrl.isNextAreaPageMounted()&&(event.type==='areaEntered'||event.type==='initEntered'||event.type==='spotLevelChanged'))ctrl.scheduleRender();
    if(ctrl.started&&(ctrl.isNextInventoryPageMounted()||ctrl.isNextShopPageMounted()||ctrl.isNextGachaPageMounted())&&['itemCollected','flagChanged','spotLevelChanged','areaEntered','storyCompleted','initEntered'].includes(event.type))ctrl.scheduleRender();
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
      ctrl.requestAchievementRefresh();
    }
    // 生产类高频事件由 refreshLight 覆盖数值，不参与揭示评估
    if (event.type === 'tick' || event.type === 'spotProduced') return;
    // Area 定义 / 拓扑有专门的当前 Area 判断；不在通用揭示入口重复刷新，
    // 否则非当前 Area 的事件也会先触发一次全局揭示比对。
    if (event.type === 'areaDefinitionChanged' || event.type === 'areaTopologyChanged') {
      if (ctrl.isContentRefreshBatchActive()) return;
      ctrl.refreshLogPanel(false);
      return;
    }
    if (event.type === 'areaMapDefinitionChanged') {
      if (!ctrl.isContentRefreshBatchActive() && ctrl.panelState.areaMapSession) ctrl.scheduleRender();
      return;
    }
    refreshRevealIfChanged(ctrl);
    if (event.type === 'areaEntered' || event.type === 'storyCompleted') scheduleAreaStoryQuickRefresh();
    ctrl.refreshLogPanel(false);
  })));
  on('themeChanged', () => ctrl.scheduleRender());
  on('entityThemeChanged', event => {
    if(event.type==='entityThemeChanged'){
      if(ctrl.nextTheme)ctrl.themeSession.invalidateEntity(event.entityKey);
      if(ctrl.isNextAreaPageMounted()&&(event.entityKey.startsWith('area:')||event.entityKey.startsWith('spot:')||event.entityKey.startsWith('variant:')&&ctrl.panelState.workspace?.type==='contacts')&&ctrl.refreshEntityPresentation(event.entityKey))return;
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
    refreshCultivation(ctrl,event.variantId);
    refreshCharacterCollectionOnce();
  });
  // 好感跨级 → 该角色对话空间聊天流 reward 风格提示行（第一迭代唯一升级播报）
  on('characterProgressChanged', event => {
    if (event.type !== 'characterProgressChanged') return;
    refreshCultivation(ctrl, event.variantId);
    refreshCharacterCollectionOnce();
    if (event.domain !== 'affection') return;
    if (!((event.after ?? 0) > (event.before ?? 0))) return;
    const name = ctrl.game.rosterSystem.getVariant(event.variantId)?.displayName ?? event.variantId;
    ctrl.chat.pushToVariant(ctrl.panelState, event.variantId, {
      kind: 'reward',
      text: `与 ${name} 的羁绊提升至 Lv.${event.after}`,
    });
    if (ctrl.started && ctrl.panelState.conversationVariantId === event.variantId) ctrl.refreshChatPanel(event.variantId);
    else if(ctrl.started&&ctrl.isNextAreaPageMounted()&&ctrl.panelState.workspace?.type==='contacts')ctrl.refreshCharacterColumns(event.variantId);
  });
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
  return dispose;
}
