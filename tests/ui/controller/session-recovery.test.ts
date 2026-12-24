// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { bindStoryActions, type StoryActionPort } from '../../../src/ui/controller/controller-actions-story';
import { bindSaveActions, type SaveActionPorts } from '../../../src/ui/controller/controller-save';

it('never turns an obsolete rendered story advance into an idle business start', () => {
  const root = document.body.appendChild(document.createElement('main'));
  root.innerHTML = '<section data-chat-owner=""><button data-send data-story-token="step">继续</button></section>';
  const button = root.querySelector('button')!;
  const advance = vi.fn();
  const idleStart = vi.fn();
  const submit = vi.fn();
  const reward = vi.fn();
  let world = 'old';
  let playback: { phase: string; epoch: number; runId?: string; token?: string } =
    { phase: 'continue', epoch: 1, runId: 'r1', token: 'step' };
  const unused=():never=>{throw Error('unused story capability');};
  const noop=()=>{};
  const ctrl:StoryActionPort = {
    root,conversationOwner:()=>null,selectConversation:unused,gate:{get:()=>null,set:unused},
    workspace:()=>undefined,hasActiveReplay:()=>false,allowedChannel:()=>true,bannerBlocking:()=>false,activeGate:()=>false,
    surface:()=>({host:Symbol(),key:'game',generation:1}),isCurrent:()=>true,worldGeneration:()=>world,
    storyEntry:unused,startContext:unused,playback:()=>playback as ReturnType<StoryActionPort['playback']>,
    replayPlayback:unused,replayView:unused,storyView:unused,replayStatus:unused,storyDirectory:unused,activeInit:()=>undefined,
    commands:{continueStory:advance,clickSend:idleStart,submitStoryInput:submit,recordUiDiagnostic:noop,
      startActiveStory:unused,startCardStory:unused,startReplayEntry:unused,triggerPassiveStory:unused,
      accelerateStoryPresentation:unused,continueReplayStory:unused,submitReplayStoryInput:unused,accelerateReplayStoryPresentation:unused},
    confirmReplay:unused,disposeWorkspace:unused,openStoryWorkspace:unused,refreshPanels:noop,refreshChatPanel:noop,
    flushUIUpdates:noop,deliverPendingRewardsBeforeStory:reward,render:noop,toast:noop,
  };
  try {
    bindStoryActions(ctrl, root);
    button.click();
    expect(advance).toHaveBeenCalledWith(null, 'step');
    playback = { ...playback, phase: 'input' };
    button.click();
    expect(submit).not.toHaveBeenCalled();
    playback = { phase: 'idle', epoch: 2 };
    button.click();
    playback = { phase: 'continue', epoch: 1, runId: 'r1', token: 'step' };
    world = 'new';
    button.click();
    expect(advance).toHaveBeenCalledTimes(1);
    expect(idleStart).not.toHaveBeenCalled();
    expect(reward).toHaveBeenCalledTimes(1);
  } finally { root.remove(); }
});

it('deduplicates load requests and does not let a late recovery overwrite another surface', async () => {
  const root = document.body.appendChild(document.createElement('main'));
  root.innerHTML = '<button id="load-game">读取</button>';
  const button = root.querySelector('button')!;
  type Result = Awaited<ReturnType<NonNullable<SaveActionPorts['progress']['restoreProgress']>>>;
  let resolve!: (result: Result) => void;
  let generation = 1;
  let surface = 'service:saves';
  const restore = vi.fn(() => new Promise<Result>(done => { resolve = done; }));
  const navigate = vi.fn((target:string) => { surface = target; });
  const render = vi.fn(() => {
    if (surface === 'game' && !root.querySelector('[data-service="game"]')) {
      root.insertAdjacentHTML('beforeend', '<button data-service="game">游戏</button>');
    }
  });
  const toast = vi.fn();
  const ctrl:SaveActionPorts = {
    captureOwnership:()=>{const captured=generation;return ()=>captured===generation;},
    progress:{hasPersistentSession:true,restoreProgress:restore},
    collectPresentation:()=>({chatHistories:undefined}),
    acceptRestored:()=>navigate('game'),resetTemporary:vi.fn(),acceptReset:vi.fn(),
    render,toast:{show:toast},recordSuccess:vi.fn(),contains:node=>root.contains(node),
    focusAfterRestore:()=>root.querySelector<HTMLButtonElement>('[data-service="game"]')?.focus(),
  };
  try {
    bindSaveActions(ctrl, root);
    button.click();
    button.click();
    expect(restore).toHaveBeenCalledTimes(1);
    generation++;
    resolve({ holds: [{ domain: 'map', reason: 'missing-content' }] });
    await new Promise<void>(done => setTimeout(done, 0));
    expect(navigate).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.body);
    button.click();
    resolve({ holds: [{ domain: 'map', reason: 'missing-content' }] });
    await new Promise<void>(done => setTimeout(done, 0));
    expect(restore).toHaveBeenCalledTimes(2);
    expect(navigate).toHaveBeenCalledWith('game');
    expect(render).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(root.querySelector('[data-service="game"]'));
    expect(toast).toHaveBeenCalledWith('存档已加载；地图活动缺少原内容，相关会话仍保留但不会自行继续。', 'info');
    restore.mockImplementationOnce(async () => { throw new Error('本窗口保存凭据已过期。'); });
    button.click();
    await new Promise<void>(done => setTimeout(done, 0));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenLastCalledWith('本窗口保存凭据已过期。', 'error');
  } finally { root.remove(); }
});
