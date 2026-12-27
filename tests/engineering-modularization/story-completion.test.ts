import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { and, Expr, value } from '../../src/engine/types';
import type { Effect } from '../../src/engine/types/expression';

const games:GameInstance[] = [];
const ROOT = 'test:story:ending', A = 'test:activestory:first', B = 'test:activestory:other', GOLD = 'test:resource:reward';
const EXTRA = 'test:resource:bonus';
const pack = (first:Effect[]) => ({
  ...structuredClone(defaultDatapack),
  resourceDefinitions: [...(defaultDatapack.resourceDefinitions ?? []),
    ...[GOLD, EXTRA, 'test:resource:later-reaction'].map(resourceId => ({ resourceId, label: resourceId }))],
  stories:[...structuredClone(defaultDatapack.stories ?? []), {
    id:ROOT, name:'Ending', startContext:{type:'area' as const,areaId:'base:area:schale_main'},

    nodes:[{type:'talklet' as const,id:'voice',content:{kind:'narration' as const,text:'this is a real last page'}}],
  }],
  activeStories:[...structuredClone(defaultDatapack.activeStories ?? []), {
    id:A, storyId:ROOT, availableInits:[], activation:{kind:'active' as const},
    triggerCondition:and(), replayable:true, completionReward:{first,repeat:[{op:'addResource' as const,target:GOLD,value:2}]},
    reactions:[{id:'after-this-entry',on:{kind:'story' as const,storyId:ROOT},
      effects:[{op:'addResource' as const,target:'test:resource:later-reaction',value:1}]}],
  }, {
    id:B, storyId:ROOT, availableInits:[], activation:{kind:'active' as const},
    triggerCondition:and(), replayable:true, completionReward:{
      first:[{op:'addResource' as const,target:GOLD,value:70}], repeat:[{op:'addResource' as const,target:GOLD,value:3}],
    },
  }],
});

it('keeps reading progress private across a mid-Entry save until the final confirmation',()=>{
  const original=start();
  expect(original.commands.startCardStory(A,null)).toMatchObject({success:true});
  const saved=original.game.save();
  const restored=start();
  restored.game.load(saved,{strictResume:true});
  const {game,commands}=restored;
  expect(game.state.storyReadLogs?.[ROOT]).toBeUndefined();
  expect(game.state.storyEntryReads?.[A]).toBeUndefined();
  expect(game.state.storyLog).toHaveLength(0);
  const token=game.story.getPlaybackView(null).token!;
  expect(commands.continueStory(null,token)).toMatchObject({finished:true,settlement:{status:'committed'}});
  expect(game.state.storyReadLogs?.[ROOT]?.readTalkletIndexes).toEqual([0]);
  expect(game.state.storyEntryReads?.[A]).toBe('completed');
  expect(game.state.storyLog).toHaveLength(1);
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

function reachEnd(owner: ReturnType<typeof start>, entryId = A, ordinary = false) {
  const opened = ordinary ? owner.commands.startActiveStory(entryId,null) : owner.commands.startCardStory(entryId,null);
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
  expect(game.state.resources['test:resource:later-reaction']).toBeUndefined();
  expect(game.state.storyEntryReads?.[A]).toBe('completed');
  expect(game.state.storyEntryReads?.[B]).toBeUndefined();
  const repeated = commands.continueStory(null, token);
  expect(repeated).toMatchObject({success:true,finished:true,settlement:{status:'committed',replayed:true}});
  expect(commands.submitStoryInput(null,token,'new-choice')).toEqual({success:false,error:'StepConflict'});
  expect(observer).toHaveBeenCalledTimes(1);
  expect(commands.startActiveStory(A,null)).toMatchObject({success:false,error:'AlreadyCompleted'});
  expect(game.story.hasCompletedEntry(B)).toBe(false);
  const second = reachEnd(play,B,true);
  expect(second.ended).toMatchObject({settlement:{status:'committed',result:{entryId:B,wasFirst:true}}});
  expect(game.story.hasCompletedEntry(B)).toBe(true);
  expect(game.state.resources[GOLD]).toBe(77);
  expect(game.state.resources['test:resource:later-reaction']).toBe(1);
  expect(game.state.storyLog.filter(row => row.settlementStoryId === ROOT)).toHaveLength(2);

  const replay = commands.replayStory(A,null);
  if (!replay.success || !replay.replayId) throw Error('Replay unavailable');
  const replayView = game.story.getReplayPlaybackView(replay.replayId)!;
  expect(commands.continueReplayStory(replay.replayId,replayView.token!)).toMatchObject({success:true,finished:true});
  expect(game.state.resources[GOLD]).toBe(77);
  expect(game.state.resources['test:resource:later-reaction']).toBe(1);
  expect(game.state.storyLog.filter(row => row.settlementStoryId === ROOT)).toHaveLength(2);
  const saved = game.save();
  const reopened = start();
  reopened.game.load(saved, {strictResume:true});
  expect(reopened.game.story.hasCompletedEntry(A)).toBe(true);
  expect(reopened.game.story.hasCompletedEntry(B)).toBe(true);
  expect(reachEnd(reopened,A).ended).toMatchObject({settlement:{result:{entryId:A,wasFirst:false}}});
  expect(reopened.game.state.resources[GOLD]).toBe(79);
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
  expect(game.state.storyEntryReads?.[A]).toBeUndefined();
  expect(game.state.storyReadLogs?.[ROOT]).toBeUndefined();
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
  const owner = "base:variant:shiroko";
  const TAIL = 'test:story:tail';
  const ENTRY = 'test:passivestory:tail';
  const base = pack([{op:'addResource',target:GOLD,value:7}]);
  const game = new GameInstance();
  game.init([{
    ...base,
    stories:[...base.stories,{id:TAIL,name:'After the letter',startContext:{type:'chara',characterId:owner},
      nodes:[{id:'tail',type:'talklet',content:{kind:'narration',text:'The promised tail.'}}]}],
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

it('reopens a live child and settles each Entry once across a rejected parent ending', () => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const ROOT = 'test:story:nested-parent', CHILD = 'test:story:nested-child';
  const P = 'test:activestory:nested-parent', C = 'test:activestory:nested-child';
  const P_REWARD = 'test:resource:parent-pay', C_REWARD = 'test:resource:child-pay';
  const world = 'base:init:schale_office';
  const make = () => {
    const game = new GameInstance();
    games.push(game);
    const data = structuredClone(defaultDatapack);
    (data.resourceDefinitions ??= []).push(...[P_REWARD, C_REWARD].map(resourceId => ({ resourceId, label: resourceId })));
    const room = {type:'area',areaId:'base:area:schale_main'} as const;
    data.stories!.push({id:ROOT,name:'Parent',startContext:room,nodes:[
      {type:'click',id:'invite',interaction:{kind:'entryCard',card:{
        request:{entryId:C,entryType:'active',owner:null,intent:'card'},continuation:{returnFlags:['childDone']},
      }}},
      {type:'talklet',id:'from-child',requiresFlag:'childDone',content:{kind:'narration',text:'The child returned.'}},
    ]},{id:CHILD,name:'Child',startContext:room,nodes:[
      {type:'operation',id:'set-child',action:{kind:'localFlag',op:'set',name:'childDone',value:true}},
      {type:'talklet',id:'child-ending',content:{kind:'narration',text:'The child reached its ending.'}},
    ]});
    for (const [id,storyId,target,value] of [[P,ROOT,P_REWARD,7],[C,CHILD,C_REWARD,3]] as const) {
      data.activeStories!.push({id,storyId,availableInits:[world],activation:{kind:'active'},triggerCondition:and(),
        completionReward:{first:[{op:'addResource',target,value}]}});
    }
    game.init([data],{enterDefaultInit:false});
    return {game,command:createGameCommands(game)};
  };
  const live = make();
  expect(live.game.inits.startNewGame(world)).toBe(true);
  expect(live.command.startCardStory(P,null).success).toBe(true);
  expect(live.command.submitStoryInput(null,live.game.story.getPlaybackView(null).token!).success).toBe(true);
  const cursors = live.game.story.saveCursors();
  const channel = cursors.child?.playback.run?.source.replayId;
  expect(channel).toBeTruthy();
  expect(cursors.global.continuation).toMatchObject({state:'running',childHistoryId:cursors.child!.playback.run!.source.historyId});
  const basis = {ruleVersion:'fixture',effectiveDigest:'nested',materialDigest:'source',assetDigest:'asset'};
  const captured = live.game.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:10},()=>null);
  if (captured.status !== 'captured') throw Error(JSON.stringify(captured));
  const cold = make();
  const ready = cold.game.prepareCurrentRestore(JSON.stringify(captured.checkpoint),basis,{kind:'committed'},()=>null);
  if (ready.status !== 'ready') throw Error(JSON.stringify(ready));
  cold.game.installCurrentRestore(ready.plan);
  cold.game.resumeAfterAuthoring(false);
  const childView = cold.game.story.getReplayPlaybackView(channel!)!;
  expect(cold.command.continueReplayStory(channel!,childView.token!)).toMatchObject({settlement:{status:'committed'}});
  expect(cold.game.state.storyLog).toMatchObject([{entryId:C,rootStoryId:CHILD,settlementStoryId:CHILD}]);
  expect(cold.game.state.resources[C_REWARD]).toBe(3);
  expect(cold.game.story.saveCursors().global.continuation).toMatchObject({state:'returned',returnId:expect.any(String)});
  const afterChild = cold.game.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:20},()=>null);
  if (afterChild.status !== 'captured') throw Error(JSON.stringify(afterChild));
  const bad = JSON.parse(JSON.stringify(afterChild.checkpoint));
  bad.worlds[0].story.storyCursors.global.playback.run.waitSequence++;
  const next = make();
  const noWrites = next.game.state;
  expect(next.game.prepareCurrentRestore(bad,basis,{kind:'committed'},()=>null)).toMatchObject({status:'rejected'});
  expect(next.game.state).toBe(noWrites);
  expect(next.game.state.resources[C_REWARD]).toBeUndefined();
  const debt = next.game.prepareCurrentRestore(JSON.stringify(afterChild.checkpoint),basis,{kind:'committed'},()=>null);
  if (debt.status !== 'ready') throw Error(JSON.stringify(debt));
  const duplicate = vi.fn();
  next.game.eventBus.observe('storyCompleted',duplicate);
  next.game.installCurrentRestore(debt.plan);
  next.game.resumeAfterAuthoring(false);
  expect(next.game.state.resources[C_REWARD]).toBe(3);
  expect(duplicate).not.toHaveBeenCalled();
  expect(next.command.submitStoryInput(null,next.game.story.getPlaybackView(null).token!).success).toBe(true);
  expect(next.game.story.getPlaybackView(null).entries.some(row=>row.text==='The child returned.')).toBe(true);
  const fault = next.game.eventBus.on('resourceChanged', e => { if(e.resource===P_REWARD) throw Error('parent reward fault'); });
  expect(next.command.continueStory(null,next.game.story.getPlaybackView(null).token!)).toMatchObject({settlement:{status:'rejected'}});
  expect(next.game.state.resources[P_REWARD]).toBeUndefined();
  expect(next.game.state.resources[C_REWARD]).toBe(3);
  fault();
  expect(next.command.continueStory(null,next.game.story.getPlaybackView(null).token!)).toMatchObject({settlement:{status:'committed'}});
  expect(next.game.state.resources).toMatchObject({[C_REWARD]:3,[P_REWARD]:7});
  expect(next.game.state.storyLog).toMatchObject([{entryId:C,settlementStoryId:CHILD},{entryId:P,rootStoryId:ROOT,settlementStoryId:ROOT}]);
});


it('freezes all award amounts before any write, preserves Flag and award order, and does not repeat on replay', () => {
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const {game,commands} = start([
    {op:'addResource',target:GOLD,value:7},
    {op:'addResource',target:GOLD,value:Expr.val(value('res',{resource:GOLD}))},
    {op:'setFlag',target:'completion-order-flag',value:'ready'},
  ]);
  const {ended,token} = reachEnd({game,commands});
  expect(ended).toMatchObject({settlement:{status:'committed',result:{awards:[
    {ordinal:0,origin:{kind:'first',index:0},result:{kind:'effect',receipt:{effectIndex:0,delta:7}}},
    {ordinal:1,origin:{kind:'first',index:1},result:{kind:'effect',receipt:{effectIndex:1,delta:0}}},
    {ordinal:2,origin:{kind:'first',index:2},result:{kind:'effect',receipt:{effectIndex:2,after:'ready'}}},
  ]}}});
  expect(game.state.resources[GOLD]).toBe(7);
  expect(game.state.flags['completion-order-flag']).toBe('ready');
  expect(commands.continueStory(null,token)).toMatchObject({settlement:{status:'committed',replayed:true}});
  const replay = commands.replayStory(A,null);
  if (!replay.success || !replay.replayId) throw Error('Replay unavailable');
  expect(commands.continueReplayStory(replay.replayId, game.story.getReplayPlaybackView(replay.replayId)!.token!)).toMatchObject({success:true,finished:true});
  expect(game.state.resources[GOLD]).toBe(7);
  expect(game.state.flags['completion-order-flag']).toBe('ready');
  expect(game.state.storyLog.filter(row=>row.entryId===A)).toHaveLength(1);
});

it('records empty insert and goto visits exactly once and retains the outer return across save', () => {
  const a='fixture:story:outer', b='fixture:story:inserted', c='fixture:story:empty', entry='fixture:activestory:outer';
  const room={type:'area',areaId:'base:area:schale_main'} as const, world='base:init:schale_office';
  const data=structuredClone(defaultDatapack);
  (data.resourceDefinitions??=[]).push({resourceId:GOLD,label:'Entered pieces'});
  data.stories!.push({id:a,name:'A',startContext:room,nodes:[
    {type:'talklet',id:'before',content:{kind:'narration',text:'Before insertion'}},
    {type:'transfer',id:'insert',transfer:{mode:'insert',storyId:b}},
    {type:'talklet',id:'after',content:{kind:'narration',text:'Back to A'}},
  ]},{id:b,name:'B',startContext:room,nodes:[
    {type:'transfer',id:'goto',transfer:{mode:'goto',storyId:c}},
  ]},{id:c,name:'C',startContext:room,nodes:[]});
  data.activeStories!.push({id:entry,storyId:a,availableInits:[world],activation:{kind:'active'},triggerCondition:and(),
    completionStrategy:'conditional',conditionalRewards:[b,c].map((storyId,index)=>({
      condition:and({target:'visitedStoryInChain',key:storyId,comparator:'==',value:1}),
      effects:[{op:'addResource',target:GOLD,value:index+3}],
    }))});
  const make=()=>{const game=new GameInstance();games.push(game);game.init([data],{enterDefaultInit:false});return game;};
  const live=make();
  expect(live.inits.startNewGame(world)).toBe(true);
  live.story.resetPlayback();
  expect(live.story.startActiveStory(entry,null).success).toBe(true);
  expect(live.story.continueStory(null,live.story.getPlaybackView(null).token!).success).toBe(true);
  expect(live.story.getCurrentStoryDefId(null)).toBe(a);
  const cursor=live.story.saveCursors().global.playback.run!;
  expect(cursor).toMatchObject({storyId:a,nodeId:'after',visited:[a,b,c],stack:[],transfers:2});
  expect(live.story.isVisitedInChain(b)).toBe(true);
  expect(live.story.isVisitedInChain(c)).toBe(true);
  expect(live.state.storyReadLogs?.[c]).toBeUndefined(); // visiting is not reading or completing an Entry.
  const saved=live.save();
  const restored=make();restored.load(saved,{strictResume:true});
  expect(restored.story.isVisitedInChain(c)).toBe(true);
  const result=restored.story.continueStory(null,restored.story.getPlaybackView(null).token!);
  expect(result).toMatchObject({settlement:{status:'committed',result:{entryId:entry,matchedConditions:[0,1]}}});
  expect(restored.state.resources[GOLD]).toBe(7);
  expect(restored.state.storyLog.filter(row=>row.entryId===entry)).toHaveLength(1);
});
