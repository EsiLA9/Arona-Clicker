import {afterEach,expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {createGameCommands} from '../../src/arona-clicker/runtime/runtime-commands';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {gameplayBMapDatapack,GAMEPLAY_B_MAP_SPOT_ID} from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import {RUINS_TRIP_ENTRY,RUINS_TRIP_ID} from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';

const games:GameInstance[]=[];
afterEach(()=>{for(const game of games.splice(0))game.dispose();vi.restoreAllMocks();});
function make(){
  vi.spyOn(console,'debug').mockImplementation(()=>{});
  const game=new GameInstance();games.push(game);
  game.init([structuredClone(defaultDatapack),structuredClone(gameplayBMapDatapack)],{enterDefaultInit:false});
  expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
  game.storyService.resetPlayback();
  createGameCommands(game).unlockSpot(GAMEPLAY_B_MAP_SPOT_ID);
  game.mutations.acquireCharacter('Shiroko','event');
  game.mutations.acquireCharacter('Serika','event');
  return {game,commands:createGameCommands(game),query:game.mapRun};
}
it('checks ownership and source Spot before installing one MapRun and replays the same advance without changing the following round',()=>{
 const {game,commands,query}=make();
 expect(query.getFieldTripParty().map(p=>p.characterId)).toContain('shiroko');
 expect(commands.startFieldTrip('not-a-spot',RUINS_TRIP_ENTRY,['shiroko'])).toMatchObject({status:'rejected'});
 expect(commands.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko','shiroko'])).toMatchObject({status:'rejected'});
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
