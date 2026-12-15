import {mapEncounterChoiceKey} from '../../src/arona-clicker/services/map/map-encounter-confirmation';
import {afterEach,expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {createGameCommands} from '../../src/arona-clicker/runtime/runtime-commands';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import type {GameplayMapDef} from '../../src/data-services/contracts/gameplay-map';

const id = 'test:map:checkout';
const map:GameplayMapDef = {
  id,name:'Checkout',executionContractId:'AG-1',resumeVersion:1,startNodeId:'entry',exitNodeIds:['exit'],
  partyCharacterIds:['shiroko','serika'],initialPartyHp:[
    {characterId:'shiroko',initialHp:9,maxHp:10},{characterId:'serika',initialHp:8,maxHp:10},
  ],initialPlayerCost:0,initialTeamResources:[{resourceId:'coins',value:5}],
  nodes:[{id:'entry',title:'Shop',activities:[{id:'shop',title:'Shop',shop:{title:'Shop',offers:[
    {id:'restore',name:'Restore',costs:[{resourceId:'coins',amount:3}],effects:[{resourceId:'coins',amount:2}],heal:{characterId:'shiroko',amount:4}},
    {id:'other',name:'Other',costs:[{resourceId:'coins',amount:1}]},
  ]}}]},{id:'exit',title:'Exit'}],edges:[{fromNodeId:'entry',toNodeId:'exit'}],
};
const roundMap:GameplayMapDef = {
  ...map,id:'test:map:round',name:'Round',startNodeId:'last',exitNodeIds:['last'],
  nodes:[{id:'last',title:'One more round',encounter:{title:'Wait together',rounds:1}}],edges:[],
};
const games:GameInstance[] = [];
afterEach(()=>{for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks();});
function make() {
  vi.spyOn(console,'debug').mockImplementation(()=>{});
  const game = new GameInstance();
  game.init([{...structuredClone(defaultDatapack),maps:[map,roundMap]}]);
  for (const char of map.partyCharacterIds) {
    const variant = [...game.registry.characterVariants.values()].find(row=>row.proto === char);
    if (!variant) throw Error('fixture requires a known ' + char);
    game.mutations.acquireCharacter(variant.id,'event');
  }
  games.push(game);
  return {game,commands:createGameCommands(game)};
}

it('binds actual Team account and capped healing to the accepted Shop draft, not a request ID',()=>{
  const {game,commands} = make();
  const run = commands.startMap(id);
  const draft = {baseStep:run.step,nodeId:'entry',activityId:'shop',draftVersion:0};
  const paid = commands.purchaseMapShopOffer(run.runId,'restore','caller-1',draft);
  expect(paid.step).toBe(1);
  expect(paid.teamResources).toEqual([{resourceId:'coins',value:4}]);
  expect(paid.partyHp).toContainEqual({characterId:'shiroko',currentHp:10});
  expect(paid.activeActivity?.lastPurchase).toMatchObject({baseDraftVersion:0,heal:{restored:1}});
  expect(commands.purchaseMapShopOffer(run.runId,'restore','caller-2',draft)).toMatchObject({
    replayed:true,step:1,lastAccepted:{operationId:paid.lastAccepted?.operationId},
  });
  expect(()=>commands.purchaseMapShopOffer(run.runId,'restore','caller-1',{...draft,draftVersion:1})).toThrow('StepConflict');
  expect(()=>commands.purchaseMapShopOffer(run.runId,'other','caller-1',draft)).toThrow('StepConflict');
  expect(game.mapRun.getSnapshot()).toEqual(paid);
  const saved = game.save();
  const resumed = make();
  resumed.game.load(saved,{strictResume:true});
  expect(resumed.commands.purchaseMapShopOffer(run.runId,'restore','caller-new',draft)).toMatchObject({replayed:true});
  const leaving = resumed.commands.leaveMapShop(run.runId,{...draft,baseStep:1,draftVersion:1});
  expect(leaving.step).toBe(2);
  expect(()=>resumed.commands.purchaseMapShopOffer(run.runId,'restore','caller-1',draft)).toThrow('StepExpired');
});

it('binds actual Encounter choices, returns terminal receipts after reopen, and refuses a new run with the same map',()=>{
  const {game,commands} = make();
  const started = commands.startMap(roundMap.id);
  const view = started.activeEncounter!;
  const command = {runId:started.runId,requestId:'first',expectedStep:started.step,
    expectedCommitVersion:started.commitVersion,choiceKey:mapEncounterChoiceKey(view),
    draft:{nodeId:view.nodeId,round:view.round,draftVersion:view.draftVersion}};
  const concluded = commands.commitMapEncounterRound(command);
  expect(concluded).toMatchObject({step:1,status:'success',commitVersion:1,
    lastAccepted:{receipt:{kind:'encounter',commitVersion:1}}});
  expect(concluded.lastEncounterCommit?.operationId).toBe(concluded.lastAccepted?.operationId);
  expect(commands.commitMapEncounterRound({...command,requestId:'new'})).toMatchObject({replayed:true,status:'success'});
  expect(()=>commands.commitMapEncounterRound({...command,choiceKey:'[[["shiroko","swap","other"]],[],null,null]'})).toThrow('StepConflict');
  const saved = game.save();
  expect(saved.mapRun).toMatchObject({format:'map-run-v2',run:{status:'success'}});
  const reopened = make();
  reopened.game.load(saved,{strictResume:true});
  expect(reopened.commands.commitMapEncounterRound({...command,requestId:'new-again'})).toMatchObject({
    replayed:true,lastAccepted:{operationId:concluded.lastAccepted?.operationId},
  });
  expect(reopened.commands.startMap(roundMap.id).runId).not.toBe(started.runId);
  expect(()=>reopened.commands.commitMapEncounterRound(command)).toThrow('WrongRun');
});
