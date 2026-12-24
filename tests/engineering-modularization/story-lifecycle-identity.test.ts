import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { and } from '../../src/engine/types';

const A='test:activestory:identity-a', B='test:activestory:identity-b', root='test:story:identity';
const owner='Hoshino';
const games:GameInstance[]=[];
afterEach(()=>{for(const game of games.splice(0))game.dispose();vi.restoreAllMocks();});
function fixture() {
  const pack=structuredClone(defaultDatapack);
  pack.stories!.push({
    id:root,name:'Wait',startContext:{type:'chara',characterId:owner},stages:{one:{advance:'input'}},
    nodes:[{type:'talklet',id:'voice',stageId:'one',content:{kind:'narration',text:'a real authored page'}}],
  });
  for(const id of [A,B])pack.activeStories!.push({id,storyId:root,availableInits:[],activation:{kind:'active'},
    triggerCondition:and(),replayable:true});
  const game=new GameInstance();games.push(game);game.init([pack],{enterDefaultInit:false});
  expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
  game.mutations.acquireCharacter(owner,'story');
  const commands=createGameCommands(game);
  const ended=vi.fn();
  game.eventBus.observe('storyRunEnded',ended);
  return {game,commands,ended};
}

it('retires the exact old formal run once, without accepting its input into the next student run',()=>{
  const {game,commands,ended}=fixture();
  expect(commands.startCardStory(A,owner)).toMatchObject({success:true,finished:false});
  const first=game.story.getPlaybackView(owner);
  expect(first.phase).toBe('continue');
  expect(commands.startCardStory(B,owner)).toMatchObject({success:true,finished:false});
  const next=game.story.getPlaybackView(owner);
  expect(next.runId).not.toBe(first.runId);
  expect(next.token).not.toBe(first.token);
  expect(commands.continueStory(owner,first.token!)).toEqual({success:false,error:'StaleToken'});
  expect(game.story.getPlaybackView(owner)).toMatchObject({runId:next.runId,token:next.token});
  expect(commands.continueStory(owner,next.token!)).toMatchObject({success:true,finished:true});
  expect(game.story.getPlaybackView(owner).phase).toBe('idle');
  expect(ended.mock.calls.filter(([event])=>event.runId===first.runId)).toHaveLength(1);
  expect(ended.mock.calls.filter(([event])=>event.runId===next.runId)).toHaveLength(1);
});

it('reuses a replay channel only for the successor run and releases each presentation once on repeated cancel',()=>{
  const {game,commands,ended}=fixture();
  expect(commands.startCardStory(A,owner).success).toBe(true);
  expect(commands.continueStory(owner,game.story.getPlaybackView(owner).token!).success).toBe(true);
  const opened=commands.replayStory(A,owner);
  if(!opened.success || !opened.replayId)throw Error('Replay not opened');
  const channel=opened.replayId;
  const prior=game.story.getReplayPlaybackView(channel)!;
  expect(commands.startReplayEntry(channel,B)).toMatchObject({success:true,finished:false,replayId:channel});
  const next=game.story.getReplayPlaybackView(channel)!;
  expect(next.runId).not.toBe(prior.runId);
  expect(commands.continueReplayStory(channel,prior.token!)).toEqual({success:false,error:'StaleToken'});
  expect(game.story.getReplayPlaybackView(channel)).toMatchObject({runId:next.runId,token:next.token});
  commands.cancelReplayStory(channel);
  commands.cancelReplayStory(channel);
  expect(game.story.getReplayPlaybackView(channel)).toBeNull();
  expect(ended.mock.calls.filter(([event])=>event.runId===prior.runId)).toHaveLength(1);
  expect(ended.mock.calls.filter(([event])=>event.runId===next.runId)).toHaveLength(1);
  expect(game.state.storyLog.filter(entry=>entry.entryId===B)).toHaveLength(0);
});
