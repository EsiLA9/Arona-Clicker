import {afterEach,expect,it} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {createGameCommands} from '../../src/arona-clicker/runtime/runtime-commands';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {gameplayBMapDatapack} from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import type {SaveBasis,SaveCheckpoint} from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
const RETIRED='base:spot:variant_training';
const OFFICE='base:init:schale_office';
const OTHER='base:init:millennium';
const basis={ruleVersion:'identity',materialDigest:'material',effectiveDigest:'effective',assetDigest:'assets'} satisfies SaveBasis;
const clock={mode:'paused',savedAt:1000,offlineEligible:false} as const;
const games:GameInstance[]=[];
afterEach(()=>{for (const game of games.splice(0))game.dispose()});
function make(){
  const game=new GameInstance();games.push(game);
  game.init([structuredClone(defaultDatapack),structuredClone(gameplayBMapDatapack)],{enterDefaultInit:false});
  return game;
}
function start(id=OFFICE){
  const game=make();game.inits.unlockInit(id);
  expect(game.inits.startNewGame(id)).toBe(true);
  game.storyService.resetPlayback();
  return game;
}
function capture(game:GameInstance):SaveCheckpoint{
  const result=game.captureCurrentCheckpoint(basis,clock,()=>null);
  if(result.status!=='captured')throw Error(JSON.stringify(result));
  return structuredClone(result.checkpoint);
}
function oldSave(){
  const checkpoint=capture(start());
  const facts=checkpoint.worlds.find(w=>w.initId===OFFICE)!.facts.spotLevels as Record<string,number>;
  expect(facts[RETIRED]).toBeUndefined(); // new content grants neither the old Spot nor its level
  facts[RETIRED]=1;
  return checkpoint;
}
function prepare(game:GameInstance,checkpoint:SaveCheckpoint){
  return game.prepareCurrentRestore(checkpoint,basis,{kind:'committed'},()=>null);
}
function restore(game:GameInstance,checkpoint:SaveCheckpoint){
  const restored=prepare(game,checkpoint);
  if(restored.status!=='ready')throw Error(JSON.stringify(restored));
  game.installCurrentRestore(restored.plan);game.resumeAfterAuthoring(false);
}
it('retains only the historical Schale holding through cold save and park/return without restoring any old facility definition or command',()=>{
  const game=make();restore(game,oldSave());
  expect(game.state.spotLevels[RETIRED]).toBe(1);
  expect(game.registry.spots.has(RETIRED)).toBe(false);
  expect(game.registry.spotsOfArea('base:area:schale_main')).not.toContain(RETIRED);
  expect(game.mutations.canMutateSpot(RETIRED)).toBe(false);
  expect(createGameCommands(game).unlockSpot(RETIRED)).toMatchObject({status:'rejected'});
  expect(capture(game).worlds.find(w=>w.initId===OFFICE)?.facts.spotLevels[RETIRED]).toBe(1);
  game.inits.unlockInit(OTHER);
  expect(game.inits.enterInit(OTHER)).toBe(true);game.storyService.resetPlayback();
  expect(game.state.spotLevels[RETIRED]).toBeUndefined();
  const parked=capture(game);
  expect(parked.worlds.find(w=>w.initId===OFFICE)?.facts.spotLevels[RETIRED]).toBe(1);
  expect(parked.worlds.find(w=>w.initId===OTHER)?.facts.spotLevels[RETIRED]).toBeUndefined();
  const cold=make();restore(cold,parked);
  expect(cold.state.spotLevels[RETIRED]).toBeUndefined();
  expect(cold.inits.enterInit(OFFICE)).toBe(true);
  expect(cold.state.spotLevels[RETIRED]).toBe(1);
  expect(capture(cold).worlds.find(w=>w.initId===OFFICE)?.facts.spotLevels[RETIRED]).toBe(1);
});
it('rejects an unknown facility, the retired ID in the wrong world or global scope, and impossible historical levels',()=>{
  const rejects=(checkpoint:SaveCheckpoint)=>{
    expect(prepare(make(),checkpoint)).toMatchObject({status:'rejected',issue:{code:'spot-scope'}});
  };
  const unknown=oldSave();
  const officeFacts=unknown.worlds.find(w=>w.initId===OFFICE)!.facts.spotLevels as Record<string,number>;
  officeFacts['base:spot:variant_training_impostor']=1;
  rejects(unknown);
  const wrongWorld=capture(start(OTHER));
  (wrongWorld.worlds.find(w=>w.initId===OTHER)!.facts.spotLevels as Record<string,number>)[RETIRED]=1;
  rejects(wrongWorld);
  const global=oldSave();
  (global.global.spotLevels as Record<string,number>)[RETIRED]=1;
  rejects(global);
  const invalid=oldSave();
  (invalid.worlds.find(w=>w.initId===OFFICE)!.facts.spotLevels as Record<string,number>)[RETIRED]=2;
  rejects(invalid);
});
