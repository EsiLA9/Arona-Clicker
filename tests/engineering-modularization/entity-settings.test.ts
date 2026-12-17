import {it,expect} from 'vitest';
import {PackWorkingCopies,workingFileText} from '../../src/data-services/datapack/working-copy';
import {configPaths} from '../../src/data-services/datapack/entity-file-layout';
import {readSetting,writeSetting} from '../../src/data-services/datapack/entity-setting-working';

it.each(Object.keys(configPaths) as (keyof typeof configPaths)[])('updates only %s and rejects stale edits',async key=>{
  const copies=new PackWorkingCopies();
  const file={path:'content.json',content:JSON.stringify({[key]:{},items:[{id:'keep'}]})};
  let stored='';
  await copies.restore({loadWorkingCopies:async()=>[{recordId:'edit',originalId:'a',source:'zip',revision:1,baseline:[file],changes:{}}],
    saveWorkingCopy:async c=>{stored=workingFileText(c,file);}});
  const initial=readSetting(copies.get('edit')!,key);
  expect(stored).toBe('');
  const value={gearConfig:{expItems:[]},characterPersistConfig:{roster:'global'},affectionConfig:{maxLevel:5},extras:{note:'A'}}[key];
  await copies.flush(writeSetting(copies,'edit',key,initial.path,initial.value,JSON.stringify(value)));
  expect(JSON.parse(stored)).toEqual({[key]:value,items:[{id:'keep'}]});
  expect(()=>writeSetting(copies,'edit',key,initial.path,initial.value,'{}')).toThrow(/变化/);
});
