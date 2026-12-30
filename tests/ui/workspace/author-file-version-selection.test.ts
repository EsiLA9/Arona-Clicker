import { describe, expect, it, vi } from 'vitest';
import { resolveAuthorSemanticReference, renderAuthorSemanticReference, resolveSemanticReferenceOpen } from '../../../src/ui/workspace/author-semantic-reference';
import type { AuthoringProjectIndex } from '../../../src/data-services/authoring/authoring-project-index';

it('resolves current exact author navigation and fences historical references even if a current resolver is supplied', () => {
  const id = 'mod:entry:meeting';
  const rows = [{ recordId: 'other-project', table: 'areas', key: id, path: 'other.json' },
    { recordId: 'current-project', table: 'areas', key: id, path: 'moved.json' }];
  const index = { resolveReference: (recordId: string, tables: readonly string[], key: string) => {
    const matches = rows.filter(row => row.recordId === recordId && tables.includes(row.table) && row.key === key)
      .map(row => ({ recordId: row.recordId, revision:1, declaration:{name:'',record:{source:{path:row.path},occurrenceId:'entity'}} ,contentId:{ mod:'mod', type:row.table, id:row.key } }));
    return matches.length === 1 ? { kind:'unique', row:matches[0] }
      : matches.length > 1 ? { kind:'ambiguous', rows:matches } : { kind:'missing' };
  } } as Pick<AuthoringProjectIndex, 'resolveReference'>;
  const resolve = (tables: readonly string[], key: string) => resolveAuthorSemanticReference(index, 'current-project', tables, key);
  const view = { generation:6, canWrite:() => true, semanticReference:{resolve:vi.fn(resolve)} };
  const ctx = { escapeHtml:(raw:string) => raw.replace(/"/g, '&quot;') };
  expect(resolve(['areas','areas'], id)).toEqual({ kind:'one', owner:'current-project', revision:1,path:'moved.json',occurrence:'entity',content:{mod:'mod',type:'areas',id} });
  expect(resolve(['inits'], id)).toEqual({ kind:'missing' });
  const link = renderAuthorSemanticReference(ctx, view, ['areas'], id);
  expect(link).toContain('[6,[&quot;areas&quot;],&quot;mod:entry:meeting&quot;,');
  expect(link).toContain('<code>' + id + '</code>');
  expect(link).not.toContain('打开当前编辑');
  const target=JSON.parse(link.match(/data-author-semantic-reference="([^"]+)"/)![1].replace(/&quot;/g,'"'));
  expect(resolveSemanticReferenceOpen(view,target)?.owner).toBe('current-project');
  const historical={...view,historical:{source:'baseline' as const,path:'old.json',recordId:'current-project'},canWrite:()=>false};
  const historicalDeclaration={...view,declaration:{mode:'baseline' as const,key:{mod:'mod',type:'areas' as const,id}}};
  view.semanticReference.resolve.mockClear();
  for(const history of [historical,historicalDeclaration]){
    expect(renderAuthorSemanticReference(ctx,history,['areas'],id)).not.toContain('<button');
    expect(resolveSemanticReferenceOpen(history,target)).toBeUndefined();
  }
  expect(view.semanticReference.resolve).not.toHaveBeenCalled();
  const missing = renderAuthorSemanticReference(ctx, view, ['inits'], id);
  expect(missing).toContain('<code>' + id + '</code>');
  expect(missing).not.toContain('<button');
  rows.push({ recordId:'current-project', table:'spots', key:id, path:'other-folder.json' });
  expect(resolve(['areas','spots'], id)).toEqual({ kind:'ambiguous' });
  expect(renderAuthorSemanticReference(ctx, view, ['areas','spots'], id)).not.toContain('<button');
  rows.push({ recordId:'current-project', table:'areas', key:id, path:'duplicate.json' });
  expect(resolve(['areas'], id)).toEqual({ kind:'ambiguous' });
});

import { AuthorFileVersionSelection, authorRawFileVersionAction, authorVersionAction, authorVersionButtons, authorVersionCommands, type AuthorFileVersionTarget } from '../../../src/ui/workspace/author-file-versions';
import type { PackWorkingCopy } from '../../../src/data-services/datapack/working-copy';

const path = 'items/multiple.json';
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function fixture() {
  const before: PackWorkingCopy = { recordId: 'pack', originalId: 'pack', source: 'zip', revision: 8,
    baseline: [{ path, content: '{"items":[{"id":"item:a","name":"尚在工作稿"},{"id":"item:sibling","name":"同文件受影响"}]}' },
      { path:'another.json', content:'{}' }], changes: {} };
  let copy = before;
  let live = true;
  let blocked: string | undefined;
  const read = vi.fn();
  const replace = vi.fn(async (_version: unknown, _copy: PackWorkingCopy, current: () => boolean) => {
    if (!current()) throw new Error('stale');
    return { ...copy, revision: copy.revision + 1, changes: { ...copy.changes, [path]: '{}' } };
  });
  const onChanged = vi.fn();
  const target: AuthorFileVersionTarget = { path, copy: before, isCurrent: () => live,
    replacementBlocked: () => blocked, onChanged, runtime: { workingCopies: { get: () => copy,
      isAuthorView: () => true, authorSaveState: () => 'saved' },
    readAuthorEditorFileVersion: read, makeAuthorEditorFileVersionCurrent: replace } as unknown as AuthorFileVersionTarget['runtime'] };
  const historic = (name: string) => ({
    version: { source: 'baseline' as const, recordId: 'pack', path, recordEpoch: 'epoch', revision: 0 },
    file: { path, kind: 'json', bytes: new Blob([JSON.stringify({items:[{id:'item:a',name}]})]) },
  });
  return { before, target, read, replace, onChanged, historic, leave: () => { live = false; },
    bump: () => { copy = { ...before, revision: before.revision + 1, changes:{[path]:'{"changed":true}'} }; },
    unrelated: () => { copy = { ...before, revision: before.revision + 1, changes:{'another.json':'{"keep":true}'} }; },
    pending: () => { blocked = '还有未提交的文本'; } };
}

const ctx = { escapeHtml: (value: unknown) => String(value) };
describe('author file versions shown inline', () => {
  it('drops the first baseline read after returning to current and requesting the baseline again', async () => {
    const { target, read, replace, historic, leave } = fixture();
    let resolveOld!: (value: unknown) => void;
    read.mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve; }))
      .mockResolvedValueOnce(historic('重开的原版'));
    const state = new AuthorFileVersionSelection();
    state.choose('baseline', target, () => {});
    state.choose('current', target, () => {});
    expect(state.current()).toBeUndefined();
    state.choose('baseline', target, () => {});
    await tick();
    expect(state.current()?.source).toBe('baseline');
    resolveOld(historic('较早原版'));
    await tick();
    expect(state.current()?.document?.text).toBe(JSON.stringify({ items: [{ id: 'item:a', name: '重开的原版' }] }));
    leave();
    expect(state.current()).toBeUndefined();
    expect(replace).not.toHaveBeenCalled();
  });

  it('reviews the whole-file impact without writing and refuses a newer work draft', async () => {
    const { target, read, replace, historic, bump } = fixture();
    read.mockResolvedValue(historic('较早原版'));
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

  it('keeps the exact file review valid after an unrelated file was accepted', async () => {
    const { target, read, replace, historic, unrelated } = fixture();
    read.mockResolvedValue(historic('原版'));
    const state = new AuthorFileVersionSelection();
    state.choose('baseline', target, () => {});
    await tick();
    await state.use(() => {});
    expect(state.notice(ctx)).toContain('整份文件');
    unrelated();
    await state.use(() => {});
    expect(replace).toHaveBeenCalledOnce();
  });

  it('uses only the confirmed exact historical receipt and returns to current after acceptance', async () => {
    const { before, target, read, replace, historic, onChanged } = fixture();
    const expected = historic('重开的原版');
    read.mockResolvedValue(expected);
    const state = new AuthorFileVersionSelection();
    state.choose('baseline', target, () => {});
    await tick();
    await state.use(() => {});
    state.cancel(() => {});
    expect(state.current()?.source).toBe('baseline');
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
    read.mockResolvedValueOnce(historic('重开的原版'));
    state.choose('baseline', target, () => {});
    await tick();
    pending();
    await state.use(() => {});
    expect(state.notice(ctx)).toContain('还有未提交的文本');
    expect(replace).not.toHaveBeenCalled();
  });
});


it('retains the real declaration trial switch and never exposes or executes it in a raw file tool', () => {
  const control = { dataset: { authorVersion: 'trial' } };
  expect(authorVersionAction(control)).toBe('trial');
  expect(authorRawFileVersionAction(control)).toBeUndefined();
  expect(authorVersionCommands().some(item => item.action === 'trial')).toBe(true);
  expect(authorVersionButtons()).not.toContain('data-author-version="trial"');
  const { target, read, replace } = fixture();
  const versions = new AuthorFileVersionSelection();
  versions.choose('trial' as never, target, () => {});
  expect(versions.current()).toBeUndefined();
  expect(read).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});
