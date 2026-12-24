import { resolveStoryPresentationSession } from '../workspace/story-presentation-session';
// ============================================================
// ui/controller-actions-story.ts — UI 控制器：剧情事件绑定
// 从 controller.ts 的 bindActions 拆出：start-story / replay / 层级导航 /
//   archive / 被动闲聊 / send / story-choice / kizuna
// ============================================================

import type { SendResult, StoryAdvanceResult, StoryStartResult } from '../../arona-clicker/contracts/runtime/results';
import { storyErrorText } from '../components/story/story';
import { storyDirectoryTrail } from '../columns/story-navigation';
import { runConfirmedStoryReplay } from './controller-events';
import type { UIController } from './controller';

/** 剧情操作失败 → devLog 记录（结果带 error 时；SendResult 见 completed.advance / idle.error）。 */
export function logStoryFailure(ctrl: UIController, result: StoryStartResult | StoryAdvanceResult | SendResult): void {
  if ('type' in result) {
    if (result.type === 'completed') logStoryFailure(ctrl, result.advance);
    if (result.type === 'idle' && result.error) {
      ctrl.commands.recordUiDiagnostic(`剧情操作失败：${storyErrorText[result.error] ?? result.error}`, {
        source: 'story',
        level: 'warning',
        details: result.error,
      });
    }
    return;
  }
  if (result.success) {
    if (result.finished && result.settlement && result.settlement.status !== 'committed') {
      const diagnostic = result.settlement.status === 'rejected' ? result.settlement.diagnostic?.message ?? result.settlement.reason : result.settlement.reason;
      const message = result.settlement.status === 'indeterminate' ? '剧情结算尚不能确认，不要重复领取' : '剧情结算未提交，停在结局确认';
      ctrl.commands.recordUiDiagnostic(message + '：' + diagnostic, { source: 'story', level: 'warning', details: diagnostic });
    }
    return;
  }
  ctrl.commands.recordUiDiagnostic(`剧情操作失败：${storyErrorText[result.error] ?? result.error}`, {
    source: 'story',
    level: 'warning',
    details: result.error,
  });
}

/** Resolve the owner from the clicked display, never its physical panel. */
function stateForStoryElement(ctrl: UIController, element: Element) {
  const pane = element.closest<HTMLElement>('[data-chat-owner]');
  return pane ? { ...ctrl.panelState, conversationVariantId: pane.dataset.chatOwner || null,
    storyActionReplayId: pane.dataset.storyReplayId || undefined } : ctrl.panelState;
}

function replayIdForStoryState(state: ReturnType<typeof stateForStoryElement>): string | undefined {
  return 'storyActionReplayId' in state ? state.storyActionReplayId : undefined;
}

/** 绑定剧情域事件（render 后调用）。 */
const storyClickHandlers=new WeakMap<HTMLElement,(event:MouseEvent)=>void>();
function bindStoryClick(node:HTMLElement,action:(event:MouseEvent)=>void):void{
  const prior=storyClickHandlers.get(node);
  if(prior)node.removeEventListener('click',prior);
  node.addEventListener('click',action);storyClickHandlers.set(node,action);
}
export function bindStoryActions(ctrl: UIController, scope: ParentNode = ctrl.root): void {
  const surface = ctrl.getCurrentSurfaceToken();
  const world = ctrl.game.getWorldGeneration();
  const nodes=<T extends HTMLElement>(selector:string):T[]=>[...(scope instanceof HTMLElement&&scope.matches(selector)?[scope as T]:[]),...scope.querySelectorAll<T>(selector)];
  const live=(element:Element)=>element.isConnected&&ctrl.root.contains(element)&&ctrl.isSurfaceCurrent(surface,false)&&ctrl.game.getWorldGeneration()===world;
  const directoryLive=(element:Element)=>element.isConnected&&ctrl.root.contains(element)&&ctrl.game.getWorldGeneration()===world&&ctrl.panelState.workspace?.type==='story';
  const allowedChannel=(owner:string|null,replayId?:string)=>{
    if(!ctrl.panelState.storyReplay||ctrl.panelState.storyReplay.completed)return !replayId;
    const session=resolveStoryPresentationSession(ctrl.game,ctrl.panelState,owner);
    return !!replayId&&session.replayId===replayId&&session.kind!=='unavailable'&&!session.readOnly;
  };
  const bindPlayback = (button: HTMLElement) => {
    const state = stateForStoryElement(ctrl, button);
    const owner = state.conversationVariantId ?? null;
    const replayId = replayIdForStoryState(state);
    const read = () => replayId ? ctrl.game.story.getReplayPlaybackView(replayId) : ctrl.game.story.getPlaybackView(owner);
    const initial = read();
    const token = button.dataset.storyToken;
    return () => {
      if (!button.isConnected || !ctrl.root.contains(button) || !ctrl.isSurfaceCurrent(surface, false)
        || ctrl.game.getWorldGeneration() !== world || !initial) return;
      const actualState = stateForStoryElement(ctrl, button);
      if ((actualState.conversationVariantId ?? null) !== owner || replayIdForStoryState(actualState) !== replayId||!allowedChannel(owner,replayId)) return;
      const actual = read();
      if (!actual || actual.epoch !== initial.epoch || actual.runId !== initial.runId || actual.phase !== initial.phase) return;
      if (token ? actual.token !== token : actual.phase !== 'idle' || initial.phase !== 'idle') return;
      return actual;
    };
  };
  const storyGateCard = scope.querySelector<HTMLElement>('[data-story-gate] .story-gate-card');
  if (storyGateCard && document.activeElement === document.body) storyGateCard.focus({ preventScroll: true });
  nodes<HTMLElement>('[data-story-workspace-leave]').forEach(button => {
    bindStoryClick(button, () => {if(directoryLive(button))ctrl.disposeWorkspace();});
  });
  // 目录按钮和正式重读共用 Entry 的运行时许可。
  nodes<HTMLButtonElement>('[data-replay-story]').forEach(button => {
    bindStoryClick(button, () => {
      if(!directoryLive(button)||ctrl.panelState.storyReplay&&!ctrl.panelState.storyReplay.completed)return;
      const storyId = button.dataset.replayStory!;
      const entry = ctrl.game.registry.storyEntries.get(storyId);
      if (!entry || !ctrl.game.story.getStoryReplayStatus(storyId)?.allowed) {
        const error = entry ? 'NotReplayable' : 'NotFound';
        const message = storyErrorText[error] ?? error;
        ctrl.toast.show(`重读失败：${message}`, 'error');
        ctrl.commands.recordUiDiagnostic(`重读失败：${message}`, { source: 'story', level: 'warning', details: `${storyId}:${error}` });
        return;
      }
      const startContext = entry ? ctrl.game.registry.stories.get(entry.storyId)?.startContext : undefined;
      const owner = startContext?.type === 'chara' ? startContext.characterId : null;
      if (ctrl.panelState.workspace?.type === 'story') {
        ctrl.openStoryWorkspace({ selectedEntryId: storyId, conversationOwner: owner, mode: 'overview' });
      }
      ctrl.panelState.storyGate = { storyId, owner, mode: 'replay' };
      ctrl.render();
    });
  });
  // 剧情入口确认浮层：进入（按 mode 分派原启动逻辑；卡片入口 = goto 重开，
  // 已完结剧情由 startCardStory 的 force 直接重新开始，不再转 replayStory）
  nodes<HTMLElement>('[data-story-gate-confirm]').forEach(button => {
    const expected=ctrl.panelState.storyGate;
    bindStoryClick(button, () => {
      const gate=ctrl.panelState.storyGate;
      if(!live(button)||!gate||gate!==expected)return;
      ctrl.panelState.storyGate = null;
      if (gate.sourceRunId) {
        const current = gate.sourceReplayId ? ctrl.game.story.getReplayStoryView(gate.sourceReplayId)
          : gate.sourceOwner ? ctrl.game.getStoryView(gate.sourceOwner) : ctrl.game.getView().currentStory;
        if (current?.runId !== gate.sourceRunId||gate.sourceToken&&current?.token!==gate.sourceToken||!allowedChannel(gate.sourceOwner??null,gate.sourceReplayId)) { ctrl.refreshChatPanel(); return; }
      }
      const owner = gate.owner ?? undefined;
      if (gate.mode === 'replay') {
        const result = runConfirmedStoryReplay(ctrl, () => ctrl.commands.replayStory(gate.storyId, owner));
        logStoryFailure(ctrl, result);
        if (!result.success) {
          ctrl.toast.show(`重读失败：${storyErrorText[result.error] ?? result.error}`, 'error');
          ctrl.refreshChatPanel();
        } else if (!result.replayId) {
          ctrl.toast.show('重读失败：播放空间未创建，请查看剧情日志', 'error');
          ctrl.commands.recordUiDiagnostic('重读失败：播放空间未创建', { source: 'story', level: 'warning', details: gate.storyId });
          ctrl.refreshChatPanel();
        } else {
          // StoryService published its accepted route via storyTriggered;
          // do not run a second navigation or override synchronous completion.
          ctrl.flushUIUpdates();
        }
        return;
      }
      if (!gate.sourceReplayId) ctrl.deliverPendingRewardsBeforeStory();
      let result: StoryStartResult;
      if (gate.sourceToken) {
        const submitted = gate.sourceReplayId
          ? ctrl.commands.submitReplayStoryInput(gate.sourceReplayId, gate.sourceToken)
          : ctrl.commands.submitStoryInput(gate.sourceOwner ?? null, gate.sourceToken);
        logStoryFailure(ctrl, submitted);
        ctrl.refreshChatPanel();
        return;
      }
      if (gate.mode === 'card' && gate.sourceReplayId) {
        result = ctrl.commands.startReplayEntry(gate.sourceReplayId, gate.storyId);
      }
      else if (gate.mode === 'card') result = ctrl.commands.startCardStory(gate.storyId, owner);
      else result = ctrl.commands.startActiveStory(gate.storyId, owner);
      logStoryFailure(ctrl, result);
      if (result.success && ctrl.panelState.workspace?.type === 'story') {
        ctrl.panelState.workspace.mode = result.finished ? 'overview' : 'playing';
      }
      ctrl.refreshChatPanel();
    });
  });
  // 剧情入口确认浮层：取消（X / 取消按钮 / 遮罩空白；卡片内点击冒泡不关闭）
  nodes<HTMLElement>('[data-story-gate-cancel]').forEach(el => {
    const expected=ctrl.panelState.storyGate;
    bindStoryClick(el,event => {
      if(event.target!==event.currentTarget||!live(el)||!expected||ctrl.panelState.storyGate!==expected)return;
      ctrl.panelState.storyGate = null;
      ctrl.refreshChatPanel();
    });
  });
  function browseDirectory(path: string[]): void {
    if (ctrl.panelState.workspace?.type !== 'story') ctrl.openStoryWorkspace();
    const workspace = ctrl.panelState.workspace;
    if (workspace?.type !== 'story') return;
    workspace.navPath = path;
    workspace.directoryEntryId = undefined;
    workspace.subroute = 'overview';
    if (workspace.mode === 'overview' && workspace.selectedEntryId !== null) {
      workspace.selectedEntryId = null;
      workspace.conversationOwner = null;
      ctrl.panelState.conversationVariantId = null;
      ctrl.panelState.storyGate = null;
    }
    ctrl.refreshPanels(['left', 'center', 'right']);
  }
  // 故事层级导航：逐层下钻，目录 ID 可以包含冒号。
  nodes<HTMLButtonElement>('[data-story-nav]').forEach(button => {
    bindStoryClick(button, () => {
      if(!directoryLive(button)||ctrl.panelState.storyReplay&&!ctrl.panelState.storyReplay.completed)return;
      const path = (button.dataset.storyNav ?? '').split(':').filter(Boolean).map(decodeURIComponent);
      browseDirectory(path);
    });
  });
  // 故事层级导航：面包屑返回指定深度
  nodes<HTMLButtonElement>('[data-story-back]').forEach(button => {
    bindStoryClick(button, () => {
      if(!directoryLive(button)||ctrl.panelState.storyReplay&&!ctrl.panelState.storyReplay.completed)return;
      const depth = Number(button.dataset.storyBack ?? 0);
      const workspace = ctrl.panelState.workspace;
      const trail = workspace?.type === 'story' ? storyDirectoryTrail(ctrl.game.story.getStoryDirectory(), workspace.navPath) : [];
      browseDirectory(trail.slice(0, depth).map(node => node.id));
    });
  });
  nodes<HTMLButtonElement>('[data-story-directory-entry]').forEach(button => {
    bindStoryClick(button, () => {
      if(!directoryLive(button)||ctrl.panelState.storyReplay&&!ctrl.panelState.storyReplay.completed)return;
      const workspace = ctrl.panelState.workspace;
      if (workspace?.type !== 'story' || workspace.subroute !== 'overview') return;
      const current = storyDirectoryTrail(ctrl.game.story.getStoryDirectory(), workspace.navPath).at(-1);
      const selected = current?.entries.find(entry => entry.id === button.dataset.storyDirectoryEntry);
      if (!selected) return;
      workspace.directoryEntryId = selected.id;
      for (const row of nodes<HTMLButtonElement>('[data-story-directory-entry]')) {
        row.setAttribute('aria-pressed', String(row.dataset.storyDirectoryEntry === selected.id));
      }
      ctrl.refreshPanels(['right']);
    });
  });
  // 故事"档案"入口：进入 StoryWorkspace 的显式子路由
  nodes<HTMLButtonElement>('[data-story-archive]').forEach(button => {
    bindStoryClick(button, () => {
      if(!directoryLive(button)||ctrl.panelState.storyReplay&&!ctrl.panelState.storyReplay.completed)return;
      if (ctrl.panelState.workspace?.type !== 'story') ctrl.openStoryWorkspace();
      const workspace = ctrl.panelState.workspace;
      if (workspace?.type !== 'story') return;
      workspace.subroute = 'archive';
      workspace.directoryEntryId = undefined;
      workspace.selectedEntryId = null;
      workspace.conversationOwner = null;
      workspace.mode = 'overview';
      ctrl.panelState.conversationVariantId = null;
      ctrl.panelState.storyGate = null;
      ctrl.refreshPanels(['left', 'center', 'right']);
    });
  });
  nodes<HTMLButtonElement>('[data-story-archive-back]').forEach(button => {
    bindStoryClick(button, () => {
      if(!directoryLive(button)||ctrl.panelState.storyReplay&&!ctrl.panelState.storyReplay.completed)return;
      if (ctrl.panelState.workspace?.type !== 'story') return;
      ctrl.panelState.workspace.subroute = 'overview';
      ctrl.refreshPanels(['left', 'center', 'right']);
    });
  });
  nodes<HTMLButtonElement>('[data-trigger-passive-story]').forEach(trigger => bindStoryClick(trigger, () => {
    if(!live(trigger)||!allowedChannel(ctrl.panelState.conversationVariantId??null))return;
    const state = stateForStoryElement(ctrl, trigger);
    if (replayIdForStoryState(state)) return;
    // 开幕横幅展示/淡出期间阻断剧情推进类点击
    if (ctrl.chat.bannerBlocking(state)) return;
    // 壁垒：对话空间只抽归该学生的闲聊；一般聊天抽全局闲聊（owner = undefined）
    const owner = state.conversationVariantId ?? undefined;
    ctrl.deliverPendingRewardsBeforeStory();
    const result = ctrl.commands.triggerPassiveStory(ctrl.game.getView().activeInit, owner);
    logStoryFailure(ctrl, result);
    ctrl.refreshChatPanel();
  }));
  // 底部发送按钮：本质是带发送交互的 Talklet 的演出形态
  nodes<HTMLButtonElement>('[data-send]').forEach(sendButton => {
    const readPlayback = bindPlayback(sendButton);
    bindStoryClick(sendButton, () => {
      const state = stateForStoryElement(ctrl, sendButton);
      const owner = state.conversationVariantId ?? null;
      const replayId = replayIdForStoryState(state);
      const playback = readPlayback();
      if (!playback || (sendButton.dataset.storyToken && playback.phase === 'idle')) return;
      // 开幕横幅展示/淡出期间阻断剧情推进类点击（节奏加速一并阻断）
      if (ctrl.chat.bannerBlocking(state, replayId)) return;
      const token = sendButton.dataset.storyToken;
      if (playback.phase === 'typing' || playback.phase === 'thinking') {
        if (token) replayId
          ? ctrl.commands.accelerateReplayStoryPresentation(replayId, token)
          : ctrl.commands.accelerateStoryPresentation(owner, token);
        ctrl.refreshChatPanel();
        return;
      }
      if (playback.phase !== 'continue' && playback.phase !== 'input' && playback.phase !== 'idle') return;
      if (!replayId) ctrl.deliverPendingRewardsBeforeStory();
      const result = playback.phase === 'idle' && !replayId
        ? ctrl.commands.clickSend(owner ?? undefined)
        : !token ? null : replayId
          ? playback.phase === 'continue'
            ? ctrl.commands.continueReplayStory(replayId, token)
            : ctrl.commands.submitReplayStoryInput(replayId, token)
          : playback.phase === 'continue'
            ? ctrl.commands.continueStory(owner, token)
            : ctrl.commands.submitStoryInput(owner, token);
      if (result) logStoryFailure(ctrl, result);
      ctrl.refreshChatPanel();
    });
  });
  nodes<HTMLButtonElement>('[data-story-choice]').forEach(button => {
    const readPlayback = bindPlayback(button);
    bindStoryClick(button, () => {
      const state = stateForStoryElement(ctrl, button);
      const replayId = replayIdForStoryState(state);
      // 开幕横幅展示/淡出期间阻断剧情推进类点击
      if (ctrl.chat.bannerBlocking(state, replayId)) return;
      // 聊天沙盒：对话空间的选项推进作用于该角色自己的游标；一般聊天推进全局游标
      const owner = state.conversationVariantId ?? null;
      const token = button.dataset.storyToken;
      const playback = readPlayback();
      if (!token || playback?.phase !== 'input') return;
      const result = replayId
        ? ctrl.commands.submitReplayStoryInput(replayId, token, button.dataset.storyChoiceId ?? button.dataset.storyChoice)
        : ctrl.commands.submitStoryInput(owner, token, button.dataset.storyChoiceId ?? button.dataset.storyChoice);
      logStoryFailure(ctrl, result);
      ctrl.refreshChatPanel();
    });
  });
  nodes<HTMLElement>('[data-story-card-token]').forEach(button => {
    bindStoryClick(button,event => {
      if(!live(button))return;
      event.stopPropagation();
      const state = stateForStoryElement(ctrl, button);
      const replayId = replayIdForStoryState(state);
      if(!allowedChannel(state.conversationVariantId??null,replayId)||ctrl.chat.bannerBlocking(state,replayId)||ctrl.chat.activeGate(state,replayId))return;
      const owner = state.conversationVariantId;
      const view = replayId ? ctrl.game.story.getReplayStoryView(replayId)
        : owner ? ctrl.game.getStoryView(owner) : ctrl.game.getView().currentStory;
      if (!view?.page.kizuna || view.token !== button.dataset.storyCardToken) return;
      ctrl.panelState.storyGate = { storyId: view.page.kizuna.storyId, owner, mode: 'card',
        sourceOwner: owner, sourceRunId: view.runId, sourceToken: view.token, ...(replayId ? { sourceReplayId: replayId } : {}) };
      ctrl.refreshChatPanel();
    });
  });
  // 羁绊剧情卡片（流内渲染）：点击弹出确认浮层，确认后启动目标 ActiveStoryEntry
  //（skipConditions，尊重单次完成态；owner 取点击时所在对话空间）
  nodes<HTMLElement>('[data-kizuna]').forEach(el => {
    bindStoryClick(el,event => {
      if(!live(el)||(event.target instanceof Element&&event.target.closest('[data-story-card-token]')))return;
      event.stopPropagation();
      const state = stateForStoryElement(ctrl, el);
      const replayId = replayIdForStoryState(state);
      // 开幕横幅展示/淡出期间阻断剧情推进类点击
      if (ctrl.chat.bannerBlocking(state, replayId)) return;
      if(!allowedChannel(state.conversationVariantId??null,replayId))return;
      const storyId = el.dataset.kizuna!;
      const binding = el.closest<HTMLElement>('[data-story-card-owner]');
      const owner = binding ? binding.dataset.storyCardOwner || null : ctrl.panelState.conversationVariantId;
      const source = el.closest<HTMLElement>('[data-story-source-run]');
      const sourceOwner = source ? source.dataset.storySourceOwner || null : undefined;
      const sourceReplayId = source?.dataset.storySourceReplay;
      if (source) {
        const current = sourceReplayId ? ctrl.game.story.getReplayStoryView(sourceReplayId)
          : sourceOwner ? ctrl.game.getStoryView(sourceOwner) : ctrl.game.getView().currentStory;
        if (current?.runId !== source.dataset.storySourceRun) return;
      }
      ctrl.panelState.storyGate = { storyId, owner, mode: 'card',
        ...(source ? { sourceRunId: source.dataset.storySourceRun, sourceOwner } : {}),
        ...(sourceReplayId ? { sourceReplayId } : {}) };
      if (sourceReplayId) ctrl.refreshChatPanel();
      else ctrl.refreshPanels(['center']);
    });
  });
}
