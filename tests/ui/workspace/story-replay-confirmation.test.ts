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

function setup(owner: 'Hoshino' | null = null) {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const game = new GameInstance();
  const base = structuredClone(defaultDatapack);
  game.init([{
    ...base,
    stories: [...base.stories ?? [], {
      id: story, initId: init, hierarchyString: path, name: 'Hold this position',
      startContext: owner ? { type: 'chara', characterId: owner } : { type: 'area', areaId: area }, stages: { one: { advance: 'input' } },
      nodes: [{ id: 'page', type: 'talklet', stageId: 'one', content: { kind: 'narration', text: 'Replay conversation' } }],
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
  const { ctrl, root, click } = setup('Hoshino');
  const navigate = vi.spyOn(ctrl, 'openContactsWorkspace');
  click('[data-story-gate-confirm]');
  ctrl.flushUIUpdates();
  expect(navigate).toHaveBeenCalledTimes(1);
  expect(navigate).toHaveBeenCalledWith('Hoshino', false);
  const replayId = ctrl.panelState.storyReplay?.replayId;
  expect(replayId).toBeTruthy();
  expect(root.querySelector('[data-chat-owner="Hoshino"][data-story-replay-id="' + replayId + '"]')).not.toBeNull();
});
