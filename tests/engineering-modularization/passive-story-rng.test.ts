import { afterEach,expect,it,vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { and } from '../../src/engine/types';
import type { PassiveStoryEntry } from '../../src/data-services/contracts/story-entry';
import type { StoryDef } from '../../src/data-services/contracts/story';
const owner = 'Shiroko';
const init = 'base:init:schale_office';
const basis = {ruleVersion:'fixture',effectiveDigest:'passive-fixture',assetDigest:'art',materialDigest:'source'};
const games:GameInstance[] = [];
afterEach(()=>{for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks();});
function prepare(newGame:boolean) {
  vi.spyOn(console,'debug').mockImplementation(()=>{});
  const storyId = (idx:number)=>'test:story:passive-rng-' + idx;
  const stories:StoryDef[] = [0,1,2].map(idx=>({
    id:storyId(idx),name:'Passive lottery '+idx,startContext:{type:'chara',characterId:owner},
    stages:{one:{advance:'input'}},nodes:[{type:'talklet',id:'read',stageId:'one',content:{kind:'narration',text:'same seeded intake'}}],
  }));
  const entries:PassiveStoryEntry[] = stories.map((story,idx)=>({
    id:'test:passivestory:passive-rng-' + idx,storyId:story.id,availableInits:[init],owner,
    triggerCondition:and(),activation:{kind:'random',weight:idx+1,repeatable:true},
  }));
  const pack = structuredClone(defaultDatapack);
  const game = new GameInstance();
  game.init([{...pack,stories:[...(pack.stories ?? []),...stories],
    passiveStories:[...(pack.passiveStories ?? []),...entries]}],{enterDefaultInit:false});
  if (newGame) expect(game.inits.startNewGame(init)).toBe(true);
  games.push(game);
  return {game,command:createGameCommands(game)};
}
function reveal({game,command}:ReturnType<typeof prepare>) {
  const result = command.triggerPassiveStory(init,owner);
  expect(result.success).toBe(true);
  const active = game.story.getCurrentStoryId(owner);
  expect(active).toMatch(/^test:passivestory:passive-rng-/);
  return active;
}
function close({game,command}:ReturnType<typeof prepare>) {
  const view = game.story.getPlaybackView(owner);
  expect(command.continueStory(owner,view.token!)).toMatchObject({success:true,finished:true});
  expect(game.story.getCurrentStoryId(owner)).toBeNull();
}
it('advances only a successfully opened world-local passive draw and continues its exact next raw word after v4',()=>{
  const live = prepare(true);
  // Latency and any presentation sampling must not choose the weighted Entry.
  const random = vi.spyOn(Math,'random').mockImplementation(()=>{throw Error('passive draw used ambient entropy');});
  const first = reveal(live);
  expect(live.game.state.passiveDrawCursor).toBe(1);
  expect(live.command.triggerPassiveStory(init,owner)).toMatchObject({success:false,error:'AlreadyActive'});
  expect(live.command.triggerPassiveStory('wrong-world',owner)).toMatchObject({success:false});
  expect(live.game.state.passiveDrawCursor).toBe(1);
  close(live);
  random.mockRestore();

  const checkpoint = live.game.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:12},()=>null);
  if (checkpoint.status !== 'captured') throw Error(JSON.stringify(checkpoint));
  const selected = checkpoint.checkpoint.worlds[0]!;
  expect(JSON.stringify(selected)).toContain('ac-passive-pool-v1');
  const fresh = prepare(false);
  const plan = fresh.game.prepareCurrentRestore(JSON.stringify(checkpoint.checkpoint),basis,{kind:'manual-import'},()=>null);
  if (plan.status !== 'ready') throw Error(JSON.stringify(plan));
  fresh.game.installCurrentRestore(plan.plan);
  fresh.game.resumeAfterAuthoring(false);
  expect(fresh.game.state.passiveDrawCursor).toBe(1);
  expect(fresh.game.running).toBe(false);
  const next = reveal(live);
  expect(reveal(fresh)).toBe(next);
  expect(live.game.state.passiveDrawCursor).toBe(2);
  expect(fresh.game.state.passiveDrawCursor).toBe(2);
  expect(first).toBeTruthy();
});

it('a mandatory start fault consumes no passive random word; the commit publishes the cursor and session together', () => {
  const fixture = prepare(true);
  const { game, command } = fixture;
  const state = structuredClone(game.state);
  const event = vi.fn();
  game.eventBus.observe('storyTriggered', event);
  const fault = game.eventBus.on('storyTriggered', () => { throw Error('passive necessary start failed'); });
  expect(command.triggerPassiveStory(init, owner)).toMatchObject({ success: false, error: 'PlaybackFailed', detail: 'passive necessary start failed' });
  expect(game.state).toEqual(state);
  expect(game.story.getCurrentStoryId(owner)).toBeNull();
  expect(event).not.toHaveBeenCalled();
  fault();
  const observedCursor: number[] = [];
  game.eventBus.observe('storyTriggered', row => {
    if (row.owner === owner) observedCursor.push(game.state.passiveDrawCursor!);
  });
  const actual = reveal(fixture);
  expect(actual).toMatch(/^test:passivestory:passive-rng-/);
  expect(event).toHaveBeenCalledTimes(1);
  expect(observedCursor).toEqual([1]);
});
