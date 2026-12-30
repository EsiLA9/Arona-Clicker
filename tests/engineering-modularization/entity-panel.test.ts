// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { preparePackImport } from '../../src/data-services/datapack/pack-authoring-source';
import { UIController } from '../../src/ui/controller/controller';
import '../../src/ui/runtime/service-definitions';

it('opens a read-only item through the rail and preserves the active tab on explorer changes', () => {
  const {game,configuration} = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game,root,undefined,configuration);
  try {
    ctrl.editor.openWorldBrowser(true);
    const before = ctrl.editor.browseInstances.active;
    expect(ctrl.editor.setActiveEditorExplorer('economy')).toBe(true);
    expect(ctrl.editor.browseInstances.active).toBe(before);
    expect(root.querySelector('[data-editor-work-type="entity-document"]')).toBeNull();
    const item = root.querySelector<HTMLButtonElement>('[data-entity-open]');
    expect(item).toBeTruthy();
    item!.click();
    expect(ctrl.editor.browseInstances.active?.providerKey).toBe('entity-document');
    expect(root.querySelector<HTMLTextAreaElement>('[data-neo-entity-field="name"]')?.disabled).toBe(true);
    expect(root.querySelector('[data-unified-effect-editor] [data-neo-gap]')).toBeNull();
    expect(root.querySelector('[data-unified-effect-editor] [data-neo-row-action]')).toBeNull();
    expect(ctrl.editor.setActiveEditorExplorer('world')).toBe(true);
    expect(ctrl.editor.browseInstances.active?.providerKey).toBe('entity-document');
    expect(ctrl.editor.locateActiveEditorResource('type')).toBe(true);
    expect(ctrl.editor.workbench.activeExplorerType).toBe('economy');
    for (const type of ['characters','rules','presentation','datapacks','story','world']) {
      expect(ctrl.editor.setActiveEditorExplorer(type)).toBe(true);
      expect(ctrl.editor.browseInstances.active?.providerKey).toBe('entity-document');
    }
  } finally {ctrl.destroy();game.dispose();root.remove();}
});

it('preserves unsaved entity input when closing a background tab is cancelled', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const storage = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  const root = document.body.appendChild(document.createElement('div'));
  let ctrl: UIController | undefined;
  try {
    await library.restore(storage);
    await game.workingCopies.restore(storage);
    const initial = library.configuration();
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const edit = library.createEditingPack(base.id, undefined, 'entity-panel-background').pack;
    const configured = game.applyPackConfiguration({
      enabledIds: initial.enabledIds.map(id => id === base.id ? edit.id : id),
      order: library.configuration().order,
    });
    expect(configured.ok).toBe(true);
    await configured.persistence;
    await game.openPackWorkingCopy(edit.id);
    const record = edit.id;
    const value = base.datapack.items!.find(item => item.id === 'base:item:energy_drink')!;
    const controller = ctrl = new UIController(game, root, undefined, configuration);
    const toast = vi.spyOn(controller.toast, 'show');
    controller.editor.openWorldBrowser(true);
    const background = controller.editor.browseInstances.active!.id;
    const path = await vi.waitFor(() => {
      const result = controller.editor.authoringProjectIndex()?.resolve({ recordId: record, table: 'items', key: value.id });
      if (result?.kind !== 'unique') throw new Error('Archived item is not indexed in its editing package');
      return result.row.declaration.record.source.path;
    });
    expect(controller.editor.openAuthorDeclaration(record, 'items', value.id, 'other.json')).toBe(false);
    expect(controller.editor.openAuthorDeclaration(record, 'items', value.id, path), JSON.stringify(toast.mock.calls)).toBe(true);
    const id = controller.editor.browseInstances.active!.id;
    const button = (action: string) => root.querySelector<HTMLButtonElement>(
      `[data-editor-instance="${id}"][data-editor-workspace-action="${action}"]`)!;
    const name = () => root.querySelector<HTMLTextAreaElement>('[data-neo-entity-field="name"]')!;
    expect(name().disabled).toBe(false);
    name().value = 'unsaved content';
    name().dispatchEvent(new Event('input', { bubbles: true }));
    for (const type of ['story', 'characters', 'economy', 'world'] as const) {
      root.querySelector<HTMLButtonElement>(`[data-editor-work-type="${type}"]`)!.click();
      await vi.waitFor(() => {
        const error = root.querySelector('.editor-explorer-empty')?.textContent;
        expect(root.querySelector('[data-editor-explorer-tree-only]'), type+' '+error+' '+JSON.stringify(toast.mock.calls)).toBeTruthy();
      });
      expect(controller.editor.workbench.activeExplorerType).toBe(type);
      expect(controller.editor.browseInstances.active?.id).toBe(id);
      expect(name().value).toBe('unsaved content');
    }
    root.querySelector<HTMLButtonElement>(
      `[data-editor-instance="${background}"][data-editor-workspace-action="activate"]`)!.click();
    expect(controller.editor.browseInstances.active?.id).toBe(background);
    button('close').click();
    expect(document.querySelector('[data-author-close-status]')).toBeTruthy();
    document.querySelector<HTMLButtonElement>('[data-modal-action="cancel-close"]')!.click();
    expect(document.querySelector('[data-author-close-status]')).toBeNull();
    expect(controller.editor.browseInstances.active?.id).toBe(background);
    button('activate').click();
    expect(name().value).toBe('unsaved content');
    expect(controller.editor.activateEditorBrowseInstance(background)).toBe(true);
    button('close').click();
    document.querySelector<HTMLButtonElement>('[data-modal-action="discard-view"]')!.click();
    expect(controller.editor.browseInstances.get(id)).toBeUndefined();
    expect(controller.editor.openAuthorDeclaration(record, 'items', value.id, path)).toBe(true);
    expect(name().value).toBe(value.name);
    const image=()=>root.querySelector<HTMLElement>('[data-nv-key="iconPicId"]')!;
    const picture='base:avatar(pic):hoshino';
    await vi.waitFor(()=>{controller.flushUIUpdates();expect(image()?.querySelector<HTMLButtonElement>('[data-nv-pick]')?.disabled).toBe(false);});
    image().querySelector<HTMLButtonElement>('[data-nv-pick]')!.click();
    await vi.waitFor(()=>expect(document.querySelector<HTMLButtonElement>('[data-nv-value="'+picture+'"]')?.disabled).toBe(false));
    document.querySelector<HTMLButtonElement>('[data-nv-value="'+picture+'"]')!.click();
    document.querySelector<HTMLButtonElement>('.nv-picker [data-modal-action="apply"]')!.click();
    const field=()=>workingDefinitionFiles(game.workingCopies.get(record)!,['items']).flatMap(file=>file.rows)
      .find(row=>row.id===value.id)?.value.iconPicId;
    await vi.waitFor(()=>{controller.flushUIUpdates();expect(field()).toBe(picture);});
    root.querySelector<HTMLButtonElement>('[data-column-action="neo-entity-tab:behavior"]')!.click();
    controller.flushUIUpdates();
    // Real authoring path: create a typed ongoing flow, then move it into an
    // immediate reward. Both source and destination must change in one save.
    const collection=()=>root.querySelector<HTMLElement>('[data-affector-field="affectors"]')!;
    const stored=()=>workingDefinitionFiles(game.workingCopies.get(record)!,['items']).flatMap(file=>file.rows)
      .find(row=>row.id===value.id)?.value;
    expect(collection()).toBeTruthy();
    collection().querySelector<HTMLButtonElement>('[data-neo-gap]')!.click();
    const modalField=(key:string,value:string)=>{
      const field=document.querySelector<HTMLInputElement|HTMLSelectElement>('[data-affector-edit="'+key+'"]')!;
      field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}));
    };
    modalField('kind','flow');
    modalField('flow.resource','base:resource:credit');
    modalField('flow.value','2');
    document.querySelector<HTMLButtonElement>('[data-modal-action="save-affector"]')!.click();
    const flow={kind:'flow',flow:{resource:'base:resource:credit',value:2}};
    await vi.waitFor(()=>expect(stored()?.affectors).toEqual([flow]));
    const flowCopy=game.workingCopies.get(record)!;
    await game.workingCopies.flush(flowCopy);
    await vi.waitFor(()=>{controller.flushUIUpdates();expect(controller.editor.authoringProjectIndex()?.resolve({recordId:record,table:'items',key:value.id}).kind).toBe('unique');expect(collection().querySelector('[data-affector-action="move-time"]')).toBeTruthy();});
    controller.flushUIUpdates();
    collection().querySelector<HTMLButtonElement>('[data-affector-action="move-time"]')!.click();
    const target=await vi.waitFor(()=>{const field=document.querySelector<HTMLSelectElement>('[data-effect-time]');expect(field).toBeTruthy();return field!;});
    target.value='pickupEffects';
    expect(game.workingCopies.get(record)).toBe(flowCopy);
    document.querySelector<HTMLButtonElement>('[data-modal-action="move-effect"]')!.click();
    await vi.waitFor(()=>expect(stored()).toMatchObject({affectors:[],pickupEffects:[{op:'addResource',target:'base:resource:credit',value:2}]}));
    expect(game.workingCopies.get(record)!.revision).toBe(flowCopy.revision+1);
    await vi.waitFor(()=>expect(root.querySelector('[data-affector-field="pickupEffects"] [data-affector-action="reward"]')).toBeTruthy());

  } finally {
    ctrl?.destroy();
    game.dispose();
    root.remove();
  }
});

it('opens linked items, IAS areas, colors and pictures through exact current author instances', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store={load:async()=>null,save:async()=>{},clear:async()=>{},loadWorkingCopies:async()=>[],saveWorkingCopy:async()=>{}};
  await library.restore(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
  const demoArchive = new Blob([new Uint8Array(readFileSync('datapack-dev/area-achievement-demo.zip'))]);
  const originalDemo = 'area-achievement-demo@1.0.0';
  game.registerParsedPack((await preparePackImport(demoArchive)).parsed, originalDemo);
  game.setPackEnabled(originalDemo, true);
  expect(game.getRunningPackId('area-achievement-demo')).toBe(originalDemo);
  const originalBase = game.getRunningPackId('base')!;
  const base=library.createEditingPack(originalBase,undefined,'entity-links-base').pack.id;
  const demo=library.createEditingPack(originalDemo,undefined,'entity-links-demo').pack.id;
  const plan=library.configuration();
  const applied=game.applyPackConfiguration({...plan,enabledIds:plan.enabledIds.map(id=>id===originalBase?base:id===originalDemo?demo:id)});
  expect(applied.ok,applied.message).toBe(true);await applied.persistence;
  await game.openPackWorkingCopy(base);await game.openPackWorkingCopy(demo,demoArchive);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const open=async(record:string,table:string,key:string)=>{await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.editor.authoringProjectIndex()?.resolve({recordId:record,table,key}).kind).toBe('unique');});expect(ctrl.editor.openAuthorDeclaration(record,table,key)).toBe(true);ctrl.flushUIUpdates();};
  const jump = async (key: string) => {
    const link=await vi.waitFor(()=>{ctrl.flushUIUpdates();const target=[...root.querySelectorAll<HTMLButtonElement>('[data-neo-author-relations] [data-author-semantic-reference]')].find(node=>node.textContent?.includes(key));expect(target,key+' // '+root.querySelector('[data-neo-author-relations]')?.textContent+' // '+[...root.querySelectorAll('[data-author-semantic-reference]')].map(x=>x.textContent).join('|')).toBeTruthy();return target!;});
    link.click();ctrl.flushUIUpdates();
  };
  try {
    ctrl.editor.openWorldBrowser(true);
    await open(base, 'shops', 'base:shop:abydos-cafe');
    await jump('base:item:energy_drink');
    const item = ctrl.editor.browseInstances.active;
    expect(item?.resourceKey).toBe(JSON.stringify([base, 'items', 'base:item:energy_drink']));
    expect(ctrl.editor.locateActiveEditorResource('type')).toBe(true);
    expect(ctrl.editor.workbench.activeExplorerType).toBe('economy');
    expect(ctrl.editor.browseInstances.active?.id).toBe(item?.id);

    await open(demo, 'achievements', 'area-achievement-demo:achievement:steady-credit');
    await jump('area-achievement-demo:milestone-listener:steady-credit');
    const listener=ctrl.editor.browseInstances.active!;
    expect(listener.resourceKey).toBe(JSON.stringify([demo,'milestoneListeners','area-achievement-demo:milestone-listener:steady-credit']));
    const explorerBefore=ctrl.editor.workbench.activeExplorerType;
    await jump('area-achievement-demo:area:supply-station');
    const area=ctrl.editor.browseInstances.active!;
    expect(ctrl.editor.activeWorldBrowseInstance()?.state.provider.target?.id).toBe('area-achievement-demo:area:supply-station');
    // Semantic jumps open exact declarations without relocating the explorer.
    expect(ctrl.editor.workbench.activeExplorerType).toBe(explorerBefore);
    expect(ctrl.editor.locateActiveEditorResource('type')).toBe(true);
    expect(ctrl.editor.workbench.activeExplorerType).toBe('world');
    expect(ctrl.editor.browseInstances.activeId).toBe(area.id);
    expect(ctrl.editor.returnWorkbenchLocation()).toBe(true);
    expect(ctrl.editor.browseInstances.activeId).toBe(area.id);
    expect(ctrl.editor.workbench.activeExplorerType).toBe(explorerBefore);
    expect(ctrl.editor.activateEditorBrowseInstance(listener.id)).toBe(true);
    expect(ctrl.editor.browseInstances.activeId).toBe(listener.id);

    await open(base, 'characterVariants', "base:variant:shiroko");
    await jump('base:colorgroup:shiroko-duotone');
    expect(ctrl.editor.browseInstances.active?.resourceKey).toBe(JSON.stringify([base, 'colorGroups', 'base:colorgroup:shiroko-duotone']));
    await open(base, 'characterVariants', "base:variant:hoshino");
    await jump('base:avatar(pic):hoshino');
    expect(ctrl.editor.browseInstances.active?.resourceKey).toBe(JSON.stringify([base, 'pics', 'base:avatar(pic):hoshino']));
  } finally {
    ctrl.destroy();
    game.dispose();
    root.remove();
  }
});

it('projects every Rail category into one stable tree and keeps navigation separate from opening', async () => {
  const {game,configuration} = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game,root,undefined,configuration);
  try {
    ctrl.editor.openWorldBrowser(true);
    const active = ctrl.editor.browseInstances.active;
    const press = (type:string) => root.querySelector<HTMLButtonElement>(`[data-editor-work-type="${type}"]`)!.click();
    press('characters');
    expect(ctrl.editor.workbench.activeExplorerType).toBe('characters');
    expect(root.querySelector('[data-editor-explorer-pane="pending"]')).not.toBeNull();
    press('rules');
    expect(ctrl.editor.workbench.activeExplorerType).toBe('rules');
    for (const type of ['economy','characters','rules','presentation','datapacks','story','world']) {
      root.querySelector<HTMLButtonElement>(`[data-editor-work-type="${type}"]`)!.click();
      expect(ctrl.editor.workbench.activeExplorerType).toBe(type);
      const host = root.querySelector<HTMLElement>('[data-column-instance="editor-workbench/editor-explorer"]')!;
      await vi.waitFor(() => {
        expect(host.querySelector('[data-editor-explorer-tree-only]')).toBeTruthy();
        expect(host.querySelector('[data-editor-explorer-pane="pending"]')).toBeNull();
      });
      const viewport = host.querySelector('.editor-directory-scroll-body');
      const tree = host.querySelector('.editor-directory-tree');
      const stable = () => {
        expect(host.querySelectorAll('.editor-directory-scroll-body')).toHaveLength(1);
        expect(host.querySelector('.editor-directory-scroll-body')).toBe(viewport);
        expect(host.querySelector('[data-editor-explorer-query],.explorer-category,.editor-explorer-filters')).toBeNull();
        expect(host.querySelector('.editor-directory-tree')).toBe(tree);
        expect([...host.querySelectorAll('.editor-directory-tree')].filter(t => !t.parentElement!.closest('.editor-directory-tree'))).toHaveLength(1);
        expect(ctrl.editor.browseInstances.active).toBe(active);
      };
      if (type === 'characters') {
        const address = JSON.stringify([game.getRunningPackId('base'),'characters','arona']);
        const row = [...tree!.querySelectorAll<HTMLElement>('[data-entity-open]')].find(b=>b.dataset.entityOpen === address);
        expect(row?.closest('li')?.querySelector('[data-editor-expand]')).toBeTruthy();
        expect(row?.closest('li')?.querySelector('ul [data-entity-open]')).toBeTruthy();
      }
      const rowCount = tree!.querySelectorAll('li').length;
      const toggle = tree!.querySelector<HTMLButtonElement>('[data-editor-expand]');
      if (toggle) {
        const expanded = toggle.getAttribute('aria-expanded');
        toggle.click();
        expect(toggle.getAttribute('aria-expanded')).not.toBe(expanded);
        toggle.click();
      }
      stable();
      ctrl.editor.workbench.explorer.setQuery(type as Parameters<typeof ctrl.editor.workbench.explorer.setQuery>[0], 'default', 'zzzz-no-match-0529');
      ctrl.flushUIUpdates();
      expect(tree!.querySelectorAll('li').length).toBe(rowCount);

    }
  } finally { ctrl.destroy(); game.dispose(); root.remove(); }
});

it('fills an editing Rail once its project is ready, including variants under an editable prototype', async () => {
  const {game, configuration} = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const record = 'editing:base@newVersion';
  const pack = game.getRunningPackSources()[0];
  const info = game.getPackRecord(pack.packRecordId)!;
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game,root,undefined,configuration);
  try {
    ctrl.editor.openWorldBrowser(true);
    const loaded = [{...pack, packRecordId:record, editingMode:'editing' as const}];
    vi.spyOn(game,'getEditorPackSources').mockReturnValue(loaded);
    const read = vi.spyOn(game,'getPackRecord').mockReturnValue({...info,editingMode:'editing',packRecordId:record});
    const declaration = (table:string, key:string, proto?:string) => ({recordId:record,
      declaration:{key,name:key,record:{table,source:{path:key+'.json'},value:{id:key,proto}}}});
    const rows = [declaration('characters','arona'),declaration('characterVariants','default','arona'),
      declaration('characterVariants','unassigned','missing')];
    const index = vi.spyOn(ctrl.editor,'authoringProjectIndex').mockReturnValue(Object.assign(Object.create(null),{
      declarationsForRecord:()=>rows,
    }));
    root.querySelector<HTMLButtonElement>('[data-editor-work-type="characters"]')!.click();
    expect(ctrl.editor.workbench.activeExplorerType).toBe('characters');
    expect(index).not.toHaveBeenCalled();
    const find = (table:string,key:string) => [...root.querySelectorAll<HTMLElement>('[data-entity-open]')]
      .find(item=>item.dataset.entityOpen===JSON.stringify([record,table,key]));
    await vi.waitFor(()=>expect(find('characters','arona')).toBeTruthy());
    expect(find('characters','arona')!.closest('li')!.contains(find('characterVariants','default')!)).toBe(true);
    expect(find('characterVariants','unassigned')).toBeTruthy();
    const reads = read.mock.calls.length;
    expect(root.querySelector('[data-editor-explorer-query]')).toBeNull();
    const variant = find('characterVariants','default');
    expect(variant).toBeTruthy();
    expect(find('characterVariants','default')).toBeTruthy();
    expect(read).toHaveBeenCalledTimes(reads);
  } finally { ctrl.destroy(); game.dispose(); root.remove(); }
});
