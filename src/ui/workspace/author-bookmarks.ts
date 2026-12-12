import type { AuthorAddress } from '../../data-services/datapack/author-organization';

export interface Bookmark {
  record: string;
  address: AuthorAddress;
  title: string;
  revision: number;
  missing?: boolean;
}

const key = 'acprogram.author-bookmarks.v1';
const identity = ({record, address: a}: Bookmark) => JSON.stringify([record, a.path, a.table, a.id, a.documentPointer]);

export function bookmarks(storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage) {
  function read(): Bookmark[] {
    const data = JSON.parse(storage.getItem(key) ?? '[]');
    if (!Array.isArray(data) || data.some(x => typeof x?.record !== 'string' || typeof x.title !== 'string'
      || typeof x.address?.path !== 'string' || !Number.isInteger(x.revision))) throw new Error('收藏记录损坏，已保留原数据。');
    return data;
  }
  function update(transform: (rows: Bookmark[]) => Bookmark[]) {
    const rows = read();
    const next = JSON.stringify(transform(rows));
    if (next !== JSON.stringify(rows)) storage.setItem(key, next);
  }
  return {
    read,
    has: (item: Bookmark) => read().some(row => identity(row) === identity(item) && !row.missing),
    set(item: Bookmark, enabled: boolean) {
      update(rows => [...rows.filter(row => identity(row) !== identity(item)), ...enabled ? [item] : []]);
    },
    move(record: string, from: string, to: string, revision: number) {
      update(rows => rows.map(row => row.record === record && !row.missing && !row.address.table
        && row.address.path === from && row.revision < revision
        ? { ...row, address: { path: to }, title: to, revision } : row));
    },
    invalidate(record: string, paths: Set<string>, revision: number) {
      update(rows => rows.map(row => row.record === record && !row.address.table && !paths.has(row.address.path)
        && row.revision <= revision ? { ...row, missing: true } : row));
    },
  };
}
