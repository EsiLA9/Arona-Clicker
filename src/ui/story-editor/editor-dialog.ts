import { editorLayout } from '../workspace/editor-workspace';
import type { ModalManager, ModalOptions } from '../interaction/modal';

type EditorDialogOptions = Omit<ModalOptions, 'title' | 'width' | 'dismissable'> & { title: string };

/** Complex edits use an explicit close action and return focus to their launch control. */
export function openStoryEditorDialog(modal: Pick<ModalManager,'open'>, options: EditorDialogOptions, trigger?: HTMLElement): HTMLElement {
  const panel = modal.open({
    ...options,
    appearance: 'editor',
    overlayScrollbar: options.overlayScrollbar ?? editorLayout.state.neo,
    panelClass: ['story-editor-dialog', editorLayout.state.neo?'neo-controls':'', options.panelClass].filter(Boolean).join(' '),
    dismissable: false,
    returnFocus: options.returnFocus ?? (() => trigger),
  });
  panel.focus({ preventScroll: true });
  return panel;
}
