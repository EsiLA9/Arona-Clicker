import type { PackWorkingCopies } from '../../data-services/datapack/working-copy';

export const authorConflictControls = '<div data-author-conflict-results></div>'
  + '<button type="button" class="mini-action" data-author-reload>重新读取并核对</button>'
  + '<button type="button" class="mini-action" data-author-conflict-choice="saved" hidden>采用已保存版本</button>'
  + '<button type="button" class="mini-action" data-author-conflict-choice="local" hidden>保留我的输入</button>';

export function bindAuthorConflictControls(root: HTMLElement, copies: Pick<PackWorkingCopies, 'reconcileAuthorView'>, recordId: string, signal?: AbortSignal,
  canEdit: () => boolean = () => true): void {
  const results = root.querySelector<HTMLElement>('[data-author-conflict-results]');
  if (!results) return;
  let compared: Awaited<ReturnType<PackWorkingCopies['reconcileAuthorView']>> | undefined;
  let busy = false;
  const isCurrent = () => root.isConnected && !signal?.aborted && canEdit();
  root.addEventListener('click', event => {
    if (!(event.target instanceof Element) || busy || !isCurrent()) return;
    const button = event.target.closest<HTMLButtonElement>('[data-author-reload], [data-author-conflict-choice]');
    if (!button) return;
    const choice = button.dataset.authorConflictChoice;
    if (choice && !compared?.conflicts.length) return;
    busy = true;
    button.disabled = true;
    const options = choice && compared ? { ...compared, keepLocal: choice === 'local' } : undefined;
    void copies.reconcileAuthorView(recordId, options, isCurrent).then(result => {
      if (!isCurrent()) return;
      compared = result;
      results.replaceChildren();
      for (const conflict of result.conflicts) {
        const group = document.createElement('details');
        const heading = document.createElement('summary');
        heading.textContent = conflict.path;
        group.append(heading);
        for (const [label, value] of [['已保存值', conflict.saved], ['我的输入', conflict.local]] as const) {
          const title = document.createElement('p');
          title.textContent = label;
          const body = document.createElement('pre');
          body.textContent = value ?? '文件或输入已删除';
          group.append(title, body);
        }
        results.append(group);
      }
      if (!result.conflicts.length) results.textContent = '已读取最新版本并保存可合并的修改。';
    }, error => {
      compared = undefined;
      if (isCurrent()) results.textContent = error instanceof Error ? error.message : String(error);
    }).finally(() => {
      busy = false;
      button.disabled = false;
      for (const option of root.querySelectorAll<HTMLButtonElement>('[data-author-conflict-choice]')) {
        option.hidden = !compared?.conflicts.length;
      }
    });
  }, { signal });
}
