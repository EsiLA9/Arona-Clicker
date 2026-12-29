import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { hasEnteredDiscoveryMap } from '../../src/arona-clicker/state/information-progress';
import { firstEntryRevealsLanding } from '../../src/arona-clicker/services/world/map-entry-preview';

const A='base:init:schale_office', B='base:init:millennium';
const games:GameInstance[]=[];
afterEach(()=>games.splice(0).forEach(g=>g.dispose()));
function fixture(){
  const pack=structuredClone(defaultDatapack);
  delete pack.inits.find(i=>i.id===A)!.startStoryId;
  const area=pack.areas.find(a=>a.initId===A&&a.navigationMapId)!;
  const map=pack.areaMaps!.find(m=>m.id===area.navigationMapId)!;
  const root=pack.areaMaps!.find(m=>m.type==='atlas'&&m.atlasRoot)!;
  const child=pack.areaMaps!.find(m=>m.id==='base:graph:foundation')!;
  for(const [row,index] of [[map,0],[root,0],[child,0]] as const){
    const node=row.nodes[index];node.reveal={...node.reveal,existence:{mode:'explicit'}};
    row.firstEntryDiscovery={selectors:[{kind:'node',nodeId:node.id}]};
  }
  const game=new GameInstance();games.push(game);game.init([pack],{enterDefaultInit:false});
  expect(game.inits.startNewGame(A)).toBe(true);
  expect(game.state.currentAreaId).toBe(area.id);
  return {game,pack,area,map,root,child};
}
const entered=(game:GameInstance,id:string)=>hasEnteredDiscoveryMap(game.registry,game.state,id);
const revision=(game:GameInstance)=>game.mutations.commandCommit.readSaveRevision();
it('1142 restores and previews without consuming; genuine area opening marks and discovers in one owner',async()=>{
  const {game,area,map,root}=fixture();
  const node=map.nodes[0];
  expect(game.areaMap.getNodeView(map.id,node.id)).toBeNull();
  game.observeAreaMapSession([map.id]);
  game.mutations.acquireAreaMap(map.id);
  expect(game.resumeAreaMap(map.id)).toBe(false);
  expect(entered(game,map.id)).toBe(false);
  expect(game.openAreaMapFromArea(area.id,true).success).toBe(true);
  expect(entered(game,map.id)).toBe(false);
  expect(game.openAreaMapFromArea(area.id).success).toBe(true);
  expect(game.areaMap.getNodeView(map.id,node.id)).not.toBeNull();
  expect(entered(game,map.id)).toBe(true);
  const before=revision(game);
  expect(game.openAreaMapFromArea(area.id).success).toBe(true);
  expect(revision(game)).toBe(before);
  expect(game.openAtlasMap(root.id,undefined,true)).toBe(true);
  expect(entered(game,root.id)).toBe(false);
  expect(game.openAtlasMap(root.id)).toBe(true);
  expect(entered(game,root.id)).toBe(true);
  expect(game.inits.enterInit(B)).toBe(true);
  expect(game.state.initSnapshots?.[A]?.initInformationRevealProgress?.enteredMapIds).toContain(map.id);
  expect(game.inits.enterInit(A)).toBe(true);
  expect(entered(game,map.id)).toBe(true);
  expect(await game.inits.confirmRetireInitRun(game.inits.previewRetireInitRun(A))).toMatchObject({status:'retired'});
  expect(game.inits.enterInit(A)).toBe(true);
  expect(entered(game,map.id)).toBe(false);
  expect(entered(game,root.id)).toBe(true);
});
it('1142 a failed multi-node write leaves neither partial discovery nor consumed first marker',()=>{
  const {game,area,map}=fixture();
  const live=game.registry.areaMaps.get(map.id)!;
  if(live.nodes.length<2)throw Error('fixture needs two nodes');
  live.nodes[1].reveal={...live.nodes[1].reveal,existence:{mode:'explicit'}};
  live.firstEntryDiscovery!.selectors.push({kind:'node',nodeId:live.nodes[1].id});
  const original=game.mutations.revealInformationTarget.bind(game.mutations);
  const spy=vi.spyOn(game.mutations,'revealInformationTarget').mockImplementation(key=>key.entityKind==='areaMapNode'&&key.nodeId===live.nodes[1].id?false:original(key));
  expect(game.openAreaMapFromArea(area.id).success).toBe(false);
  expect(entered(game,map.id)).toBe(false);
  expect(game.areaMap.getNodeView(map.id,live.nodes[0].id)).toBeNull();
  expect(game.state.collectedAreaMapIds).not.toContain(map.id);
  spy.mockRestore();
  expect(game.openAreaMapFromArea(area.id).success).toBe(true);
  expect(game.areaMap.getNodeView(map.id,live.nodes[0].id)).not.toBeNull();
  expect(game.areaMap.getNodeView(map.id,live.nodes[1].id)).not.toBeNull();
});
it('1142 the first batch may make a hidden authorized atlas landing valid; refused entry never consumes',()=>{
  const {game,child}=fixture(), landing=child.nodes[0].id;
  expect(firstEntryRevealsLanding(game.registry,game.state,child.id,landing)).toBe(true);
  expect(entered(game,child.id)).toBe(false);
  expect(game.openAtlasMap(child.id,landing)).toBe(false);
  game.mutations.addEnhancement('base:enhancement:foundation');
  expect(game.openAtlasMap(child.id,'wrong-landing')).toBe(false);
  expect(entered(game,child.id)).toBe(false);
  expect(game.openAtlasMap(child.id,landing)).toBe(true);
  expect(entered(game,child.id)).toBe(true);
  const before=revision(game);
  expect(game.openAtlasMap(child.id,landing)).toBe(true);
  expect(revision(game)).toBe(before);
});
it('1142 current map capability is not conferred by reading/collecting and vanishes after close or atlas revocation',()=>{
  const {game,area,map,child}=fixture();
  const normal=game.registry.areaMaps.get(map.id)!,atlas=game.registry.areaMaps.get(child.id)!;
  for(const row of [normal,atlas]){
    const a=row.nodes[0],b=row.nodes[1];
    b.reveal={...b.reveal,existence:{mode:'explicit'}};
    (a.functionalities??=[]).push({id:'scan',kind:'investigate',discovery:{selectors:[{kind:'node',nodeId:b.id}]}});
  }
  const n=normal.nodes[0].id,g=atlas.nodes[0].id;
  game.observeAreaMapSession([normal.id]);
  game.mutations.acquireAreaMap(normal.id);
  expect(game.investigateMapNode(normal.id,n,'scan').success).toBe(false);
  expect(game.openAreaMapFromArea(area.id).success).toBe(true);
  game.closeAreaMapSession();
  expect(game.investigateMapNode(normal.id,n,'scan').success).toBe(false);
  expect(game.openAreaMapFromArea(area.id).success).toBe(true);
  expect(game.investigateMapNode(normal.id,n,'scan').success).toBe(true);
  game.closeAreaMapSession();
  game.mutations.addEnhancement('base:enhancement:foundation');
  expect(game.openAtlasMap(atlas.id,g)).toBe(true);
  game.mutations.removeEnhancement('base:enhancement:foundation');
  expect(game.investigateMapNode(atlas.id,g,'scan').success).toBe(false);
  game.mutations.addEnhancement('base:enhancement:foundation');
  expect(game.openAtlasMap(atlas.id,g)).toBe(true);
  expect(game.investigateMapNode(atlas.id,g,'scan').success).toBe(true);
});
