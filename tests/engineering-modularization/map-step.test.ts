import beforeMapReceipts from '../../ai/initiatives/map-operation-decomposition/baseline/map-rounds.json';
import { MapRunService } from '../../src/arona-clicker/services/map/map-run-service';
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
const potion = 'test:item:field-kit';
const roundMap:GameplayMapDef = {
  ...map,id:'test:map:round',name:'Round',startNodeId:'last',exitNodeIds:['last'],
  nodes:[{id:'last',title:'One more round',encounter:{title:'Wait together',rounds:1}}],edges:[],
};
const manualMap:GameplayMapDef = {
  ...roundMap,id:'test:map:manual',
  nodes:[{id:'last',title:'Manual',encounter:{title:'Check and sign',completion:{kind:'manual',label:'Complete'}}}],
};
const itemMap:GameplayMapDef = {
  ...roundMap,id:'test:map:with-item',
  actions:[
    {id:'patch',name:'Patch',eligibleCharacterIds:[],target:{kind:'partyCharacter'},agility:{base:8,max:8},
      effectProgram:{resolve:[{op:'heal',target:'primary',amount:1}]}},
    {id:'finish',name:'Complete battle',eligibleCharacterIds:['shiroko'],target:{kind:'enemy'},agility:{base:1,max:1},
      effectProgram:{resolve:[{op:'damage',target:'primary',amount:3}]}},
  ],
  nodes:[{id:'last',title:'One more action',encounter:{title:'Use the remaining kit',
    enemies:[{id:'dummy',initialHp:1,maxHp:1,agility:0,actions:[]}],
    participants:[{characterId:'shiroko',actions:[{actionId:'finish',tendencyWeight:1}]}],
    itemActions:[{itemId:potion,actionId:'patch'}]}}],
};
function golden(mode:GameplayMapDef['executionContractId']):GameplayMapDef {
  const ag = mode === 'AG-1';
  return {
    ...roundMap,id:ag?'test:map:sequential-order':'test:map:grouped-order',executionContractId:mode,
    actions:[
      {id:'finish',name:'Slow finisher',eligibleCharacterIds:['shiroko'],target:{kind:'enemy'},
        ...(ag ? {agility:{base:1,max:1}} : {}),effectProgram:{resolve:[{op:'damage',target:'primary',amount:2}]}},
      {id:'enemy-start',name:'Fast opponent',eligibleCharacterIds:[],target:{kind:'partyCharacter'},
        ...(ag ? {agility:{base:8,max:8}} : {}),effectProgram:{resolve:[{op:'damage',target:'primary',amount:1}]}},
    ],
    nodes:[{id:'last',title:'Compare order',encounter:{title:'Compare order',
      enemies:[{id:'dummy',initialHp:1,maxHp:1,...(ag ? {agility:0} : {}),actions:[{actionId:'enemy-start',tendencyWeight:1}]}],
      participants:[{characterId:'shiroko',actions:[{actionId:'finish',tendencyWeight:1}]}]}}],
  };
}
const ordered = golden('AG-1');
const grouped = golden('E1-GROUPED-1');
const games:GameInstance[] = [];
afterEach(()=>{for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks();});
function make(newGame = true) {
  vi.spyOn(console,'debug').mockImplementation(()=>{});
  const game = new GameInstance();
  const pack = structuredClone(defaultDatapack);
  game.init([{...pack,maps:[map,roundMap,manualMap,itemMap,ordered,grouped],items:[...(pack.items ?? []),{id:potion,name:'Field kit',description:'Use once',maxStack:1,rarity:'common',type:'consumable'}]}],{enterDefaultInit:false});
  if (newGame) expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
  for (const char of newGame ? map.partyCharacterIds : []) {
    const variant = [...game.registry.characterVariants.values()].find(row=>row.proto === char);
    if (!variant) throw Error('fixture requires a known ' + char);
    game.mutations.acquireCharacter(variant.id,'event');
  }
  games.push(game);
  return {game,commands:createGameCommands(game)};
}

it('looks at missing, available, blocked and resumed map entries without charging a step or changing a run', () => {
  const { game, commands } = make();
  const query = game.mapRun;
  const revision = () => Number(game.mutations.commandCommit.readSaveRevision());
  const initialRevision = revision();
  expect(query.getEntryView('test:map:absent')).toMatchObject({mode:'unavailable',reason:'map-not-found'});
  const fresh = query.getEntryView(id);
  expect(fresh).toMatchObject({mode:'fresh',partyMode:'fixed',teamResources:[{resourceId:'coins',value:5}]});
  expect(fresh.party.map(member => [member.characterId,member.admission])).toEqual([
    ['shiroko','admitted'],['serika','admitted'],
  ]);
  expect(query.getSnapshot()).toBeNull();
  expect(revision()).toBe(initialRevision);
  const started = commands.startMap(id);
  const runningRevision = revision();
  const resume = query.getEntryView(id);
  expect(resume).toMatchObject({mode:'resume',progress:{runId:started.runId,currentNodeId:'entry',
    currentNodeTitle:'Shop',activity:{kind:'shop',position:1,total:1}}});
  expect(query.getEntryView(roundMap.id)).toMatchObject({mode:'blocked',reason:'other-map-active',blockedByMapName:'Checkout'});
  expect(Object.isFrozen(resume.party)).toBe(true);
  expect(query.getSnapshot()).toEqual(started);
  expect(revision()).toBe(runningRevision);
  const saved = game.save();
  const restored = make();
  restored.game.load(saved,{strictResume:true});
  expect(restored.game.mapRun.getEntryView(id)).toEqual(resume);
});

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
  expect(resumed.commands.leaveMapShop(run.runId,{...draft,baseStep:1,draftVersion:1})).toMatchObject({replayed:true,step:2});
  const revision = resumed.game.mutations.commandCommit.readSaveRevision();
  const moved = resumed.commands.moveMap(run.runId,'exit',leaving.step);
  expect(moved).toMatchObject({status:'success',currentNodeId:'exit',step:3});
  expect(resumed.game.mutations.commandCommit.readSaveRevision()).toBe(Number(revision)+1);
  expect(resumed.commands.moveMap(run.runId,'exit',leaving.step)).toMatchObject({replayed:true,status:'success'});
  expect(resumed.game.mutations.commandCommit.readSaveRevision()).toBe(Number(revision)+1);
  expect(()=>resumed.commands.moveMap(run.runId,'entry',leaving.step)).toThrow('StepConflict');

  expect(()=>resumed.commands.purchaseMapShopOffer(run.runId,'restore','caller-1',draft)).toThrow('StepExpired');
});

it('binds actual Encounter choices, returns terminal receipts after reopen, and refuses a new run with the same map',()=>{
  const {game,commands} = make();
  const started = commands.startMap(roundMap.id);
  const view = started.activeEncounter!;
  const command = {runId:started.runId,requestId:'first',expectedStep:started.step,
    expectedCommitVersion:started.commitVersion,choiceKey:mapEncounterChoiceKey(view),
    draft:{nodeId:view.nodeId,round:view.round,draftVersion:view.draftVersion}};
  const settled = commands.commitMapEncounterRound(command);
  if (settled.status !== 'committed') throw Error('Map did not commit: '+settled.reason);
  const concluded = settled.result;
  expect(settled.operationId).toBe(concluded.lastAccepted?.operationId);
  expect(concluded).toMatchObject({step:1,status:'success',commitVersion:1,
    lastAccepted:{receipt:{kind:'encounter',commitVersion:1}}});
  expect(concluded.lastEncounterCommit?.operationId).toBe(concluded.lastAccepted?.operationId);
  expect(commands.commitMapEncounterRound({...command,requestId:'new'})).toMatchObject({status:'committed',replayed:true,result:{status:'success'}});
  expect(commands.commitMapEncounterRound({...command,choiceKey:'[[["shiroko","swap","other"]],[],null,null]'})).toMatchObject({status:'rejected',reason:'StepConflict'});
  const saved = game.save();
  expect(saved.mapRun).toMatchObject({format:'map-run-v2',run:{status:'success'}});
  const reopened = make();
  reopened.game.load(saved,{strictResume:true});
  expect(reopened.commands.commitMapEncounterRound({...command,requestId:'new-again'})).toMatchObject({
    replayed:true,operationId:concluded.lastAccepted?.operationId,
  });
  const basis = {ruleVersion:'fixture',effectiveDigest:'map-rule',assetDigest:'art',materialDigest:'source'};
  const binding = (domain:string,key:string) => domain === 'map' && key === roundMap.id
    ? {key,declaredVersion:1,logicalOrigin:'map-fixture',rulesDigest:'same-rules',dependencies:{}} : null;
  const current = game.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:60},binding);
  if (current.status !== 'captured') throw Error(JSON.stringify(current));
  expect(current.checkpoint.worlds[0]?.map).toMatchObject({kind:'terminal',data:{format:'map-run-v2',run:{lastAccepted:{operationId:settled.operationId}}}});
  const fresh = make(false);
  const restored = fresh.game.prepareCurrentRestore(JSON.stringify(current.checkpoint),basis,{kind:'startup',sampledNow:100},binding);
  if (restored.status !== 'ready') throw Error(JSON.stringify(restored));
  fresh.game.installCurrentRestore(restored.plan);
  expect(fresh.commands.commitMapEncounterRound(command)).toMatchObject({status:'committed',operationId:settled.operationId,replayed:true});
  expect(reopened.commands.startMap(roundMap.id).runId).not.toBe(started.runId);
  expect(reopened.commands.commitMapEncounterRound(command)).toMatchObject({status:'rejected',reason:'WrongRun'});
});

it('stages the last mapped consumable and terminal Map together; a rule failure rolls both back',()=>{
  const {game,commands} = make();
  game.mutations.addItem(potion,1,1);
  const initial = commands.startMap(itemMap.id);
  const start = initial.activeEncounter!;
  const draft = commands.setMapItemDraft(initial.runId,potion,{kind:'partyCharacter',characterId:'shiroko'},
    {nodeId:start.nodeId,round:start.round,draftVersion:start.draftVersion});
  const encounter = draft.activeEncounter!;
  const command = {runId:draft.runId,requestId:'item',expectedStep:draft.step,
    expectedCommitVersion:draft.commitVersion,choiceKey:mapEncounterChoiceKey(encounter),
    draft:{nodeId:encounter.nodeId,round:encounter.round,draftVersion:encounter.draftVersion}};
  const fault = game.eventBus.on('itemCollected',event=>{
    if (event.itemId === potion && event.count === -1) throw Error('required inventory rule failed');
  });
  expect(commands.commitMapEncounterRound(command)).toMatchObject({
    status:'rejected',category:'rule-fault',diagnostic:{message:'required inventory rule failed'},
  });
  expect(game.state.inventory[potion]).toBe(1);
  expect(game.mapRun.getSnapshot()).toEqual(draft);
  fault();
  const later = vi.fn();
  game.eventBus.observe('itemCollected',event=>{
    if (event.itemId !== potion || event.count !== -1) return;
    expect(game.state.inventory[potion]).toBeUndefined();
    expect(game.mapRun.getWorkspaceView(draft.runId)).toMatchObject({kind:'success'});
    throw Error('one optional inventory view failed');
  });
  game.eventBus.observe('itemCollected',later);
  const result = commands.commitMapEncounterRound(command);
  expect(result).toMatchObject({status:'committed',result:{status:'success',lastEncounterCommit:{item:{itemId:potion,consumedCount:1}}},
    notificationWarnings:[{message:'one optional inventory view failed'}]});
  expect(later).toHaveBeenCalledTimes(1);
  expect(commands.commitMapEncounterRound({...command,requestId:'new'})).toMatchObject({status:'committed',replayed:true});
  expect(later).toHaveBeenCalledTimes(1);
});

it('binds manual Encounter completion to the actually confirmed round and replays after close',()=>{
  const {commands} = make();
  const active = commands.startMap(manualMap.id);
  const encounter = active.activeEncounter!;
  const draft = {nodeId:encounter.nodeId,round:encounter.round,draftVersion:encounter.draftVersion};
  const done = commands.completeMapEncounter(active.runId,active.step,draft);
  expect(done).toMatchObject({status:'success',commitVersion:0,step:1});
  expect(commands.completeMapEncounter(active.runId,active.step,draft)).toMatchObject({replayed:true,step:1});
  expect(()=>commands.completeMapEncounter(active.runId,active.step,{...draft,round:draft.round+1})).toThrow('StepConflict');
});

it('chooses distinct authored orders and rejects missing or retired contracts without a Run',()=>{
  const {game,commands} = make();
  const resolveRound = (map:GameplayMapDef) => {
    const run = commands.startMap(map.id);
    const encounter = run.activeEncounter!;
    return commands.commitMapEncounterRound({
      runId:run.runId,requestId:'right-now',expectedStep:run.step,
      expectedCommitVersion:run.commitVersion,choiceKey:mapEncounterChoiceKey(encounter),
      draft:{nodeId:encounter.nodeId,round:encounter.round,draftVersion:encounter.draftVersion},
    });
  };
  vi.spyOn(Math,'random').mockReturnValue(0.3125);
  const ag = resolveRound(ordered);
  expect(ag).toMatchObject({status:'committed',result:{status:'success',lastEncounterCommit:{executionContractId:'AG-1'}}});
  if (ag.status !== 'committed') throw Error(ag.reason);
  expect(ag.result.partyHp.reduce((sum,row)=>sum+row.currentHp,0)).toBe(16);
  expect(ag.result.lastEncounterCommit?.executionSequence?.[0]?.sourceKind).toBe('enemyAction');
  const phase = resolveRound(grouped);
  expect(phase).toMatchObject({status:'committed',result:{status:'success',lastEncounterCommit:{executionContractId:'E1-GROUPED-1'}}});
  if (phase.status !== 'committed') throw Error(phase.reason);
  expect(phase.result.partyHp.reduce((sum,row)=>sum+row.currentHp,0)).toBe(17);
  expect(phase.result.lastEncounterCommit?.executionSequence).toBeUndefined();
  // Preserve all evidence from the two original rules (including the absence of an AG-1 sequence on grouped runs).
  // IDs are random, but equal occurrences must still point to the same object.
  const ids=new Map<string,string>();
  const observations=[ag.result,phase.result].map(run=>({
    status:run.status,step:run.step,partyHp:run.partyHp,teamResources:run.teamResources,receipt:run.lastEncounterCommit,
  }));
  const canonical=JSON.stringify(observations).replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g,value=>{
    const id=ids.get(value) || ('UUID'+(ids.size+1));
    ids.set(value,id);
    return id;
  });
  expect(JSON.parse(canonical)).toEqual(beforeMapReceipts);

  const reopened = make();
  reopened.game.load(game.save(),{strictResume:true});
  expect(reopened.game.mapRun.getWorkspaceView(phase.result.runId)).toMatchObject({kind:'success'});
  for (const bad of [undefined,'E1-COMPAT-1','unknown-eval']) {
    const def = {...grouped,executionContractId:bad} as unknown as GameplayMapDef;
    const owner = new MapRunService({resolve:()=>def});
    expect(()=>owner.start(def.id,phase.result.party)).toThrow('InvalidMapExecutionContract');
    expect(owner.getSnapshot()).toBeNull();
  }
});
