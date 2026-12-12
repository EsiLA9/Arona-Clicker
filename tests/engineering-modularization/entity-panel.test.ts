// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { preparePackImport } from '../../src/data-services/datapack/pack-authoring-source';
import { UIController } from '../../src/ui/controller/controller';
import '../../src/ui/runtime/service-definitions';

it('opens a read-only item through the rail and preserves the active tab on explorer changes', () => {
  const {game,configuration} = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game,root,undefined,configuration);
  try {
    ctrl.openWorldBrowser(true);
    const before = ctrl.browseInstances.active;
    expect(ctrl.setActiveEditorExplorer('economy')).toBe(true);
    expect(ctrl.browseInstances.active).toBe(before);
    expect(root.querySelector('[data-editor-work-type="entity-document"]')).toBeNull();
    const item = root.querySelector<HTMLButtonElement>('[data-entity-open]');
    expect(item).toBeTruthy();
    item!.click();
    expect(ctrl.browseInstances.active?.providerKey).toBe('entity-document');
    expect(root.querySelector<HTMLTextAreaElement>('[data-entity-field="name"]')?.readOnly).toBe(true);
    expect(ctrl.setActiveEditorExplorer('world')).toBe(true);
    expect(ctrl.browseInstances.active?.providerKey).toBe('entity-document');
    expect(ctrl.locateActiveEditorResource('type')).toBe(true);
    expect(ctrl.workbench.activeExplorerType).toBe('economy');
    for (const type of ['characters','rules','operations','presentation','datapacks','story','world']) {
      expect(ctrl.setActiveEditorExplorer(type)).toBe(true);
      expect(ctrl.browseInstances.active?.providerKey).toBe('entity-document');
    }
  } finally {ctrl.destroy();game.dispose();root.remove();}
});

it('preserves unsaved entity input when closing a background tab is cancelled', () => {
  const { game, configuration } = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const record = game.getRunningPackSources()[0].packRecordId;
  const info = game.getPackRecord(record)!;
  const originalGet = game.getPackRecord.bind(game);
  vi.spyOn(game, 'getPackRecord').mockImplementation(id => id === record ? { ...info, editingMode: 'editing' } : originalGet(id));
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const value = { id: 'base:item:energy_drink', name: 'Energy drink' };
  const declaration = { key: value.id, name: value.name, record: { table: 'items', source: { path: 'items.json' }, value } };
  const realIndex = ctrl.authoringProjectIndex.bind(ctrl);
  vi.spyOn(ctrl, 'authoringProjectIndex').mockImplementation(() => Object.assign(Object.create(realIndex() ?? {}), {
    declarationsForRecord: (id: string) => id === record ? [{ recordId: record, declaration }] : [],
    candidates: () => [{ recordId: record, declaration }],
    references: () => ({ incoming: [], outgoing: [] }),
  }));
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const toast = vi.spyOn(ctrl.toast, 'show');
  try {
    ctrl.openWorldBrowser(true);
    const background = ctrl.browseInstances.active!.id;
    expect(ctrl.openAuthorDeclaration(record, 'items', value.id, 'other.json')).toBe(false);
    expect(ctrl.openAuthorDeclaration(record, 'items', value.id, 'items.json'), JSON.stringify(toast.mock.calls)).toBe(true);
    const id = ctrl.browseInstances.active!.id;
    const button = (action: string) => root.querySelector<HTMLButtonElement>(
      `[data-editor-instance="${id}"][data-editor-workspace-action="${action}"]`)!;
    const name = () => root.querySelector<HTMLTextAreaElement>('[data-entity-field="name"]')!;
    expect(name().readOnly).toBe(false);
    name().value = 'unsaved content';
    name().dispatchEvent(new Event('input', { bubbles: true }));
    for (const type of ['characters', 'economy', 'world'] as const) {
      expect(ctrl.setActiveEditorExplorer(type), JSON.stringify(toast.mock.calls)).toBe(true);
      expect(ctrl.workbench.activeExplorerType).toBe(type);
      expect(ctrl.browseInstances.active?.id).toBe(id);
      expect(name().value).toBe('unsaved content');
    }
    root.querySelector<HTMLButtonElement>(
      `[data-editor-instance="${background}"][data-editor-workspace-action="activate"]`)!.click();
    expect(ctrl.browseInstances.active?.id).toBe(background);
    button('close').click();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(ctrl.browseInstances.active?.id).toBe(background);
    button('activate').click();
    expect(name().value).toBe('unsaved content');
    confirm.mockReturnValue(true);
    button('close').click();
    expect(ctrl.browseInstances.get(id)).toBeUndefined();
    expect(ctrl.openAuthorDeclaration(record, 'items', value.id, 'items.json')).toBe(true);
    expect(name().value).toBe(value.name);
  } finally {
    confirm.mockRestore();
    ctrl.destroy();
    game.dispose();
    root.remove();
  }
});

it('opens linked items, IAS areas, colors and pictures through their workbench instances', async () => {
  const { game, configuration } = createAppRuntimeWithLibrary();
  const demoArchive = new Blob([new Uint8Array(readFileSync('datapack-dev/area-achievement-demo.zip'))]);
  const demo = 'area-achievement-demo@1.0.0';
  game.registerParsedPack((await preparePackImport(demoArchive)).parsed, demo);
  game.setPackEnabled(demo, true);
  expect(game.getRunningPackId('area-achievement-demo')).toBe(demo);
  const base = game.getRunningPackId('base')!;
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const open = (record: string, table: string, key: string) => {
    expect(ctrl.openAuthorDeclaration(record, table, key)).toBe(true);
  };
  const jump = (key: string) => {
    const link = [...root.querySelectorAll<HTMLButtonElement>('[data-entity-jump]')].find(node => node.textContent?.endsWith(' · ' + key));
    expect(link, key).toBeTruthy();
    link!.click();
  };
  try {
    ctrl.openWorldBrowser(true);
    open(base, 'shops', 'base:shop:abydos-cafe');
    jump('base:item:energy_drink');
    const item = ctrl.browseInstances.active;
    expect(item?.resourceKey).toBe(JSON.stringify([base, 'items', 'base:item:energy_drink']));
    expect(ctrl.locateActiveEditorResource('type')).toBe(true);
    expect(ctrl.workbench.activeExplorerType).toBe('economy');
    expect(ctrl.browseInstances.active?.id).toBe(item?.id);

    open(demo, 'achievements', 'area-achievement-demo:achievement:steady-credit');
    jump('area-achievement-demo:milestone-listener:steady-credit');
    jump('area-achievement-demo:area:supply-station');
    expect(ctrl.activeWorldBrowseInstance()?.state.provider.target?.id).toBe('area-achievement-demo:area:supply-station');
    expect(ctrl.workbench.activeExplorerType).toBe('economy');

    open(base, 'characterVariants', 'Shiroko');
    jump('base:colorgroup:shiroko-duotone');
    expect(ctrl.browseInstances.active?.resourceKey).toBe(JSON.stringify([base, 'colorGroups', 'base:colorgroup:shiroko-duotone']));
    open(base, 'characterVariants', 'Hoshino');
    jump('base:avatar(pic):hoshino');
    expect(ctrl.browseInstances.active?.resourceKey).toBe(JSON.stringify([base, 'pics', 'base:avatar(pic):hoshino']));
  } finally {
    ctrl.destroy();
    game.dispose();
    root.remove();
  }
});
