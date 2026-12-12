import {it,expect} from 'vitest';
import { PackWorkingCopies, workingFileText, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { documentSeed, saveEntity, type EntityDraft } from '../../src/ui/workspace/entity-document';
import {createEditorBrowseInstanceManager} from '../../src/ui/workspace/editor-browse-instances';

it('isolates equal ids, rebases sibling saves and keeps conflicts in the tab', async () => {
  const copies = new PackWorkingCopies();
  const values = ['a','b'].map(id => ({id, name:id, useEffects:[], extra:{keep:true}}));
  const baseline = values.map(value => ({path:value.id+'.json',content:JSON.stringify({items:[value]})}));
  let stored: PackWorkingCopy | undefined;
  await copies.restore({loadWorkingCopies:async()=>[{baseline,originalId:'base',recordId:'edit',source:'generated',revision:1,changes:{}}],
    saveWorkingCopy:async copy => {stored=copy;}});
  const make = (i:number,record='edit') => documentSeed({record,source:'pack',table:'items',key:values[i].id,
    path:baseline[i].path,label:'item',value:values[i]});
  const manager = createEditorBrowseInstanceManager();
  const open = (record:string) => manager.openTarget(make(0,record),()=>({ok:true,value:undefined}));
  open('edit'); open('other'); open('edit');
  expect(manager.snapshot().instances).toHaveLength(2);
  const first = make(0).state.tool as EntityDraft;
  const second = make(1).state.tool as EntityDraft;
  const stale = make(0).state.tool as EntityDraft;
  first.inputs.set('name','first');
  second.inputs.set('name','second');
  await copies.flush(saveEntity(copies, first));
  await copies.flush(saveEntity(copies, second));
  expect(JSON.parse(workingFileText(stored!,baseline[0])).items[0]).toEqual({...values[0],name:'first'});
  expect(JSON.parse(workingFileText(stored!,baseline[1])).items[0].name).toBe('second');
  stale.inputs.set('name','stale');
  expect(()=>saveEntity(copies,stale)).toThrow(/已修改/);
  expect(stale.inputs.get('name')).toBe('stale');
  first.inputs.set('useEffects','{');
  expect(()=>saveEntity(copies,first)).toThrow(/useEffects/);
});
