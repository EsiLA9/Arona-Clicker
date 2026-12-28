// @vitest-environment happy-dom
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { requestResult } from '../../src/data-services/datapack/pack-file-storage';

it('keeps fetched binary bytes and MIME in the native Blob realm across fake IndexedDB', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  const factory = new IDBFactory();
  const open = factory.open('blob-realm', 1);
  open.onupgradeneeded = () => { open.result.createObjectStore('assets'); };
  const db = await requestResult(open);
  try {
    const response = await fetch('data:image/svg+xml;base64,PHN2Zy8+');
    const blob = await response.blob();
    expect(blob).toBeInstanceOf(NodeBlob);
    expect(response.bodyUsed).toBe(true);
    const data = { path: 'images/a.svg', bytes: blob };
    await requestResult(db.transaction('assets', 'readwrite').objectStore('assets').put(data, data.path));
    const stored = await requestResult<typeof data>(db.transaction('assets').objectStore('assets').get(data.path));
    expect(stored.bytes).toBeInstanceOf(NodeBlob);
    expect(stored.bytes.type).toBe('image/svg+xml');
    expect(new Uint8Array(await stored.bytes.arrayBuffer())).toEqual(new TextEncoder().encode('<svg/>'));
  } finally {
    db.close();
    vi.unstubAllGlobals();
  }
});
