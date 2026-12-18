import { describe, expect, it, vi } from 'vitest';
import { AuthorFileVersionSelection, authorVersionRow, type AuthorFileVersionTarget } from '../../../src/ui/workspace/author-file-versions';
import type { PackWorkingCopy } from '../../../src/data-services/datapack/working-copy';

const path = 'items/multiple.json';
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function fixture() {
  const before: PackWorkingCopy = { recordId: 'pack', originalId: 'pack', source: 'zip', revision: 8,
    baseline: [{ path, content: '{"items":[{"id":"item:a","name":"尚在工作稿"},{"id":"item:sibling","name":"同文件受影响"}]}' }], changes: {} };
  let copy = before;
  let live = true;
  let blocked: string | undefined;
  const read = vi.fn();
  const replace = vi.fn(async (_version: unknown, _copy: PackWorkingCopy, current: () => boolean) => {
    if (!current()) throw new Error('stale');
    return { ...copy, revision: copy.revision + 1 };
  });
  const onChanged = vi.fn();
  const target: AuthorFileVersionTarget = { path, copy: before, isCurrent: () => live,
    replacementBlocked: () => blocked, onChanged, runtime: { workingCopies: { get: () => copy,
      isAuthorView: () => true, authorSaveState: () => 'saved' },
    readAuthorEditorFileVersion: read, makeAuthorEditorFileVersionCurrent: replace } as unknown as AuthorFileVersionTarget['runtime'] };
  const historic = (source: 'baseline' | 'applied', name: string) => ({
    version: { source, recordId: 'pack', path, recordEpoch: 'epoch', revision: source === 'baseline' ? 0 : 4 },
    file: { path, kind: 'json', bytes: new Blob([JSON.stringify({items:[{id:'item:a',name}]})]) },
  });
  return { before, target, read, replace, onChanged, historic, leave: () => { live = false; },
    bump: () => { copy = { ...before, revision: before.revision + 1 }; },
    pending: () => { blocked = '还有未提交的文本'; } };
}

const ctx = { escapeHtml: (value: unknown) => String(value) };
describe('author file versions shown inline', () => {
  it('drops late reads when the user picks another version or leaves the author view', async () => {
    const { target, read, replace, historic, leave } = fixture();
    let resolveOld!: (value: unknown) => void;
    read.mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve; }))
      .mockResolvedValueOnce(historic('applied', '上次运行'));
    const state = new AuthorFileVersionSelection();
    state.choose('baseline', target, () => {});
    state.choose('applied', target, () => {});
    await tick();
    expect(state.current()?.source).toBe('applied');
    resolveOld(historic('baseline', '作者原版'));
    await tick();
    expect(authorVersionRow(state.current()!.document!, 'items', 'item:a').name).toBe('上次运行');
    leave();
    expect(state.current()).toBeUndefined();
    expect(replace).not.toHaveBeenCalled();
  });

  it('reviews the whole-file impact without writing and refuses a newer work draft', async () => {
    const { target, read, replace, historic, bump } = fixture();
    read.mockResolvedValue(historic('baseline', '作者原版'));
    const state = new AuthorFileVersionSelection();
    state.choose('baseline', target, () => {});
    await tick();
    await state.use(() => {});
    expect(state.notice(ctx)).toContain('整份文件');
    expect(state.notice(ctx)).toContain('item:sibling');
    expect(replace).not.toHaveBeenCalled();
    bump();
    await state.use(() => {});
    expect(state.notice(ctx)).toContain('当前文件已变化');
    expect(replace).not.toHaveBeenCalled();
  });

  it('uses only the confirmed exact historical receipt and returns to current after acceptance', async () => {
    const { before, target, read, replace, historic, onChanged } = fixture();
    const expected = historic('applied', '上次运行');
    read.mockResolvedValue(expected);
    const state = new AuthorFileVersionSelection();
    state.choose('applied', target, () => {});
    await tick();
    await state.use(() => {});
    state.cancel(() => {});
    expect(state.current()?.source).toBe('applied');
    expect(state.notice(ctx)).not.toContain('data-author-version-warning');
    await state.use(() => {});
    expect(replace).not.toHaveBeenCalled();
    await state.use(() => {});
    expect(replace).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledWith(expected.version, before, expect.any(Function));
    expect(onChanged).toHaveBeenCalledOnce();
    expect(state.current()).toBeUndefined();
  });

  it('reports missing historical data and blocks unclear local form input', async () => {
    const { target, read, replace, historic, pending } = fixture();
    const state = new AuthorFileVersionSelection();
    read.mockRejectedValueOnce(new Error('missing'));
    state.choose('baseline', target, () => {});
    await tick();
    expect(state.notice(ctx)).toContain('没有可读取的同路径原版');
    await state.use(() => {});
    read.mockResolvedValueOnce(historic('applied', '上次运行'));
    state.choose('applied', target, () => {});
    await tick();
    pending();
    await state.use(() => {});
    expect(state.notice(ctx)).toContain('还有未提交的文本');
    expect(replace).not.toHaveBeenCalled();
  });
});
