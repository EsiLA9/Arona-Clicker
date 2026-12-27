// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { and } from '../../../src/engine/types';
import { UIController } from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

const init = 'base:init:schale_office';
const area = 'base:area:schale_main';
const story = 'base:story:replay-view-test';
const entry = 'base:activestory:replay-view-test';
const path = 'Test shelf/Deep chapter';
const cleanup: (() => void)[] = [];
afterEach(() => {
  cleanup.splice(0).forEach(dispose => dispose());
  vi.restoreAllMocks();
});

function setup(owner: "base:variant:hoshino" | null = null,sceneArea=area) {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const game = new GameInstance();
  const base = structuredClone(defaultDatapack);
  game.init([{
    ...base,
    stories: [...base.stories ?? [], {
      id: story, initId: init, hierarchyString: path, name: 'Hold this position',
      startContext: owner ? { type: 'chara', characterId: owner } : { type: 'area', areaId: sceneArea },
      nodes: [{ id: 'page', type: 'talklet', content: { kind: 'narration', text: 'Replay conversation' } }],
    }],
    activeStories: [...base.activeStories ?? [], {
      id: entry, storyId: story, availableInits: [init], activation: { kind: 'active' },
      triggerCondition: and(), replayable: true, directoryPlacements: [{ initId: init, hierarchyString: path }],
    }],
  }]);
  game.inits.startNewGame(init);
  if (owner) game.mutations.acquireCharacter(owner, 'story');
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root);
  cleanup.push(() => { ctrl.destroy(); game.dispose(); root.remove(); });
  expect(ctrl.commands.startCardStory(entry, owner)).toMatchObject({ success: true, finished: false });
  const view = game.story.getPlaybackView(owner);
  expect(ctrl.commands.continueStory(owner, view.token!)).toMatchObject({ success: true, finished: true });

  const click = (selector: string, label?: string) => {
    const button = [...root.querySelectorAll<HTMLButtonElement>(selector)].find(button => !label || button.textContent?.includes(label));
    expect(button, selector + (label ? ' · ' + label : '')).toBeDefined();
    button!.click();
  };
  ctrl.mount();
  cleanup.push(()=>localStorage.clear());
  ctrl.openStoryWorkspace();
  ctrl.render();
  click('[data-story-nav]', 'Test shelf');
  click('[data-story-nav]', 'Deep chapter');
  click('[data-story-directory-entry="' + entry + '"]');
  click('[data-replay-story="' + entry + '"]');
  expect(root.querySelector('[data-story-gate]')).not.toBeNull();
  const before = ctrl.panelState.workspace;
  expect(before).toMatchObject({ type: 'story', navPath: expect.any(Array), directoryEntryId: entry });
  return { game, ctrl, root, before, click };
}

it.each(['denied', 'missing ID', 'event before denial', 'cancelled'] as const)(
  'keeps the actual Story directory and selection when replay is %s',
  (outcome) => {
    const { game, ctrl, root, before, click } = setup();
    const replay = vi.spyOn(game.story, 'replayStory').mockImplementation(() => {
      if (outcome === 'event before denial' || outcome === 'missing ID') game.eventBus.emit({
        type: 'storyTriggered', storyId: entry, owner: null, runId: 'tentative-run',
        isolated: true, isReplay: true, replayId: 'tentative-space', context: { type: 'area', areaId: area },
      });
      if (outcome === 'missing ID') return { success: true, finished: true, storyId: story, completed: {} as never };
      return { success: false, error: 'PlaybackFailed', storyId: entry };
    });
    const navigate = vi.spyOn(ctrl, 'navigateToService');
    const toast = vi.spyOn(ctrl.toast, 'show');
    click(outcome === 'cancelled' ? '.story-gate-cancel' : '[data-story-gate-confirm]');
    expect(replay).toHaveBeenCalledTimes(outcome === 'cancelled' ? 0 : 1);
    expect(ctrl.panelState.workspace).toBe(before);
    expect(ctrl.panelState.storyReplay).toBeUndefined();
    expect(root.querySelector('[data-story-directory-entry="' + entry + '"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('[data-story-gate]')).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    if (outcome === 'cancelled') expect(toast).not.toHaveBeenCalled();
    else expect(toast).toHaveBeenCalledWith(expect.stringContaining('重读失败'), 'error');
  },
);

it('routes a real accepted replay once and returns to the Story overview on completion', () => {
  const { ctrl, game, root, click } = setup();
  const navigate = vi.spyOn(ctrl, 'navigateToService');
  click('[data-story-gate-confirm]');
  ctrl.flushUIUpdates();
  expect(navigate).toHaveBeenCalledTimes(1);
  expect(navigate).toHaveBeenCalledWith('game', false);
  const replay = ctrl.panelState.storyReplay;
  expect(replay).toMatchObject({ entryId: entry, owner: null, context: { type: 'area', areaId: area } });
  const replayId = replay!.replayId!;
  expect(root.querySelector('[data-story-replay-id="' + replayId + '"]')).not.toBeNull();
  const active = game.story.getReplayPlaybackView(replayId);
  expect(ctrl.commands.continueReplayStory(replayId, active!.token!)).toMatchObject({ success: true, finished: true });
  ctrl.flushUIUpdates();
  expect(ctrl.panelState.workspace).toMatchObject({ type: 'story', selectedEntryId: entry, mode: 'overview' });
});



it('routes an accepted character replay once to the exact conversation owner', () => {
  const { ctrl, game, root, click } = setup("base:variant:hoshino");
  const navigate = vi.spyOn(ctrl.contactsPage, 'open');
  const activate = vi.spyOn(game.story, 'activateOwner');
  click('[data-story-gate-confirm]');
  ctrl.flushUIUpdates();
  expect(navigate).toHaveBeenCalledTimes(1);
  expect(navigate).toHaveBeenCalledWith("base:variant:hoshino", false);
  const replayId = ctrl.panelState.storyReplay?.replayId;
  expect(replayId).toBeTruthy();
  expect(game.story.getReplayPlaybackView(replayId!)?.runId).toBe(ctrl.panelState.storyReplay?.runId);
  expect(ctrl.committedWorkspaceRoute()).toEqual({kind:'contacts'});
  expect(ctrl.panelState.workspace).toMatchObject({type:'contacts',selectedVariantId:"base:variant:hoshino",conversationVariantId:"base:variant:hoshino"});
  expect(activate.mock.calls.filter(([id,channel])=>id==="base:variant:hoshino"&&!channel)).toHaveLength(0);
  expect(root.querySelector("[data-chat-owner=\"base:variant:hoshino\"][data-story-replay-id=\"" + replayId + '"]')).not.toBeNull();
});

it('keeps the mounted Next Story when it refuses departure to inventory',()=>{
  const {ctrl,game,root,before,click}=setup();
  const original=root.firstElementChild,route=ctrl.committedWorkspaceRoute(),trail=ctrl.panelState.workspaceNavigation;
  const mayClose=vi.spyOn(ctrl.storyPage,'mayCloseWorkspace').mockReturnValue(false);
  const render=vi.spyOn(ctrl,'render'),activate=vi.spyOn(game.story,'activateOwner');
  ctrl.topbarActionHost().navigate('inventory');
  expect(mayClose).toHaveBeenCalledTimes(1);
  expect(ctrl.committedWorkspaceRoute()).toEqual(route);
  expect(ctrl.panelState.workspaceNavigation).toBe(trail);
  expect(ctrl.panelState.workspace).toBe(before);
  expect(root.firstElementChild).toBe(original);
  expect(render).not.toHaveBeenCalled();expect(activate).not.toHaveBeenCalled();
  click('.story-gate-cancel');
  expect(root.querySelector('[data-story-gate]')).toBeNull();
});

it('temporarily visits Next settings and returns to the actual story confirmation',()=>{
  const {ctrl,root,before,click}=setup();
  const route=ctrl.committedWorkspaceRoute(),gate=ctrl.panelState.storyGate;
  // Atlas entry belongs only to the area root. Settings is a temporary
  // service visit; unlike inventory it need not close the source story.
  expect(root.querySelector('[data-topbar-action="world-lines"]')).toBeNull();
  ctrl.topbarActionHost().navigate('settings');
  expect(ctrl.committedWorkspaceRoute()).toEqual({kind:'service',page:'settings'});
  expect(root.querySelector('[data-next-settings-page]')).toBeTruthy();
  ctrl.topbarActionHost().navigate('game');
  expect(ctrl.committedWorkspaceRoute()).toEqual(route);
  expect(ctrl.panelState.workspace).toBe(before);
  expect(ctrl.panelState.storyGate).toBe(gate);
  expect(root.querySelector('[data-story-gate]')).toBeTruthy();
  click('.story-gate-cancel');
  expect(root.querySelector('[data-story-gate]')).toBeNull();
});

it('requests one cancellation for an unfinished replay, stays until its event, and does not auto-open the bag',async()=>{
  const {ctrl,game,click}=setup("base:variant:hoshino");
  click('[data-story-gate-confirm]');ctrl.flushUIUpdates();
  const replay=ctrl.panelState.storyReplay!;
  expect(game.story.getReplayPlaybackView(replay.replayId!)?.runId).toBe(replay.runId);
  ctrl.openStoryWorkspace();ctrl.render();
  const cancel=vi.spyOn(game.story,'cancelReplayStory');
  ctrl.topbarActionHost().navigate('inventory');await Promise.resolve();ctrl.flushUIUpdates();
  expect(cancel).toHaveBeenCalledTimes(1);expect(cancel).toHaveBeenCalledWith(replay.replayId);
  expect(ctrl.committedWorkspaceRoute().kind).toBe('story');
  expect(ctrl.panelState.storyReplay).toBeUndefined();
  ctrl.topbarActionHost().navigate('inventory');
  expect(ctrl.committedWorkspaceRoute()).toEqual({kind:'service',page:'inventory'});
});

it('retires a still-live replay when re-entering the same in-memory run',async()=>{
  const {game,ctrl,click}=setup("base:variant:hoshino");
  click('[data-story-gate-confirm]');ctrl.flushUIUpdates();
  const id=ctrl.panelState.storyReplay!.replayId!;
  expect(game.story.getReplayPlaybackView(id)?.runId).toBe(ctrl.panelState.storyReplay!.runId);
  const cancel=vi.spyOn(game.story,'cancelReplayStory');
  await ctrl.enterInit(init);
  expect(cancel).toHaveBeenCalledTimes(1);expect(cancel).toHaveBeenCalledWith(id);
  expect(ctrl.panelState.storyReplay).toBeUndefined();
});

it('opens the Next HUD bag once without mounting an intermediate return page',()=>{
  const {ctrl,root}=setup();
  const mayClose=vi.spyOn(ctrl.storyPage,'mayCloseWorkspace');
  const button=root.querySelector<HTMLButtonElement>('[data-next-game-hud] [data-service="inventory"]');
  expect(button).not.toBeNull();button!.click();
  expect(mayClose).toHaveBeenCalledTimes(1);
  expect(ctrl.committedWorkspaceRoute()).toEqual({kind:'service',page:'inventory'});
  expect(root.querySelector('[data-next-inventory-page]')).not.toBeNull();
});

it('0874 actual Base Shiroko card stays Next for a formal area story channel',()=>{
  localStorage.clear();
  const game=new GameInstance();
  game.init([structuredClone(defaultDatapack)]);
  game.inits.startNewGame(init);game.storyService.resetPlayback();
  game.mutations.acquireCharacter("base:variant:shiroko",'story');
  const root=document.body.appendChild(document.createElement('main')),ctrl=new UIController(game,root);
  cleanup.push(()=>{ctrl.destroy();game.dispose();root.remove();localStorage.clear();});
  ctrl.mount();ctrl.commands.stop();ctrl.render();
  const click=(selector:string)=>{
    const element=root.querySelector<HTMLElement>(selector);
    expect(element,selector).not.toBeNull();element!.click();
  };
  click('[data-workspace-navigation="contacts"]');
  click("[data-select-variant=\"base:variant:shiroko\"]");
  expect(ctrl.gamePageRenderer).toBe('next');
  const owner="base:variant:shiroko";
  if(!game.story.getPlaybackView(owner).runId)expect(ctrl.commands.triggerAffectionPush(owner).success).toBe(true);
  // The original authored contact scene has a real entryCard. Reveal it using
  // the actual public playback commands, then activate the mounted card.
  for(let n=0;n<12;n++){
    const playback=game.story.getPlaybackView(owner);
    if(playback.phase==='input')break;
    if(!playback.token)throw Error('no current story token: '+playback.phase);
    if(playback.phase==='typing'||playback.phase==='thinking')ctrl.commands.accelerateStoryPresentation(owner,playback.token);
    else if(playback.phase==='continue')ctrl.commands.continueStory(owner,playback.token);
  }
  ctrl.refreshChatPanel();
  expect(root.querySelector("[data-chat-owner=\"base:variant:shiroko\"] [data-story-card-token]")).not.toBeNull();
  click("[data-chat-owner=\"base:variant:shiroko\"] [data-story-card-token]");
  expect(ctrl.panelState.storyGate?.storyId).toBe('base:activestory:shiroko_drink');
  click('[data-story-gate-confirm]');
  ctrl.flushUIUpdates();ctrl.render();
  const replay=ctrl.panelState.storyReplay;
  expect(replay).toMatchObject({entryId:'base:activestory:shiroko_drink',owner:null,isReplay:false});
  expect(replay?.replayId).toBeTruthy();
  expect(game.story.getReplayPlaybackView(replay!.replayId!)?.runId).toBe(replay?.runId);
  console.info('0872 CARD BASELINE',JSON.stringify({renderer:ctrl.gamePageRenderer,route:ctrl.panelState.workspaceNavigation?.current,channel:replay?.replayId,run:replay?.runId,owner:replay?.owner,formal:replay?.isReplay===false,area:game.getView().currentAreaId,pane:!!root.querySelector('[data-story-replay-id="'+replay!.replayId+'"]')}));

  expect(ctrl.gamePageRenderer).toBe('next');
  expect(root.querySelector('[data-story-replay-id="'+replay!.replayId+'"]')).not.toBeNull();
});
it.each([null,"base:variant:hoshino"] as const)('0873/0875 accepted independent replay for owner %s stays Next',owner=>{
  const {ctrl,game,root,click}=setup(owner);

  expect(ctrl.gamePageRenderer).toBe('next'); // Story directory is now an actual native page.
  click('[data-story-gate-confirm]');ctrl.flushUIUpdates();ctrl.render();
  const replay=ctrl.panelState.storyReplay!;
  expect(replay.isReplay).toBe(true);
  expect(replay.owner).toBe(owner);
  expect(game.story.getReplayPlaybackView(replay.replayId!)?.runId).toBe(replay.runId);
  expect(root.querySelector('[data-chat-owner="'+(owner??'')+'"][data-story-replay-id="'+replay.replayId+'"]')).not.toBeNull();
  console.info('0872 REPLAY BASELINE',JSON.stringify({owner,renderer:ctrl.gamePageRenderer,route:ctrl.panelState.workspaceNavigation?.current,channel:replay.replayId,run:replay.runId}));
  expect(ctrl.gamePageRenderer).toBe('next');
});
it('projects a real replay in a different Area without travelling or exposing ordinary actions',()=>{
  const sceneArea='base:area:schale_library';
  const {ctrl,game,root,click}=setup(null,sceneArea);
  const physical=game.getView().currentAreaId;
  expect(physical).not.toBe(sceneArea);
  click('[data-story-gate-confirm]');ctrl.flushUIUpdates();ctrl.render();
  expect(game.getView().currentAreaId).toBe(physical);
  expect(ctrl.panelState.storyReplay?.context).toEqual({type:'area',areaId:sceneArea});
  const page=root.querySelector('[data-next-area-page]')!;
  expect(page.getAttribute('data-next-area-id')).toBe(sceneArea);
  expect(page.querySelector('[data-area-workspace-open]')).toBeNull();
  const channel=ctrl.panelState.storyReplay!.replayId!;
  expect(page.querySelector('[data-story-replay-id="'+channel+'"]')).not.toBeNull();
  ctrl.refreshChatPanel();ctrl.flushUIUpdates();
  expect(root.querySelector('[data-next-area-id]')?.getAttribute('data-next-area-id')).toBe(sceneArea);
  expect(game.getView().currentAreaId).toBe(physical);
  expect(ctrl.commands.continueReplayStory(channel,game.story.getReplayPlaybackView(channel)!.token!)).toMatchObject({success:true,finished:true});
  ctrl.flushUIUpdates();
  expect(root.querySelector('[data-next-story-workspace]')).not.toBeNull();
  expect(game.getView().currentAreaId).toBe(physical);
});