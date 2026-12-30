// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { UIController } from '../../src/ui/controller/controller';
import { createEditorWorkspaceColumn } from '../../src/ui/workspace/editor-workspace-frame';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';
import '../../src/ui/runtime/service-definitions';

it('keeps an unimplemented NEO provider visible as unavailable without silently rendering its classic form',()=>{
  const {game,configuration}=createAppRuntimeWithLibrary();game.applyEnabledPacks();
  const root=document.body.appendChild(document.createElement('div'));
  const ctrl=new UIController(game,root,undefined,configuration);const old=editorLayout.state.neo;
  const classic=vi.fn();
  try{
    editorLayout.setNeo(true);
    ctrl.editor.workbench.registerDocument({id:'deferred-provider',project:ctx=>{
      classic();return {status:'',canDuplicate:true,columns:[createEditorWorkspaceColumn(ctx,{slot:'center',key:'editor-content',bindingKey:'deferred',title:'旧表单',workspaceOwner:'editor-workbench',hostId:'deferred',themeScope:'center.editor',content:'<input data-deferred-legacy>'})]};
    }});
    ctrl.editor.openWorldBrowser(true);
    expect(ctrl.editor.openWorkbenchDocument({providerKey:'deferred-provider',resourceKey:'thing',reuseKey:'thing',state:{tool:{}},presentation:{title:'未接入声明'}})).toBe(true);
    expect([...root.querySelectorAll('[role="status"]')].map(node=>node.textContent).join('\n')).toContain('尚未提供 NEO 编辑页');
    expect(root.querySelector('[data-deferred-legacy]')).toBeNull();
    expect(classic).not.toHaveBeenCalled();
  }finally{ctrl.destroy();game.dispose();root.remove();editorLayout.setNeo(old);}
});

it('registers a composed Explorer and a Tool without Workbench business branches', () => {
  const { game, configuration } = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const controller = new UIController(game, root, undefined, configuration);
  const host = controller.editor.workbench;
  const click = (selector: string) => {
    const control = root.querySelector<HTMLButtonElement>(selector);
    expect(control, selector).not.toBeNull();
    control!.click();
  };
  const releases = vi.fn();
  const handled = vi.fn();
  const dispose = vi.fn();
  host.registerExplorer({ id: 'phases', name: '阶段', icon: '', provider: () => ({ describe: () => ({ title: '阶段', panes: [
    { key: 'phase-picker', title: '筛选阶段', scrollKey: 'phase-picker', listKey: 'phase-picker',
      list: '<button type="button" data-test-phase>第二阶段</button>', mount: (node, controls) => {
        controls.signal.addEventListener('abort', releases, { once: true });
        node.addEventListener('click', event => {
          if ((event.target as HTMLElement).matches('[data-test-phase]')) controls.setFilter('phase', 'second');
        }, { signal: controls.signal });
      } },
    { key: 'phase-tree', title: '阶段资源', scrollKey: 'phase-tree', listKey: 'phase-tree', tree: {
      emptyMessage: '暂无资源', noMatchMessage: '未找到资源',
      positions: ['first', 'second'].map(phase => ({ placementKey: phase, label: phase, searchableText: [phase] })),
      options: { domainVisible: row => !host.explorer.filter('phases', 'phase') || row.placementKey === 'second' },
    } },
  ] }) }) });
  host.registerTool({ id: 'test-inspection', name: '检查', icon: '', create: () => ({ tool: {} }), dispose,
    project: ctx => ({ ribbon: [{ id:'test', label:'检查', items:[{ kind:'workspace', id:'test-ribbon', action:'inspect', icon:'check', label:'检查命令' }] }], status: '', canDuplicate: false, columns: [createEditorWorkspaceColumn(ctx, {
      slot: 'center', key: 'editor-content', bindingKey: 'test-inspection', title: '检查', workspaceOwner: 'editor-workbench',
      hostId: 'test-inspection', themeScope: 'center.editor', content: '<button type="button" data-test-inspect>检查</button>',
      bind: (node, signal) => { node.addEventListener('click', handled, { signal }); },
    })] }) });
  try {
    controller.editor.openWorldBrowser(true);
    const world = controller.editor.browseInstances.active!;
    click('[data-editor-work-type="phases"]');
    expect(root.querySelector('[data-editor-placement-key="first"]')).not.toBeNull();
    click('[data-test-phase]');
    expect(root.querySelector('[data-editor-placement-key="first"]')).toBeNull();
    expect(root.querySelector('[data-editor-placement-key="second"]')).not.toBeNull();
    expect(controller.editor.browseInstances.active).toBe(world);
    click('[data-editor-work-type="world"]');
    expect(releases).toHaveBeenCalledOnce();
    click('[data-editor-work-type="phases"]');
    expect(root.querySelector('[data-editor-placement-key="first"]')).toBeNull();
    click('[data-editor-work-type="test-inspection"]');
    const tool = controller.editor.browseInstances.active!;
    const ribbon = root.querySelector<HTMLButtonElement>('[data-editor-key="test-ribbon"]')!;
    expect(host.guardRibbonCommand(ribbon)).toBe(true);
    const staleRibbon = ribbon.cloneNode(true) as HTMLButtonElement;
    const oldButton = root.querySelector<HTMLButtonElement>('[data-test-inspect]')!;
    oldButton.click();
    expect(handled).toHaveBeenCalledOnce();
    expect(controller.editor.activateEditorBrowseInstance(world.id)).toBe(true);
    oldButton.click();
    expect(handled).toHaveBeenCalledOnce();
    expect(host.guardRibbonCommand(ribbon)).toBe(false);
    expect(controller.editor.activateEditorBrowseInstance(tool.id)).toBe(true);
    click('[data-test-inspect]');
    expect(handled).toHaveBeenCalledTimes(2);
    const currentRibbon = root.querySelector<HTMLButtonElement>('[data-editor-key="test-ribbon"]')!;
    expect(currentRibbon).not.toBe(ribbon);
    expect(host.guardRibbonCommand(currentRibbon)).toBe(true);
    currentRibbon.parentElement!.append(staleRibbon);
    expect(host.guardRibbonCommand(staleRibbon)).toBe(false);
    const executed = vi.fn();
    root.addEventListener('click', event => {
      if (event.target instanceof Element && event.target.matches('[data-editor-key="test-ribbon"]')) executed();
    });
    staleRibbon.click();
    currentRibbon.click();
    expect(executed).toHaveBeenCalledOnce();
    expect(() => host.transition(() => {
      host.browseInstances.activate(world.id);
      host.prepareProjection();
      throw new Error('deliberate uncommitted installation');
    }, () => false, () => {}, () => {})).toThrow(/uncommitted/);
    expect(host.guardRibbonCommand(currentRibbon)).toBe(true);
    expect(controller.editor.dispatchEditorResource({ origin: 'external', resource: {
      providerKey: 'removed-or-unregistered', kind: 'init', id: 'base:init:schale_office', resourceKey: 'init:base:init:schale_office',
    } })).toBe(false);
    expect(controller.editor.browseInstances.active?.id).toBe(tool.id);
    click(`[data-editor-workspace-action="close"][data-editor-instance="${tool.id}"]`);
    expect(dispose).toHaveBeenCalledOnce();
    click('[data-editor-work-type="test-inspection"]');
    expect(controller.editor.browseInstances.active?.providerKey).toBe('test-inspection');
  } finally { controller.destroy(); game.dispose(); root.remove(); }
  expect(dispose).toHaveBeenCalledTimes(2);
});

it('owns document preparation, rollback, reuse, duplicate and retirement without host dispatch branches', () => {
  const { game, configuration } = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const wb = ctrl.editor.workbench;
  let blocked = false, broken = false;
  const dispose = vi.fn(), rollback = vi.fn(), run = vi.fn();
  const open = (key: string, duplicate = false) => ctrl.editor.openWorkbenchDocument({
    providerKey: 'probe', resourceKey: key, reuseKey: key,
    state: { tool: {} }, presentation: { title: key },
  }, duplicate);
  const registration = wb.registerDocument({
    id: 'probe', commands: new Map([['probe', run]]), prepare: (_, undo) => undo(rollback),
    beforeLeave: () => blocked ? { ok: false, message: 'blocked' } : { ok: true, value: undefined },
    dispose, duplicate: tab => open(tab.resourceKey!, true),
    project: ctx => {
      if (broken) throw new Error('projection failed');
      return { status: '', canDuplicate: true,
        ribbon: [{ id:'probe', label:'probe', items:[{ kind:'authoring', id:'probe', action:'probe', label:'probe' }] }],
        columns: [createEditorWorkspaceColumn(ctx, {
          slot:'center', key:'editor-content', bindingKey:'probe', title:'probe', workspaceOwner:'editor-workbench',
          hostId:'probe', themeScope:'center.editor', content:'<button data-authoring-action="probe" data-probe-command>run</button><input data-probe data-editor-key="probe" value="other">',
        })] };
    },
  });
  try {
    ctrl.editor.openWorldBrowser(true);
    expect(open('a')).toBe(true);
    const original = wb.browseInstances.active!;
    expect(open('a')).toBe(true);
    expect(wb.browseInstances.activeId).toBe(original.id);
    expect(registration.release()).toBe(false);
    const input = root.querySelector<HTMLInputElement>('[data-probe]')!;
    input.value = 'pending';
    const command = root.querySelector<HTMLButtonElement>('.editor-workspace__ribbon [data-authoring-action="probe"]')!;
    command.click();
    expect(run).toHaveBeenCalledOnce();
    root.querySelector<HTMLButtonElement>('[data-probe-command]')!.click();
    expect(run).toHaveBeenCalledTimes(2);
    command.disabled = true;
    command.click();
    expect(run).toHaveBeenCalledTimes(2);
    command.disabled = false;
    blocked = true;
    expect(open('b')).toBe(false);
    ctrl.closeEditorWorkspace();
    expect(wb.isOpen).toBe(true);
    blocked = false;
    broken = true;
    expect(open('b')).toBe(false);
    broken = false;
    expect(rollback).toHaveBeenCalledOnce();
    expect(wb.browseInstances.activeId).toBe(original.id);
    expect(input.isConnected && input.value).toBe('pending');
    expect(wb.guardRibbonCommand(command)).toBe(true);
    const late = wb.authorFileView().canWrite;
    expect(late()).toBe(true);
    expect(wb.duplicateActive()).toBe(true);
    expect(late()).toBe(false);
    const copy = wb.browseInstances.activeId!;
    const copyField = root.querySelector<HTMLInputElement>('[data-probe]')!;
    copyField.value = 'other';
    copyField.focus();
    copyField.setSelectionRange(1, 3);
    expect(ctrl.editor.activateEditorBrowseInstance(original.id)).toBe(true);
    expect(ctrl.editor.activateEditorBrowseInstance(copy)).toBe(true);
    expect(document.activeElement).toBe(root.querySelector('[data-probe]'));
    expect((document.activeElement as HTMLInputElement).selectionStart).toBe(1);
    expect((document.activeElement as HTMLInputElement).selectionEnd).toBe(3);
    expect(copy).not.toBe(original.id);
    expect(wb.guardRibbonCommand(command)).toBe(false);
    ctrl.editor.closeEditorBrowseInstance(copy);
    ctrl.editor.closeEditorBrowseInstance(original.id);
    expect(dispose).toHaveBeenCalledTimes(3);
    expect(registration.release()).toBe(true);
    expect(open('a')).toBe(false);
  } finally { ctrl.destroy(); root.remove(); game.dispose(); }
});

it('rejects an unacknowledged mount and ignores its late commit', () => {
  const { game, configuration } = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const wb = ctrl.editor.workbench;
  const undo = vi.fn(), restore = vi.fn(), committed = vi.fn();
  let late!: () => void;
  try {
    const before = wb.intent;
    expect(() => wb.switchView(register => register(undo), {
      verify() {}, mount(commit) { late = commit; }, restore, committed, report: vi.fn(),
      deferDescriptions: false, preserveMounts: false,
    })).toThrow('工作台目标未能挂载');
    expect(wb.intent).toBeGreaterThan(before);
    expect(restore).toHaveBeenCalledOnce();
    expect(undo).toHaveBeenCalledOnce();
    late();
    expect(committed).not.toHaveBeenCalled();
    expect(wb.transitionInProgress).toBe(false);
  } finally { ctrl.destroy(); root.remove(); game.dispose(); }
});

it('keeps missing records over two launches and retries the same tab after provider registration', async () => {
  const key = 'arona-clicker.workbench-descriptions';
  const tab = { id: 'browse:offline', target: { view: 'record', kind: 'offline', id: JSON.stringify(['source-a']) } } as const;
  localStorage.setItem(key, JSON.stringify({ version: 1, tabs: [tab], activeId: tab.id }));
  for (const attempt of [1, 2, 3]) {
    const { game, configuration } = createAppRuntimeWithLibrary();
    game.applyEnabledPacks();
    const root = document.body.appendChild(document.createElement('div'));
    const ctrl = new UIController(game, root, undefined, configuration);
    try {
      ctrl.editor.openStoryEditor(true);
      if (attempt === 3) {
        expect(ctrl.editor.browseInstances.active).toBeUndefined();
        continue;
      }
      expect(ctrl.editor.workbench.pendingResource()?.target).toEqual(tab.target);
      const retry = () => root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="retry-resource"]')!.click();
      retry();
      expect(ctrl.editor.browseInstances.activeId).toBe(tab.id);
      if (attempt === 2) {
        ctrl.editor.workbench.registerDocument({
          id: 'offline',
          restoreRecord: ([id]) => id !== 'source-a' ? undefined : ({ providerKey: 'offline', target: tab.target, state: { tool: {} }, presentation: { title: 'ready' } }),
          project: () => ({ columns: [], status: '', canDuplicate: false }),
        });
        retry();
        await vi.waitFor(() => expect(ctrl.editor.browseInstances.active).toMatchObject({ id: tab.id, providerKey: 'offline' }));
        expect(ctrl.editor.closeEditorBrowseInstance(tab.id)).toBe(true);
      }
    } finally { ctrl.destroy(); root.remove(); game.dispose(); }
  }
  localStorage.removeItem(key);
});

it('opens a minimal read-only editor tool and returns to the same game without lifecycle stubs', () => {
  const {game,configuration}=createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  expect(game.inits.enterInit('base:init:schale_office')).toBe(true);
  const root=document.body.appendChild(document.createElement('main'));
  const ctrl=new UIController(game,root,undefined,configuration);
  const editor=ctrl.editor;
  const registration=editor.workbench.registerTool({
    id:'readonly-probe',name:'只读信息',icon:'',create:()=>({tool:{}}),
    project:ctx=>({status:'',canDuplicate:false,columns:[createEditorWorkspaceColumn(ctx,{
      slot:'center',key:'editor-content',bindingKey:'readonly-probe',title:'只读信息',
      workspaceOwner:'editor-workbench',hostId:'readonly-probe',themeScope:'center.editor',
      content:'<p data-readonly-probe>只读检查</p>',
    })]}),
  });
  try{
    ctrl.mount();
    const area=game.getView().currentAreaId;
    editor.openWorldBrowser(true);
    for(let i=0;i<2;i++){
      const button=root.querySelector<HTMLButtonElement>('[data-editor-work-type="readonly-probe"]')!;
      expect(button).not.toBeNull();button.click();
      expect(root.querySelector('[data-readonly-probe]')?.textContent).toBe('只读检查');
      const tab=editor.browseInstances.activeId!;
      expect(editor.closeEditorBrowseInstance(tab)).toBe(true);
      expect(root.querySelector('[data-readonly-probe]')).toBeNull();
    }
    expect(registration.release()).toBe(true);
    ctrl.closeEditorWorkspace();
    // Session-only Runtime has no unsubmitted work, so ordinary exit is immediate.
    expect(editor.workbench.isOpen).toBe(false);
    expect(game.getView().currentAreaId).toBe(area);
    expect(root.querySelector('[data-readonly-probe]')).toBeNull();
  }finally{ctrl.destroy();game.dispose();root.remove();}
});


it('shows committed recently closed instances and reopens only exact live descriptions', () => {
  const { game, configuration } = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const wb = ctrl.editor.workbench;
  const names = new Map([['a','One'],['b','Two'],['c','Three']]);
  const seed = (key: string) => {
    const title = names.get(key);
    return title ? { providerKey:'recent-probe', target:{view:'record' as const,kind:'recent-probe',id:key},
      resourceKey:key,reuseKey:key,state:{tool:{}},presentation:{title} } : undefined;
  };
  wb.registerDocument({ id:'recent-probe',
    restore: target => target.view==='record' ? seed(target.id) : undefined,
    project: () => ({status:'',canDuplicate:false,columns:[]}),
  });
  const click = (selector:string) => root.querySelector<HTMLButtonElement>(selector)!.click();
  try {
    ctrl.editor.openWorldBrowser(true);
    const ids = ['a','b','c'].map(key => {
      expect(ctrl.editor.openWorkbenchDocument(seed(key)!)).toBe(true);
      return wb.browseInstances.activeId!;
    });
    click('[data-editor-work-type="instances-all"]');
    expect(root.querySelectorAll('.editor-instance-sequence button').length).toBe(wb.browseInstances.snapshot().instances.length);
    for (const id of ids) expect(ctrl.editor.closeEditorBrowseInstance(id)).toBe(true);
    names.set('b','Renamed');
    names.delete('c');
    click('[data-editor-work-type="instances-recent"]');
    const row = (index:number) => root.querySelector<HTMLButtonElement>('.editor-instance-sequence [data-editor-instance="'+ids[index]+'"]')!;
    expect(row(0).disabled).toBe(false);
    expect(row(1).disabled).toBe(true);
    expect(row(2).disabled).toBe(true);
    click('.editor-instance-sequence [data-editor-instance="'+ids[0]+'"]');
    expect(wb.browseInstances.active?.resourceKey).toBe('a');
    expect(wb.browseInstances.activeId).not.toBe(ids[0]);
    expect(row(0)).toBeNull();
    click('[data-editor-work-type="instances-recent"]');
    expect(root.querySelector('.editor-instance-sequence')).toBeNull();
  } finally { ctrl.destroy(); root.remove(); game.dispose(); }
});


it('cold editor startup falls back to a usable home without opening a missing record', () => {
  const key = 'arona-clicker.workbench-descriptions', resume = 'acprogram.resume-advanced-editor';
  const previous = localStorage.getItem(key), previousResume = localStorage.getItem(resume);
  const stale={id:'browse:stale-startup-test',target:{view:'record',kind:'story',id:JSON.stringify(['pack:gone','story','not-found',''])}};
  localStorage.setItem(key,JSON.stringify({version:1,tabs:[stale],activeId:stale.id}));
  localStorage.setItem(resume,'1');
  const {game,configuration}=createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root=document.body.appendChild(document.createElement('main'));
  const ctrl=new UIController(game,root,undefined,configuration);
  try{
    ctrl.editor.restoreStartupSurface();
    expect(ctrl.editor.workbench.isOpen).toBe(true);
    expect(ctrl.editor.browseInstances.active?.target).toEqual({view:'blank',kind:'story'});
    expect(ctrl.editor.browseInstances.snapshot().instances.some(row=>row.id===stale.id&&row.providerKey==='workbench-unavailable')).toBe(true);
    ctrl.closeEditorWorkspace();
    expect(localStorage.getItem(resume)).toBeNull();
  }finally{
    ctrl.destroy();root.remove();game.dispose();
    for(const [k,v] of [[key,previous],[resume,previousResume]] as const)if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);
  }
});
