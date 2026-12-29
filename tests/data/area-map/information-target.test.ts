import {expect,test} from 'vitest';
import {migrateInformationProgress,hasPermanentInformation} from '../../../src/arona-clicker/state/information-progress';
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
  const maps=new Map([['a',{id:'a',initId:'init',nodes:[n]}],['b',{id:'b',initId:'init',nodes:[n,n]}]]);
  const registry={areaMaps:maps,areas:new Map()} as unknown as Registry;
  const state={activeInit:'init',collectedAreaMapIds:['a','b']} as PlayerState;
  const query=(mapId:string,nodeId:string,target:string)=>queryInformationReveal(registry,state,{entityKind:'areaMapNode',mapId,nodeId,target},'init');
  expect(query('a','n','name').status).toBe('known-no-gate');
  for(const [mapId,nodeId,target] of [['a','missing','name'],['b','n','name'],['missing','n','name'],['a','n','unknown']]){
    expect(query(mapId,nodeId,target).status).toBe('unresolved');
  }
});
test('atlas knowledge has independent scope, no implicit grant, and reads facts without mutation',()=>{
  const map={id:'g',type:'atlas',nodes:[{id:'n',position:{x:0,y:0},reveal:{existence:{mode:'explicit'},name:{mode:'explicit'},utility:{mode:'condition',condition:{target:'resource',key:'r',comparator:'>=',value:1}}}}]};
  const registry={areaMaps:new Map([['g',map]])} as unknown as Registry;
  const state={activeInit:'',informationRevealProgress:{revealed:[]}} as unknown as PlayerState;
  const query=(target:string)=>queryInformationReveal(registry,state,{entityKind:'areaMapNode',mapId:'g',nodeId:'n',target},'');
  expect(query('existence').diagnostics).toContain('explicit-grant-required');
  expect(query('name').diagnostics).toContain('explicit-grant-required');
  expect(query('condition').status).toBe('known-no-gate');
  const pending=query('utility');
  expect(pending.status).toBe('pending-gate');
  expect(pending.watch).toBeTruthy();
  expect(state.informationRevealProgress!.revealed).toEqual([]);
  state.informationRevealProgress!.revealed.push({entityKind:'areaMapNode',mapId:'g',nodeId:'n',target:'utility'});
  expect(query('utility').status).toBe('known-progress');
  expect(query('name').status).toBe('pending-gate');
});
test('legacy global discoveries migrate once into the correct existing run, never a future run',()=>{
  const a={entityKind:'areaMapNode' as const,mapId:'a',nodeId:'n',target:'name'};
  const b={...a,mapId:'b'}, global={...a,mapId:'atlas'},missing={...a,mapId:'missing'},retired={...a,mapId:'c'};
  const n={id:'n',position:{x:0,y:0}};
  const maps=new Map<string,unknown>([['a',{id:'a',initId:'A',nodes:[n]}],['b',{id:'b',initId:'B',nodes:[n]}],['c',{id:'c',initId:'C',nodes:[n]}],['atlas',{id:'atlas',type:'atlas',nodes:[n]}]]);
  const registry={areaMaps:maps,areas:new Map()} as unknown as Registry;
  const state={activeInit:'A',worldProgressId:'run-a',initSnapshots:{B:{worldProgressId:'run-b'}},informationRevealProgress:{revealed:[a,b,global,missing,retired]}} as unknown as PlayerState;
  expect(migrateInformationProgress(registry,state)).toBe(2);
  expect(state.informationRevealProgress?.revealed).toEqual([global]);
  expect(state.informationRevealProgress?.unresolved).toEqual([missing,retired]);
  expect(state.initInformationRevealProgress?.revealed).toEqual([a]);
  expect(state.initSnapshots?.B.initInformationRevealProgress?.revealed).toEqual([b]);
  state.initInformationRevealProgress={revealed:[]};
  state.worldProgressId='new-run-a';
  expect(migrateInformationProgress(registry,state)).toBe(0);
  expect(hasPermanentInformation(registry,state,a)).toBe(false);
  expect(hasPermanentInformation(registry,state,b)).toBe(true);
  expect(hasPermanentInformation(registry,state,global)).toBe(true);
});