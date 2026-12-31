import type { StoryDocumentSession } from './document-session';

import { openEditorDialog } from '../components/shared/editor-dialog';

import type { StoryEditorHost } from './host';

type StoryWorkingTarget=NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>;
export type WorkingDeclarationReview<T=StoryWorkingTarget>=(trigger:HTMLElement,title:string,body:string,opened:T,commit:(panel:HTMLElement,current:T,canWrite:()=>boolean)=>Promise<void>,actionName?:string,onClosed?:()=>void,panelClass?:string)=>void;
interface WorkingDeclarationDialogPort{documents:StoryDocumentSession;modal:StoryEditorHost['modal'];dialog:HTMLElement|undefined;}
export function reviewWorkingDeclarationChange(port:WorkingDeclarationDialogPort,...args:Parameters<WorkingDeclarationReview>):void{
  reviewAuthorDeclarationChange({
    modal:port.modal, get dialog(){return port.dialog;},set dialog(value){port.dialog=value;},
    canWrite:port.documents.authorViewGuard(), current:opened=>{
      const current=port.documents.readWorkingTarget();
      return current&&current.copy===opened.copy&&current.kind===opened.kind&&current.row.id===opened.row.id&&!port.documents.state.storageBlocked?current:undefined;
    },
  },...args);
}
interface AuthorDeclarationDialogPort<T>{modal:Pick<StoryEditorHost['modal'],'open'>;dialog:HTMLElement|undefined;canWrite:()=>boolean;current(opened:T):T|undefined;}
export function reviewAuthorDeclarationChange<T>(port:AuthorDeclarationDialogPort<T>,trigger: HTMLElement, title: string, body: string,
    opened:T,commit:(panel:HTMLElement,current:T,canWrite:()=>boolean)=>Promise<void>,actionName='confirm-working-entry-identity',
    onClosed?:()=>void,panelClass?:string):void{
    const canWrite=port.canWrite;
    let busy = false;
    port.dialog = openEditorDialog(port.modal, {
      title, panelClass, overlayScrollbar: !!panelClass, body: body + '<p class="editor-author-error" data-working-entry-error role="alert" hidden></p>',
      footer: `<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="${actionName}">${panelClass ? '确认更改' : '确认'}</button>`,
      onClose: () => { port.dialog = undefined; onClosed?.(); },
      onAction: action => {
        const panel = port.dialog;
        if (action !== actionName || !panel || busy || !canWrite()) return;
        busy = true;
        void (async () => {
          try {
            const current=port.current(opened);
            if (!current || !trigger.isConnected) throw new Error('声明来源已变化，请重新打开。');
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