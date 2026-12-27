import { IDBFactory as MemoryFactory, IDBKeyRange as MemoryRange } from 'fake-indexeddb';
import { PRODUCT_LIBRARY_DB } from '../../data-services/datapack/pack-storage';

function memoryStorage(source: Storage): Storage {
  const values = new Map<string, string>();
  for (let i = 0; i < source.length; i++) {
    const key = source.key(i);
    if (key !== null) values.set(key, source.getItem(key)!);
  }
  return {
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(String(key)) ?? null,
    setItem: (key, value) => { values.set(String(key), String(value)); },
    removeItem: key => { values.delete(String(key)); },
    clear: () => values.clear(),
  };
}

function readLibrary(factory: IDBFactory): Promise<IDBDatabase | undefined> {
  return new Promise((resolve, reject) => {
    const request = factory.open(PRODUCT_LIBRARY_DB);
    // A fresh browser has no library. Never create or upgrade it from a preview.
    request.onupgradeneeded = () => { request.transaction!.abort(); resolve(undefined); };
    request.onerror = event => { event.preventDefault(); reject(request.error); };
    request.onsuccess = () => resolve(request.result);
  });
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** All product stores use out-of-line keys. Read one consistent snapshot, including blobs. */
async function copyLibrary(source: IDBDatabase, factory: IDBFactory, name: string) {
  const stores = Array.from(source.objectStoreNames);
  const tx = source.transaction(stores, 'readonly');
  const rows = await Promise.all(stores.map(async store => {
    const table = tx.objectStore(store);
    const [keys, values] = await Promise.all([result(table.getAllKeys()), result(table.getAll())]);
    return { store, keys, values };
  }));
  const open = factory.open(name, source.version);
  open.onupgradeneeded = () => {
    for (const { store, keys, values } of rows) {
      const target = open.result.createObjectStore(store);
      keys.forEach((key, i) => target.put(values[i], key));
    }
  };
  (await result(open)).close();
}

export async function prepareTemporaryPreview() {
  const native = window.indexedDB;
  const memory = new MemoryFactory();
  // The database name also scopes the runtime's progress BroadcastChannel.
  const name = 'preview-' + crypto.randomUUID();
  Object.defineProperties(window, {
    localStorage: { configurable: true, value: memoryStorage(window.localStorage) },
    sessionStorage: { configurable: true, value: memoryStorage(window.sessionStorage) },
    indexedDB: { configurable: true, value: memory },
    IDBKeyRange: { configurable: true, value: MemoryRange },
  });
  const source = await readLibrary(native);
  if (source) {
    try { await copyLibrary(source, memory, name); }
    finally { source.close(); }
  }
  document.title = '临时预览 · ' + document.title;
  document.documentElement.dataset.temporaryPreview = 'true';
  return name;
}
