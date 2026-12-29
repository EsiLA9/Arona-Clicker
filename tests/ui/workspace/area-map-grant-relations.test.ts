import { expect,it } from 'vitest';
import { areaMapGrantRelations,readAreaMapGrantRelations } from '../../../src/ui/workspace/area-map-grant-relations';
import type { EntityRow } from '../../../src/ui/workspace/entity-document';
import type { EntitySources } from '../../../src/ui/workspace/entity-sources';

const grant=(graphId:string,nodeId:string)=>({kind:'graph',mode:'enable',graphId,nodeId});
const source:EntityRow={record:'r',table:'enhancements',source:'test',key:'base:enhancement:grant',label:'grant',
  value:{affectors:[{entries:[],capabilities:[grant('base:graph:a','same'),grant('base:graph:b','same'),grant('base:graph:a','other')]}],extra:grant('base:graph:a','fake')}};

it('matches only declared Affector grants and full graph + local node identity',()=>{
  expect(areaMapGrantRelations(source,'base:graph:a').map(g=>g.nodeId)).toEqual(['same','other']);
  expect(areaMapGrantRelations(source,'base:graph:b').map(g=>g.nodeId)).toEqual(['same']);
  expect(areaMapGrantRelations({...source,table:'areas'},'base:graph:a')).toEqual([]);
});

it('probes historical declarations without borrowing active grants, even when a newer revision has the same local id',async()=>{
  const map:EntityRow={record:'r',table:'areaMaps',key:'base:graph:a',label:'a',source:'test',value:{type:'atlas'}};
  const owner={recordId:'r',recordEpoch:'epoch',path:'map',documentPointer:'',label:'history',preparedAt:3};
  const ctrl={packs:{getRunningPackSources:()=>[{packRecordId:'r',name:'test'}],
    getPackRecord:()=>({datapack:{enhancements:[{id:source.key,...source.value}]}})},
    index:()=>undefined,runtime:{getAuthorContentSession:()=>({probe:async()=>({kind:'ready',source:{...owner,preparedAt:4},value:source.value})})}} as unknown as EntitySources;
  const view={key:{mod:'base',type:'areaMaps' as const,id:map.key},mode:'lastRunnable' as const,source:owner};
  expect(await readAreaMapGrantRelations(ctrl,map,view)).toEqual([]);
  const historical={...ctrl,runtime:{getAuthorContentSession:()=>({probe:async()=>({kind:'ready',source:owner,value:{affectors:[{entries:[],capabilities:[grant(map.key,'old')]}]}})})}} as unknown as EntitySources;
  expect((await readAreaMapGrantRelations(historical,map,view)).map(g=>g.nodeId)).toEqual(['old']);
});

it('1135 recognizes declared function sources by full map and node without treating extras as providers',()=>{
  const provided=(mapId:string,nodeId:string)=>({kind:'functionality',host:{kind:'mapNode',mapId,nodeId},definition:{id:'go',kind:'selectInit',initId:'base:init:test'}});
  const row={...source,value:{affectors:[provided('base:graph:a','same'),provided('base:graph:b','same')],extra:provided('base:graph:a','fake')}};
  expect(areaMapGrantRelations(row,'base:graph:a')).toMatchObject([{nodeId:'same',kind:'functionality'}]);
  expect(areaMapGrantRelations(row,'base:graph:b')).toMatchObject([{nodeId:'same',kind:'functionality'}]);
  expect(areaMapGrantRelations(row,'base:graph:missing')).toEqual([]);
});
