import type { ModalManager } from '../interaction/modal';
import { authorViewSaveLabel, type AuthorViewSaveObserver, type AuthorViewSaveResult } from './author-view-save';

export interface AuthorWorkbenchClosePlan {
  readonly localInput: boolean;
  save(observer: AuthorViewSaveObserver): Promise<AuthorViewSaveResult>;
  cancelWait?(): void;
}

/** Single-view close is not workspace adoption. Discard removes only this view's unaccepted input. */
export function confirmAuthorWorkbenchClose(modal: ModalManager, plan: AuthorWorkbenchClosePlan,
  current: () => boolean, close: () => boolean): void {
  let pending = false;
  let dialog: HTMLElement;
  const live = () => dialog.isConnected && current();
  const status = (message: string) => {
    const node = dialog.querySelector<HTMLElement>('[data-author-close-status]');
    if (node && live()) node.textContent = message;
  };
  const finish = () => {
    if (!live()) return false;
    if (close()) {
      if (dialog.isConnected) modal.close();
      return true;
    }
    status('无法关闭，原视图仍保留。');
    return false;
  };
  dialog = modal.open({
    title: '关闭编辑标签',
    appearance: 'editor',
    body: '<p>' + (plan.localInput
      ? '此标签有未提交输入。保存后才关闭；放弃只丢弃这个标签的未提交输入。'
      : '此标签提交的工作稿还没有确认保存。仅关闭会保留已提交到工作副本的内容。')
      + '</p><p>不会丢弃同包其他标签的内容，也不会应用到游戏。</p><p role="status" data-author-close-status></p>',
    footer: '<button type="button" class="mini-action" data-modal-action="save-view">保存并关闭</button>'
      + '<button type="button" class="mini-action" data-modal-action="discard-view">'
      + (plan.localInput ? '放弃这页输入并关闭' : '保留工作稿并关闭') + '</button>'
      + '<button type="button" class="mini-action" data-modal-action="cancel-close">取消</button>',
    onClose: () => plan.cancelWait?.(),
    onAction: action => {
      if (!live()) return;
      if (action === 'cancel-close') { modal.close(); return; }
      if (action === 'discard-view') { finish(); return; }
      if (action !== 'save-view') return;
      const observer: AuthorViewSaveObserver = { current: live, publish: state => status(authorViewSaveLabel(state)) };
      // Providers may reject a locally invalid change before starting any write.
      // Keep that rejection inside the dialog just like a durable failure.
      const invoke = async () => plan.save(observer);
      if (pending) {
        // An additional press may check the original unknown receipt; it never creates a new business write.
        void invoke().catch(() => {});
        return;
      }
      pending = true;
      status('正在保存；可取消等待，工作稿会保留。');
      void invoke().then(outcome => {
        if (!live()) return;
        if (outcome.kind === 'saved' && finish()) return;
        if (outcome.kind !== 'saved') status(authorViewSaveLabel(outcome));
      }, error => status(error instanceof Error ? error.message : String(error))).finally(() => { pending = false; });
    },
  });
}
