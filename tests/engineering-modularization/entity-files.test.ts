import { readFileSync } from 'node:fs';
import { it,expect } from 'vitest';
import { PackWorkingCopies, workingFileText } from '../../src/data-services/datapack/working-copy';
import { documentFields,saveEntity } from '../../src/ui/workspace/entity-document';
import type {DatapackListField} from '../../src/data-services/datapack/fragment-parser';

const tables:DatapackListField[] = ['passivePools','items','shops','dropTables','gachaPools'];
it.each(tables)('round trips %s using the real pack fragment without changing siblings',async table => {
  const path = table+'.json';
  const file = {path,content:readFileSync('datapack/base@1.0.3/content/'+path,'utf8')};
  const expected = JSON.parse(file.content);
  const value = structuredClone(expected[table][0]);
  const field = documentFields[table]!.split(' ').find(k => typeof value[k] === 'string' || typeof value[k] === 'number')!;
  const next = typeof value[field] === 'string' ? value[field]+' 2' : value[field]+1;
  expected[table][0][field] = next;
  const copies = new PackWorkingCopies();
  let readback = '';
  await copies.restore({loadWorkingCopies:async()=>[{baseline:[file],originalId:'base',recordId:'edit',source:'generated',revision:1,changes:{}}],
    saveWorkingCopy:async copy => {readback=workingFileText(copy,file);}});
  const row = {table,key:value.id,record:'edit',source:'base',label:'sample',path,value};
  await copies.flush(saveEntity(copies,{row,inputs:new Map([[field,String(next)]]),message:''}));
  expect(JSON.parse(readback)).toEqual(expected);
});
