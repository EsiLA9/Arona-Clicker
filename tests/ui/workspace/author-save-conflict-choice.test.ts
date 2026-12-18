// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { authorConflictControls, bindAuthorConflictControls } from '../../../src/ui/workspace/author-save-conflicts';
import type { PackWorkingCopies } from '../../../src/data-services/datapack/working-copy';

afterEach(() => { document.body.replaceChildren(); });

it('keeps cancel a view-only operation and requires another choice after the reviewed versions change', async () => {
  type Review = Awaited<ReturnType<PackWorkingCopies['reconcileAuthorView']>>;
  const review: Review = { head: 2, auxiliaryVersion: 0, localRevision: 3, outcome: 'review', conflicts: [
    { path: 'docs/items.json', fileChange: 'replace', local: 'My file', saved: 'Saved file',
      unfinished: [{ id: 'demo:item:a', field: 'price', raw: '-', saved: undefined }] },
    { path: 'datapack.json', fileChange: 'replace', unfinished: [], local: '{}', saved: '{}' },
  ] };
  const newer: Review = { ...review, head: 3, outcome: 'review-updated' };
  const reconcile = vi.fn<PackWorkingCopies['reconcileAuthorView']>()
    .mockResolvedValueOnce(review).mockResolvedValueOnce(review).mockResolvedValueOnce(newer)
    .mockResolvedValueOnce({ head: 3, auxiliaryVersion: 0, localRevision: 4, outcome: 'loaded', conflicts: [] });
  const root = document.body.appendChild(document.createElement('section'));
  root.innerHTML = authorConflictControls;
  bindAuthorConflictControls(root, { reconcileAuthorView: reconcile }, 'pack');
  const results = root.querySelector('[data-author-conflict-results]')!;
  const button = (selector: string) => root.querySelector<HTMLButtonElement>(selector)!;
  const click = async (selector: string) => {
    button(selector).click();
    await new Promise<void>(resolve => setImmediate(resolve));
  };
  const reviewButton = '[data-author-reload]';
  const cancel = '[data-author-conflict-cancel]';
  const useLocal = '[data-author-conflict-choice="local"]';
  const useSaved = '[data-author-conflict-choice="saved"]';
  expect(button(useLocal).hidden).toBe(true);
  await click(reviewButton);
  expect(button(useLocal).hidden).toBe(false);
  expect(results.textContent).toContain('整份替换');
  expect(results.textContent).toContain('待修正输入');
  expect(results.textContent).toContain('其他窗口新增的文件可能不再列入游戏内容');
  await click(cancel);
  expect(reconcile).toHaveBeenCalledTimes(1);
  expect(button(useLocal).hidden).toBe(true);
  expect(results.textContent).toContain('你的输入仍保留');
  await click(reviewButton);
  await click(useLocal);
  expect(reconcile.mock.calls[2][1]).toMatchObject({ head: 2, localRevision: 3, keepLocal: true });
  expect(results.textContent).toContain('请重新选择');
  await click(useSaved);
  expect(reconcile.mock.calls[3][1]).toMatchObject({ head: 3, localRevision: 3, keepLocal: false });
  expect(button(useLocal).hidden).toBe(true);
  expect(results.textContent).toContain('未写入文件');
});
