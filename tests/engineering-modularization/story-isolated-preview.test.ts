import { expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { emptyStoryAuthoring } from '../../src/data-services/authoring/story-authoring';
import type { StoryAuthoringPatch } from '../../src/arona-clicker/contracts/runtime/story-authoring';

const storyId='base:story:isolated_preview_proof';
const patch: StoryAuthoringPatch = { ...emptyStoryAuthoring(), stories:[{
  id:storyId,name:'Isolated preview',startContext:{type:'area',areaId:'base:area:schale_main'},
  nodes:[{id:'one',type:'talklet',content:{kind:'narration',text:'Isolated proof text'}}],
}] };

it('opens a real detached run, releases preparation failures and every reader at source disposal',()=>{
  const live=new GameInstance();
  const dispose=vi.spyOn(GameInstance.prototype,'dispose');
  try{
    live.init([structuredClone(defaultDatapack)]);
    live.stop();
    const original=structuredClone(live.state);
    const liveBefore=live.story.getPlaybackView(null);
    const result=live.createStoryAuthoringPreview(patch,{storyId});
    expect(result,result.ok?'':result.message).toMatchObject({ok:true});
    if(!result.ok)throw Error(result.message);
    expect(result.preview.getStory()?.storyDefId).toBe(storyId);
    expect(result.preview.getProjection('next')?.scene).toEqual({type:'area',id:'base:area:schale_main'});
    expect(result.preview.getProjection('legacy')?.theme.tokens).toBeDefined();
    expect(live.registry.stories.has(storyId)).toBe(false);
    expect(live.state).toEqual(original);
    expect(live.story.getPlaybackView(null)).toMatchObject({runId:liveBefore.runId});
    result.preview.close();result.preview.close();
    expect(dispose.mock.contexts.filter(owner=>owner!==live)).toHaveLength(1);
    expect(result.preview.getProjection()).toBeNull();
    expect(result.preview.advance()).toMatchObject({ok:false,message:'试播已关闭。'});

    const failed=live.previewStoryWithContent(patch,{storyId},undefined,()=>{throw Error('fixture preparation report failed');});
    expect(failed).toEqual({ok:false,message:'fixture preparation report failed'});
    expect(dispose.mock.contexts.filter(owner=>owner!==live)).toHaveLength(2);
    const second=live.createStoryAuthoringPreview(patch,{storyId});
    expect(second.ok).toBe(true);
    if(!second.ok)throw Error(second.message);
    expect(live.state).toEqual(original);
    live.dispose();
    expect(second.preview.getView()).toBeNull();
    expect(second.preview.getProjection('next')).toBeNull();
    expect(second.preview.advance()).toMatchObject({ok:false,message:'试播已关闭。'});
    expect(dispose.mock.contexts.filter(owner=>owner!==live)).toHaveLength(3);
    second.preview.close();
    expect(dispose.mock.contexts.filter(owner=>owner!==live)).toHaveLength(3);
  }finally{live.dispose();dispose.mockRestore();}
});

it('isolates a replay that explicitly travels to the original area in regular gameplay',()=>{
  const game=new GameInstance();
  const world='base:init:schale_office', root='fixture:story:away', entry='fixture:activestory:away';
  const pack=structuredClone(defaultDatapack);
  pack.stories!.push({id:root,name:'Away',startContext:{type:'area',areaId:'base:area:schale_library'},
    nodes:[{type:'talklet',id:'line',content:{kind:'narration',text:'Isolated library'}}]});
  pack.activeStories!.push({id:entry,storyId:root,availableInits:[world],activation:{kind:'active'},travelToStartContext:true,
    replayable:true,triggerCondition:{type:'AND',conditions:[]}});
  try{
    game.init([pack],{enterDefaultInit:false});
    expect(game.inits.startNewGame(world)).toBe(true);game.story.resetPlayback();
    const current=game.state.currentAreaId;
    expect(current).not.toBe('base:area:schale_library');
    const before=structuredClone(game.state);
    const travel=vi.fn();game.eventBus.observe('areaEntered',travel);
    const entered=vi.fn();game.eventBus.observe('storyTriggered',entered);
    const result=game.story.replayStory(entry,null);
    expect(result.success).toBe(true);
    if(!result.success||!result.replayId)throw Error('Replay not started');
    expect(game.state.currentAreaId).toBe(current);
    expect(entered).toHaveBeenCalledWith(expect.objectContaining({context:{type:'area',areaId:'base:area:schale_library'},isReplay:true}));
    const view=game.story.getReplayPlaybackView(result.replayId)!;
    expect(game.story.continueReplayStory(result.replayId,view.token!)).toMatchObject({success:true,finished:true});
    expect(travel).not.toHaveBeenCalled();
    expect(game.state).toEqual(before);
  }finally{game.dispose();}
});
