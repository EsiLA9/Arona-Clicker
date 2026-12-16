import {it,expect} from 'vitest';
import { PackWorkingCopies, workingFileText, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { documentSeed, duplicateEntitySeed, saveEntity, setEntityInput, type EntityDraft } from '../../src/ui/workspace/entity-document';
import {createEditorBrowseInstanceManager,type WorkbenchToolState} from '../../src/ui/workspace/editor-browse-instances';

it('isolates equal ids, rebases sibling saves and keeps conflicts in the tab', async () => {
  const copies = new PackWorkingCopies();
  const values = ['a','b'].map(id => ({id, name:id, useEffects:[], extra:{keep:true}}));
  const baseline = values.map(value => ({path:value.id+'.json',content:JSON.stringify({items:[value]})}));
  let stored: PackWorkingCopy | undefined;
  await copies.restore({loadWorkingCopies:async()=>[{baseline,originalId:'base',recordId:'edit',source:'generated',revision:1,changes:{}}],
    saveWorkingCopy:async copy => {stored=copy;}});
  const make = (i:number,record='edit') => documentSeed({record,source:'pack',table:'items',key:values[i].id,label:'item'});
  const manager = createEditorBrowseInstanceManager();
  const open = (record:string) => manager.openTarget(make(0,record),()=>({ok:true,value:undefined}));
  open('edit'); open('other'); open('edit');
  expect(manager.snapshot().instances).toHaveLength(2);
  const originalRow = (i: number) => ({revision:1, record:'edit',source:'pack',table:'items' as const,key:values[i].id,
    path:baseline[i].path,label:'item',value:values[i]});
  const first = make(0).state.tool as EntityDraft;
  const second = make(1).state.tool as EntityDraft;
  const stale = make(0).state.tool as EntityDraft;
  setEntityInput(first, originalRow(0), 'name', 'first');
  setEntityInput(second, originalRow(1), 'name', 'second');
  await copies.flush(saveEntity(copies, first));
  await copies.flush(saveEntity(copies, second));
  expect(JSON.parse(workingFileText(stored!,baseline[0])).items[0]).toEqual({...values[0],name:'first'});
  expect(JSON.parse(workingFileText(stored!,baseline[1])).items[0].name).toBe('second');
  setEntityInput(stale, originalRow(0), 'name', 'stale');
  expect(()=>saveEntity(copies,stale)).toThrow(/已修改/);
  expect(stale.inputs.get('name')?.text).toBe('stale');
  setEntityInput(first, {...originalRow(0), revision:copies.get('edit')!.revision, value:{...values[0],name:'first'}}, 'useEffects', '{');
  expect(()=>saveEntity(copies,first)).toThrow(/useEffects/);
});

it('retains the item draft and revision until invalid fields are corrected', async () => {
  const copies = new PackWorkingCopies();
  const value = { id: 'base:item:energy_drink', type: 'consumable', rarity: 'common', maxStack: 10 };
  const file = { path: 'items.json', content: JSON.stringify({ items: [value] }) };
  let persisted = '';
  await copies.restore({
    loadWorkingCopies: async () => [{ baseline: [file], originalId: 'base', recordId: 'edit', source: 'generated', revision: 1, changes: {} }],
    saveWorkingCopy: async copy => { persisted = workingFileText(copy, file); },
  });
  const row = { revision: 1, record: 'edit', source: 'base', table: 'items' as const, key: value.id, label: '饮料', path: file.path, value };
  const { state } = documentSeed(row);
  const draft = state.tool as EntityDraft;
  for (const [field, text] of [['type', 'bogus'], ['rarity', 'bogus'], ['maxStack', '-2'], ['maxStack', '1.5']]) {
    draft.inputs.clear();
    setEntityInput(draft, row, field, text);
    expect(() => saveEntity(copies, draft)).toThrow();
    expect(draft.inputs.get(field)?.text).toBe(text);
    expect(copies.get('edit')?.revision).toBe(1);
  }
  expect(persisted).toBe('');
  setEntityInput(draft, row, 'maxStack', '12');
  await copies.flush(saveEntity(copies, draft));
  expect(draft.inputs.size).toBe(0);
  expect(JSON.parse(persisted)).toEqual({ items: [{ ...value, maxStack: 12 }] });
});

it('refuses a stale editor even when an identical declaration returns to the path', async () => {
  const copies = new PackWorkingCopies();
  const value = {id:'a',name:'a'};
  const file = {path:'a.json',content:JSON.stringify({items:[value]})};
  await copies.restore({loadWorkingCopies:async()=>[{baseline:[file],originalId:'base',recordId:'edit',source:'generated',revision:1,changes:{}}],
    saveWorkingCopy:async()=>{}});
  const row = {revision:1,record:'edit',source:'base',table:'items' as const,key:'a',path:file.path,label:'A',value};
  const draft = documentSeed(row).state.tool as EntityDraft;
  copies.edit('edit',file.path,'{"items":[]}');
  await copies.flush(copies.edit('edit',file.path,file.content));
  setEntityInput(draft, row, 'name', 'late');
  expect(()=>saveEntity(copies,draft)).toThrow(/已修改/);
  expect(draft.inputs.get('name')?.text).toBe('late');
});

it('duplicates one identity with independent inputs, rebases disjoint fields and preserves overlapping text', async () => {
  const copies = new PackWorkingCopies();
  const initial = { id: 'a', name: 'A', description: 'before' };
  const file = { path: 'item.json', content: JSON.stringify({ items: [initial] }) };
  await copies.restore({ loadWorkingCopies: async () => ['alpha','beta'].map(recordId => ({
    baseline: [file], originalId: 'base', recordId, source: 'generated' as const, revision: 1, changes: {},
  })), saveWorkingCopy: async () => {} });
  const row = { record: 'alpha', table: 'items' as const, key: 'a', label: 'A', source: 'base',
    path: file.path, revision: 1, value: initial };
  const manager = createEditorBrowseInstanceManager();
  const a = manager.openTarget(documentSeed(row), () => ({ok:true,value:undefined}));
  if (!a.ok) throw new Error(a.message);
  const b = manager.duplicate(a.value.id, source => ({ok:true,value:duplicateEntitySeed(source.state as WorkbenchToolState)}));
  if (!b.ok) throw new Error(b.message);
  const first = (a.value.state as WorkbenchToolState).tool as EntityDraft;
  const second = (b.value.state as WorkbenchToolState).tool as EntityDraft;
  expect(a.value.id).not.toBe(b.value.id);
  expect(a.value.resourceKey).toBe(b.value.resourceKey);
  setEntityInput(first, row, 'name', 'accepted');
  setEntityInput(second, row, 'description', 'retained');
  setEntityInput(second, row, 'name', 'conflicting');
  await copies.flush(saveEntity(copies, first));
  expect(() => saveEntity(copies, second)).toThrow(/name 已修改/);
  expect(second.inputs.get('name')?.text).toBe('conflicting');
  second.inputs.delete('name');
  await copies.flush(saveEntity(copies, second));
  expect(JSON.parse(workingFileText(copies.get('alpha')!, file)).items[0]).toEqual({ ...initial, name: 'accepted', description: 'retained' });
  expect(JSON.parse(workingFileText(copies.get('beta')!, file)).items[0]).toEqual(initial);
});

it('does not let a replacement at an old path receive input from a relocated declaration', async () => {
  const copies = new PackWorkingCopies();
  const value = { id: 'a', name: 'A' };
  const firstFile = { path: 'old.json', content: JSON.stringify({ items: [value] }) };
  const nextFile = { path: 'new.json', content: JSON.stringify({ items: [] }) };
  await copies.restore({loadWorkingCopies:async()=>[{baseline:[firstFile,nextFile],originalId:'base',recordId:'edit',source:'generated',revision:1,changes:{}}],saveWorkingCopy:async()=>{}});
  const row = { record: 'edit', table: 'items' as const, key: 'a', label: 'A', source: 'base',
    path: firstFile.path, revision: 1, value };
  const draft = documentSeed(row).state.tool as EntityDraft;
  setEntityInput(draft, row, 'name', 'unfinished');
  const copy = copies.get('edit')!;
  await copies.flush(copies.writeFrom(copy, [
    {path:firstFile.path,text:'{"items":[{"id":"other","name":"Other"}]}'},
    {path:nextFile.path,text:JSON.stringify({items:[value]})},
  ]));
  expect(() => saveEntity(copies, draft)).toThrow(/已修改/);
  expect(draft.inputs.get('name')?.text).toBe('unfinished');
  expect(JSON.parse(workingFileText(copies.get('edit')!, firstFile)).items[0].id).toBe('other');
  expect(JSON.parse(workingFileText(copies.get('edit')!, nextFile)).items[0]).toEqual(value);
});
