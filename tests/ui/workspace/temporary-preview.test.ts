// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { PRODUCT_LIBRARY_DB } from '../../../src/data-services/datapack/pack-storage';
import { prepareTemporaryPreview } from '../../../src/ui/development/temporary-preview';

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

it('forks author and progress rows together and discards edits when a new preview opens', async () => {
  const disk = new IDBFactory();
  const open = disk.open(PRODUCT_LIBRARY_DB, 1);
  const key = ['pack', 1];
  open.onupgradeneeded = () => {
    open.result.createObjectStore('author').put('original', key);
    open.result.createObjectStore('progress').put(1, 'head');
  };
  const main = await result(open);
  const local = window.localStorage;
  const session = window.sessionStorage;
  const title = document.title;
  const preview = async () => {
    vi.stubGlobal('window', { indexedDB: disk, localStorage: local, sessionStorage: session });
    const name = await prepareTemporaryPreview();
    expect(name).not.toBe(PRODUCT_LIBRARY_DB);
    return result(window.indexedDB.open(name));
  };
  const read = (db: IDBDatabase) => {
    const tx = db.transaction(['author', 'progress']);
    return Promise.all([result(tx.objectStore('author').get(key)), result(tx.objectStore('progress').get('head'))]);
  };
  try {
    local.setItem('preview-layout', 'neo');
    const first = await preview();
    expect(await read(first)).toEqual(['original', 1]);
    expect(window.localStorage.getItem('preview-layout')).toBe('neo');
    window.localStorage.clear();
    window.sessionStorage.setItem('preview-only', 'true');
    const tx = first.transaction(['author', 'progress'], 'readwrite');
    tx.objectStore('author').put('edited', key);
    tx.objectStore('progress').put(2, 'head');
    expect(await read(first)).toEqual(['edited', 2]);
    expect(await read(main)).toEqual(['original', 1]);
    expect(local.getItem('preview-layout')).toBe('neo');
    expect(session.getItem('preview-only')).toBeNull();
    first.close();
    const second = await preview();
    expect(await read(second)).toEqual(['original', 1]);
    second.close();
  } finally {
    vi.unstubAllGlobals();
    document.title = title;
    delete document.documentElement.dataset.temporaryPreview;
    local.removeItem('preview-layout');
    main.close();
  }
});
