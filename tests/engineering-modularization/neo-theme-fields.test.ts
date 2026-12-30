// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {Blob as NodeBlob} from 'node:buffer';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {createAppRuntimeWithLibrary} from '../../src/app/runtime-bootstrap';
import {UIController} from '../../src/ui/controller/controller';
import {editorLayout} from '../../src/ui/workspace/editor-workspace';
import {createWorkingDefinitionFile,workingDefinitionFiles} from '../../src/data-services/datapack/working-definitions';
import {IndexedDbPackSnapshotStore} from '../../src/data-services/datapack/pack-storage';
import {readWorkingProject} from '../../src/data-services/datapack/working-copy';
import {changeWorkingMember} from '../../src/data-services/datapack/working-members';
import type { ColorGroupDef, ColorEquipmentDef, ThemeDeclaration, ThemeDesignDef } from '../../src/data-services/contracts/color';
import '../../src/ui/runtime/service-definitions';

it('edits actual author color groups and themes, fences invalid/cyclic references and preserves other authored data',async()=>{
  const {game,library,configuration}=createAppRuntimeWithLibrary();
  vi.stubGlobal('Blob',NodeBlob);vi.stubGlobal('IDBKeyRange',IDBKeyRange);
  const store=new IndexedDbPackSnapshotStore('neo-theme-fields',undefined,undefined,new IDBFactory());
  await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
  const base=library.listPacks().find(p=>p.id===game.getRunningPackId('base'))!;
  const fork=await game.createAuthorEditingPack(base.id,'neo-theme-fields');
  expect(fork.ok,fork.message).toBe(true);
  const edit={id:fork.packRecordId!};
  // Leave the live Base selected. All writes go to this distinct author file copy.
  await game.openAuthoringWorkingView(edit.id);
  const originalGroup:ColorGroupDef={id:'base:colorgroup:neo_author_theme',name:'编辑主题色组',compositionType:'gradient',slots:[],paletteV2:{version:2,entries:[{id:'main',role:'primary',color:{kind:'literal',hex:'#334455'}},{id:'detail',color:{kind:'literal',hex:'#667788'}}]},theme:{'--sample':'#aabbcc'},description:'不相关说明'};
  const originalTheme:ThemeDeclaration={id:'base:theme:neo_author_theme',theme:{colorGroupId:originalGroup.id,roleColors:{primary:{kind:'slot',id:originalGroup.id+'/main'}},background:[{kind:'solid',value:'#123456'}],tokens:{'--sample':'#112233'}}};
  const originalDesign:ThemeDesignDef={id:'base:themedesign:neo_author_theme',name:'主题设计测试',theme:{palette:['#556677'],presentation:{hosts:[{id:'global',shape:'rounded-rectangle'}]}}};
  const originalEquipment:ColorEquipmentDef={id:'base:colorequipment:neo_author_theme',name:'主题装备测试',colorGroupId:originalGroup.id,whileEquipped:[],category:'rare'};
  createWorkingDefinitionFile(game.workingCopies,game.workingCopies.get(edit.id)!,'colorGroups',{...originalGroup});
  createWorkingDefinitionFile(game.workingCopies,game.workingCopies.get(edit.id)!,'themes',{...originalTheme});
  createWorkingDefinitionFile(game.workingCopies,game.workingCopies.get(edit.id)!,'themeDesigns',{...originalDesign});
  createWorkingDefinitionFile(game.workingCopies,game.workingCopies.get(edit.id)!,'colorEquipments',{...originalEquipment});
  const initial=game.workingCopies.get(edit.id)!;
  const path=workingDefinitionFiles(initial,['colorGroups']).find(f=>f.rows.some(row=>row.id===originalGroup.id))!.path;
  await readWorkingProject(initial);
  const read=(table:'colorGroups'|'themes'|'themeDesigns'|'colorEquipments',id:string)=>workingDefinitionFiles(game.workingCopies.get(edit.id)!,[table]).flatMap(f=>f.rows).find(r=>r.id===id)!.value;
  const root=document.body.appendChild(document.createElement('main')), ctrl=new UIController(game,root,undefined,configuration),previous=editorLayout.state.neo;
  const update=async()=>{await Promise.resolve();ctrl.flushUIUpdates();};
  const find=async<T extends HTMLElement>(selector:string):Promise<T>=>{
    let node:T|null=null;await vi.waitFor(async()=>{await update();node=root.querySelector<T>(selector);expect(node).not.toBeNull();});return node!;
  };
  const click=async(selector:string)=>{await vi.waitFor(async()=>{await update();expect(root.querySelector<HTMLButtonElement>(selector)?.disabled).toBe(false);},{timeout:5000});root.querySelector<HTMLButtonElement>(selector)!.click();await update();};
  const input=async(selector:string,value:string)=>{
    await vi.waitFor(async()=>{await update();expect(root.querySelector<HTMLInputElement|HTMLSelectElement>(selector)?.disabled).toBe(false);},{timeout:5000});
    const node=root.querySelector<HTMLInputElement|HTMLSelectElement>(selector)!;expect(node.isConnected).toBe(true);node.value=value;expect(node.value).toBe(value);node.dispatchEvent(new Event('change',{bubbles:true}));await update();
  };
  const open=async(table:'colorGroups'|'themes'|'themeDesigns'|'colorEquipments',id:string)=>{
    await vi.waitFor(async()=>{await update();expect(ctrl.editor.openAuthorDeclaration(edit.id,table,id)).toBe(true);},{timeout:10000});
    const themeTab=()=>[...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(x=>x.textContent?.includes('配色与主题')||x.textContent?.includes('条件与效果'));
    await vi.waitFor(async()=>{await update();expect(themeTab()||root.querySelector('[data-neo-theme-fields]')).toBeTruthy();},{timeout:5000});
    if(!root.querySelector('[data-neo-theme-fields]'))themeTab()!.click();
    await find('[data-neo-theme-fields]');
  };
  try{
    editorLayout.setNeo(true);game.retireLegacyAuthoring();ctrl.mount();ctrl.navigateToService('settings');ctrl.render();
    root.querySelector<HTMLElement>('#advanced-editor-launch')!.click();
    await open('colorGroups',originalGroup.id);
    await input('[data-neo-theme-action="slot-color"][data-index="0"]','#123abc');
    await vi.waitFor(()=>expect(read('colorGroups',originalGroup.id)).toEqual({...originalGroup,paletteV2:{version:2,entries:[{...originalGroup.paletteV2!.entries[0],color:{kind:'literal',hex:'#123abc'}},originalGroup.paletteV2!.entries[1]]}}));
    const good=game.workingCopies.get(edit.id)!;
    await input('[data-neo-theme-action="slot-color"][data-index="0"]','@slot:main');
    expect(game.workingCopies.get(edit.id)).toBe(good);
    expect(()=>changeWorkingMember(game.workingCopies,good,{table:'colorGroups',path,id:originalGroup.id},{kind:'set',field:'paletteV2',value:{version:2,entries:[{id:'a',color:{kind:'slot',id:'a'}}]}})).toThrow(/slot-cycle/);
    await open('themes',originalTheme.id);
    await input('[data-neo-theme-action="role-value"][data-key="primary"]','#3344ff');
    await vi.waitFor(()=>expect(read('themes',originalTheme.id)).toEqual({...originalTheme,theme:{...originalTheme.theme,roleColors:{primary:{kind:'literal',hex:'#3344ff'}}}}));
    await open('themeDesigns',originalDesign.id);
    await input('[data-neo-theme-action="legacy-color"][data-index="0"]','#223344');
    await vi.waitFor(()=>expect(read('themeDesigns',originalDesign.id)).toEqual({...originalDesign,theme:{...originalDesign.theme,palette:['#223344']}}));
    await open('colorEquipments',originalEquipment.id);
    expect(root.querySelector('[data-affector-field="whileEquipped"]')).not.toBeNull();
    await click('[data-neo-theme-create]');
    await vi.waitFor(()=>expect(read('colorEquipments',originalEquipment.id)).toEqual({...originalEquipment,theme:{}}));
    await click('[data-neo-theme-action="equipment-theme-remove"]');
    await vi.waitFor(()=>expect(read('colorEquipments',originalEquipment.id)).toEqual(originalEquipment));
    await click('[data-neo-theme-create]');
    await input('[data-neo-theme-action="ignored"]','true');
    await vi.waitFor(()=>expect(read('colorEquipments',originalEquipment.id)).toEqual({...originalEquipment,theme:{systemColorLayerIgnored:true}}));
    expect(game.registry.colorGroups.has(originalGroup.id)).toBe(false);
    expect(library.configuration().enabledIds).not.toContain(edit.id);
    // The actual history ribbon reads this exact unadopted author's persisted
    // baseline, not the identically named live Base declaration.
    const existing=base.datapack.colorGroups![0]!;
    await click('[data-neo-entity-save]');
    await game.workingCopies.flush(game.workingCopies.get(edit.id)!);
    await open('colorGroups',existing.id);
    const beforeHistory=game.workingCopies.get(edit.id)!;
    const existingPath=workingDefinitionFiles(beforeHistory,['colorGroups']).find(f=>f.rows.some(r=>r.id===existing.id))!.path;
    const baseline=await game.readAuthorEditorFileVersion(edit.id,existingPath,'baseline');
    const original=JSON.parse(await baseline.file.bytes.text()).colorGroups.find((r:ColorGroupDef)=>r.id===existing.id);
    expect(original.name).toBe(existing.name);
    await click('[data-author-version="baseline"]');
    await vi.waitFor(async()=>{await update();const mode=ctrl.editor.workbench.authorFileView().declaration;expect(mode?.mode).toBe('baseline');expect(mode?.source?.recordId).toBe(edit.id);},{timeout:10000});
    expect(root.querySelector('[data-neo-theme-fields]')).not.toBeNull();
    expect(root.querySelectorAll('[data-neo-theme-action]:not([disabled])').length).toBe(0);
    await click('[data-author-version="current"]');
    await vi.waitFor(async()=>{await update();expect(ctrl.editor.workbench.authorFileView().declaration?.mode).toBe('current');},{timeout:10000});
    expect(game.workingCopies.get(edit.id)).toBe(beforeHistory);
    await open('themeDesigns',originalDesign.id);
    const target=`area:${base.datapack.areas[0]!.id}`;
    await vi.waitFor(async()=>{await update();const field=root.querySelector<HTMLSelectElement>('[data-neo-theme-action="design-target"]');expect(field?.querySelector(`option[value="${target}"]`)).not.toBeNull();});
    await input('[data-neo-theme-action="design-target"]',target);
    await vi.waitFor(async()=>{await update();expect(read('themeDesigns',originalDesign.id).entityKey,String(root.querySelector('[data-neo-theme-status]')?.textContent)+' | '+String(root.querySelector('[data-neo-entity-status]')?.textContent)).toBe(target);});
    await input('[data-neo-theme-action="design-target"]','');
    await vi.waitFor(()=>expect(read('themeDesigns',originalDesign.id).entityKey).toBeUndefined());
  }finally{editorLayout.setNeo(previous);ctrl.destroy();game.dispose();root.remove();localStorage.clear();await store.close();vi.unstubAllGlobals();}
},40000);
