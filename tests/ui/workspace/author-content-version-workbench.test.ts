// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EditorWorkbench, type EditorWorkbenchExternalSession } from '../../../src/ui/workspace/editor-workbench';
import type { AuthorFileVersionTarget } from '../../../src/ui/workspace/author-file-versions';
import { editorLayout } from '../../../src/ui/workspace/editor-workspace';
import { renderEditorRibbonGroups } from '../../../src/ui/workspace/editor-ribbon';
import { AuthorContentSession } from '../../../src/data-services/authoring/author-content-session';
import type { AuthorContentMode, AuthorContentRead } from '../../../src/data-services/authoring/author-content-sources';
import type { ContentId } from '../../../src/data-services/authoring/content-id';
import type { AuthoringProjectIndex } from '../../../src/data-services/authoring/authoring-project-index';
import { prepareAuthorDeclarationRestore } from '../../../src/data-services/authoring/author-declaration-restore';
import type { UIContext } from '../../../src/ui/runtime/context';
import type { WorkspaceColumnSpec } from '../../../src/ui/workspace/workspace-frame-contracts';

vi.mock('../../../src/data-services/authoring/author-declaration-restore', () => ({
  prepareAuthorDeclarationRestore: vi.fn(),
}));

const A: ContentId = { mod:'m', type:'activeStories', id:'m:entry:A' };
const B: ContentId = { mod:'m', type:'stories', id:'m:story:B' };
const owner = { recordId:'m:pack', recordEpoch:'origin' };
const copy = {
  recordId: owner.recordId, originalId:owner.recordId, source:'zip', revision:3,
  baseline:[{ path:'current.json', content:'{}' }], changes:{},
} as import('../../../src/data-services/datapack/working-copy').PackWorkingCopy;
const ctx = { escapeHtml: (v: unknown) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') } as UIContext;
const viewSession: EditorWorkbenchExternalSession = {
  theme: {} as EditorWorkbenchExternalSession['theme'],
  returnTo: { location: { route:'game', leftTab:'', centerTab:'', rightTab:'', selectedVariantId:null, conversationVariantId:null },
    workspace:undefined, mapEntrySource:undefined, init:null, owner:'fixture' },
};
const tick = async () => new Promise(resolve => setTimeout(resolve, 0));
let mode: typeof editorLayout.state.mode;
beforeEach(() => { mode = editorLayout.state.mode; editorLayout.setMode('advanced'); });
afterEach(() => { document.body.replaceChildren(); editorLayout.setMode(mode); vi.resetAllMocks(); });

function result(key: ContentId, mode: AuthorContentMode): AuthorContentRead {
  return { kind:'ready', key, mode, value:{ id:key.id, name:mode },
    source:{ ...owner, label: 'Selected authored source', path:'elsewhere/old.json', documentPointer:'/old/8' } };
}
function fixture(withProjectedValue = true,currentAuthorIndex?:()=>AuthoringProjectIndex|undefined) {
  const writes = vi.fn();
  const updateAfterRestore = vi.fn();
  let trialReady = false;
  const read = vi.fn(async (key: ContentId, mode: AuthorContentMode): Promise<AuthorContentRead> =>
    mode === 'lastRunnable' && !trialReady ? { kind:'unavailable', reason:'missing', message:'还没有成功组织' } : result(key, mode));
  const listSources = vi.fn<AuthorContentSession['listSources']>(async () => []);
  const session = new AuthorContentSession({ sources:{ read, listSources }, owner:() => owner });
  let composing = false;
  const workbench = new EditorWorkbench([], [], currentAuthorIndex, () => { refresh(); }, () => session);
  const shell = document.body.appendChild(document.createElement('main'));
  shell.innerHTML = '<div class="editor-workspace__ribbon"></div>';
  const left: WorkspaceColumnSpec = { key:'left', slot:'left', role:'directory', hostId:'left', content:'<button id="tree">Left tree</button>' };
  const center = { key:'center', slot:'center' as const, hostId:'body', header:'Entry ID', width:'10rem' };
  workbench.registerDocument({
    id:'test',
    fileVersions: (_ctx, instance) => {
      const key = (instance.state as { tool:ContentId }).tool;
      return { contentId:key, contentValue:withProjectedValue ? { id:key.id,name:'Editable draft' } : undefined, copy, path:'current.json',
        isCurrent:() => true, historyBlocked:() => composing ? '请完成输入' : undefined, onChanged:updateAfterRestore,
        runtime:{ workingCopies:{ authorSnapshot:() => ({root:{recordEpoch:owner.recordEpoch}}), writeFrom:writes } },
        // Other explicit file-only runtime methods aren't part of a declaration action.
      } as unknown as AuthorFileVersionTarget;
    },
    project: (_ctx, _instance, _slots, view) => ({
      canDuplicate:true, ribbon:[{ id:'play', label:'试播', items:[{ kind:'authoring', id:'play', action:'preview', icon:'play', label:'保留试播' }] }], status:'正常业务状态',
      columns:[{ ...center, content:'<textarea id="same">' + (view?.declaration?.value as {name:string} | undefined)?.name + '</textarea>' }],
    }),
  });
  workbench.enter(viewSession);
  function refresh() {
    const input = workbench.projectActive(ctx);
    const rendered = workbench.project(ctx, input, undefined, { explorerColumn:left });
    shell.querySelector('.editor-workspace__ribbon')!.innerHTML = renderEditorRibbonGroups(ctx, rendered.chrome.ribbon) + (rendered.chrome.ribbonNotice ?? '');
    workbench.reflectFileVersionView(shell);
    return rendered;
  }
  function open(key: ContentId) {
    const outcome = workbench.browseInstances.createPrepared(() => ({ ok:true, value:{
      kind:'document', providerKey:'test', state:{tool:key}, presentation:{title:key.id},
      target:{view:'record',kind:key.type,id:key.id},
    } }));
    if (!outcome.ok) throw new Error(outcome.message);
    workbench.browseInstances.activate(outcome.value.id);
    refresh();
    return outcome.value.id;
  }
  function press(selector: string): string | undefined {
    const trigger = shell.querySelector<HTMLButtonElement>(selector);
    if (!trigger) throw new Error('Missing control: ' + selector);
    expect(workbench.guardRibbonCommand(trigger), 'same gate used in Controller capture phase').toBe(true);
    return workbench.changeActiveFileVersion(ctx, trigger, () => !!workbench.browseInstances.activeId, refresh);
  }

  return { session, workbench, shell, center, left, refresh, open, press, read, writes, organizeTrial: () => { trialReady = true; }, updateAfterRestore,
    compose: (value: boolean) => { composing = value; } };
}

describe('editor workbench declaration versions', () => {
  it('reuses a relation projection only within the same author index and rechecks navigation independently',()=>{
    const firstResolve=vi.fn(()=>({kind:'missing'})),secondResolve=vi.fn(()=>({kind:'missing'}));
    const first={resolve:firstResolve} as unknown as AuthoringProjectIndex;
    const second={resolve:secondResolve} as unknown as AuthoringProjectIndex;
    let index=first;
    const f=fixture(true,()=>index);f.open(A);
    const view=f.workbench.authorFileView();
    const projection=view.relations?.();
    expect(view.relations?.()).toBe(projection);
    expect(firstResolve).toHaveBeenCalledTimes(1);
    index=second;
    expect(view.relations?.()===projection).toBe(false);
    expect(secondResolve).toHaveBeenCalledTimes(1);
    expect(view.relationTarget?.('{}')).toBeUndefined();
    expect(secondResolve).toHaveBeenCalledTimes(2);
  });
  it('keeps provider content and left tree native, protects old write closures, and preserves choice after leaving a tab', async () => {
    const f = fixture();
    const a = f.open(A);
    const working = f.workbench.authorFileView();
    expect(working.declaration).toMatchObject({ key:A, mode:'current', value:{name:'Editable draft'} });
    expect(working.canWrite()).toBe(true);
    await tick();
    expect(f.shell.querySelector<HTMLButtonElement>('[data-author-version=trial]')?.disabled).toBe(true);
    f.press('[data-author-version=baseline]');
    await tick();
    const selected = f.workbench.authorFileView();
    expect(selected.declaration).toMatchObject({ key:A, mode:'baseline', value:{name:'baseline'} });
    expect(selected.historical).toBeUndefined();
    expect(selected.canWrite()).toBe(false);
    expect(working.canWrite()).toBe(false);
    const display = f.refresh();
    expect(display.frame.columns[0]).toBe(f.left);
    expect(display.frame.columns[1]).toMatchObject({ ...f.center, content:'<textarea id="same">baseline</textarea>' });
    expect(f.shell.textContent).toContain('保留试播');
    expect(f.shell.querySelector('[data-author-version-content]')).toBeNull();
    const b = f.open(B);
    expect(f.workbench.authorFileView().declaration?.mode).toBe('current');
    expect(f.workbench.authorFileView().canWrite()).toBe(true);
    const duplicate = f.open(A);
    expect(duplicate).not.toBe(a);
    expect(f.workbench.authorFileView().declaration?.choice).toBe(selected.declaration?.choice);
    f.workbench.browseInstances.activate(b);
    f.refresh();
    expect(f.workbench.authorFileView().declaration?.key).toEqual(B);
    expect(f.writes).not.toHaveBeenCalled();
  });

  it('refreshes availability after the exact declaration prepares without repinning a chosen historical value', async () => {
    const f = fixture();
    f.open(A);
    await f.session.choose(A, 'baseline');
    await tick();
    const pinned = f.session.choice(A);
    f.organizeTrial();
    f.session.sourcesChanged([B]);
    await tick();
    expect(f.shell.querySelector<HTMLButtonElement>('[data-author-version=trial]')?.disabled).toBe(true);
    f.session.sourcesChanged([A]);
    await tick();
    expect(f.shell.querySelector<HTMLButtonElement>('[data-author-version=trial]')?.disabled).toBe(false);
    expect(f.session.choice(A)).toBe(pinned);
  });

  it('allows clearing a retained choice with no active tab and ignores detached controls', async () => {
    const f = fixture();
    f.open(A);
    await f.session.choose(A, 'baseline');
    await tick();
    const previous = f.shell.querySelector<HTMLButtonElement>('[data-author-version-clear]')!;
    f.workbench.browseInstances.clearActivity();
    const snapshot = f.refresh();
    expect(snapshot.chrome.ribbon.map(group => group.id)).toContain('selected-versions');
    expect(f.shell.querySelector<HTMLButtonElement>('[popovertarget]')?.textContent).toBe('已选版本 · 1');
    expect(f.shell.querySelector('[data-author-version-choices]')?.getAttribute('popover')).toBe('auto');
    expect(f.workbench.changeActiveFileVersion(ctx, previous, () => false, f.refresh)).toBeUndefined();
    expect(f.session.choice(A)).toBeDefined();
    f.press('[data-author-version-clear]');
    expect(f.session.choice(A)).toBeUndefined();
    expect(f.shell.querySelector('[data-author-version-choices]')).toBeNull();
    expect(f.writes).not.toHaveBeenCalled();
  });

  it('preserves the mounted choice control when a workspace transition rolls back', async () => {
    const f = fixture();
    f.open(A);
    await f.session.choose(A, 'baseline');
    await tick();
    const old = f.shell.querySelector<HTMLButtonElement>('[data-author-version-clear]')!;
    expect(f.workbench.guardRibbonCommand(old)).toBe(true);
    expect(() => f.workbench.transition(() => {
      f.workbench.leave();
      throw new Error('test rollback');
    }, () => false, () => {}, () => {})).toThrow('test rollback');
    expect(f.workbench.guardRibbonCommand(old)).toBe(true);
    f.press('[data-author-version-clear]');
    expect(f.session.choice(A)).toBeUndefined();
  });

  it('does not make history wait for a provider without a current value, and retains the late value for return', async () => {
    const f = fixture(false);
    let finish!: (result: AuthorContentRead) => void;
    const working = new Promise<AuthorContentRead>(resolve => { finish = resolve; });
    f.read.mockImplementation(async (key, mode) => mode === 'current' ? working : result(key, mode));
    f.open(A);
    await tick();
    f.press('[data-author-version=baseline]');
    await tick();
    expect(f.workbench.authorFileView().declaration?.mode).toBe('baseline');
    expect(f.workbench.authorFileView().canWrite()).toBe(false);
    finish(result(A, 'current'));
    await tick();
    expect(f.workbench.authorFileView().declaration?.value).toMatchObject({ name:'baseline' });
    f.press('[data-author-version=current]');
    await tick();
    expect(f.workbench.authorFileView().declaration?.value).toMatchObject({ name:'current' });
    expect(f.workbench.authorFileView().canWrite()).toBe(true);
    expect(f.read.mock.calls.filter(([, mode]) => mode === 'current')).toHaveLength(1);
  });

  it('checks composition before changing and does not publish a late historical read into a detached tab', async () => {
    const f = fixture();
    f.open(A);
    await tick();
    f.compose(true);
    expect(f.press('[data-author-version=baseline]')).toBe('请完成输入');
    f.compose(false);
    let finish!: (result: AuthorContentRead) => void;
    f.read.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    f.press('[data-author-version=baseline]');
    expect(f.workbench.authorFileView().declaration?.mode).toBe('current');
    f.open(B);
    finish(result(A, 'baseline'));
    await tick();
    expect(f.session.choice(A)).toBeUndefined();
    expect(f.workbench.authorFileView().declaration?.key).toEqual(B);
    expect(f.workbench.authorFileView().canWrite()).toBe(true);
  });

  it('requires a second explicit confirmation and clears only the acted-on choice after success', async () => {
    const f = fixture();
    f.open(A);
    await f.session.choose(A, 'baseline');
    await f.session.choose(B, 'baseline');
    const undoPlan = vi.fn();
    const commitOnce = vi.fn(async () => ({ copy, path:'current.json', changed:true }));
    vi.mocked(prepareAuthorDeclarationRestore).mockImplementation(async (_copies, choice, guard) => ({
      key:choice.key, sourceLabel:'Prior release', name:'Example entry', changedFields:['name'],
      pendingInputs:[{ field:'text', raw:'unfinished' }], cancel:undoPlan,
      confirm:async () => { if (!guard.isCurrent()) throw new Error('stale'); return commitOnce(); },
    }));
    f.refresh();
    f.press('[data-author-version=use]');
    await tick();
    expect(f.shell.textContent).toContain('只替换“Example entry”');
    expect(f.shell.textContent).toContain('丢弃此声明的待处理输入：text');
    expect(commitOnce).not.toHaveBeenCalled();
    f.press('[data-author-version=cancel]');
    expect(undoPlan).toHaveBeenCalledOnce();
    expect(f.session.choice(A)).toBeDefined();
    f.press('[data-author-version=use]');
    await tick();
    f.press('[data-author-version=use]');
    await tick();
    expect(commitOnce).toHaveBeenCalledOnce();
    expect(f.updateAfterRestore).toHaveBeenCalledOnce();
    expect(f.session.choice(A)).toBeUndefined();
    expect(f.session.choice(B)).toBeDefined();
  });
});
