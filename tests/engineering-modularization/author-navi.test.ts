import { referenceFields, resolveReference } from '../../src/ui/workspace/author-reference';
import { expect, it } from 'vitest';
import { linkedStoryNaviTree } from '../../src/ui/story-editor/linked-story-navi';
import { naviResults, storyNaviRows } from '../../src/ui/workspace/author-navi-query';

it('shares exact-first ordering and limits stage selection to groups', () => {
  const a = { kind: 'story', value: 'one', source: 'a', label: 'two', path: 'doc.json' };
  const b = {...a, value: 'two', source: 'b'};
  const g = {...a, kind: 'group', stage: 'draft'};
  expect(naviResults([a,g,b], 'story', 'two', null)).toEqual([b,a]);
  expect(naviResults([a,g,b], 'group', 'doc', 'draft')).toEqual([g]);
  expect(naviResults([g], 'group', '', null)).toEqual([]);
});

it('limits Story writeback to the loaded dependency closure and leaves distinct sources browsable', () => {
  const pack = (name: string, dependencies: string[], ids: string[]) => ({
    packRecordId: `record-${name}`, modName: name, name, version: '1', temporary: false, dependencies,
    stories: ids.map(id => ({ id, label: id })), entries: [],
  });
  const packs = [
    pack('base', [], ['base-story']),
    pack('author', ['direct'], ['own', 'shared', 'duplicate', 'duplicate']),
    pack('direct', ['nested'], ['dependency-story', 'ambiguous', 'shared']),
    pack('nested', ['direct'], ['nested-story', 'ambiguous']),
    pack('other', [], ['unrelated', 'shared']),
  ];
  const rows = storyNaviRows(packs, 'record-author', undefined);
  const ref = referenceFields.linkedStory;
  expect(resolveReference(ref, 'shared', rows).target?.source).toBe('record-author');
  expect(resolveReference(ref, 'ambiguous', rows).status).toBe('ambiguous');
  expect(resolveReference(ref, 'unrelated', rows).status).toBe('outside');
  expect(resolveReference(ref, 'missing', rows)).toMatchObject({ status:'missing', label:'missing', canChoose:false });
  expect(resolveReference(ref, 'shared', rows, true)).toMatchObject({ canNavigate:true, canChoose:false });
  expect(resolveReference(ref, '', rows).canChoose).toBe(false);
  expect(resolveReference(referenceFields.startArea, '', []).canChoose).toBe(true);
  expect(rows.filter(row => !row.disabled).map(row => row.value)).toEqual(['base-story', 'own', 'shared', 'dependency-story', 'nested-story']);
  expect(naviResults(rows, 'story', 'ambiguous').map(row => [row.source, row.disabled]))
    .toEqual([['record-direct', true], ['record-nested', true]]);
  expect(naviResults(rows, 'story', 'shared').map(row => [row.source, row.disabled]))
    .toEqual([['record-author', false], ['record-direct', true], ['record-other', true]]);
  expect(naviResults(rows, 'story', 'duplicate').every(row => row.disabled)).toBe(true);
  expect(storyNaviRows(packs, 'unloaded-author', undefined).every(row => row.disabled)).toBe(true);
  for (const id of ['base-story', 'own', 'nested-story', 'unrelated', 'shared', 'ambiguous', 'duplicate', 'missing']) {
    expect(storyNaviRows(packs, 'record-author', undefined, undefined, id)).toEqual(rows.filter(row => row.value === id));
  }
});

it('builds only exact and scoped Story placements, preserves conflict rows, and gives unplaced stories a fallback', () => {
  const work = { kind: 'story', source: 'owned', path: 'story/work.json', inScope: true };
  const rows = [
    { ...work, value:'known', label:'同名' }, { ...work, value:'unplaced', label:'同名' },
    { ...work, value:'duplicate', label:'重号甲', occurrence:'one', disabled:true },
    { ...work, value:'duplicate', label:'重号乙', occurrence:'two', disabled:true },
    { ...work, source:'unrelated', value:'foreign', label:'外包', inScope:false, disabled:true },
  ];
  const root = { placementKey:'directory', label:'已知目录', searchableText:[], folder:{} };
  const placement = (id: string, sourceKey: string) => ({
    placementKey:id, parentKey:root.placementKey, sourceKey, label:id, searchableText:[],
    resource:{ providerKey:'story', kind:'story', resourceKey:id, id },
  });
  const { candidates, positions } = linkedStoryNaviTree(rows, [root, placement('known','owned'), placement('unplaced','other')]);
  expect(candidates.size).toBe(4);
  expect([...candidates.values()].filter(row => row.disabled).map(row => row.occurrence)).toEqual(['one','two']);
  expect(positions.find(row => row.resource?.id === 'known')?.parentKey).toBe('directory');
  expect(positions.find(row => row.resource?.id === 'unplaced')?.parentKey).toBe('linked-story:without-placement');
  expect(positions.filter(row => row.resource?.id === 'duplicate')).toHaveLength(2);
  expect(positions.some(row => row.resource?.id === 'foreign')).toBe(false);
});
