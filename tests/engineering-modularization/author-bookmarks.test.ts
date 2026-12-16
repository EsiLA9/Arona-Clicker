import { expect, it } from 'vitest';
import { bookmarks } from '../../src/ui/workspace/author-bookmarks';

it('keeps local addresses isolated across records, revisions and failed moves', () => {
  let raw = '';
  let blocked = false;
  const storage = { getItem: () => raw || null, setItem: (_: string, value: string) => {
    if (blocked) throw new Error('quota');
    raw = value;
  }};
  const s = bookmarks(storage);
  const a = { record: 'a', title: 'note', address: {path: 'a.md'}, revision: 2 };
  s.set(a, true);
  s.set(a, true);
  s.set({...a, record: 'b'}, true);
  s.set({...a, address: {path: 'story.json', table: 'stories', id: 'one'}}, true);
  expect(bookmarks(storage).read()).toHaveLength(3);
  blocked = true;
  expect(() => s.move(a, 'b.md', 3)).toThrow('quota');
  expect(s.has(a)).toBe(true);
  blocked = false;
  s.move(a, 'b.md', 3);
  s.invalidate([a]);
  expect(s.read()[0]).not.toHaveProperty('missing');
  s.invalidate([s.read()[0]]);
  expect(s.read()[0]).toMatchObject({missing: true, address: {path: 'b.md'}});
  expect(s.has({...a, record: 'b'})).toBe(true);
  s.set(s.read()[0], false);
  expect(s.read()).toHaveLength(2);
});

it('moves an explicitly verified declaration address without coercing another package or newer bookmark', () => {
  let raw = '';
  const store = bookmarks({ getItem: () => raw, setItem: (_, value) => { raw = value; } });
  raw = '[]';
  const item = { record: 'one', title: 'Old name', address: { path: 'from.json', table: 'stories', id: 'shared', documentPointer: '/0' }, revision: 4 };
  store.set(item, true);
  store.set({ ...item, record: 'two' }, true);
  store.move(item, { ...item.address, path: 'to.json' }, 5);
  store.move(item, { ...item.address, path: 'wrong.json' }, 6);
  expect(store.read()).toEqual([
    { ...item, address: { ...item.address, path: 'to.json' }, revision: 5 },
    { ...item, record: 'two' },
  ]);
});
