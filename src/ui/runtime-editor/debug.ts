// The restored draft is not an adopted game or a saved progress record.
import type { RuntimeEditorDraftLoadResult } from './persistence';
import { createRuntimeDatapackEditorState, restoreRuntimeEditorSnapshot, type RuntimeDatapackEditorState } from './state';

type DraftRecovery =
  | { status: 'empty' }
  | { status: 'invalid'; reason: string }
  | { status: 'restored'; editor: RuntimeDatapackEditorState };

/** Pure reconstruction. Only the caller can install the draft; nothing applies it to a running game. */
export function restoreRuntimeEditorDraft(loaded: RuntimeEditorDraftLoadResult, fallbackArea: () => string | null): DraftRecovery {
  if (loaded.status !== 'restored') return loaded;
  const snapshot = loaded.snapshot;
  const editor = createRuntimeDatapackEditorState(snapshot.selectedAreaId ?? fallbackArea(), snapshot.draftSourceId, snapshot.packRecordId ?? null);
  restoreRuntimeEditorSnapshot(editor, snapshot);
  return { status: 'restored', editor };
}
