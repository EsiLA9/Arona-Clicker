import { describe, expect, it } from 'vitest';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import { createContentQueryProjection, type ContentRead } from '../../src/data-services/authoring/content-query';
import { declarationOrder } from '../../src/data-services/datapack/declarations';
import { readProject } from '../../src/data-services/datapack/project-source';
import { FolderPackSource } from '../../src/data-services/datapack/source';

const itemId = 'base:item:token';
const dropId = 'base:droptable:shared';
const selected = { table: 'items', key: itemId };
const stringBytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const item = (id: string, name: string) => ({ id, name, description: '', rarity: 'common', type: 'key', maxStack: 20 });
const drop = (id: string, itemId: string) => ({ id, maxRolls: 1, entries: [{ itemId, weight: 1, min: 1, max: 1 }] });
function value<T>(answer: ContentRead<T>): T {
  if (answer.status !== 'ok') throw new Error(answer.reason);
  return answer.value;
}

async function project(modName: string, contents: Record<string, unknown>, dependencies: string[] = []) {
  const manifest = { formatVersion: 2, modName, name: modName, version: '1', dependencies, definitions: ['parts.json'], order: declarationOrder(contents) };
  return readProject(new FolderPackSource(Object.entries({ 'datapack.json': manifest, 'parts.json': contents })
    .map(([path, document]) => ({ path, read: async () => stringBytes(document) }))));
}

async function fixtures() {
  const base = await project('base', { items: [item(itemId, 'Base')], dropTables: [drop(dropId, itemId)] });
  const overlay = await project('patch', { items: [item(itemId, 'Overlay')], dropTables: [drop(dropId, itemId)] }, ['base']);
  const inputs = [
    { recordId: 'base-record', revision: 1, label: 'Base source', project: base },
    { recordId: 'patch-record', revision: 2, label: 'Overlay source', project: overlay },
  ];
  const source = (ids?: Set<string>) => inputs.map(row => ({
    packageRef: row.project.packageRef, recordId: row.recordId, label: row.label, recordEpoch: row.recordId + ':epoch',
    selected: !ids || ids.has(row.recordId), writable: row.recordId === 'patch-record',
    files: [{ path: 'parts.json', fileRevision: row.revision }, { path: 'datapack.json', fileRevision: 0 }],
  }));
  const make = (id: string, ids?: Set<string>) => createContentQueryProjection(id, createAuthoringProjectIndex(inputs, 'link',
    { selectedIds: ids, includeShadowedMentions: true }), source(ids));
  return { inputs, source, make };
}

describe('immutable scoped content query', () => {
  it('reads layered definitions, shares exact bound edge IDs both ways and distinguishes shadowed mentions', async () => {
    const { make } = await fixtures();
    const query = make('test-r1').open({ kind: 'applied', reportId: 'test-r1', instanceId: 1, generation: 2, adoptionId: 'accepted', contentRevision: 1 },
      () => true);
    const effective = value(query.effective(selected));
    expect(effective).toMatchObject({
      status: 'one', row: { name: 'Overlay', recordId: 'patch-record', source: { kind: 'file', path: 'parts.json', pointer: '/items/0' } },
      chain: [{ status: 'overridden' }, { status: 'effective' }],
    });
    const overlayItem = value(query.declaration('patch-record', selected)).rows[0];
    const baseItem = value(query.declaration('base-record', selected)).rows[0];
    const overlayDrop = value(query.declaration('patch-record', { table: 'dropTables', key: dropId })).rows[0];
    const forward = value(query.outgoing(overlayDrop.at)).rows.find(row => row.value === itemId)!;
    expect(forward).toMatchObject({ status: 'resolved', sourcePointer: '/dropTables/0/entries/0/itemId', candidates: [overlayItem.at] });
    expect(value(query.incoming(overlayItem.at)).rows[0]?.id).toBe(forward.id);
    expect(value(query.incoming(baseItem.at)).rows).toEqual([]);
    expect(value(query.mentions(selected)).rows.map(mention => mention.source.sourceSlot)).toEqual([1, 0]);
    const row = value(query.at(overlayItem.at));
    expect(Object.isFrozen(row.value)).toBe(true);
    expect(Object.isFrozen(row.row.source)).toBe(true);
  });

  it('keeps an unselected declaration searchable without letting it win or bind', async () => {
    const { make } = await fixtures();
    const query = make('test-work', new Set(['base-record']))
      .open({ kind: 'working', reportId: 'test-work', selectionId: 'base-only', workVector: [] }, () => true);
    expect(value(query.effective(selected))).toMatchObject({ status: 'one', row: { name: 'Base' } });
    expect(value(query.candidates(selected)).rows.map(row => row.status)).toEqual(['effective', 'not-selected']);
    const notSelected = value(query.declaration('patch-record', { table: 'dropTables', key: dropId })).rows[0];
    expect(value(query.outgoing(notSelected.at)).rows).toEqual([]);
    expect(value(query.mentions(selected)).rows).toHaveLength(2);
  });

  it('separates a pending dependency from definite zero results; page cursors are scope and filter bound', async () => {
    const { inputs, source, make } = await fixtures();
    const selectedIds = new Set(['patch-record']);
    const gap = createContentQueryProjection('incomplete',
      createAuthoringProjectIndex(inputs, 'link', { selectedIds, includeShadowedMentions: true }), source(selectedIds))
      .open({ kind: 'working', reportId: 'incomplete', selectionId: 'missing-base', workVector: [] }, () => true);
    expect(value(gap.effective({ table: 'items', key: 'absent' }))).toMatchObject({ status: 'unverified' });
    expect(value(gap.candidates({ table: 'items', key: 'absent' }))).toMatchObject({ rows: [], count: 0, exact: false });

    let current = true;
    const first = make('rows-r1').open({ kind: 'working', reportId: 'rows-r1', selectionId: 'first', workVector: [] }, () => current);
    const page = value(first.candidates(selected, { limit: 1 }));
    expect(page.next).toBeDefined();
    expect(value(first.candidates(selected, { limit: 1, cursor: page.next })).rows[0].name).toBe('Overlay');
    expect(first.list({ view: 'declared' }, { cursor: page.next }).status).toBe('invalid-request');
    expect(first.candidates(selected, { limit: 1000 }).status).toBe('invalid-request');
    current = false;
    expect(first.candidates(selected, { cursor: page.next }).status).toBe('stale');
    const next = make('rows-r2').open({ kind: 'working', reportId: 'rows-r2', selectionId: 'second', workVector: [] }, () => true);
    expect(next.candidates(selected, { cursor: page.next }).status).toBe('stale');
    expect(next.at(page.rows[0].at).status).toBe('stale');
    expect(value(next.effective({ table: 'items', key: 'absent' }))).toEqual({ status: 'missing' });
    next.close();
    expect(next.effective(selected).status).toBe('stale');
  });

  it('does not silently deduplicate two source occurrences with the same package identity', async () => {
    const { inputs } = await fixtures();
    expect(() => createAuthoringProjectIndex([inputs[0], { ...inputs[1], project: inputs[0].project }]))
      .toThrow('不能重复使用来源身份');
  });
});

it('indexes the actual named timed declaration and typed locations, never a root/global id guess',async()=>{
  const data = await project('timed',{
    items:[item('timed:item:host','Host')],
    affectorPacks:[{id:'timed:affectorpack:yield',entries:[{id:'income',effects:[]}]}],
    triggerDefs:[{id:'timed:trigger:start',on:{kind:'tick'},effects:[{
      op:'applyAffector',target:'timed:affectorpack:yield',
      value:{grantKey:'income',stackGroup:'income',policy:'refresh',duration:{kind:'frames',count:3},
        binding:'independentOfOwner',host:{kind:'item',id:'timed:item:host'},target:{kind:'root'}},
    }]}],
  });
  const index=createAuthoringProjectIndex([{recordId:'timed',revision:1,label:'Timed',project:data}],'link')!;
  const query=createContentQueryProjection('timed',index,[{packageRef:data.packageRef,recordId:'timed',label:'Timed'}])
    .open({kind:'working',reportId:'timed',selectionId:'Timed',workVector:[]},()=>true);
  const trigger=value(query.declaration('timed',{table:'triggerDefs',key:'timed:trigger:start'})).rows[0];
  const facts=value(query.outgoing(trigger.at)).rows;
  expect(facts.filter(edge=>edge.confidence==='declared')).toMatchObject([
    { sourcePointer:'/triggerDefs/0/effects/0/target',value:'timed:affectorpack:yield',status:'resolved' },
    { sourcePointer:'/triggerDefs/0/effects/0/value/host/id',value:'timed:item:host',status:'resolved' },
  ]);
  expect(facts.some(edge=>edge.path.includes('.value.target.id'))).toBe(false);
  const named=value(query.declaration('timed',{table:'affectorPacks',key:'timed:affectorpack:yield'})).rows[0];
  expect(value(query.incoming(named.at)).rows[0]?.id).toBe(facts[0]?.id);
});
