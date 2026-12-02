// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { JsonPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { RUNTIME_EDITOR_DRAFT_STORAGE_KEY, RuntimeEditorDraftPersistence } from '../../src/ui/runtime-editor/persistence';
import { createRuntimeDatapackEditorState } from '../../src/ui/runtime-editor/state';
import { createStoryEditorState } from '../../src/ui/story-editor/model';
import { STORY_EDITOR_STORAGE_KEY, StoryDraftPersistence } from '../../src/ui/story-editor/persistence';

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

it('blocks saving over a Story draft with a legacy Entry and restores current pending input', () => {
  const key = STORY_EDITOR_STORAGE_KEY;
  const entry = { id: 'demo:activestory:start', type: 'active' };
  const draft = { draftId: 'start', sourceId: null, savedAt: 1, document: { id: 'demo:story:start', name: 'Start', nodes: [], stages: {} },
    authoring: { stories: [], activeStories: [entry], passiveStories: [], passivePools: [] } };
  const original = JSON.stringify({ version: 1, currentId: draft.draftId, drafts: [draft] });
  const storage = storageWith(key, original);
  const persistence = new StoryDraftPersistence(storage);
  const state = createStoryEditorState();
  persistence.load(state);
  expect(state.error).toContain('demo:activestory:start.type 非法');
  expect(persistence.save(state, true)).toBe(false);
  expect(storage.get(key)).toBe(original);
  expect(storage.set).not.toHaveBeenCalled();

  const pending = { '["$authoring","activeStories",0,"availableInits",0]': { text: 'demo:' } };
  const current = JSON.stringify({ version: 1, currentId: draft.draftId, drafts: [{ ...draft, structuredInputs: pending,
    authoring: { ...draft.authoring, activeStories: [{ id: entry.id, activation: { kind: 'active' } }] } }] });
  const currentStorage = storageWith(key, current);
  const restored = createStoryEditorState();
  new StoryDraftPersistence(currentStorage).load(restored);
  expect(restored.drafts[0]?.structuredInputs).toEqual(pending);
  expect(currentStorage.set).not.toHaveBeenCalled();
});

it('blocks IAS draft writes after seeing an unsupported storage envelope', () => {
  const original = JSON.stringify({ schemaVersion: 0, payload: { name: 'old' } });
  const storage = storageWith(RUNTIME_EDITOR_DRAFT_STORAGE_KEY, original);
  const persistence = new RuntimeEditorDraftPersistence(storage);
  expect(persistence.load()).toMatchObject({ status: 'invalid', reason: expect.stringContaining('原件已保留') });
  expect(persistence.flush(createRuntimeDatapackEditorState(null))).toMatchObject({ ok: false });
  persistence.clear();
  expect(storage.get(RUNTIME_EDITOR_DRAFT_STORAGE_KEY)).toBe(original);
  expect(storage.set).not.toHaveBeenCalled();
  expect(storage.remove).not.toHaveBeenCalled();
});
