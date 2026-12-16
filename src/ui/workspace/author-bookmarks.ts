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
    move(item: Bookmark, to: string | AuthorAddress, revision: number) {
      update(rows => {
        const source = rows.find(row => identity(row) === identity(item) && row.revision === item.revision);
        if (!source || source.missing) return rows;
        const moved: Bookmark = typeof to === 'string'
          ? { record: item.record, address: { path: to }, title: to, revision }
          : { record: item.record, address: to, title: item.title, revision };
        return rows.filter(row => row === source || identity(row) !== identity(moved)).map(row => row === source ? moved : row);
      });
    },
    invalidate(items: Bookmark[]) {
      const revisions = new Map(items.map(row => [identity(row), row.revision]));
      update(rows => rows.map(row => revisions.get(identity(row)) === row.revision ? { ...row, missing: true } : row));
    },
  };
}
