import {afterEach,expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {createGameCommands} from '../../src/arona-clicker/runtime/runtime-commands';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {gameplayBMapDatapack,GAMEPLAY_B_MAP_SPOT_ID} from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import {RUINS_TRIP_ENTRY,RUINS_TRIP_ID,ruinsFieldTripMap} from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';

const games:GameInstance[]=[];
afterEach(()=>{for(const game of games.splice(0))game.dispose();vi.restoreAllMocks();});
function make(enter=true,unlock=true){
  vi.spyOn(console,'debug').mockImplementation(()=>{});
  const game=new GameInstance();games.push(game);
  game.init([structuredClone(defaultDatapack),structuredClone(gameplayBMapDatapack)],{enterDefaultInit:false});
  if(!enter)return {game,commands:createGameCommands(game),query:game.mapRun};
  expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
  game.storyService.resetPlayback();
  if(unlock)createGameCommands(game).unlockSpot(GAMEPLAY_B_MAP_SPOT_ID);
  game.mutations.acquireCharacter("base:variant:shiroko",'event');
  game.mutations.acquireCharacter("base:variant:serika",'event');
  return {game,commands:createGameCommands(game),query:game.mapRun};
}
it('checks ownership and source Spot before installing one MapRun and replays the same advance without changing the following round',()=>{
 const {game,commands,query}=make();
 expect(query.getFieldTripParty().map(p=>p.characterId)).toContain('shiroko');
 expect(commands.startFieldTrip('not-a-spot',RUINS_TRIP_ENTRY,['shiroko'])).toMatchObject({status:'rejected'});
 expect(commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko','shiroko'])).toMatchObject({status:'rejected'});
 expect(commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko'],['serika'])).toMatchObject({status:'rejected'});
 expect(query.getFieldTrip()).toBeNull();
 const started=commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko','serika']);
 if(started.status!=='committed')throw Error(JSON.stringify(started)+' area='+game.state.currentAreaId+' source='+JSON.stringify(game.registry.spots.get(GAMEPLAY_B_MAP_SPOT_ID)?.functionalities));
 expect(started.result).toMatchObject({mapId:RUINS_TRIP_ID,status:'inProgress',round:1});
 expect(commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['serika'])).toMatchObject({status:'rejected'});
 const before=query.getFieldTrip()!;
 const clicked=commands.advanceFieldTrip(before.runId,before.revision);
 expect(clicked.status).toBe('committed');
 if(clicked.status!=='committed')throw Error(JSON.stringify(clicked));
 const after=query.getFieldTrip()!;
 expect(after.revision).toBe(before.revision+1);
 expect(commands.advanceFieldTrip(before.runId,before.revision)).toMatchObject({status:'committed',operationId:clicked.operationId,replayed:true});
 expect(query.getFieldTrip()).toEqual(after);
 expect(game.save().mapRun).toMatchObject({format:'map-run-v3',run:JSON.parse(JSON.stringify(after))});
 const fresh=make();
 fresh.game.load(game.save(),{strictResume:true});
 expect(fresh.query.getFieldTrip()).toEqual(after);
 expect(fresh.commands.advanceFieldTrip(before.runId,before.revision)).toMatchObject({status:'committed',operationId:clicked.operationId,replayed:true});
 expect(fresh.query.getFieldTrip()).toEqual(after);
 expect(fresh.commands.abandonFieldTrip(after.runId)).toMatchObject({status:'committed'});
 expect(fresh.query.getFieldTrip()).toBeNull();
 expect(fresh.game.save().mapRun).toBeUndefined();
});

const basis={ruleVersion:'field-trip-test',effectiveDigest:'a',assetDigest:'b',materialDigest:'c'};
const clock={mode:'paused',offlineEligible:false,savedAt:100} as const;
const binding=(domain:string,key:string)=>domain==='map'&&key===RUINS_TRIP_ID
 ? {key,declaredVersion:ruinsFieldTripMap.resumeVersion,logicalOrigin:'test:selected',rulesDigest:'trip-current',dependencies:{}}:null;

it('captures and restores the new journey using the actual WorldCheckpoint path without reroll',()=>{
 const {game,commands,query}=make();
 game.bindCurrentCheckpointRules(basis,binding);
 const started=commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko']);
 if(started.status!=='committed')throw Error(JSON.stringify(started));
 const checkpoint=game.captureCurrentCheckpoint(basis,clock,binding);
 if(checkpoint.status!=='captured')throw Error(JSON.stringify(checkpoint));
 const target=make(false);
 const result=target.game.prepareCurrentRestore(JSON.stringify(checkpoint.checkpoint),basis,{kind:'startup',sampledNow:100},binding);
 if(result.status!=='ready')throw Error(JSON.stringify(result));
 target.game.installCurrentRestore(result.plan);
 target.game.bindCurrentCheckpointRules(basis,binding);
 expect(target.query.getFieldTrip()).toEqual(query.getFieldTrip());
 expect(target.game.captureCurrentCheckpoint(basis,clock,binding)).toEqual(checkpoint);
});
it('holds retired Map and Operation wire material, without replaying it, until the user ends only those sessions',()=>{
 const {game}=make();
 const capture=game.captureCurrentCheckpoint(basis,clock,binding);
 if(capture.status!=='captured')throw Error(JSON.stringify(capture));
 // A representative v2 sealed envelope deliberately contains obsolete nested
 // content. The new restore must preserve its bytes as data, not interpret it.
 const checkpoint=JSON.parse(JSON.stringify(capture.checkpoint));
 const world=checkpoint.worlds[0];
 for(const [domain,key,format,id] of [['map','mapId','map-run-v2','retired-map'],['operation','eventId','operation-run-v2','retired-operation']]){
   world[domain]={kind:'active',binding:{key:id,declaredVersion:1,logicalOrigin:'old',rulesDigest:'old',dependencies:{}},
     data:{format,[key]:id,resumeVersion:1,run:{runId:'old-run-'+id,[key]:id,status:'inProgress',privateObsoleteData:{values:[1,2,3]}}}};
 }
 const target=make(false);
 const result=target.game.prepareCurrentRestore(checkpoint,basis,{kind:'startup',sampledNow:100},binding);
 if(result.status!=='ready')throw Error(JSON.stringify(result));
 expect(result.plan.holds).toHaveLength(2);
 for(const domain of ['map','operation'] as const)expect(result.plan.checkpoint.worlds[0][domain]).toMatchObject({kind:'held',material:world[domain]});
 target.game.installCurrentRestore(result.plan);
 target.game.bindCurrentCheckpointRules(basis,binding);
 expect(target.query.getFieldTrip()).toBeNull();
 expect(target.query.getHeldFieldTrip()).toHaveLength(2);
 expect(()=>target.game.save()).toThrow(/旧旅程尚未处理/);
 expect(target.commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko'])).toMatchObject({status:'rejected'});
 const before=structuredClone(target.game.state);
 const kept=target.game.captureCurrentCheckpoint(basis,clock,binding);
 if(kept.status!=='captured')throw Error(JSON.stringify(kept));
 for(const domain of ['map','operation'] as const) expect(kept.checkpoint.worlds[0][domain]).toMatchObject({kind:'held',material:world[domain]});
 expect(target.commands.endHeldFieldTrip()).toMatchObject({status:'committed'});
 expect(target.query.getHeldFieldTrip()).toEqual([]);
 expect(target.game.state).toEqual(before);
 const ended=target.game.captureCurrentCheckpoint(basis,clock,binding);
 if(ended.status!=='captured')throw Error(JSON.stringify(ended));
 expect(ended.checkpoint.worlds[0]).toMatchObject({map:{kind:'empty'},operation:{kind:'empty'}});
});

it('rejects malformed or retired direct imports before altering the existing live hand, resources or state identity',()=>{
 const {game,commands,query}=make();
 const started=commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['serika']);
 if(started.status!=='committed')throw Error(JSON.stringify(started));
 const before=query.getFieldTrip();
 const state=game.state;
 const saved=game.save();
 const malformed=structuredClone(saved);
 if(malformed.mapRun?.format!=='map-run-v3')throw Error('Missing v3');
 malformed.mapRun.run.hand[0]!.targetId='missing-target';
 expect(()=>game.load(malformed,{strictResume:true})).toThrow(/无法续玩/);
 expect(game.state).toBe(state);
 expect(query.getFieldTrip()).toEqual(before);
 expect(game.save().mapRun).toEqual(saved.mapRun);
 expect(game.state.resources).toEqual(saved.playerState.resources);
 const old={...saved,mapRun:undefined,operationRun:{format:'operation-run-v2'}};
 expect(()=>game.load(old,{strictResume:true})).toThrow(/旧旅程/);
 expect(game.state).toBe(state);
 expect(query.getFieldTrip()).toEqual(before);
});

it('uses the real Spot ownership policy before departure: visible alone is not purchased',()=>{
 const {game,commands,query}=make(true,false);
 expect(game.state.spotLevels[GAMEPLAY_B_MAP_SPOT_ID]??0).toBe(0);
 expect(commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko'])).toMatchObject({status:'rejected'});
 expect(query.getFieldTrip()).toBeNull();
 expect(commands.unlockSpot(GAMEPLAY_B_MAP_SPOT_ID)).toMatchObject({status:'committed'});
 expect(commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko'])).toMatchObject({status:'committed'});
});

it('projects the requested owned Variant for cultivation without adding duplicate Character seats to departure',()=>{
 const {game,query}=make();
 expect(query.getFieldTripParty(RUINS_TRIP_ID,"base:variant:hoshino_swimsuit")).toEqual([]);
 game.mutations.acquireCharacter("base:variant:hoshino",'event');
 game.mutations.acquireCharacter("base:variant:hoshino_swimsuit",'event');
 const defaultSeat=query.getFieldTripParty(RUINS_TRIP_ID).filter(row=>row.characterId==='hoshino');
 expect(defaultSeat.map(row=>row.variantId)).toEqual(["base:variant:hoshino"]);
 const focused=query.getFieldTripParty(RUINS_TRIP_ID,"base:variant:hoshino_swimsuit");
 expect(focused).toHaveLength(1);
 expect(focused[0]).toMatchObject({variantId:"base:variant:hoshino_swimsuit",characterId:'hoshino',sources:{strike:'固有'}});
 expect(focused[0].cards).toContain('strike');
 expect(query.getFieldTripParty(RUINS_TRIP_ID).filter(row=>row.characterId==='hoshino')).toEqual(defaultSeat);
});
