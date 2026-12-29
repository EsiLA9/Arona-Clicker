import {expect,it,vi} from 'vitest';
import JSZip from 'jszip';
import {expandMapDiscovery,type AreaMapDef,type MapNodeDiscovery} from '../../../src/data-services/contracts/area-map';
import {validateAreaMapShapes} from '../../../src/data-services/registry/area-map-validation';
import {parsePackFromZipBuffer} from '../../../src/data-services/datapack/pack-parser';
import {collectDefinitionReferences} from '../../../src/data-services/registry/runtime-content-reference-rules';
import {rewriteMapDiscoveryNodeReferences,mapNodeReferences} from '../../../src/ui/workspace/neo-map-node-edit';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {pendingMapNodeDiscovery} from '../../../src/arona-clicker/services/world/map-node-discovery';
import type {InformationRevealAdapter} from '../../../src/arona-clicker/services/world/information-reveal-adapter';
import {informationTargetKey} from '../../../src/engine/contracts/world-information';
import {hasPermanentInformation} from '../../../src/arona-clicker/state/information-progress';
import {ready} from '../../../src/arona-clicker/runtime/command-commit';
import {rejected} from '../../../src/arona-clicker/contracts/runtime/command-outcome';

const owner='base:init:schale_office',mapId='base:area-map:discovery-test',other='base:area-map:discovery-other',atlas='base:graph:discovery-atlas';
const permit='base:item:temporary-node-probe';
const batch:MapNodeDiscovery={selectors:[{kind:'group',groupId:'first'},{kind:'group',groupId:'second'},{kind:'node',nodeId:'a'}]};
const node=(id:string)=>({id,name:id,position:{x:0,y:0},reveal:{existence:{mode:'explicit' as const}}});
const map:AreaMapDef={id:mapId,initId:owner,name:'Discovery',nodes:[
  node('a'),node('b'),{...node('c'),reveal:{existence:{mode:'condition',condition:{target:'resource',key:'base:resource:credit',comparator:'>=',value:99999999}}}},
  {id:'public',position:{x:0,y:0}}
],edges:[],nodeGroups:[{id:'first',nodeIds:['public','a','b']},{id:'second',nodeIds:['b','c']}],
firstEntryDiscovery:{selectors:[{kind:'node',nodeId:'a'},{kind:'group',groupId:'first'}]}};
const key=(nodeId:string,id=mapId)=>({entityKind:'areaMapNode' as const,mapId:id,nodeId,target:'existence' as const});
const fail=(message:string):never=>{throw Error(message)};

it('1141 validates local membership, duplicate IDs, ordering and actual ZIP import',async()=>{
  validateAreaMapShapes([map],fail);
  expect(expandMapDiscovery(map,batch)).toEqual(['public','a','b','c']);
  const second={...map,id:other,nodeGroups:[{id:'first',nodeIds:['c']}] ,firstEntryDiscovery:undefined};
  expect(expandMapDiscovery(second,{selectors:[{kind:'group',groupId:'first'}]})).toEqual(['c']);
  const groups=map.nodeGroups!;
  expect(()=>validateAreaMapShapes([{...map,nodeGroups:[groups[0],groups[0]]}],fail)).toThrow(/nodeGroups\[1\].id/);
  expect(()=>validateAreaMapShapes([{...map,nodeGroups:[{id:'first',nodeIds:['a','a']}]}],fail)).toThrow(/nodeIds\[1\].*重复/);
  expect(()=>validateAreaMapShapes([{...map,nodeGroups:[{id:'first',nodeIds:['a','foreign']}]}],fail)).toThrow(/nodeIds\[1\]/);
  expect(()=>validateAreaMapShapes([{...map,firstEntryDiscovery:{selectors:[{kind:'group',groupId:'wrong'}]}}],fail)).toThrow(/firstEntryDiscovery/);
  const zip=new JSZip();
  zip.file('datapack.json',JSON.stringify({formatVersion:2,definitions:['map.json'],modName:'base',name:'Test',version:'1'}));
  zip.file('map.json',JSON.stringify({areaMaps:[map,second]}));
  const parsed=await parsePackFromZipBuffer(await zip.generateAsync({type:'uint8array'}));
  const drafts=parsed.datapack.areaMaps!;
  expect(drafts.find(m=>m.id===map.id)).toEqual(JSON.parse(JSON.stringify(map)));
  expect(drafts.find(m=>m.id===second.id)).toEqual(JSON.parse(JSON.stringify(second)));
  zip.file('map.json',JSON.stringify({areaMaps:drafts}));
  expect((await parsePackFromZipBuffer(await zip.generateAsync({type:'uint8array'}))).datapack.areaMaps).toEqual(drafts);
});

it('1141 rewrites only the selected map membership and selector paths, refusing empty referenced lists',()=>{
  const result=rewriteMapDiscoveryNodeReferences(map,'a','renamed');
  expect(result.nodeGroups![0].nodeIds).toEqual(['public','renamed','b']);
  expect(result.firstEntryDiscovery!.selectors[0]).toEqual({kind:'node',nodeId:'renamed'});
  expect(map.nodes[0].id).toBe('a');
  const removed=rewriteMapDiscoveryNodeReferences(map,'a');
  expect(removed.nodeGroups![0].nodeIds).toEqual(['public','b']);
  expect(removed.firstEntryDiscovery!.selectors).toEqual([{kind:'group',groupId:'first'}]);
  expect(()=>rewriteMapDiscoveryNodeReferences({...map,firstEntryDiscovery:{selectors:[{kind:'node',nodeId:'a'}]}},'a')).toThrow(/首次进入/);
  expect(()=>rewriteMapDiscoveryNodeReferences({...map,nodeGroups:[{id:'first',nodeIds:['a']}]},'a')).toThrow(/将变空/);
  const source={definitionKind:'areaMaps',fullId:map.id};
  const refs=collectDefinitionReferences(source,map,[]);
  expect(refs).toEqual(expect.arrayContaining([
    expect.objectContaining({scope:'local',path:'$.nodeGroups[0].nodeIds[1]',locations:[{ref:source,path:'$.nodes[0]'}]}),
    expect.objectContaining({scope:'local',path:'$.firstEntryDiscovery.selectors[1].groupId',locations:[{ref:source,path:'$.nodeGroups[0]'}]})
  ]));
  const external={kind:'functionality',host:{kind:'mapNode',mapId,nodeId:'b'},definition:{kind:'investigate',discovery:{selectors:[{kind:'node',nodeId:'a'}]}}};
  expect(mapNodeReferences(external,mapId,'a')).toEqual(['$.definition.discovery.selectors[0]']);
  expect(mapNodeReferences(external,other,'a')).toEqual([]);
  const foreign=collectDefinitionReferences({definitionKind:'items',fullId:permit},{affectors:[external]},[{ref:source,value:map}]);
  expect(foreign).toEqual(expect.arrayContaining([expect.objectContaining({scope:'local',path:'$.affectors[0].definition.discovery.selectors[0].nodeId',locations:[{ref:source,path:'$.nodes[0]'}]})]));
});

function fixture() {
 const pack=structuredClone(defaultDatapack);
 delete pack.inits.find(i=>i.id===owner)!.startStoryId;
 pack.areaMaps!.push({...structuredClone(map),firstEntryDiscovery:undefined},
   {...structuredClone(map),id:other,initId:'base:init:abydos',firstEntryDiscovery:undefined},
   {...structuredClone(map),id:atlas,type:'atlas',initId:undefined,firstEntryDiscovery:undefined});
 pack.items!.push({id:permit,name:'Scan',description:'',rarity:'common',type:'key',maxStack:1,affectors:[{kind:'information',target:key('a')}]});
 const game=new GameInstance();
 try{
  game.init([pack],{enterDefaultInit:false});
  expect(game.inits.startNewGame(owner)).toBe(true);
  const adapter=(game.initService as unknown as {opts:{informationRevealAdapter:InformationRevealAdapter}}).opts.informationRevealAdapter;
  const grant=(id:string,request:MapNodeDiscovery)=>game.mutations.commandCommit.execute('test.discovery',ctx=>{
    const found=adapter.discoverMapNodes(id,request,ctx);
    return found===undefined?rejected('denied','InvalidDiscovery'):ready(found);
  });
  return {game,adapter,grant};
 }catch(error){game.dispose();throw error;}
}

it('1143 permanently finds overlapping explicit groups once, independently of temporary scans and conditional nodes',()=>{
 const {game,grant}=fixture();
 try{
  const location=game.state.currentAreaId,collection=structuredClone(game.state.collectedAreaMapIds??[]);
  game.itemService.giveItem(permit,1);
  expect(game.affectorEngine.getActiveInformationCapabilitySources().has(informationTargetKey(key('a')))).toBe(true);
  expect(hasPermanentInformation(game.registry,game.state,key('a'))).toBe(false);
  expect(pendingMapNodeDiscovery(game.registry,game.state,mapId,batch)).toEqual([key('a'),key('b')]);
  expect(grant(mapId,batch)).toMatchObject({status:'committed',result:2});
  expect(grant(mapId,batch)).toMatchObject({status:'committed',result:0});
  game.mutations.removeItem(permit,1);
  expect(hasPermanentInformation(game.registry,game.state,key('a'))).toBe(true);
  expect(hasPermanentInformation(game.registry,game.state,key('b'))).toBe(true);
  expect(hasPermanentInformation(game.registry,game.state,key('c'))).toBe(false);
  expect(hasPermanentInformation(game.registry,game.state,key('public'))).toBe(false);
  expect(game.state.currentAreaId).toBe(location);
  expect(game.state.collectedAreaMapIds??[]).toEqual(collection);
  expect(grant(other,batch)).toMatchObject({status:'rejected',reason:'InvalidDiscovery'});
  expect(grant(atlas,batch)).toMatchObject({status:'committed',result:2});
  expect(game.state.informationRevealProgress?.revealed).toContainEqual(key('a',atlas));
  expect(game.state.initInformationRevealProgress?.revealed).toContainEqual(key('a'));
 }finally{game.dispose();}
});

it('1143 rejects invalid members before writing; unexpected second write failure rolls back first fact',()=>{
 const {game,grant}=fixture();
 try{
  const before=structuredClone(game.state.initInformationRevealProgress);
  expect(grant(mapId,{selectors:[{kind:'node',nodeId:'a'},{kind:'node',nodeId:'missing'}]})).toMatchObject({status:'rejected'});
  expect(game.state.initInformationRevealProgress).toEqual(before);
  const original=game.mutations.revealInformationTarget.bind(game.mutations);
  const spy=vi.spyOn(game.mutations,'revealInformationTarget').mockImplementationOnce(original).mockImplementationOnce(()=>false);
  try{expect(grant(mapId,batch)).toMatchObject({status:'rejected'});}
  finally{spy.mockRestore();}
  expect(game.state.initInformationRevealProgress).toEqual(before);
  expect(grant(mapId,batch)).toMatchObject({status:'committed',result:2});
 }finally{game.dispose();}
});
