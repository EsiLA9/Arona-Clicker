// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { UIController } from '../../src/ui/controller/controller';
import { createEditorWorkspaceColumn } from '../../src/ui/workspace/editor-workspace-frame';
import '../../src/ui/runtime/service-definitions';

it('registers a composed Explorer and a Tool without Workbench business branches', () => {
  const { game, configuration } = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const controller = new UIController(game, root, undefined, configuration);
  const host = controller.workbench;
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
    controller.openWorldBrowser(true);
    const world = controller.browseInstances.active!;
    click('[data-editor-work-type="phases"]');
    expect(root.querySelector('[data-editor-placement-key="first"]')).not.toBeNull();
    click('[data-test-phase]');
    expect(root.querySelector('[data-editor-placement-key="first"]')).toBeNull();
    expect(root.querySelector('[data-editor-placement-key="second"]')).not.toBeNull();
    expect(controller.browseInstances.active).toBe(world);
    click('[data-editor-work-type="world"]');
    expect(releases).toHaveBeenCalledOnce();
    click('[data-editor-work-type="phases"]');
    expect(root.querySelector('[data-editor-placement-key="first"]')).toBeNull();
    click('[data-editor-work-type="test-inspection"]');
    const tool = controller.browseInstances.active!;
    const ribbon = root.querySelector<HTMLButtonElement>('[data-editor-key="test-ribbon"]')!;
    expect(host.guardRibbonCommand(ribbon)).toBe(true);
    const staleRibbon = ribbon.cloneNode(true) as HTMLButtonElement;
    const oldButton = root.querySelector<HTMLButtonElement>('[data-test-inspect]')!;
    oldButton.click();
    expect(handled).toHaveBeenCalledOnce();
    expect(controller.activateEditorBrowseInstance(world.id)).toBe(true);
    oldButton.click();
    expect(handled).toHaveBeenCalledOnce();
    expect(host.guardRibbonCommand(ribbon)).toBe(false);
    expect(controller.activateEditorBrowseInstance(tool.id)).toBe(true);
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
    expect(controller.dispatchEditorResource({ origin: 'external', resource: {
      providerKey: 'removed-or-unregistered', kind: 'init', id: 'base:init:schale_office', resourceKey: 'init:base:init:schale_office',
    } })).toBe(false);
    expect(controller.browseInstances.active?.id).toBe(tool.id);
    click(`[data-editor-workspace-action="close"][data-editor-instance="${tool.id}"]`);
    expect(dispose).toHaveBeenCalledOnce();
    click('[data-editor-work-type="test-inspection"]');
    expect(controller.browseInstances.active?.providerKey).toBe('test-inspection');
  } finally { controller.destroy(); game.dispose(); root.remove(); }
  expect(dispose).toHaveBeenCalledTimes(2);
});
