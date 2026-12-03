export const STORY_EDITOR_STORAGE_KEY = 'acprogram_story_editor_drafts';
export const RUNTIME_EDITOR_DRAFT_STORAGE_KEY = 'acprogram_runtime_editor_draft';

export function discardLegacyAuthoringDrafts(storage: Pick<Storage, 'removeItem'>, onError: (error: unknown) => void): void {
  for (const key of [STORY_EDITOR_STORAGE_KEY, RUNTIME_EDITOR_DRAFT_STORAGE_KEY]) {
    try { storage.removeItem(key); }
    catch (error) { onError(error); }
  }
}
