// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { JsonPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';

function storageWith(key: string, raw: string) {
  const entries = new Map([[key, raw]]);
  return { get: (name: string) => entries.get(name) ?? null,
    set: vi.fn((name: string, value: string) => entries.set(name, value)),
    remove: vi.fn((name: string) => entries.delete(name)) };
}

it('reads a current pack snapshot and rejects a legacy Entry in its applied snapshot without writing', () => {
  const key = 'test-package-library';
  const pack = { id: 'demo', datapack: { activeStories: [{ id: 'demo:activestory:start', activation: { kind: 'active' } }], passiveStories: [] } };
  const snapshot = { packs: [pack], enabledIds: ['demo'], order: ['demo'], lastApplied: { packs: [pack], workingRevisions: { demo: 2 } } };
  const current = storageWith(key, JSON.stringify(snapshot));
  expect(new JsonPackSnapshotStore(current, key).load()).toEqual(snapshot);
  expect(current.set).not.toHaveBeenCalled();

  const legacy = structuredClone(snapshot);
  Object.assign(legacy.lastApplied.packs[0].datapack.activeStories[0], { type: 'active' });
  const original = JSON.stringify(legacy);
  const storage = storageWith(key, original);
  expect(() => new JsonPackSnapshotStore(storage, key).load()).toThrow('demo:activestory:start.type 非法');
  expect(storage.get(key)).toBe(original);
  expect(storage.set).not.toHaveBeenCalled();
  expect(storage.remove).not.toHaveBeenCalled();
});
