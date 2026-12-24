import beforeOperation from '../../ai/initiatives/map-operation-decomposition/baseline/operation-settle.json';
import {afterEach,expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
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

it('settles once through the product operation entry and reopens the same terminal decision',()=>{
  const game = make();
  const run = game.operationEntry.start(id,[]);
  const base = {runId:run.runId,planVersion:run.planVersion};
  const request = {...base,...choices()};
  const committed = game.operationEntry.commitSceneActionBatch(request);
  const ended = game.operationEntry.getSnapshot()!;
  expect(ended.status).toBe('success');
  expect(ended.planVersion).toBe(base.planVersion + 1);
  expect(ended.playerRouteState.playerCost).toBe(2);
  expect(ended.eventState.tracks.progress).toBe(1);
  expect(ended.random).toEqual(run.random);
  expect({status:ended.status,planVersion:ended.planVersion,initialRandom:run.random,afterRandom:ended.random,
    tracks:ended.eventState.tracks,cost:ended.playerRouteState.playerCost,persisted:game.save().operationRun?.format,
  }).toEqual(beforeOperation);

  expect(game.operationEntry.commitSceneActionBatch({...request,cards:[],purchases:[]})).toMatchObject({
    operationId:committed.operationId,replayed:true,
  });
  expect(()=>game.operationEntry.commitSceneActionBatch({...base,...choices('choose-b')})).toThrow('StepConflict');
  expect(()=>game.operationEntry.commitBeat(base)).toThrow('StepConflict');
  expect(game.operationEntry.getSnapshot()).toEqual(ended);

  const saved = game.save();
  expect(saved.operationRun).toMatchObject({format:'operation-run-v2'});
  expect(saved.operationRun).not.toHaveProperty('result');
  const reopened = make();
  reopened.load(saved,{strictResume:true});
  expect(reopened.operationEntry.commitSceneActionBatch(request)).toMatchObject({operationId:committed.operationId,replayed:true});
  expect(reopened.operationEntry.getSnapshot()).toEqual(ended);
  const malformed = structuredClone(saved.operationRun!) as any;
  malformed.run.lastAccepted.afterStep += 1;
  expect(make().operationEntry.restoreSaveSnapshot(malformed)).toMatchObject({status:'rejected',reason:'invalid-run'});
});

it('uses a distinct staged capability even when the same selections return',()=>{
  const game = make();
  const run = game.operationEntry.start(id,[]);
  const base = {runId:run.runId,planVersion:run.planVersion};
  const stage = (choice:string) => game.operationEntry.stageSceneActionBatch({...base,...choices(choice)}).pendingSceneActionBatch!;
  const first = stage('choose-a');
  const second = stage('choose-b');
  const third = stage('choose-a');
  expect(new Set([first.draftId,second.draftId,third.draftId]).size).toBe(3);
  expect(()=>game.operationEntry.commitStagedSceneActionBatch({...base,draftId:first.draftId})).toThrow('DraftChanged');
  expect(()=>game.operationEntry.clearSceneActionBatchDraft({...base,draftId:second.draftId})).toThrow('DraftChanged');
  expect(game.operationEntry.getSnapshot()?.pendingSceneActionBatch?.draftId).toBe(third.draftId);
  const committed = game.operationEntry.commitStagedSceneActionBatch({...base,draftId:third.draftId});
  expect(game.operationEntry.commitStagedSceneActionBatch({...base,draftId:third.draftId})).toMatchObject({operationId:committed.operationId,replayed:true});
  expect(()=>game.operationEntry.commitSceneActionBatch({...base,...choices()})).toThrow('StepConflict');
  expect(game.operationEntry.getSnapshot()?.playerRouteState.playerCost).toBe(2);
});

it('claims a terminal reward and records the source account in the same commit, even across save',()=>{
  const rewardId = 'base:resource:credit';
  const awarded = {...content,eventDefinition:{...content.eventDefinition,rewards:{success:{kind:'resource',resourceId:rewardId,amount:7}}}} satisfies OperationResolvedContent;
  // The product runtime takes normal Registry resources; only Operation content is fixture-supplied.
  const prepareGame = (newGame = true) => {
    const game = new GameInstance({operationContentResolver:{resolve:key=>key === id ? awarded : null}});
    game.init([structuredClone(defaultDatapack)],{enterDefaultInit:false});
    if (newGame) expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
    games.push(game);
    return game;
  };
  const game = prepareGame();
  const run = game.operationEntry.start(id,[]);
  const base = {runId:run.runId,planVersion:run.planVersion};
  expect(game.operationEntry.claimOutcomeReward(base)).toMatchObject({status:'rejected',reason:'NotTerminal'});
  game.operationEntry.commitSceneActionBatch({...base,...choices()});
  const terminal = game.operationEntry.getSnapshot()!;
  const claim = {runId:run.runId,planVersion:terminal.planVersion};
  const before = game.state.resources[rewardId] ?? 0;
  const mandatory = game.eventBus.on('resourceChanged',event=>{
    if (event.resource === rewardId) throw Error('required operation payment rejected');
  });
  expect(game.operationEntry.claimOutcomeReward(claim)).toMatchObject({status:'rejected',category:'rule-fault'});
  expect(game.state.resources[rewardId] ?? 0).toBe(before);
  expect(game.operationEntry.getSnapshot()).toEqual(terminal);
  mandatory();
  const other = vi.fn();
  game.eventBus.observe('resourceChanged',event=>{
    if (event.resource !== rewardId) return;
    expect(game.state.resources[rewardId]).toBe(before+7);
    expect(game.operationEntry.getSnapshot()?.rewardClaim?.award.rawAfter).toBe(before+7);
    throw Error('viewer failed but not the award');
  });
  game.eventBus.observe('resourceChanged',other);
  const result = game.operationEntry.claimOutcomeReward(claim);
  if (result.status !== 'committed') throw Error(JSON.stringify(result));
  expect(result).toMatchObject({
    status:'committed',replayed:false,result:{terminalKind:'success',award:{rawBefore:before,rawAfter:before+7}},
    notificationWarnings:[{message:'viewer failed but not the award'}],
  });
  expect(other).toHaveBeenCalledTimes(1);
  expect(game.operationEntry.claimOutcomeReward(claim)).toMatchObject({status:'committed',replayed:true,operationId:result.operationId});
  expect(game.operationEntry.claimOutcomeReward({...claim,planVersion:claim.planVersion+1})).toMatchObject({
    status:'rejected',reason:'AlreadyClaimed',detail:{operationId:result.operationId},
  });
  expect(other).toHaveBeenCalledTimes(1);
  const reopened = prepareGame();
  reopened.load(game.save(),{strictResume:true});
  expect(reopened.operationEntry.claimOutcomeReward(claim)).toMatchObject({status:'committed',replayed:true,operationId:result.operationId});
  expect(reopened.state.resources[rewardId]).toBe(before+7);
  const basis = {ruleVersion:'fixture',effectiveDigest:'operation-rule',assetDigest:'art',materialDigest:'source'};
  const binding = (domain:string,key:string) => domain === 'operation' && key === id
    ? {key,declaredVersion:1,logicalOrigin:'operation-fixture',rulesDigest:'same-rules',dependencies:{}} : null;
  const current = game.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:60},binding);
  if (current.status !== 'captured') throw Error(JSON.stringify(current));
  expect(current.checkpoint.worlds[0]?.operation).toMatchObject({kind:'terminal',data:{format:'operation-run-v2',run:{rewardClaim:{operationId:result.operationId}}}});
  const fresh = prepareGame(false);
  const restored = fresh.prepareCurrentRestore(JSON.stringify(current.checkpoint),basis,{kind:'startup',sampledNow:100},binding);
  if (restored.status !== 'ready') throw Error(JSON.stringify(restored));
  fresh.installCurrentRestore(restored.plan);
  expect(fresh.operationEntry.claimOutcomeReward(claim)).toMatchObject({status:'committed',replayed:true,operationId:result.operationId});
  expect(fresh.state.resources[rewardId]).toBe(before+7);
  expect(reopened.operationEntry.start(id,[]).runId).not.toBe(run.runId);
  expect(reopened.operationEntry.claimOutcomeReward(claim)).toMatchObject({status:'rejected',reason:'WrongRun'});
});

it('binds an ordinary Route and tactical Beat to exact steps across current V4 restore', () => {
  const entry = content.eventDefinition.locations[0];
  const resolved: OperationResolvedContent = {
    ...content,
    participants: [{actorId:'world',kind:'environment',candidateActionIds:[action]},
      {actorId:'student',kind:'student',profileId:'test:student-operation-profile:shiroko'}],
    studentProfiles:[{id:'test:student-operation-profile:shiroko',characterId:'shiroko',candidateActionIds:[action],
      actionPriorityIds:[action],capabilityIds:[],reasonIds:[],randomSkillRuleId:'bonus'}],
    studentSkillRules:[{id:'bonus',triggerActionIds:[action],chanceBps:10000,effects:[]}],
    actionDefinitions:content.actionDefinitions.map(def=>({...def,allowedParticipantKinds:['environment','student']})),
    eventDefinition: {...content.eventDefinition, actors:[...content.eventDefinition.actors,{id:"student",type:"student",hp:{initial:1,min:0,max:1}}], locations:[
      {...entry,routeEdges:[
        {id:'left',targetLocationId:'combat',label:'Left',description:'Enter from the left.'},
        {id:'right',targetLocationId:'combat',label:'Right',description:'Enter from the right.'},
      ]},
      {id:'combat',stage:'combat',enabledActionIds:[action],maxBeats:2,combinationRules:[],routeEdges:[]},
    ]},
  };
  const basis = {ruleVersion:'fixture',effectiveDigest:'operation-rule',assetDigest:'art',materialDigest:'source'};
  const binding = (domain:string,key:string) => domain === 'operation' && key === id
    ? {key,declaredVersion:1,logicalOrigin:'operation-fixture',rulesDigest:'same-rules',dependencies:{}} : null;
  const reopen = (game:GameInstance) => {
    const current = game.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:60},binding);
    if (current.status !== 'captured') throw Error(JSON.stringify(current));
    const fresh = make(resolved,false);
    const restored = fresh.prepareCurrentRestore(current.checkpoint,basis,{kind:'startup',sampledNow:100},binding);
    if (restored.status !== 'ready') throw Error(JSON.stringify(restored));
    fresh.installCurrentRestore(restored.plan);
    return fresh;
  };
  const game = make(resolved,false);
  expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
  game.mutations.acquireCharacter("Shiroko","story");
  const run = game.operationEntry.start(id,["shiroko"]);
  const scene = {runId:run.runId,planVersion:run.planVersion,...choices()};
  const settled = game.operationEntry.commitSceneActionBatch(scene);
  const opening = game.operationEntry.getSnapshot()!;
  const route = {runId:run.runId,planVersion:opening.planVersion,routeId:'left'};
  const crossed = game.operationEntry.transitionRoute(route);
  expect(crossed.currentLocationId).toBe('combat');
  expect(crossed.routeHistory.at(-1)).toMatchObject({routeId:'left'});
  expect(crossed.planVersion).toBe(opening.planVersion + 1);
  expect(crossed.random).toEqual(opening.random);
  for (const current of [game,reopen(game)]) {
    expect(current.operationEntry.transitionRoute(route)).toEqual(crossed);
    expect(()=>current.operationEntry.transitionRoute({...route,routeId:'right'})).toThrow('StepConflict');
    expect(()=>current.operationEntry.commitSceneActionBatch(scene)).toThrow();
    expect(current.operationEntry.getSnapshot()).toEqual(crossed);
  }
  const beatCommand = {runId:run.runId,planVersion:crossed.planVersion};
  const beat = game.operationEntry.commitBeat(beatCommand);
  const after = game.operationEntry.getSnapshot()!;
  expect(beat).not.toHaveProperty('sceneBatch');
  expect(beat.operationId).not.toBe(settled.operationId);
  expect(beat.timelineSequence).toBeGreaterThan(settled.timelineSequence+1);
  expect(beat.timelineSequence).toBeGreaterThan(crossed.routeHistory.at(-1)!.timelineSequence);
  expect(after.eventState.tracks.progress).toBe(2);
  expect(beat.randomCursorBefore).toBe(crossed.random.tacticalCursor);
  expect(beat.randomCursorAfter).toBe(after.random.tacticalCursor);
  expect(beat.studentSkillChecks).toMatchObject([{actorId:'student', actionId:action, succeeded:true, rawWordsConsumed:1}]);
  expect(beat.randomCursorAfter - beat.randomCursorBefore).toBe(1);
  for (const current of [game,reopen(game)]) {
    expect(current.operationEntry.commitBeat(beatCommand)).toMatchObject({operationId:beat.operationId,replayed:true});
    expect(()=>current.operationEntry.transitionRoute({...route,planVersion:beatCommand.planVersion})).toThrow('StepConflict');
    expect(current.operationEntry.getSnapshot()).toEqual(after);
  }
});
