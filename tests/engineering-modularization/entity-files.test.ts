import { validateOperationDatapackContent } from '../../src/data-services/registry/operation-content-validation';
import type { Datapack } from '../../src/data-services/contracts/datapack';
import { writeResourceDefinition } from '../../src/data-services/datapack/resource-definition-working';
import { readFileSync } from 'node:fs';
import { it,expect } from 'vitest';
import { PackWorkingCopies, workingFileText } from '../../src/data-services/datapack/working-copy';
import { documentFields,documentSeed,saveEntity,setEntityInput,validateEdges,type EntityDraft } from '../../src/ui/workspace/entity-document';
import {DATAPACK_LIST_FIELDS, type DatapackListField} from '../../src/data-services/datapack/fragment-parser';

it('rejects dangling edges by local row',()=> {
  expect(()=>validateEdges({nodes:[{id:'a'}],edges:[{fromNodeId:'a',toNodeId:'b'}]})).toThrow('第 1 条边');
});
const samples: Partial<Record<DatapackListField, Record<string,unknown>>> = {
  maps:{id:'demo:map:entry',name:'Entry',startNodeId:'a',nodes:[{id:'a'}],edges:[]},
  storyDirectories:{id:'demo:story-hierarchy:one',title:'One',initId:'base:init:schale_office'},
  operationEvents:{id:'event',title:'Demo',initId:'init',resumeVersion:1,locationIds:['place'],initialLocationId:'place',
    maxLocationVisits:3,tracks:[],factIds:[],knownFactIds:[],itemIds:[],heldItemIds:[],actors:[],participants:[],playerRouteState:{playerCost:0}},
  operationLocations:{id:'place',stage:'combat',maxBeats:3,enabledActionIds:['act'],combinationRules:[],routeEdges:[]},
  operationActions:{id:'act',title:'Action',allowedParticipantKinds:['student'],requiredCapabilityIds:[],reasonIds:[],tagIds:[],target:{kind:'none'},effects:[]},
  studentOperationProfiles:{id:'student',characterId:'arona',candidateActionIds:['act'],actionPriorityIds:['act'],capabilityIds:[],reasonIds:[],strategyProfileId:'policy'},
  operationStrategyProfiles:{id:'policy',biases:[{tagId:'tag',biasBps:10}]},
  operationCardPools:{id:'pool',entries:[{actionId:'act',weight:1}]},
  funcletDefs:{id:'demo:funclet:f',description:'f',params:[],calc:1},
  favoriteItems:{id:'demo:favorite:a',name:'A',owner:'Arona',stages:[]},
  uniqueWeapons:{id:'demo:unique:b',name:'B',owner:'Arona',stars:[]},
  traits:{id:'demo:trait:c',name:'C',effects:[]},
};
it('checks the six operation tables as one set and rejects broken links',()=>{
  const pack = Object.fromEntries(Object.entries(samples).filter(([k])=>/operation/i.test(k)).map(([k,v])=>[k,[structuredClone(v)]])) as unknown as Datapack;
  const check=()=>validateOperationDatapackContent(pack,{characterIds:new Set(['arona']),initIds:new Set(['init'])});
  expect(check()).toEqual([]);
  Object.assign(pack.operationEvents![0],{initialLocationId:'missing'});
  Object.assign(pack.studentOperationProfiles![0],{candidateActionIds:['missing']});
  expect(check().join(' ')).toMatch(/initialLocationId/);
  expect(check().join(' ')).toMatch(/candidateActionIds/);
});
it('creates a resource file without synthetic id and rejects duplicate keys',async()=>{
  const copies=new PackWorkingCopies();
  const source={kind:'generated-from-record' as const,archiveAvailable:false};
  const root={recordId:'edit',recordEpoch:'entity-files-epoch',source,mode:'editing' as const,head:1,baseline:1,auxiliaryVersion:0};
  const preview={recordId:'edit',source,root,files:[{kind:'json' as const,path:'datapack.json',fileRevision:1,
    bytes:new Blob([JSON.stringify({formatVersion:2,definitions:[],order:{},modName:'base',name:'base',version:'1'})])}]};
  await copies.attachAuthorPreview(preview,{save:async()=> { throw new Error('No storage in this fixture'); }, readBatch:async()=>undefined, reload:async()=>preview});
  const value={resourceId:'base:resource:test',label:'Test'};
  const next=writeResourceDefinition(copies,copies.get('edit')!,value);
  expect(JSON.parse(workingFileText(next,next.baseline.find(file=>file.path==='resourceDefinitions/test.json')!))).toEqual({resourceDefinitions:[value]});
  expect(()=>writeResourceDefinition(copies,next,value)).toThrow(/重复/);
});
const legacy:Partial<Record<DatapackListField,string>> = {
  stories:'name',activeStories:'openingTitle',passiveStories:'triggerCondition',storyDirectories:'title',
  inits:'name',areas:'name',spots:'name',
};
const tables = DATAPACK_LIST_FIELDS;
it.each(tables)('round trips %s using the source fragment without changing siblings',async table => {
  const path = table+'.json';
  const file = {path,content:samples[table] ? JSON.stringify({[table]:[samples[table]]}) : readFileSync(['tags','themeDesigns'].includes(table) ? 'datapack-dev/sources/addition_test/04-records.json' : ['milestones','milestoneListeners','achievements'].includes(table)
    ? 'datapack-dev/sources/area-achievement-demo/01-achievements.json' : 'datapack/base@1.0.3/content/'+path,'utf8')};
  const expected = JSON.parse(file.content);
  const value = structuredClone(expected[table][0]);
  const special: Partial<Record<DatapackListField,string>> = {
    operationStrategyProfiles:'biases', operationCardPools:'entries', milestones:'condition',
    milestoneListeners:'then', triggerDefs:'once', affectorPacks:'entries',charaProfiles:'names',
  };
  const field = legacy[table] ?? special[table] ?? documentFields[table]!.split(' ')
    .find(k => typeof value[k] === 'string' || typeof value[k] === 'number')!;
  const replacement: Record<string,()=>unknown> = {
    biases:()=>[{tagId:'tag',biasBps:30}],
    entries:()=>table==='operationCardPools' ? [{actionId:'act',weight:2}] :
      [{...value.entries[0],id:'base:affector:edited'},...value.entries.slice(1)],
    stage:()=> 'scene',
    condition:()=>({...value.condition,value:7}),
    then:()=>[{...value.then[0],value:4}],
    once:()=> !value.once,
    names:()=>[...value.names].reverse(),
    triggerCondition:()=>({...value.triggerCondition,type:'OR'}),
  };
  const next = replacement[field]?.() ?? (typeof value[field] === 'string' ? value[field]+' 2' : value[field]+1);
  expect(value[field]).not.toEqual(next);
  expected[table][0][field] = next;
  const copies = new PackWorkingCopies();
  let readback = '';
  await copies.restore({loadWorkingCopies:async()=>[{baseline:[file],originalId:'base',recordId:'edit',source:'generated',revision:1,changes:{}}],
    saveWorkingCopy:async copy => {readback=workingFileText(copy,file);}});
  const row = {revision:1,table,key:value.id ?? value.resourceId,record:'edit',source:'base',label:'sample',path,value};
  const draft = documentSeed(row).state.tool as EntityDraft;
  setEntityInput(draft, row, field, typeof next === 'string' ? next : JSON.stringify(next), copies.get('edit')!);
  const stale = structuredClone(draft);
  const saved = saveEntity(copies,draft);
  expect(saved.revision).toBe(2);
  await copies.flush(saved);
  expect(()=>saveEntity(copies,stale)).toThrow();
  expect(stale.inputs.has(field)).toBe(true);
  expect(JSON.parse(readback)).toEqual(expected);
});
