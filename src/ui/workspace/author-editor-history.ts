import type { PackWorkingCopies, PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { AuthorViewSave, authorViewSaveLabel, type AuthorViewSavePort } from './author-view-save';

type Port = AuthorViewSavePort & Pick<PackWorkingCopies, 'undo' | 'redo'>;

export function createAuthorEditorHistory(writes: Port, id: string, view: {
  current(copy?: PackWorkingCopy): boolean;
  accept(copy: PackWorkingCopy, path: string): void;
  announce(message: string): void;
}) {
  const save = new AuthorViewSave(writes);
  let pending: PackWorkingCopy | undefined;
  const blocked = () => {
    if (!pending || !view.current(pending)) return false;
    const phase = save.state(pending).kind;
    return phase === 'saving' || phase === 'checking' || phase === 'failed' || phase === 'conflict';
  };
  const observe = (copy: PackWorkingCopy) => ({
    current: () => view.current(copy),
    publish: (state: Parameters<typeof authorViewSaveLabel>[0]) => view.announce(authorViewSaveLabel(state)),
  });
  return {
    blocked,
    owns: (copy: PackWorkingCopy) => pending === copy,
    retry(copy: PackWorkingCopy): boolean {
      if (pending !== copy) return false;
      void save.retry(copy, observe(copy));
      return true;
    },
    dispose: () => save.dispose(),
    move(direction: 'undo' | 'redo') {
      if (!view.current() || blocked()) return;
      try {
        const next = writes[direction](id);
        if (!next) return;
        pending = next.copy;
        view.accept(next.copy, next.path);
        void save.save(next.copy, observe(next.copy));
      } catch (error) {
        if (view.current()) view.announce(error instanceof Error ? error.message : String(error));
      }
    },
  };
}
