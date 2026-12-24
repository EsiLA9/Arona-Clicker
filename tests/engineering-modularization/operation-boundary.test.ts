import {afterEach,expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import { OperationRuntimeService } from '../../src/arona-clicker/services/operation/operation-runtime-service';
import type {OperationResolvedContent} from '../../src/arona-clicker/contracts/operation/operation-content-resolver';

const id = 'test:operation-event:scene';
const action = 'test:operation-action:progress';
const met = {kind:'track',trackId:'progress',operator:'gte',value:1} as const;
const objective = {id:'work',description:'Make progress',kind:'primary',predicate:met} as const;
const offers = ['choose-a','choose-b'].map(id=>({id,actionId:action,scope:'global',playerCost:3,performerPolicy:'none'} as const));
const content:OperationResolvedContent = {
  eventDefinition:{
    id, initId:'base:init:schale_office', resumeVersion:1,
    initialLocationId:'scene', maxLocationVisits:2, randomSeed:123, playerRouteState:{playerCost:5},
    tracks:[{id:'progress',initial:0,min:0,max:2}], factIds:[], knownFactIds:[], itemIds:[], heldItemIds:[],
    actors:[{id:'world',type:'environment',hp:{initial:1,min:0,max:1}}],
    objectives:[objective],
    locations:[{id:'scene',stage:'scene',enabledActionIds:[],combinationRules:[],routeEdges:[],
      actionMode:'global',sceneActions:offers,sceneActionBatches:2,objectives:[objective],
      sceneActionChoice:{candidateSceneActionIds:offers.map(row=>row.id),chooseExactly:1}}],
  },
  participants:[{actorId:'world',kind:'environment',candidateActionIds:[]}], studentProfiles:[], studentSkillRules:[],
  actionDefinitions:[{id:action,title:'Advance',allowedParticipantKinds:['environment'],
    requiredCapabilityIds:[],reasonIds:[],tagIds:[],target:{kind:'none'},effects:[{kind:'eventTrackDelta',trackId:'progress',amount:1}]}],
};
const games:GameInstance[] = [];
afterEach(()=>{for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks();});
function make(resolved = content, enterDefaultInit = true) {
  vi.spyOn(console,'debug').mockImplementation(()=>{});
  const game = new GameInstance({operationContentResolver:{resolve:key=>key === id ? resolved : null}});
  game.init([structuredClone(defaultDatapack)],{enterDefaultInit});
  games.push(game);
  return game;
}
function choices(choice = 'choose-a') {
  return {selections:[{sceneActionId:choice,targetActorIds:[]}]};
}

const studentContent: OperationResolvedContent = {
  ...content,
  eventDefinition: {...content.eventDefinition, actors:[...content.eventDefinition.actors,{id:'student',type:'student',hp:{initial:1,min:0,max:1}}]},
  participants:[...content.participants,{actorId:'student',kind:'student',profileId:'test:student-operation-profile:shiroko'}],
  studentProfiles:[{id:'test:student-operation-profile:shiroko',characterId:'shiroko',candidateActionIds:[action],actionPriorityIds:[action],capabilityIds:[],reasonIds:[]}],
  actionDefinitions:content.actionDefinitions.map(def=>({...def,allowedParticipantKinds:['environment','student']})),
};

it('admits only confirmed owned team; duplicate, missing and malformed content do not create a Run',()=>{
  const game=make(studentContent,false);
  expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
  expect(game.operationEntry.getAdmissionSummary(id,['shiroko'])).toMatchObject({available:false,missingCharacterIds:['shiroko']});
  expect(()=>game.operationEntry.start(id,['shiroko'])).toThrow();
  expect(game.operationEntry.getSnapshot()).toBeNull();
  game.mutations.acquireCharacter('Shiroko','story');
  expect(game.operationEntry.getAdmissionSummary(id,['shiroko','shiroko']).available).toBe(false);
  expect(()=>game.operationEntry.start(id,['shiroko','shiroko'])).toThrow();
  expect(game.operationEntry.getSnapshot()).toBeNull();
  expect(game.operationEntry.getAdmissionSummary(id,['shiroko']).available).toBe(true);
  const admitted=game.operationEntry.start(id,['shiroko']);
  expect(admitted.actorStates.find(row=>row.id==='student')).toMatchObject({participantKind:'student',characterId:'shiroko',hp:1});
  expect(admitted.planVersion).toBe(0);
  expect(()=>game.operationEntry.start(id,['shiroko'])).toThrow('already in progress');
  expect(game.operationEntry.getSnapshot()).toEqual(admitted);
  const malformed=make({...content,actionDefinitions:[]});
  expect(malformed.operationEntry.getAdmissionSummary(id,[]).available).toBe(false);
  expect(()=>malformed.operationEntry.start(id,[])).toThrow();
  expect(malformed.operationEntry.getSnapshot()).toBeNull();
});

it('rejects cross-stage, stale, and invalid draft requests without changing budget, cursor or state',()=>{
  const game=make();
  const run=game.operationEntry.start(id,[]);
  const command={runId:run.runId,planVersion:run.planVersion};
  const before=game.operationEntry.getSnapshot();
  const preview=game.operationEntry.previewSceneActionBatch({...command,...choices()});
  expect(game.operationEntry.getView(run.runId)).not.toBeNull();
  expect(game.operationEntry.previewSceneActionBatch({...command,...choices()})).toEqual(preview);
  expect(game.operationEntry.getSnapshot()).toEqual(before);
  expect(()=>game.operationEntry.commitBeat(command)).toThrow('combat Location');
  expect(()=>game.operationEntry.transitionRoute({...command,routeId:'missing'})).toThrow();
  expect(()=>game.operationEntry.commitSceneActionBatch({...command,planVersion:command.planVersion+1,...choices()})).toThrow();
  expect(()=>game.operationEntry.commitSceneActionBatch({...command,...choices('missing')})).toThrow();
  expect(game.operationEntry.getSnapshot()).toEqual(before);
  const staged=game.operationEntry.stageSceneActionBatch({...command,...choices()});
  const snapshot=game.operationEntry.createSaveSnapshot()!;
  const fresh=make();
  expect(fresh.operationEntry.restoreSaveSnapshot(snapshot)).toMatchObject({status:'restored'});
  expect(fresh.operationEntry.getSnapshot()).toEqual(staged);
  expect(fresh.operationEntry.previewSceneActionBatch({...command,...choices()})).toEqual(preview);
});

it('rejects corrupted restore and missing Event content without installing a Run',()=>{
  const game=make();const started=game.operationEntry.start(id,[]);
  const snapshot=game.operationEntry.createSaveSnapshot()!;
  const rejected=make();
  for(const corrupt of [
    {...structuredClone(snapshot),resumeVersion:999},
    {...structuredClone(snapshot),run:{...structuredClone(snapshot.run),random:{...snapshot.run.random,tacticalCursor:-1}}},
    {...structuredClone(snapshot),run:{...structuredClone(snapshot.run),locationProgress:{}}},
    {...structuredClone(snapshot),run:{...structuredClone(snapshot.run),playerRouteState:{...snapshot.run.playerRouteState,playerCost:-1}}},
  ]){
    expect(rejected.operationEntry.restoreSaveSnapshot(corrupt)).toMatchObject({status:'rejected'});
    expect(rejected.operationEntry.getSnapshot()).toBeNull();
  }
  const noContent=new GameInstance({operationContentResolver:{resolve:()=>null}});games.push(noContent);noContent.init([structuredClone(defaultDatapack)]);
  expect(noContent.operationEntry.restoreSaveSnapshot(snapshot)).toMatchObject({status:'rejected',reason:'unknown-event'});
  expect(noContent.operationEntry.getSnapshot()).toBeNull();
  expect(rejected.operationEntry.restoreSaveSnapshot(snapshot)).toMatchObject({status:'restored'});
  expect(rejected.operationEntry.getSnapshot()).toEqual(started);
});

it('settles selected action, fixed physical card and one-time purchase in one ordered budget without advancing tactical RNG',()=>{
  const target={kind:'track',trackId:'progress',operator:'gte',value:5} as const;
  const goal={...objective,predicate:target};
  const fixture:OperationResolvedContent={...content,eventDefinition:{...content.eventDefinition,
    playerRouteState:{playerCost:8}, tracks:[{id:'progress',initial:0,min:0,max:6}],factIds:['purchased'],objectives:[goal],
    playerSceneDeck:{cards:[{id:'fixed-card',actionId:action,playerCost:2,timing:'scene',copies:1,selectionPolicy:'fixed',performerPolicy:'none'}],initialDraw:1,locationEntryDraw:0,maxHandSize:1},
    locations:[{...content.eventDefinition.locations[0],objectives:[goal],sceneActionBatches:3,
      purchaseOffers:[{id:'supply',actionId:action,playerCost:1,purchaseFactId:'purchased'}]}],
  }};
  const game=make(fixture);const run=game.operationEntry.start(id,[]);const cardId=run.playerRouteState.cards.hand[0]!;
  const command={runId:run.runId,planVersion:run.planVersion,...choices(),purchases:[{offerId:'supply'}]};
  const preview=game.operationEntry.previewSceneActionBatch(command);
  expect(preview).toMatchObject({cost:{balanceBefore:8,totalCost:6,balanceAfter:2},cards:[{cardInstanceId:cardId}],purchases:[{offerId:'supply',purchaseFactId:'purchased'}]});
  expect(game.operationEntry.getSnapshot()).toEqual(run);
  expect(()=>game.operationEntry.commitSceneActionBatch({...command,cards:[{cardInstanceId:'not-in-hand',targetActorIds:[]}]})).toThrow();
  expect(game.operationEntry.getSnapshot()).toEqual(run);
  // Explicitly keep the resolved fixed-card identity in the accepted command for cold replay.
  const committedCommand={...command,cards:[{cardInstanceId:cardId,targetActorIds:[]}]};
  const receipt=game.operationEntry.commitSceneActionBatch(committedCommand);
  expect(receipt).toMatchObject({sceneBatch:{playerCostBefore:8,playerCostPaid:6,playerCostAfter:2,cards:[{cardInstanceId:cardId}],purchases:[{offerId:'supply'}]},
    randomCursorBefore:run.random.tacticalCursor,randomCursorAfter:run.random.tacticalCursor});
  const settled=game.operationEntry.getSnapshot()!;
  expect(settled).toMatchObject({status:'inProgress',playerRouteState:{playerCost:2,cards:{hand:[],discard:[cardId]}},eventState:{tracks:{progress:3},knownFactIds:['purchased']},random:run.random});
  expect(()=>game.operationEntry.commitSceneActionBatch({...command,planVersion:settled.planVersion})).toThrow('already purchased');
  expect(()=>game.operationEntry.commitSceneActionBatch({...command,planVersion:settled.planVersion,purchases:[]})).toThrow('shared PlayerCost');
  expect(game.operationEntry.getSnapshot()).toEqual(settled);
  expect(game.operationEntry.commitSceneActionBatch(committedCommand)).toMatchObject({operationId:receipt.operationId,replayed:true});
  const reopened=make(fixture);expect(reopened.operationEntry.restoreSaveSnapshot(game.operationEntry.createSaveSnapshot())).toMatchObject({status:'restored'});
  expect(reopened.operationEntry.getSnapshot()).toEqual(settled);
  expect(reopened.operationEntry.commitSceneActionBatch(committedCommand)).toMatchObject({operationId:receipt.operationId,replayed:true});
});


it('publishes only after the owner installs a candidate; rejected state delta and observers cannot change the active Run',()=>{
  const progress=vi.fn();
  const owner=new OperationRuntimeService(progress);
  try {
    const events:string[]=[];
    owner.subscribe(event=>{
      const run=owner.getSnapshot();
      expect(run?.runId).toBe(event.runId);
      expect(()=>owner.reset()).toThrow('during lifecycle notification');
      if(event.type==='runFinished') expect(run?.status).toBe(event.kind);
      events.push(event.type);
    });
    owner.subscribe(()=>{throw Error('observer fault');});
    const started=owner.start(content.eventDefinition);
    expect(events).toEqual(['runStarted','locationEntered']);
    expect(progress).toHaveBeenCalledTimes(1);
    expect(()=>owner.applyStateDelta({tracks:{progress:10}})).toThrow('outside its bounds');
    expect(owner.getSnapshot()).toEqual(started);
    expect(progress).toHaveBeenCalledTimes(1);
    expect(events).toEqual(['runStarted','locationEntered']);
    owner.applyStateDelta({tracks:{progress:1}});
    expect(owner.getResult()).toMatchObject({kind:'success'});
    expect(events).toEqual(['runStarted','locationEntered','locationCompleted','runFinished']);
    expect(progress).toHaveBeenCalledTimes(2);
    const end=owner.finish();
    expect(owner.finish()).toEqual(end);
    expect(events).toHaveLength(4);
    expect(progress).toHaveBeenCalledTimes(2);
  } finally { owner.dispose(); }
});
