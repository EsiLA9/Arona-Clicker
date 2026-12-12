import { expect, it } from 'vitest';
import { naviResults } from '../../src/ui/workspace/author-navi';

it('shares exact-first ordering and limits stage selection to groups', () => {
  const a = { kind: 'story', value: 'one', source: 'a', label: 'two', path: 'doc.json' };
  const b = {...a, value: 'two', source: 'b'};
  const g = {...a, kind: 'group', stage: 'draft'};
  expect(naviResults([a,g,b], 'story', 'two', null)).toEqual([b,a]);
  expect(naviResults([a,g,b], 'group', 'doc', 'draft')).toEqual([g]);
  expect(naviResults([g], 'group', '', null)).toEqual([]);
});
