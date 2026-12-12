import { expect, it } from 'vitest';
import { naviResults, storyNaviRows } from '../../src/ui/workspace/author-navi';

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
    pack('author', ['direct'], ['own', 'ambiguous']),
    pack('direct', ['nested'], ['dependency-story']),
    pack('nested', ['direct'], ['nested-story']),
    pack('other', [], ['unrelated', 'ambiguous']),
  ];
  const rows = storyNaviRows(packs, 'record-author', undefined);
  expect(rows.filter(row => !row.disabled).map(row => row.value)).toEqual(['base-story', 'own', 'dependency-story', 'nested-story']);
  expect(naviResults(rows, 'story', 'ambiguous').map(row => [row.source, row.disabled]))
    .toEqual([['record-author', true], ['record-other', true]]);
  expect(storyNaviRows(packs, 'unloaded-author', undefined).every(row => row.disabled)).toBe(true);
});
