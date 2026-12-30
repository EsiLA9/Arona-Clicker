import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gameplayBMapDatapack } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import { writeZipArchive, jsonArchiveEntry } from '../../src/data-services/archive/archive-writer';
import { parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import { renderCurrentContentSchema } from '../../scripts/gen-engine-schema.mjs';
import { checkCurrentDefinitionField, checkCurrentFragment, checkCurrentManifest, currentContentSchema } from '../../src/data-services/authoring/schema/read';
import { DATAPACK_LIST_FIELDS, DATAPACK_SINGLETON_FIELDS } from '../../src/data-services/datapack/fragment-parser';

const json = (path: string): unknown => JSON.parse(readFileSync(path,'utf8'));
const locations = ['src/arona-clicker/content/base-pack', 'datapack-dev/sources/addition_test', 'datapack-dev/sources/area-achievement-demo'];

describe('0575 current serialized author structure', () => {
  it('is deterministic and covers every current consumer root without an editor import', () => {
    const checked = readFileSync('src/data-services/authoring/schema/current.gen.json','utf8');
    const fresh = renderCurrentContentSchema();
    expect(fresh).toBe(checked);
    expect(renderCurrentContentSchema()).toBe(fresh);
    const schema = currentContentSchema();
    const roots = [...DATAPACK_LIST_FIELDS,...DATAPACK_SINGLETON_FIELDS,'name','version','modName','extras'].sort();
    expect(Object.keys(schema.roots).sort()).toEqual(roots);
    expect(schema.roots.extras.help).not.toContain('\r');
    expect(schema.sources.every(path => path.startsWith('src/') && !path.includes('/tools/'))).toBe(true);
    expect(Object.isFrozen(schema.nodes[0])).toBe(true);
  },15000);

  it.each(locations)('describes every authored file in %s', location => {
    const issues = readdirSync(location).filter(name=>name.endsWith('.json')).flatMap(name => {
      const value = json(join(location,name));
      return (name==='datapack.json' ? checkCurrentManifest(value) : checkCurrentFragment(value))
        .map(issue => ({...issue,file:name}));
    });
    expect(issues,JSON.stringify(issues,null,2)).toEqual([]);
  });

  it('has closed roots, strict finite scalars, typed maps and exact effect branch locations', () => {
    expect(checkCurrentFragment({ items:[], itemz:[] })).toMatchObject([{pointer:'/itemz',code:'shape.unknown-field'}]);
    expect(checkCurrentManifest({ formatVersion:2,modName:'test',name:'test',version:'1',definitions:['content.json'] })).toEqual([]);
    expect(checkCurrentManifest({ formatVersion:2,modName:'test',name:'test',version:'1',definitions:['content.json'],layout:{} })).toMatchObject([{pointer:'/layout',code:'shape.unknown-field'}]);
    expect(checkCurrentDefinitionField('extras',{ ok:{ t:'dict',v:{ 'a/b':{t:'list',v:[{t:'float',v:3.14},{t:'bool',v:true}]}}}})).toEqual([]);
    expect(checkCurrentDefinitionField('extras',{ bad:{ t:'float',v:Infinity } })).toMatchObject([{pointer:'/extras/bad/v',code:'shape.type'}]);
    expect(checkCurrentDefinitionField('extras',{ bad:{ t:'dict',v:null } })).toMatchObject([{pointer:'/extras/bad/v',code:'shape.type'}]);
    expect(checkCurrentDefinitionField('extras',{ bad:{ t:'num',v:1 } })).toMatchObject([{pointer:'/extras/bad/t',code:'shape.variant'}]);
    const active = { id:'a',storyId:'s',availableInits:['i'],triggerCondition:{op:'and',children:[]},activation:{kind:'active'} };
    const bad = checkCurrentFragment({ activeStories:[{...active,activation:{kind:'passive'}}] });
    expect(bad.some(issue=>issue.pointer==='/activeStories/0/activation/kind')).toBe(true);
  });
});

  it('reports one exact bad field from actual v2 ZIP ingestion and keeps undeclared broken material invisible',async()=> {
    const pack = (mixed: unknown) => writeZipArchive({entries:[
      jsonArchiveEntry('datapack.json',{formatVersion:2,definitions:['good.json'],modName:'proof',name:'Proof',version:'1'}),
      jsonArchiveEntry('good.json',mixed), {path:'scratch/broken.json',content:'{'},
    ]});
    await expect(parsePackFromZipBuffer(await pack({items:[]}))).resolves.toMatchObject({ignoredCount:1});
    await expect(parsePackFromZipBuffer(await pack({items:[],itemz:[]}))).rejects.toMatchObject({diagnostics:[
      {path:'good.json',documentPointer:'/itemz',code:'shape.unknown-field',blocks:'package'},
    ]});
    await expect(parsePackFromZipBuffer(await pack({spots:[{ id:'bad',areaId:'x',name:'x',description:'',purchaseOptions:[],tags:[],baseCapacity:50 }]})))
      .rejects.toMatchObject({diagnostics:expect.arrayContaining([expect.objectContaining({path:'good.json',documentPointer:'/spots/0/baseCapacity',code:'shape.unknown-field',blocks:'package'})])});
  });

it('accepts the current sequential route ZIP without legacy graph fields and rejects retired fields at the true author path',async()=>{
  const map=gameplayBMapDatapack.maps![0];
  const {id,name,resumeVersion,entryInfo,fieldTrip}=map;
  const route={id,name,resumeVersion,entryInfo,fieldTrip};
  const material = (value:unknown) => writeZipArchive({entries:[
    jsonArchiveEntry('datapack.json',{formatVersion:2,definitions:['maps.json'],modName:'gameplay-b',name:'Route',version:'1'}),
    jsonArchiveEntry('maps.json',{maps:[value]}),
  ]});
  expect(checkCurrentFragment({maps:[route]})).toEqual([]);
  await expect(parsePackFromZipBuffer(await material(route))).resolves.toMatchObject({ignoredCount:0});
  await expect(parsePackFromZipBuffer(await material({...route,executionContractId:'AG-1'}))).rejects.toMatchObject({diagnostics:expect.arrayContaining([
    expect.objectContaining({path:'maps.json',documentPointer:'/maps/0/executionContractId',code:'shape.unknown-field'}),
  ])});
  const {fieldTrip:_required,...missing}=route;
  await expect(parsePackFromZipBuffer(await material(missing))).rejects.toMatchObject({diagnostics:expect.arrayContaining([
    expect.objectContaining({path:'maps.json',documentPointer:'/maps/0/fieldTrip',code:'shape.missing-field'}),
  ])});
});


it('recognizes a fixed-area StoryEntry delivery Spot through the real ZIP parser, but rejects wrong shapes',async()=>{
  const row={id:'proof:activestory:spot_story',storyId:'proof:story:probe',availableInits:[],triggerCondition:{type:'AND',conditions:[]},
    activation:{kind:'active',fallback:{kind:'fixed-area',areaId:'base:area:schale_main',spotId:'base:spot:credit_printer'}}};
  const material=(entry:unknown)=>writeZipArchive({entries:[
    jsonArchiveEntry('datapack.json',{formatVersion:2,definitions:['content.json'],modName:'proof',name:'Proof',version:'1',dependencies:['base'],order:{activeStories:[row.id]}}),
    jsonArchiveEntry('content.json',{activeStories:[entry]}),
  ]});
  await expect(parsePackFromZipBuffer(await material(row))).resolves.toMatchObject({datapack:{activeStories:[{id:row.id,activation:row.activation}]}});
  const invalid={...row,activation:{kind:'active',fallback:{kind:'fixed-area',areaId:'base:area:schale_main',spotId:17}}};
  await expect(parsePackFromZipBuffer(await material(invalid))).rejects.toThrow();
  const currentArea={...row,activation:{kind:'active',fallback:{kind:'current-area',spotId:'base:spot:credit_printer'}}};
  await expect(parsePackFromZipBuffer(await material(currentArea))).rejects.toThrow();
});
