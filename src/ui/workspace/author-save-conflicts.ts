import type { PackWorkingCopies } from '../../data-services/datapack/working-copy';

export const authorConflictControls = '<div data-author-conflict-results role="status"></div>'
  + '<button type="button" class="mini-action" data-author-reload>重新读取并核对</button>'
  + '<button type="button" class="mini-action" data-author-conflict-choice="saved" hidden>采用已保存版本</button>'
  + '<button type="button" class="mini-action" data-author-conflict-choice="local" hidden>保留我的输入</button>'
  + '<button type="button" class="mini-action" data-author-conflict-cancel hidden>稍后处理</button>';

export function bindAuthorConflictControls(root: HTMLElement, copies: Pick<PackWorkingCopies, 'reconcileAuthorView'>, recordId: string, signal?: AbortSignal,
  canEdit: () => boolean = () => true): void {
  const results = root.querySelector<HTMLElement>('[data-author-conflict-results]');
  if (!results) return;
  let compared: Awaited<ReturnType<PackWorkingCopies['reconcileAuthorView']>> | undefined;
  let busy = false;
  const isCurrent = () => root.isConnected && !signal?.aborted && canEdit();
  const buttons = () => {
    for (const option of root.querySelectorAll<HTMLButtonElement>('[data-author-conflict-choice], [data-author-conflict-cancel]')) {
      option.hidden = !compared?.conflicts.length;
    }
  };
  const showReview = (result: NonNullable<typeof compared>) => {
    const note = document.createElement('p');
    const before = result.outcome === 'review-updated' ? '核对后又有变化，请重新选择。' : '';
    note.textContent = before + '采用已保存版本会丢弃下列本地改动。保留我的输入会提交列明的改动，其中列出的文件会整份替换，同文件里其他窗口的改动会丢失。';
    if (result.conflicts.some(row => row.path === 'datapack.json' && row.fileChange)) {
      note.textContent += '文件清单也在列表里；替换清单后，其他窗口新增的文件可能不再列入游戏内容。';
    }
    results.append(note);
    const value = (group: HTMLElement, label: string, text: string | undefined) => {
      const title = document.createElement('p');
      title.textContent = label;
      const body = document.createElement('pre');
      body.textContent = text ?? '没有内容';
      group.append(title, body);
    };
    for (const row of result.conflicts) {
      const group = document.createElement('details');
      const heading = document.createElement('summary');
      const change = row.fileChange === 'add' ? '新增文件' : row.fileChange === 'delete' ? '删除文件'
        : row.fileChange === 'replace' ? '替换文件' : undefined;
      heading.textContent = row.path + ' · ' + [change, row.unfinished.length ? '待修正输入' : undefined].filter(Boolean).join('、');
      group.append(heading);
      if (change) {
        value(group, '已保存文件', row.saved);
        value(group, '我的文件', row.local);
      }
      for (const input of row.unfinished) {
        const field = input.id + ' 的 ' + input.field;
        value(group, field + ' · 已保存输入', input.saved);
        value(group, field + ' · 我的输入', input.raw);
      }
      results.append(group);
    }
  };
  root.addEventListener('click', event => {
    if (!(event.target instanceof Element) || busy || !isCurrent()) return;
    const button = event.target.closest<HTMLButtonElement>('[data-author-reload], [data-author-conflict-choice], [data-author-conflict-cancel]');
    if (!button) return;
    if (button.hasAttribute('data-author-conflict-cancel')) {
      compared = undefined;
      results.textContent = '尚未处理。你的输入仍保留，可以继续浏览或复制，稍后再核对。';
      buttons();
      return;
    }
    const choice = button.dataset.authorConflictChoice;
    if (choice && !compared?.conflicts.length) return;
    busy = true;
    button.disabled = true;
    const options = choice && compared ? { ...compared, keepLocal: choice === 'local' } : undefined;
    void copies.reconcileAuthorView(recordId, options, isCurrent).then(result => {
      if (!isCurrent()) return;
      compared = result;
      results.replaceChildren();
      if (result.conflicts.length) showReview(result);
      else results.textContent = result.outcome === 'kept' ? '已读取最新版本，并提交列明的本地改动。'
        : result.outcome === 'review-updated' ? '核对后又有变化，请重新读取并核对。' : '已读取最新版本，未写入文件。';
    }, error => {
      compared = undefined;
      if (isCurrent()) results.textContent = error instanceof Error ? error.message : String(error);
    }).finally(() => {
      busy = false;
      button.disabled = false;
      buttons();
    });
  }, { signal });
}
