// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {UIController} from '../../src/ui/controller/controller';
import {and} from '../../src/engine/types';
import '../../src/ui/runtime/service-definitions';
const init='base:init:schale_office',area='base:area:schale_main',entry='base:activestory:next-workspace-directory',story='base:story:next-workspace-directory';
const unearned='base:activestory:next-workspace-unearned',unearnedStory='base:story:next-workspace-unearned',path='Native shelf/Deep chapter';
function setup(){
  localStorage.clear();
  const game=new GameInstance(),base=structuredClone(defaultDatapack);
  const authored={initId:init,hierarchyString:path,startContext:{type:'area' as const,areaId:area},stages:{one:{advance:'input' as const}},nodes:[{id:'page',type:'talklet' as const,stageId:'one',content:{kind:'narration' as const,text:'Replayed dialogue'}}]};
  game.init([{...base,
    stories:[...base.stories??[],{...authored,id:story,name:'Read chapter'},{...authored,id:unearnedStory,name:'Not yet read'}],
    activeStories:[...base.activeStories??[],{id:entry,storyId:story,availableInits:[init],activation:{kind:'active'},triggerCondition:and(),replayable:true,directoryPlacements:[{initId:init,hierarchyString:path}]},{id:unearned,storyId:unearnedStory,availableInits:[init],activation:{kind:'active'},triggerCondition:and(),replayable:false,directoryPlacements:[{initId:init,hierarchyString:path}]}]
  }]);
  game.inits.startNewGame(init);game.storyService.resetPlayback();
  const root=document.body.appendChild(document.createElement('main')),ctrl=new UIController(game,root);
  expect(ctrl.commands.startCardStory(entry,null)).toMatchObject({success:true});
  expect(ctrl.commands.continueStory(null,game.story.getPlaybackView(null).token!)).toMatchObject({success:true,finished:true});
  ctrl.mount();ctrl.commands.stop();ctrl.render();ctrl.requestThemePipeline(true);
  ctrl.openStoryWorkspace();ctrl.render();
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>{const node=root.querySelector<T>(selector);expect(node,selector).not.toBeNull();return node!;};
  const click=(selector:string,label?:string)=>{const node=[...root.querySelectorAll<HTMLButtonElement>(selector)].find(row=>!label||row.textContent?.includes(label));expect(node,selector+' '+(label??'')).toBeTruthy();node!.click();};
  const go=()=>{click('[data-story-nav]','Native shelf');click('[data-story-nav]','Deep chapter');};
  const clean=()=>{ctrl.destroy();game.dispose();root.remove();localStorage.clear();vi.restoreAllMocks();};
  return {game,ctrl,root,q,click,go,clean};
}
it('keeps the directory and archived placeholder in one actual Next workspace, with no fake replay control',()=>{
  const f=setup();
  try{
    expect(f.ctrl.gamePageRenderer).toBe('next');f.q('[data-next-story-workspace]');
    f.click('[data-story-archive]');
    expect(f.q('[data-next-story-center]').textContent).toContain('独立故事档案尚未提供');
    expect(f.root.querySelector('[data-send]')).toBeNull();
    f.click('[data-story-archive-back]');f.go();
    // The real directory lists the unread entry, but its replay is not authorized.
    const notReady=f.root.querySelector<HTMLButtonElement>('[data-story-directory-entry="'+unearned+'"]');
    if(notReady){notReady.click();expect(f.root.querySelector('[data-replay-story]')).toBeNull();}
    f.click('[data-story-directory-entry="'+entry+'"]');
    f.q('[data-replay-story="'+entry+'"]');
    const scroll=f.q('[data-next-story-center] .next-story-scroll');
    scroll.scrollTop=123;
    f.click('[data-replay-story="'+entry+'"]');
    expect(f.root.querySelector('[data-send]')).toBeNull();
    f.q('[data-story-gate]');
    f.click('.story-gate-cancel');
    expect(f.root.querySelector('[data-story-gate]')).toBeNull();
    expect(f.q('[data-story-directory-entry="'+entry+'"]').getAttribute('aria-pressed')).toBe('true');
    expect(f.q('[data-next-story-center] .next-story-scroll').scrollTop).toBe(123);
    f.click('[data-story-back="1"]');f.click('[data-story-nav]','Deep chapter');
    expect(f.q('[data-next-story-center] .next-story-scroll').scrollTop).toBe(123);
    f.click('[data-story-workspace-leave]');
    expect(f.root.querySelector('[data-next-story-workspace]')).toBeNull();
    expect(f.ctrl.gamePageRenderer).toBe('next');
  }finally{f.clean();}
});
it('returns accepted real replay to its original directory, preserves prior position and never appends replay history to progress',()=>{
  const f=setup();
  try{
    f.go();f.click('[data-story-directory-entry="'+entry+'"]');
    f.q('[data-next-story-center] .next-story-scroll').scrollTop=75;
    const before=f.game.state.storyLog.length;
    f.click('[data-replay-story="'+entry+'"]');f.click('[data-story-gate-confirm]');f.ctrl.flushUIUpdates();f.ctrl.render();
    expect(f.ctrl.gamePageRenderer).toBe('next');
    const replay=f.ctrl.panelState.storyReplay!,id=replay.replayId!;
    expect(replay.isReplay).toBe(true);expect(id).toBeTruthy();
    f.q('[data-story-replay-id="'+id+'"]');
    const playback=f.game.story.getReplayPlaybackView(id)!;
    expect(f.ctrl.commands.continueReplayStory(id,playback.token!)).toMatchObject({success:true,finished:true});
    f.ctrl.flushUIUpdates();f.ctrl.render();
    expect(f.ctrl.gamePageRenderer).toBe('next');f.q('[data-next-story-workspace]');
    expect(f.ctrl.panelState.workspace).toMatchObject({type:'story',directoryEntryId:entry,mode:'overview'});
    expect(f.q('[data-story-directory-entry="'+entry+'"]').getAttribute('aria-pressed')).toBe('true');
    expect(f.q('[data-next-story-center] .next-story-scroll').scrollTop).toBe(75);
    expect(f.game.state.storyLog).toHaveLength(before);
    expect(f.root.querySelector('[data-send]')).toBeNull();
    f.click('[data-story-workspace-leave]');expect(f.root.querySelector('[data-next-story-workspace]')).toBeNull();
  }finally{f.clean();}
});

it('0875: real replay moves A → virtual Area → B → A in the same isolated native channel',async()=>{
  localStorage.clear();
  const game=new GameInstance(),base=structuredClone(defaultDatapack),A='Hoshino',B='Shiroko',virtual='base:area:schale_rooftop';
  const doc='base:story:next-cross-owner-proof',cross='base:activestory:next-cross-owner-proof',shelf='Cross owner proof/Movement';
  game.init([{...base,stories:[...base.stories??[],{
    id:doc,initId:init,name:'Cross owner proof',hierarchyString:shelf,startContext:{type:'chara',characterId:A},
    stages:{one:{advance:'input'},two:{advance:'input'},three:{advance:'input'},four:{advance:'input'}},
    nodes:[
      {id:'first',type:'talklet',stageId:'one',content:{kind:'narration',text:'A first'}},
      {id:'to-area',type:'moveToArea',areaId:virtual},
      {id:'area',type:'talklet',stageId:'two',content:{kind:'narration',text:'Virtual Area'}},
      {id:'to-b',type:'moveToCharaspace',characterId:B},
      {id:'b',type:'talklet',stageId:'three',content:{kind:'narration',text:'B conversation'}},
      {id:'to-a',type:'moveToCharaspace',characterId:A},
      {id:'last',type:'talklet',stageId:'four',content:{kind:'narration',text:'A return'}},
    ],
  }],activeStories:[...base.activeStories??[],{id:cross,storyId:doc,availableInits:[init],activation:{kind:'active'},triggerCondition:and(),replayable:true,directoryPlacements:[{initId:init,hierarchyString:shelf}]}]}]);
  const root=document.body.appendChild(document.createElement('main')),ctrl=new UIController(game,root);
  try{
    game.inits.startNewGame(init);game.storyService.resetPlayback();
    game.mutations.acquireCharacter(A,'story');game.mutations.acquireCharacter(B,'story');
    // Gain actual replay eligibility by completing the declared story once.
    expect(ctrl.commands.startCardStory(cross,A)).toMatchObject({success:true});
    for(const owner of [A,null,B,A]){
      const playback=game.story.getPlaybackView(owner);
      expect(playback.runId,owner??'Area').toBeTruthy();expect(playback.token).toBeTruthy();
      expect(ctrl.commands.continueStory(owner,playback.token!)).toMatchObject({success:true});
    }
    expect(game.story.getStoryReplayStatus(cross)?.allowed).toBe(true);
    expect(game.state.currentAreaId).toBe(virtual);
    expect(ctrl.commands.travelToArea(area)).toMatchObject({status:'committed'});
    const before=game.state.storyLog.length;
    ctrl.mount();ctrl.commands.stop();ctrl.render();ctrl.requestThemePipeline(true);
    ctrl.openStoryWorkspace();ctrl.render();
    const click=(selector:string,label?:string)=>{
      const node=[...root.querySelectorAll<HTMLButtonElement>(selector)].find(row=>!label||row.textContent?.includes(label));
      expect(node,selector+' '+(label??'')).toBeTruthy();node!.click();
    };
    const flush=async()=>{await Promise.resolve();ctrl.flushUIUpdates();ctrl.render();await Promise.resolve();ctrl.flushUIUpdates();};
    click('[data-story-nav]','Cross owner proof');click('[data-story-nav]','Movement');
    click('[data-story-directory-entry="'+cross+'"]');click('[data-replay-story="'+cross+'"]');
    click('[data-story-gate-confirm]');await flush();
    const channel=ctrl.panelState.storyReplay!,id=channel.replayId!,run=channel.runId;
    expect(id).toBeTruthy();expect(run).toBeTruthy();expect(channel.isReplay).toBe(true);
    const observations:string[]=[];
    for(const [index,owner] of [A,null,B,A].entries()){
      const actual=ctrl.panelState.storyReplay!;
      expect(actual.owner).toBe(owner);expect(actual.replayId).toBe(id);expect(actual.runId).toBe(run);
      const context=owner?{type:'chara',characterId:owner}:{type:'area',areaId:virtual};
      expect(actual.context).toEqual(context);expect(game.state.currentAreaId).toBe(area);
      expect(ctrl.gamePageRenderer).toBe('next');
      const pane=root.querySelector<HTMLElement>('[data-chat-owner="'+(owner??'')+'"][data-story-replay-id="'+id+'"]');
      expect(pane,owner??'Virtual Area').not.toBeNull();
      expect(root.querySelectorAll('[data-story-replay-id="'+id+'"] .chat-stream')).toHaveLength(1);
      observations.push((owner??virtual)+':'+game.story.getReplayPlaybackView(id)?.phase);
      // Every step is an actual mounted Send, not a direct state mutation.
      const priorContext=JSON.stringify(context);
      for(let n=0;n<10;n++){
        click('[data-story-replay-id="'+id+'"] [data-send]');await flush();
        if(ctrl.panelState.storyReplay?.completed||!ctrl.panelState.storyReplay||JSON.stringify(ctrl.panelState.storyReplay.context)!==priorContext||ctrl.panelState.workspace?.type==='story')break;
      }
      if(index<3)expect(JSON.stringify(ctrl.panelState.storyReplay?.context)).not.toBe(priorContext);
    }
    expect(ctrl.gamePageRenderer).toBe('next');
    expect(ctrl.panelState.workspace).toMatchObject({type:'story',directoryEntryId:cross,mode:'overview'});
    expect(game.state.currentAreaId).toBe(area);expect(game.state.storyLog).toHaveLength(before);
    console.info('NEXT CROSS OWNER REPLAY',JSON.stringify({observations,physicalArea:game.state.currentAreaId,actualChannel:id,run,returnedEntry:cross}));
  }finally{ctrl.destroy();game.dispose();root.remove();localStorage.clear();}
});
