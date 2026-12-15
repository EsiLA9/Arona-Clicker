import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { and } from '../../src/engine/types';
import type { Effect } from '../../src/engine/types/expression';

const games:GameInstance[] = [];
const ROOT = 'test:story:ending', A = 'test:activestory:first', B = 'test:activestory:other', GOLD = 'test:currency:reward';
const EXTRA = 'test:currency:bonus';
const pack = (first:Effect[]) => ({
  ...structuredClone(defaultDatapack),
  stories:[...structuredClone(defaultDatapack.stories ?? []), {
    id:ROOT, name:'Ending', startContext:{type:'area' as const,areaId:'base:area:schale_main'},
    stages:{one:{advance:'input' as const}},
    nodes:[{type:'talklet' as const,id:'voice',stageId:'one',content:{kind:'narration' as const,text:'this is a real last page'}}],
  }],
  activeStories:[...structuredClone(defaultDatapack.activeStories ?? []), {
    id:A, storyId:ROOT, availableInits:[], activation:{kind:'active' as const},
    triggerCondition:and(), replayable:true, completionReward:{first,repeat:[{op:'addResource' as const,target:GOLD,value:2}]},
    reactions:[{id:'after-this-entry',on:{kind:'story' as const,storyId:ROOT},
      effects:[{op:'addResource' as const,target:'test:currency:later-reaction',value:1}]}],
  }, {
    id:B, storyId:ROOT, availableInits:[], activation:{kind:'active' as const},
    triggerCondition:and(), replayable:true, completionReward:{
      first:[{op:'addResource' as const,target:GOLD,value:70}], repeat:[{op:'addResource' as const,target:GOLD,value:3}],
    },
  }],
});

afterEach(() => {
  for (const game of games.splice(0)) game.dispose();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function start(first:Effect[] = [{op:'addResource',target:GOLD,value:7}]) {
  const game = new GameInstance();
  game.init([pack(first)]);
  games.push(game);
  const commands = createGameCommands(game);
  return { game, commands };
}

function reachEnd(owner: ReturnType<typeof start>, entryId = A) {
  const opened = owner.commands.startCardStory(entryId,null);
  expect(opened.success).toBe(true);
  const view = owner.game.story.getPlaybackView(null);
  expect(view).toMatchObject({phase:'continue'});
  const ended = owner.commands.continueStory(null,view.token!);
  return { ended, token:view.token! };
}

it('commits reward, exact entry, story eligibility and notification evidence before rendering', () => {
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const play = start();
  const {game,commands} = play;
  const observer = vi.fn();
  game.eventBus.observe('storyCompleted',event => {
    if (event.entryId !== A) return;
    expect(game.state.resources[GOLD]).toBe(7);
    expect(game.state.storyLog.find(row => row.entryId === A)).toMatchObject({ wasFirst:true, settlementStoryId:ROOT });
    throw Error('first visual observer');
  });
  game.eventBus.observe('storyCompleted',observer);

  const {ended,token} = reachEnd(play);
  expect(ended).toMatchObject({
    success:true, finished:true, completed:{entryId:A,settlementStoryId:ROOT},
    settlement:{status:'committed',notificationWarnings:[{message:'first visual observer'}]},
  });
  expect(observer).toHaveBeenCalledTimes(1);
  expect(game.state.resources['test:currency:later-reaction']).toBeUndefined();
  expect(game.state.storyEntryReads?.[A]).toBe('completed');
  expect(game.state.storyEntryReads?.[B]).toBeUndefined();
  const repeated = commands.continueStory(null, token);
  expect(repeated).toMatchObject({success:true,finished:true,settlement:{status:'committed',replayed:true}});
  expect(commands.submitStoryInput(null,token,'new-choice')).toEqual({success:false,error:'StepConflict'});
  expect(observer).toHaveBeenCalledTimes(1);
  const second = reachEnd(play,B);
  expect(second.ended).toMatchObject({settlement:{status:'committed',result:{entryId:B,wasFirst:false}}});
  expect(game.state.resources[GOLD]).toBe(10);
  expect(game.state.resources['test:currency:later-reaction']).toBe(1);
  expect(game.state.storyLog.filter(row => row.settlementStoryId === ROOT)).toHaveLength(2);

  const replay = commands.replayStory(A,null);
  if (!replay.success || !replay.replayId) throw Error('Replay unavailable');
  const replayView = game.story.getReplayPlaybackView(replay.replayId)!;
  expect(commands.continueReplayStory(replay.replayId,replayView.token!)).toMatchObject({success:true,finished:true});
  expect(game.state.resources[GOLD]).toBe(10);
  expect(game.state.resources['test:currency:later-reaction']).toBe(1);
  expect(game.state.storyLog.filter(row => row.settlementStoryId === ROOT)).toHaveLength(2);
});

it('rolls back a failing multiaward preparation and resumes only the terminal result', () => {
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const play = start([{op:'addResource',target:GOLD,value:7},{op:'addResource',target:EXTRA,value:2}]);
  const {game,commands} = play;
  const fault = game.eventBus.on('resourceChanged',event => {
    if (event.resource === EXTRA) throw Error('second award rule failed');
  });
  const {ended,token} = reachEnd(play);
  expect(ended).toMatchObject({success:true,finished:true,settlement:{
    status:'rejected',category:'rule-fault',diagnostic:{message:'second award rule failed'},
  }});
  expect(game.state.resources[GOLD]).toBeUndefined();
  expect(game.state.resources[EXTRA]).toBeUndefined();
  expect(game.state.storyLog.some(row=>row.entryId===A)).toBe(false);
  expect(game.state.storyEntryReads?.[A]).toBe('read');
  const waiting = game.story.getPlaybackView(null);
  expect(waiting).toMatchObject({phase:'continue',error:'second award rule failed'});
  expect(waiting.token).not.toBe(token);
  fault();
  const resumed = commands.continueStory(null,waiting.token!);
  expect(resumed).toMatchObject({settlement:{status:'committed',result:{wasFirst:true}}});
  expect(game.state.resources[GOLD]).toBe(7);
  expect(game.state.resources[EXTRA]).toBe(2);
});

it('resumes only the failed presentation step after save and reopening', () => {
  vi.useFakeTimers();
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const first: Effect[] = [
    {op:'addResource',target:GOLD,value:7},
    {op:'showChatText',target:'opened',value:{text:'visible already'}},
    {op:'showChatText',target:'damaged',value:{text:'resume this step'}},
    {op:'addResource',target:EXTRA,value:2},
  ];
  const play = start(first);
  const {game,commands} = play;
  const original = game.storyPresentation.execute.bind(game.storyPresentation);
  const presentation = vi.spyOn(game.storyPresentation,'execute').mockImplementation((action,source) => {
    if (action.kind === 'overlay' && action.command.command === 'show' && action.command.id === 'damaged') {
      return {status:'rejected',error:'display fault'};
    }
    return original(action,source);
  });
  const {ended} = reachEnd(play);
  if (!ended.success || !ended.finished || ended.settlement?.status !== 'committed') throw Error('Expected award to commit');
  expect(presentation).toHaveBeenCalledTimes(2);
  expect(game.state.resources).toMatchObject({[GOLD]:7,[EXTRA]:2});
  const recovery = game.story.getPlaybackView(null);
  expect(recovery).toMatchObject({phase:'continue',error:'display fault'});
  expect(commands.continueStory(null,recovery.token!)).toMatchObject({settlement:{status:'committed',replayed:true}});
  expect(game.story.getPlaybackView(null).token).not.toBe(recovery.token);
  expect(presentation).toHaveBeenCalledTimes(3); // the successful overlay is not re-executed
  const saved = game.save();
  expect(saved.storyPlayback?.global.finishing).toMatchObject({
    phase:'committed',operationId:ended.settlement.operationId,
    pendingPresentation:{nextIndex:2,issue:'display fault',retry:2},
  });

  const reopened = start(first);
  const resumedEffect = vi.spyOn(reopened.game.storyPresentation,'execute');
  const repeatedCommit = vi.fn();
  reopened.game.eventBus.observe('storyCompleted', repeatedCommit);
  reopened.game.load(saved, {strictResume:true});
  const waiting = reopened.game.story.getPlaybackView(null);
  expect(waiting).toMatchObject({phase:'continue',error:'display fault'});
  expect(reopened.commands.continueStory(null,waiting.token!)).toMatchObject({
    settlement:{status:'committed',replayed:true,operationId:ended.settlement.operationId},
  });
  vi.advanceTimersByTime(361);
  expect(resumedEffect).toHaveBeenCalledTimes(1);
  expect(resumedEffect.mock.calls[0]?.[0]).toMatchObject({kind:'overlay',command:{id:'damaged'}});
  expect(reopened.game.state.resources).toMatchObject({[GOLD]:7,[EXTRA]:2});
  expect(reopened.game.state.storyLog.filter(row=>row.entryId===A)).toHaveLength(1);
  expect(reopened.game.story.getPlaybackView(null).entries.filter(row => row.kind === 'reward')).toHaveLength(2);
  expect(repeatedCommit).not.toHaveBeenCalled();
});

it('hands an accepted personal completion to its durable tail without starting it before the first ending releases', async () => {
  vi.spyOn(console,'debug').mockImplementation(()=>{});
  const owner = 'Shiroko';
  const TAIL = 'test:story:tail';
  const ENTRY = 'test:passivestory:tail';
  const base = pack([{op:'addResource',target:GOLD,value:7}]);
  const game = new GameInstance();
  game.init([{
    ...base,
    stories:[...base.stories,{id:TAIL,name:'After the letter',startContext:{type:'chara',characterId:owner},
      stages:{one:{advance:'input'}},nodes:[{id:'tail',type:'talklet',stageId:'one',content:{kind:'narration',text:'The promised tail.'}}]}],
    passiveStories:[...(base.passiveStories ?? []),{id:ENTRY,storyId:TAIL,owner,availableInits:[],triggerCondition:and(),
      activation:{kind:'affection',when:{kind:'after-story',storyId:ROOT}}}],
  }]);
  games.push(game);
  const command = createGameCommands(game);
  expect(command.startActiveStory(A,owner).success).toBe(true);
  const entered = game.story.getPlaybackView(owner);
  const observed = vi.fn();
  game.eventBus.observe('storyTriggered', observed);
  const settled = command.continueStory(owner,entered.token!);
  expect(settled).toMatchObject({settlement:{status:'committed'}});
  expect(game.state.storyEffectStarts).toMatchObject([{entryId:ENTRY,owner}]);
  expect(observed).not.toHaveBeenCalled();
  await Promise.resolve();
  expect(game.story.getCurrentStoryId(owner)).toBe(ENTRY);
  expect(observed).toHaveBeenCalledTimes(1);
  expect(game.state.storyEffectStarts).toEqual([]);
  expect(game.state.resources[GOLD]).toBe(7);
});
