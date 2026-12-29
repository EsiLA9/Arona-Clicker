import {expect,test} from 'vitest';
import {informationTargetKey} from '../../../src/engine/contracts/world-information';
import {queryInformationReveal} from '../../../src/arona-clicker/services/world/information-reveal-domain';
import type {Registry} from '../../../src/data-services/registry/registry';
import type {PlayerState} from '../../../src/arona-clicker/types/state';

test('map-local identities cannot collide with other maps, tables or information items',()=>{
  const a={entityKind:'areaMapNode' as const,mapId:'a',nodeId:'n',target:'name'};
  expect(informationTargetKey(a)).toBe(informationTargetKey({target:'name',nodeId:'n',mapId:'a',entityKind:'areaMapNode'}));
  expect(new Set([a,{...a,mapId:'b'},{...a,target:'utility'},{entityKind:'area' as const,entityId:'a',target:'name'},{entityKind:'spot' as const,entityId:'a',target:'name'}].map(informationTargetKey)).size).toBe(5);
});
test('unknown or duplicate map node identities and unrecognized fields remain private',()=>{
  const n={id:'n',position:{x:0,y:0}};
  const maps=new Map([['a',{id:'a',nodes:[n]}],['b',{id:'b',nodes:[n,n]}]]);
  const registry={areaMaps:maps,areas:new Map()} as unknown as Registry;
  const state={activeInit:'init',collectedAreaMapIds:['a','b']} as PlayerState;
  const query=(mapId:string,nodeId:string,target:string)=>queryInformationReveal(registry,state,{entityKind:'areaMapNode',mapId,nodeId,target},'init');
  expect(query('a','n','name').status).toBe('known-no-gate');
  for(const [mapId,nodeId,target] of [['a','missing','name'],['b','n','name'],['missing','n','name'],['a','n','unknown']]){
    expect(query(mapId,nodeId,target).status).toBe('unresolved');
  }
});