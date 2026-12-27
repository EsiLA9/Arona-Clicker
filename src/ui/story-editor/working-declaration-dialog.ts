import type { StoryDocumentSession } from './document-session';

import { openStoryEditorDialog } from './editor-dialog';

import type { StoryEditorHost } from './host';

export type WorkingDeclarationReview=(trigger:HTMLElement,title:string,body:string,opened:NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>,commit:(panel:HTMLElement,current:NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>,canWrite:()=>boolean)=>Promise<void>,actionName?:string,onClosed?:()=>void,panelClass?:string)=>void;
interface WorkingDeclarationDialogPort{documents:StoryDocumentSession;modal:StoryEditorHost['modal'];dialog:HTMLElement|undefined;}
export function reviewWorkingDeclarationChange(port:WorkingDeclarationDialogPort,trigger: HTMLElement, title: string, body: string,
    opened: NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>,
    commit: (panel: HTMLElement, current: typeof opened, canWrite: () => boolean) => Promise<void>, actionName = 'confirm-working-entry-identity',
    onClosed?: () => void, panelClass?: string): void {
    const canWrite = port.documents.authorViewGuard();
    let busy = false;
    port.dialog = openStoryEditorDialog(port.modal, {
      title, panelClass, overlayScrollbar: !!panelClass, body: body + '<p class="editor-author-error" data-working-entry-error role="alert" hidden></p>',
      footer: `<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="${actionName}">${panelClass ? '确认更改' : '确认'}</button>`,
      onClose: () => { port.dialog = undefined; onClosed?.(); },
      onAction: action => {
        const panel = port.dialog;
        if (action !== actionName || !panel || busy || !canWrite()) return;
        busy = true;
        void (async () => {
          try {
            const current = port.documents.readWorkingTarget();
            if (!current || current.copy !== opened.copy || current.kind !== opened.kind || current.row.id !== opened.row.id
              || !trigger.isConnected || port.documents.state.storageBlocked) throw new Error('声明来源已变化，请重新打开。');
            await commit(panel, current, canWrite);
          } catch (error) {
            const message = panel.querySelector<HTMLElement>('[data-working-entry-error]')!;
            message.textContent = error instanceof Error ? error.message : String(error);
            message.hidden = false;
          } finally { busy = false; }
        })();
      },
    }, trigger);
  }