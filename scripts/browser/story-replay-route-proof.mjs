/** Browser proof for the official Story directory replay confirmation (0660). */
import assert from 'node:assert/strict';

const entry = 'base:activestory:proof_replay_route';
const story = 'base:story:proof_replay_route';
const init = 'base:init:schale_office';
const area = 'base:area:schale_main';
const path = 'Replay proof/Original chapter';
const ids = ['@hierarchy/Replay proof', '@hierarchy/' + path];
const node = (name, value) => '[' + name + (value ? '=' + JSON.stringify(value) : '') + ']';
const row = node('data-story-directory-entry', entry);
const trigger = node('data-replay-story', entry);
const confirm = node('data-story-gate-confirm');
const gate = node('data-story-gate');

export async function runStoryReplayRouteProof({ evaluate, wait, clickVisible, onCharacter, onReplay, crossInit=false }) {
  const replayArea=crossInit?'base:area:millennium_canteen':area;
  // Development fixture only: create two folders and record the initial read.
  // The player-facing directory, button, modal, fault handling and route are live.
  await evaluate(`(async () => {
    const [{ defaultDatapack }, { GameInstance }, { UIController }, { and }] = await Promise.all([
      import('/src/arona-clicker/content/default-datapack.ts'),
      import('/src/arona-clicker/runtime/runtime-game-instance.ts'),
      import('/src/ui/controller/controller.ts'),
      import('/src/engine/types/index.ts'),
    ]);
    __ui.destroy();
    const root = document.querySelector('#app');
    root.replaceChildren();
    const base = structuredClone(defaultDatapack);
    const game = new GameInstance();
    game.init([{...base,
      stories: [...(base.stories ?? []), {
        id: ${JSON.stringify(story)}, initId: ${JSON.stringify(init)}, hierarchyString: ${JSON.stringify(path)}, name: 'Replay route proof',
        startContext: { type:'area', areaId:${JSON.stringify(replayArea)} }, stages: { one:{advance:'input'} },
        nodes: [{ id:'page', type:'talklet', stageId:'one', content:{kind:'narration', text:'Replay route proof dialogue'} }],
      }],
      activeStories: [...(base.activeStories ?? []), {
        id:${JSON.stringify(entry)}, storyId:${JSON.stringify(story)}, availableInits:[${JSON.stringify(init)}], activation:{kind:'active'},
        triggerCondition:and(), replayable:true, directoryPlacements:[{initId:${JSON.stringify(init)}, hierarchyString:${JSON.stringify(path)}}],
      }],
    }]);
    game.inits.startNewGame(${JSON.stringify(init)});
    const ctrl = new UIController(game, root);
    const initial = ctrl.commands.startCardStory(${JSON.stringify(entry)}, null);
    if (!initial.success) throw Error('Fixture did not start');
    const first = ctrl.commands.continueStory(null, game.story.getPlaybackView(null).token);
    if (!first.success || !first.finished) throw Error('Fixture did not finish');
    ctrl.mount();
    ctrl.openStoryWorkspace();
    ctrl.render();
    const run = game.story.replayStory.bind(game.story);
    globalThis.replayProof = { ctrl, game, run, back: [], calls: 0 };
    const nav = ctrl.navigateToService.bind(ctrl);
    ctrl.navigateToService = (...args) => { replayProof.back.push(args); return nav(...args); };
    game.story.replayStory = (...args) => {
      replayProof.calls++;
      if (!replayProof.deny) return run(...args);
      game.eventBus.emit({ type:'storyTriggered', storyId:${JSON.stringify(entry)}, owner:null, runId:'before-rejection',
        replayId:'uncommitted-space', isReplay:true, isolated:true, context:{type:'area', areaId:${JSON.stringify(replayArea)}} });
      return { success:false, error:'PlaybackFailed', storyId:${JSON.stringify(entry)} };
    };
    addEventListener('pagehide', () => { ctrl.destroy(); game.dispose(); }, { once:true });
  })()`);

  await onCharacter?.();
  const find = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
  for (let i = 0; i < ids.length; i++) await clickVisible(node('data-story-nav', ids.slice(0, i + 1).map(encodeURIComponent).join(':')));
  await clickVisible(row);
  await clickVisible(trigger);
  assert.ok(await evaluate(`!!${find(gate)}`));
  await evaluate('replayProof.deny = true');
  await clickVisible(confirm);
  await wait(() => evaluate(`!${find(gate)} && document.body.innerText.includes('重读失败')`), 'rejected replay did not report failure');
  const rejected = await evaluate(`({
    path:replayProof.ctrl.panelState.workspace?.navPath,
    selection:${find(row)}?.getAttribute('aria-pressed'),
    route:replayProof.ctrl.panelState.workspaceNavigation.current.kind,
    moves:replayProof.back.length,
    calls:replayProof.calls,
  })`);
  assert.deepEqual(rejected, { path:ids, selection:'true', route:'story', moves:0, calls:1 });

  await clickVisible(trigger);
  await clickVisible('.story-gate-cancel');
  assert.equal(await evaluate('replayProof.calls'), 1);
  assert.equal(await evaluate(`${find(row)}?.getAttribute('aria-pressed')`), 'true');

  await evaluate('replayProof.deny = false');
  await clickVisible(trigger);
  await clickVisible(confirm);
  const replay = await wait(() => evaluate(`replayProof.ctrl.panelState.storyReplay?.replayId && document.querySelector(
    '[data-story-replay-id="' + replayProof.ctrl.panelState.storyReplay.replayId + '"]') && replayProof.ctrl.panelState.storyReplay.replayId`), 'no accepted replay chat');
  assert.ok(replay);
  await onReplay?.();
  assert.deepEqual(await evaluate('replayProof.back'), [['game', false]]);
  await evaluate(`(() => {
    const { ctrl, game } = replayProof, channel = ${JSON.stringify(replay)};
    return ctrl.commands.continueReplayStory(channel, game.story.getReplayPlaybackView(channel).token);
  })()`);
  await wait(() => evaluate('replayProof.ctrl.panelState.workspace?.type === "story" && replayProof.ctrl.panelState.storyReplay?.completed'),
    'completion did not restore overview');
  console.log('Native Story replay route: rejected and cancelled stay in the same deep directory; accepted routes once and returns on completion.');
}
