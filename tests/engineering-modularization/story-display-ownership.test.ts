import { expect, it } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { and } from '../../src/engine/types';

it('uses each inserted document cast and clears only the selected Story/node within the replay history',()=>{
  const root='fixture:story:outer-display', child='fixture:story:child-display', entry='fixture:activestory:display';
  const world='base:init:schale_office', room={type:'area',areaId:'base:area:schale_main'} as const;
  const pack=structuredClone(defaultDatapack);
  pack.stories!.push({id:root,name:'Outer',startContext:room,cast:{student:{name:'Outer student'}},nodes:[
    {type:'talklet',id:'same',content:{kind:'talk',speaker:'student',text:'outer'},performance:{pacing:{typing:0,thinking:0}}},
    {type:'transfer',id:'insert',transfer:{mode:'insert',storyId:child}},
    {type:'talklet',id:'return',content:{kind:'narration',text:'returned'}},
  ]},{id:child,name:'Inner',startContext:room,cast:{student:{name:'Inner student'}},nodes:[
    {type:'talklet',id:'same',content:{kind:'talk',speaker:'student',text:'inner'},performance:{pacing:{typing:0,thinking:0}}},
    {type:'click',id:'choice',interaction:{kind:'choice',options:[{id:'keep',text:'Keep'},{id:'clear',text:'Clear',marks:['wipe']}]}},
    {type:'operation',id:'clear-node',requiresFlag:'wipe',action:{kind:'clearNode',storyId:child,nodeId:'same'}},
  ]});
  pack.activeStories!.push({id:entry,storyId:root,availableInits:[world],activation:{kind:'active'},triggerCondition:and(),replayable:true});
  const game=new GameInstance();
  try{
    game.init([pack],{enterDefaultInit:false});
    expect(game.inits.startNewGame(world)).toBe(true);game.story.resetPlayback();
    const view=(replayId?:string)=>replayId?game.story.getReplayPlaybackView(replayId)!:game.story.getPlaybackView(null);
    const play=(choice:string,replayId?:string)=>{
      for(let i=0;i<12;i++){
        const current=view(replayId);
        if(current.phase==='idle')return;
        expect(current.token).toBeTruthy();
        if(current.phase==='input'){
          expect((replayId?game.story.submitReplayStoryInput(replayId,current.token!,choice):game.story.submitStoryInput(null,current.token!,choice)).success).toBe(true);
        }else{
          expect((replayId?game.story.continueReplayStory(replayId,current.token!):game.story.continueStory(null,current.token!)).success).toBe(true);
        }
      }throw Error('Playback did not finish');
    };
    expect(game.story.startActiveStory(entry,null).success).toBe(true);
    play('keep');
    const formal=view().entries.filter(row=>row.node?.nodeId==='same');
    expect(formal).toMatchObject([
      {text:'outer',speaker:root+'#student',displayName:'Outer student',node:{storyId:root,nodeId:'same'}},
      {text:'inner',speaker:child+'#student',displayName:'Inner student',node:{storyId:child,nodeId:'same'}},
    ]);
    const replay=game.story.replayStory(entry,null);
    if(!replay.success||!replay.replayId)throw Error('Expected replay');
    play('clear',replay.replayId);
    const current=view(replay.replayId).entries.filter(row=>row.node?.nodeId==='same');
    expect(current).toMatchObject([{text:'outer',node:{storyId:root,nodeId:'same'}}]);
    expect(view().entries.filter(row=>row.node?.nodeId==='same')).toEqual(formal);
    expect(game.state.storyLog.filter(row=>row.entryId===entry)).toHaveLength(1);
  }finally{game.dispose();}
});
