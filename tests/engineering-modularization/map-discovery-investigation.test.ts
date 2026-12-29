import { expect, it } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import type { AreaMapNodeDef, AreaMapNodeFunction } from '../../src/data-services/contracts/area-map';
import { hasPermanentInformation } from '../../src/arona-clicker/state/information-progress';

const world='base:init:schale_office',main='base:area:schale_main',mapId='base:area-map:schale_office',subId='base:area-map:investigation-fixture';
const itemA='base:item:investigation_source_a',itemB='base:item:investigation_source_b',scanner='base:item:investigation_scanner';
const consoleId='qa-console';
const key=(nodeId:string,map=mapId)=>({entityKind:'areaMapNode' as const,mapId:map,nodeId,target:'existence' as const});
const hidden=(id:string,name='Hidden '+id):AreaMapNodeDef=>({id,name,position:{x:120,y:220},reveal:{existence:{mode:'explicit'}}});
const investigate=(id:string,nodeId:string,label='Investigate'):AreaMapNodeFunction=>({id,kind:'investigate',label,discovery:{selectors:[{kind:'node',nodeId}]}});
const basis={ruleVersion:'investigation-fixture',effectiveDigest:'investigation-fixture',assetDigest:'investigation-assets',materialDigest:'investigation-material'} satisfies SaveBasis;

function fixture() {
  const pack=structuredClone(defaultDatapack), map=pack.areaMaps!.find(m=>m.id===mapId)!;
  delete pack.inits.find(i=>i.id===world)!.startStoryId;
  map.nodeGroups=[{id:'private-group',name:'Private research subjects',nodeIds:['permanent-one','permanent-two']}];
  const revealGroup:AreaMapNodeFunction={id:'scan',kind:'investigate',label:'检查设施',discovery:{selectors:[{kind:'group',groupId:'private-group'}]}};
  map.nodes.push(
    {id:consoleId,name:'检查设备',position:{x:110,y:240},functionalities:[revealGroup]},
    {id:'door',name:'子图入口',position:{x:100,y:200},functionalities:[{id:'door',kind:'openMap',mapId:subId}]},
    hidden('permanent-one','秘密研究室甲'),hidden('permanent-two','秘密研究室乙'),hidden('temp-only','临时扫描点'),
    hidden('provider-a'),hidden('provider-b'),{...hidden('hidden-console'),functionalities:[investigate('hidden','temp-only')]}
  );
  pack.areaMaps!.push({id:subId,initId:world,name:'Sub',nodes:[{id:consoleId,position:{x:0,y:0},functionalities:[investigate('scan','other')]},hidden('other')],edges:[]});
  for (const [id,target,label] of [[itemA,'provider-a','提供者甲'],[itemB,'provider-b','提供者乙']])
    pack.items!.push({id,name:id,description:'Temporary provider',rarity:'common',type:'key',maxStack:1,affectors:[
      {kind:'functionality',host:{kind:'mapNode',mapId,nodeId:consoleId},definition:investigate('scan',target,label)}
    ]});
  pack.items!.push({id:scanner,name:'Scanner',description:'Only temporary information',rarity:'common',type:'key',maxStack:1,
    affectors:[{kind:'information',target:key('permanent-one')},{kind:'information',target:key('temp-only')}]});
  const atlas=pack.areaMaps!.find(m=>m.type==='atlas'&&m.atlasRoot)!;
  atlas.nodes.push({id:'atlas-console',name:'全局扫描台',position:{x:100,y:280},functionalities:[investigate('inspect','atlas-hidden')]},hidden('atlas-hidden','全局隐藏标记'));
  const game=new GameInstance();
  try {
    game.init([pack],{enterDefaultInit:false});
    expect(game.inits.startNewGame(world)).toBe(true);
    const actions=(node=consoleId,graph=mapId)=>game.areaMap.getInvestigations(graph,node);
    const revision=()=>{const value=game.mutations.commandCommit.readSaveRevision();if(typeof value!=='number')throw Error('Expected a saved revision');return value;};
    const permanent=(id:string,graph=mapId)=>hasPermanentInformation(game.registry,game.state,key(id,graph));
    const open=()=>expect(game.openAreaMapFromArea(main)).toMatchObject({success:true,mapId});
    return {game,pack,atlas,actions,revision,permanent,open};
  }catch(err){game.dispose();throw err;}
}

it('1144 reveals only the current investigation batch, never exposes a hidden selector or treats temporary visibility as permanent discovery',()=>{
  const {game,actions,revision,permanent,open}=fixture();
  try {
    const location=game.state.currentAreaId;
    expect(game.areaMap.getView(mapId)).not.toBeNull(); // pure peek, not a map-entry command
    const before=revision();
    expect(game.investigateMapNode(mapId,consoleId,'scan')).toMatchObject({success:false,error:'Unavailable'});
    expect(revision()).toBe(before);
    open();
    const known=actions();
    expect(known).toEqual([{id:'scan',name:'检查设施',ready:true}]);
    for (const word of ['private-group','Private research subjects','permanent-one','permanent-two','秘密研究室甲','秘密研究室乙'])
      expect(JSON.stringify(known)).not.toContain(word);
    expect(actions('hidden-console')).toEqual([]);
    expect(game.areaMap.getNodeView(mapId,'permanent-one')).toBeNull();
    expect(game.itemService.giveItem(scanner,1)).toMatchObject({status:'committed'});
    expect(game.areaMap.getNodeView(mapId,'permanent-one')).not.toBeNull();
    expect(game.areaMap.getNodeView(mapId,'temp-only')).not.toBeNull();
    expect(permanent('permanent-one')).toBe(false);
    expect(actions()[0]).toMatchObject({ready:true});
    const rev=revision();
    const collected=structuredClone(game.state.collectedAreaMapIds);
    expect(game.investigateMapNode(mapId,consoleId,'scan')).toEqual({success:true});
    expect(revision()).toBe(rev+1);
    expect(permanent('permanent-one')).toBe(true);
    expect(permanent('permanent-two')).toBe(true);
    expect(permanent('temp-only')).toBe(false);
    expect(game.state.currentAreaId).toBe(location);
    expect(game.state.collectedAreaMapIds).toEqual(collected);
    expect(actions()[0]).toMatchObject({ready:false,reason:'AlreadyDiscovered'});
    expect(game.investigateMapNode(mapId,consoleId,'scan')).toEqual({success:false,error:'AlreadyDiscovered'});
    expect(revision()).toBe(rev+1);
    game.mutations.removeItem(scanner,1);
    expect(game.areaMap.getNodeView(mapId,'permanent-one')).not.toBeNull();
    expect(game.areaMap.getNodeView(mapId,'permanent-two')).not.toBeNull();
    expect(game.areaMap.getNodeView(mapId,'temp-only')).toBeNull();
  }finally{game.dispose();}
});

it('1144 binds the exact source even with three same-local-ID functions, and rejects investigation outside its current map',()=>{
  const {game,actions,revision,permanent,open}=fixture();
  try {
    open();
    game.itemService.giveItem(itemA,1);game.itemService.giveItem(itemB,1);
    const rows=actions(),a=rows.find(r=>r.name==='提供者甲')!,b=rows.find(r=>r.name==='提供者乙')!;
    expect(rows).toHaveLength(3);
    expect(new Set(rows.map(r=>r.id)).size).toBe(3);
    expect(a.ready).toBe(true);expect(b.ready).toBe(true);
    game.mutations.removeItem(itemA,1);
    expect(actions().some(r=>r.id===a.id)).toBe(false);
    expect(actions().some(r=>r.id===b.id)).toBe(true);
    const rev=revision();
    expect(game.investigateMapNode(mapId,consoleId,a.id)).toEqual({success:false,error:'Unavailable'});
    expect(revision()).toBe(rev);
    expect(permanent('provider-a')).toBe(false);
    expect(permanent('permanent-one')).toBe(false);
    // A different currently valid exact provider can be used.
    expect(game.investigateMapNode(mapId,consoleId,b.id)).toEqual({success:true});
    expect(permanent('provider-b')).toBe(true);
    expect(game.openAreaMapFromNode(mapId,'door','door',subId)).toMatchObject({success:true,mapId:subId});
    expect(game.areaMap.getView(mapId)).not.toBeNull(); // parent still collected
    const switched=revision();
    expect(game.investigateMapNode(mapId,consoleId,'scan')).toEqual({success:false,error:'Unavailable'});
    expect(revision()).toBe(switched);
    expect(permanent('permanent-one')).toBe(false);
    expect(game.investigateMapNode(subId,consoleId,'scan')).toEqual({success:true});
    expect(permanent('other',subId)).toBe(true);
    game.closeAreaMapSession();
    expect(game.investigateMapNode(subId,consoleId,'scan')).toEqual({success:false,error:'Unavailable'});
    expect(game.state.currentAreaId).toBe(main);
  }finally{game.dispose();}
});

it('1144 checkpoint restore preserves already-discovered results without consuming a repeated action; atlas pure nodes use global progress',()=>{
  const {game,pack,atlas,open,permanent}=fixture();
  const cold=new GameInstance();
  try {
    open();
    expect(game.investigateMapNode(mapId,consoleId,'scan')).toEqual({success:true});
    expect(game.openAtlasMap(atlas.id)).toBe(true);
    expect(game.areaMap.getInvestigations(atlas.id,'atlas-console')).toMatchObject([{id:'inspect',ready:true}]);
    expect(game.investigateMapNode(atlas.id,'atlas-console','inspect')).toEqual({success:true});
    expect(permanent('atlas-hidden',atlas.id)).toBe(true);
    expect(game.state.informationRevealProgress?.revealed).toContainEqual(key('atlas-hidden',atlas.id));
    expect(game.state.initInformationRevealProgress?.revealed).not.toContainEqual(key('atlas-hidden',atlas.id));
    const captured=game.captureCurrentCheckpoint(basis,{mode:'paused',savedAt:100,offlineEligible:false},()=>null);
    if(captured.status!=='captured')throw Error(JSON.stringify(captured));
    cold.init([pack],{enterDefaultInit:false});
    const plan=cold.prepareCurrentRestore(captured.checkpoint,basis,{kind:'startup',sampledNow:101},()=>null);
    if(plan.status!=='ready')throw Error(JSON.stringify(plan));
    cold.installCurrentRestore(plan.plan);
    expect(cold.openAreaMapFromArea(main)).toMatchObject({success:true});
    expect(cold.areaMap.getInvestigations(mapId,consoleId)).toMatchObject([{id:'scan',ready:false,reason:'AlreadyDiscovered'}]);
    const rev=cold.mutations.commandCommit.readSaveRevision();
    expect(cold.investigateMapNode(mapId,consoleId,'scan')).toEqual({success:false,error:'AlreadyDiscovered'});
    expect(cold.mutations.commandCommit.readSaveRevision()).toBe(rev);
    expect(cold.openAtlasMap(atlas.id)).toBe(true);
    expect(cold.areaMap.getInvestigations(atlas.id,'atlas-console')).toMatchObject([{id:'inspect',ready:false,reason:'AlreadyDiscovered'}]);
  }finally{cold.dispose();game.dispose();}
});
