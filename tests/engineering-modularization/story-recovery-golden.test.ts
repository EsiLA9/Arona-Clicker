import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {createGameCommands} from '../../src/arona-clicker/runtime/runtime-commands';
import type {SaveBasis,SaveCheckpoint} from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import {and} from '../../src/engine/types';

const original=(name:string)=>JSON.parse(readFileSync(new URL('../../ai/initiatives/story-domain-decomposition/baseline/0945-'+name+'.json',import.meta.url),'utf8'));
// Frozen Stage-free document bindings. All other bytes and expected outcomes
// come from the immutable 0945 traces. No production reader translates bindings.
const bindings: Record<string,string> = {
  'de65790de99f1204':'66e1156c7d99e15e', '301a77d411d9ae70':'2ff0f7c6ec460c28',
  'a9c381d8330c6e8d':'9a5606e7602f10e4', '2a32e9b696713bf8':'0931c5755ff81acf',
  'd005b36fa43b1cfc':'e4898b565afb1fe4',
};
function fixture(name:string) {
  return JSON.parse(JSON.stringify(original(name)), (key,value) => {
    if (key === 'documents') for (const id in value) {
      const hash = bindings[value[id].slice('story-doc-v1:'.length)];
      if (!hash) throw Error('Unknown frozen document '+id);
      value[id] = 'story-doc-v1:'+hash;
    }
    return value;
  });
}
const rootId = 'test:story:press-root';
const sideId = 'test:story:press-inserted';
const entryId = 'test:activestory:press-root';
const nodeId = 'press-target';
const base = 2;
const rand = 17;
const office = 'base:init:schale_office';
const area = { type: 'area', areaId: 'base:area:schale_main' } as const;
const pressBasis = { ruleVersion: 'press-rule-v1', materialDigest: 'material', effectiveDigest: 'content', assetDigest: 'assets' } satisfies SaveBasis;
const clock = { mode: 'paused', savedAt: 1000, offlineEligible: false } as const;
const games: GameInstance[] = [];
afterEach(()=>{for(const game of games.splice(0))game.dispose();});


function fresh(): GameInstance {

  const pack = structuredClone(defaultDatapack);
  pack.stories!.push({ id: rootId, name: 'Two insertions', startContext: area,
    nodes: [
      { type: 'talklet', id: 'begin', content: { kind: 'narration', text: 'Before asking for the count.' } },
      { type: 'transfer', id: 'first', transfer: { mode: 'insert', storyId: sideId } },
      { type: 'transfer', id: 'second', transfer: { mode: 'insert', storyId: sideId } },
      { type: 'talklet', id: 'after', content: { kind: 'narration', text: 'Both interruptions are finished.' } },
    ] },
  { id: sideId, name: 'Single pressure gate', startContext: area, nodes: [
    { type: 'click', id: nodeId, interaction: { kind: 'button', text: 'Work', press: { base, rand } } },
  ] });
  pack.activeStories!.push({ id: entryId, storyId: rootId, availableInits: [], activation: { kind: 'active' },
    triggerCondition: and(), replayable: true });
  const game = new GameInstance();
  games.push(game);
  game.init([pack], { enterDefaultInit: false });
  return game;
}

function nestedGame(){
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
    return game;
  };

return make();
}
function choiceGame(){
const choiceData=structuredClone(defaultDatapack);
const choiceStory='test:story:0945-choice', choiceEntry='test:activestory:0945-choice', reward='test:resource:0945-choice';
(choiceData.resourceDefinitions??=[]).push({resourceId:reward,label:'Choice reward'});
choiceData.stories!.push({id:choiceStory,name:'Choice fixture',startContext:area,nodes:[
 {type:'click',id:'choice-wait',interaction:{kind:'choice',options:[{id:'left',text:'Left',marks:['left']},{id:'right',text:'Right',marks:['right']}]}},
 {type:'talklet',id:'left-result',requiresFlag:'left',content:{kind:'narration',text:'The left branch.'}},
 {type:'talklet',id:'right-result',requiresFlag:'right',content:{kind:'narration',text:'The right branch.'}},
]});
choiceData.activeStories!.push({id:choiceEntry,storyId:choiceStory,availableInits:[],activation:{kind:'active'},triggerCondition:and(),replayable:true,completionReward:{first:[{op:'addResource',target:reward,value:3}]}});

 const game=new GameInstance();games.push(game);game.init([choiceData],{enterDefaultInit:false});return game;
}

function restore(game:GameInstance, checkpoint:SaveCheckpoint){
 const result=game.prepareCurrentRestore(checkpoint,checkpoint.basis,{kind:'committed'},()=>null);
 if(result.status!=='ready')throw Error(JSON.stringify(result));
 game.installCurrentRestore(result.plan);game.resumeAfterAuthoring(false);
 return createGameCommands(game);
}

it('reads the frozen choice wait and consumes exactly its selected branch, not the other option',()=>{
 const {waiting,chosen,outcome}=fixture('choice');
 const game=choiceGame(),command=restore(game,waiting);
 const cursor=game.story.saveCursors().global.playback.run!;
 expect(cursor.source.historyId).toBe(waiting.worlds[0].story.storyCursors.global.playback.run.source.historyId);
 expect(cursor.source.runId).not.toBe(waiting.worlds[0].story.storyCursors.global.playback.run.source.runId);
 const token=game.story.getPlaybackView(null).token!;
 expect(command.submitStoryInput(null,token,'right').success).toBe(true);
 const next=game.story.saveCursors().global;
 expect(next.playback.run?.nodeId).toBe(chosen.worlds[0].story.storyCursors.global.playback.run.nodeId);
 expect(next.lastChoiceIndex).toBe(chosen.worlds[0].story.storyCursors.global.lastChoiceIndex);
 expect(game.story.getPlaybackView(null).entries.some(row=>row.text==='The right branch.')).toBe(true);
 expect(command.continueStory(null,game.story.getPlaybackView(null).token!).success).toBe(true);
 expect({reward:game.state.resources['test:resource:0945-choice'],entryReads:game.state.storyEntryReads?.['test:activestory:0945-choice'],history:game.state.storyLog.map(x=>x.entryId)}).toEqual(outcome);
});

it('restores a frozen mid-press cursor and exact next random draw; malformed collection never retires the current input',()=>{
 const {mid,first,next}=fixture('press');
 const game=fresh(),command=restore(game,mid);
 const current=game.story.getPlaybackView(null).token!;
 const bad=structuredClone(game.story.saveCursors());
 const press=(bad.global.playback.run!.pending as {press:{total:number}}).press;
 press.total=press.total===base?base+1:base;
 expect(()=>game.story.restoreCursors(bad)).toThrow();
 expect(game.story.getPlaybackView(null).token).toBe(current);
 const read=()=>game.story.saveCursors().global.playback.run!;
 expect(read().source.historyId).toBe(first.address.historyId);
 expect(read().pending).toMatchObject({press:{total:first.total,done:1}});
 for(let i=1;i<first.total;i++)expect(command.submitStoryInput(null,game.story.getPlaybackView(null).token!).success).toBe(true);
 expect(read().waitSequence).toBe(next.address.waitSequence);
 expect(read().pending).toMatchObject({press:{total:next.total,done:next.done}});
});

it('reads the original formal child channel and returned receipt without a second child award',()=>{
 const {running,returned,channel}=fixture('nested');
 const game=nestedGame(),command=restore(game,running);
 const child=game.story.getReplayPlaybackView(channel)!;
 expect(child).toBeTruthy();
 expect(command.continueReplayStory(channel,child.token!).success).toBe(true);
 expect(game.state.resources['test:resource:child-pay']).toBe(3);
 expect(game.story.saveCursors().global.continuation).toMatchObject({state:'returned'});
 const cold=nestedGame(),resume=restore(cold,returned);
 expect(cold.state.resources['test:resource:child-pay']).toBe(3);
 expect(cold.story.getReplayPlaybackView(channel)).toBeNull();
 expect(resume.submitStoryInput(null,cold.story.getPlaybackView(null).token!).success).toBe(true);
 expect(resume.continueStory(null,cold.story.getPlaybackView(null).token!).success).toBe(true);
 expect(cold.state.resources).toMatchObject({'test:resource:child-pay':3,'test:resource:parent-pay':7});
 expect(cold.state.storyLog.map(row=>row.entryId)).toEqual(['test:activestory:nested-child','test:activestory:nested-parent']);
});

it('validates all recovered owners before replacement and releases a partly rebound presentation on installation failure',()=>{
 const {running,channel}=fixture('nested');
 const game=nestedGame();restore(game,running);
 const rootToken=game.story.getPlaybackView(null).token;
 const childToken=game.story.getReplayPlaybackView(channel)?.token;
 const original=structuredClone(game.story.saveCursors());
 const invalid={...original,chats:{...original.chats,'wrong-owner-key':original.global}};
 expect(()=>game.story.restoreCursors(invalid)).toThrow('InvalidStoryCursorOwnerKey');
 expect(game.story.getPlaybackView(null).token).toBe(rootToken);
 expect(game.story.getReplayPlaybackView(channel)?.token).toBe(childToken);
 const valid=game.story.saveCursors();
 const close=vi.spyOn(game.storyPresentation,'close');
 const restorePresentation=vi.spyOn(game.storyPresentation,'restore').mockImplementationOnce(()=>{throw Error('fixture presentation install fault');});
 try{
   expect(()=>game.story.restoreCursors(valid)).toThrow('fixture presentation install fault');
   expect(game.story.getReplayPlaybackView(channel)).toBeNull();
   expect(game.story.saveCursors().global.playback.run).toBeNull();
   expect(close.mock.calls.some(([,reason])=>reason==='failed')).toBe(true);
 }finally{restorePresentation.mockRestore();close.mockRestore();}
});

it.each(['choice','press','nested'])('retires changed %s execution without starting over or awarding completion', name=>{
 const saved=original(name);
 const checkpoint=saved.waiting??saved.mid??saved.running;
 const game=name==='choice'?choiceGame():name==='press'?fresh():nestedGame();
 const result=game.prepareCurrentRestore(checkpoint,checkpoint.basis,{kind:'committed'},()=>null);
 if(result.status!=='ready')throw Error(JSON.stringify(result));
 const projected=result.plan.checkpoint.worlds[0]!;
 expect(projected.story.storyCursors).toMatchObject({global:{playback:{run:null}}});
 expect(projected.story.storyCursors).not.toHaveProperty('child');
 expect(checkpoint.worlds[0].story.storyCursors.global.playback.run).toBeTruthy();
 expect(projected.facts).toEqual(checkpoint.worlds[0].facts);
 game.installCurrentRestore(result.plan);
 expect(game.story.saveCursors().global.playback.run).toBeNull();
 expect(game.state.storyLog).toEqual(checkpoint.worlds[0].story.storyLog);
 const cold=name==='choice'?choiceGame():name==='press'?fresh():nestedGame();
 restore(cold,result.plan.checkpoint);
 expect(cold.state.resources).toEqual(game.state.resources);
});

it('keeps the settled child award when its parent document changes and still rejects an invalid receipt',()=>{
 const {returned}=original('nested');
 const game=nestedGame();
 restore(game,returned);
 expect(game.story.saveCursors().global.playback.run).toBeNull();
 expect(game.state.resources['test:resource:child-pay']).toBe(3);
 expect(game.state.storyLog.map(row=>row.entryId)).toEqual(['test:activestory:nested-child']);
 returned.worlds[0].story.storyCursors.global.continuation.returnId='invalid';
 expect(nestedGame().prepareCurrentRestore(returned,returned.basis,{kind:'committed'},()=>null).status).toBe('rejected');
});

it('does not discard an invalid fingerprint as a changed document',()=>{
 const {waiting}=original('choice');
 waiting.worlds[0].story.storyCursors.global.documents['test:story:0945-choice']='invalid';
 expect(choiceGame().prepareCurrentRestore(waiting,waiting.basis,{kind:'committed'},()=>null).status).toBe('rejected');
});
