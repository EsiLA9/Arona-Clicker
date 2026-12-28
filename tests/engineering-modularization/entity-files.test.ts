import { readSetting, writeSetting } from '../../src/data-services/datapack/entity-setting-working';
import { changeWorkingDefinitions } from '../../src/data-services/datapack/working-definitions';
import { ruinsFieldTripMap } from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import { workingResourceDefinitions, writeResourceDefinition } from '../../src/data-services/datapack/resource-definition-working';
import { readFileSync } from 'node:fs';
import { it,expect } from 'vitest';
import { PackWorkingCopies, workingFileText } from '../../src/data-services/datapack/working-copy';
import { documentFields,documentSeed,saveEntity,setEntityInput,validateEdges,type EntityDraft } from '../../src/ui/workspace/entity-document';
import {DATAPACK_LIST_FIELDS, type DatapackListField} from '../../src/data-services/datapack/fragment-parser';

it('rejects dangling edges by local row',()=> {
  expect(()=>validateEdges({nodes:[{id:'a'}],edges:[{fromNodeId:'a',toNodeId:'b'}]})).toThrow('第 1 条边');
});
const samples: Partial<Record<DatapackListField, Record<string,unknown>>> = {
  maps:JSON.parse(JSON.stringify(ruinsFieldTripMap)),
  storyDirectories:{id:'demo:story-hierarchy:one',title:'One',initId:'base:init:schale_office'},
  funcletDefs:{id:'demo:funclet:f',description:'f',params:[],calc:1},
  npcs:{id:'demo:npc:guard',name:'Guard'},
  favoriteItems:{id:'demo:favorite:a',name:'A',owner:"base:variant:arona",stages:[]},
  uniqueWeapons:{id:'demo:unique:b',name:'B',owner:"base:variant:arona",stars:[]},
  traits:{id:'demo:trait:c',name:'C',effects:[]},
};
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
    milestones:'condition',
    milestoneListeners:'then', triggerDefs:'once', affectorPacks:'entries',charaProfiles:'names',
  };
  const field = legacy[table] ?? special[table] ?? documentFields[table]!.split(' ')
    .find(k => typeof value[k] === 'string' || typeof value[k] === 'number')!;
  const replacement: Record<string,()=>unknown> = {
    entries:()=>[{...value.entries[0],id:'base:affector:edited'},...value.entries.slice(1)],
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


it('edits real manifest-scoped grouped resource and settings sources without touching private JSON', async () => {
  const copies = new PackWorkingCopies();
  const source = {kind:'generated-from-record' as const,archiveAvailable:false};
  const root = {recordId:'edit',recordEpoch:'scope-epoch',source,mode:'editing' as const,head:1,baseline:1,auxiliaryVersion:0};
  const resource = {resourceId:'base:resource:test',label:'Test'};
  const mixed = {gearConfig:{maxLevel:1},extras:{a:1},resourceDefinitions:[resource],items:[{id:'base:item:test'}]};
  const files = {'datapack.json':{formatVersion:2,definitions:['mixed.json'],order:{resourceDefinitions:[resource.resourceId]},modName:'base',name:'base',version:'1'},
    'mixed.json':mixed,'private.json':{gearConfig:{maxLevel:99},resourceDefinitions:[resource]},
    'story/stories/occupied.json':{private:true}};
  const preview = {recordId:'edit',source,root,files:Object.entries(files).map(([path,doc])=>({path,kind:'json' as const,fileRevision:1,bytes:new Blob([JSON.stringify(doc)])}))};
  await copies.attachAuthorPreview(preview,{save:async()=>{throw new Error('No storage');},readBatch:async()=>undefined,reload:async()=>preview});
  let copy = copies.get('edit')!;
  expect(readSetting(copy,'gearConfig').path).toBe('mixed.json');
  expect(workingResourceDefinitions(copy,resource.resourceId)).toHaveLength(1);
  copy = writeSetting(copies,'edit','gearConfig','mixed.json',mixed.gearConfig,JSON.stringify({maxLevel:2}));
  copy = writeResourceDefinition(copies,copy,{...resource,label:'Updated'},{path:'mixed.json',value:resource});
  expect(JSON.parse(workingFileText(copy,copy.baseline.find(file=>file.path==='mixed.json')!))).toEqual({...mixed,gearConfig:{maxLevel:2},resourceDefinitions:[{...resource,label:'Updated'}]});
  expect(copy.changes['private.json']).toBeUndefined();
  expect(()=>changeWorkingDefinitions(copies,'edit',copy.revision,[{kind:'add',path:'',table:'stories',id:'base:story:occupied',value:{id:'base:story:occupied'}}])).toThrow(/path/i);
  expect(copies.get('edit')).toBe(copy);
});
