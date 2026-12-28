// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { expect,it,vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { readWorkingProject } from '../../../src/data-services/datapack/working-copy';
import type { StoryDef } from '../../../src/data-services/contracts/story';
import { UIController } from '../../../src/ui/controller/controller';
import { editorLayout } from '../../../src/ui/workspace/editor-workspace';
import '../../../src/ui/runtime/service-definitions';

it('reads accepted files, preserves repeated references, navigates exact locations, and only commits an explicitly chosen reference', async()=>{
  vi.stubGlobal('Blob',NodeBlob);
  const store=new IndexedDbPackSnapshotStore('neo-relations',undefined,undefined,new IDBFactory());
  const {game,library,configuration}=createAppRuntimeWithLibrary();
  const root=document.body.appendChild(document.createElement('main'));
  const old=editorLayout.state;
  let ctrl:UIController|undefined;
  try{
    await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
    const base=game.getRunningPackId('base')!;
    const fork=await game.createAuthorEditingPack(base,'neo-reference-test');
    expect(fork.ok,fork.message).toBe(true);
    const record=fork.packRecordId!;
    expect((await game.applyWorkspaceConfiguration({
      enabledIds:library.configuration().enabledIds.map(id=>id===base?record:id),order:library.configuration().order,
    },true)).ok).toBe(true);
    const initial=await game.openAuthoringWorkingView(record);
    const project=await readWorkingProject(initial);
    const seed=project.definitions.find(row=>row.table==='stories')!.value as StoryDef;
    const a='base:story:neo_relation_a', b='base:story:neo_relation_b', c='base:story:neo_relation_c';
    const path='story/neo-relation-fixture.json', missing='base:story:neo_missing_reference';
    const transfer=(id:string,storyId:string)=>({id,type:'transfer',transfer:{mode:'goto',storyId}});
    const flag=(id:string,name:string)=>({id,type:'operation',action:{kind:'localFlag',op:'set',name,value:true}});
    const story=(id:string,name:string,nodes:unknown[])=>({...seed,id,name,nodes});
    const copy=game.workingCopies.writeFrom(initial,[{path,create:true,text:JSON.stringify({stories:[
      story(a,'起始测试',[transfer('call-1',b),transfer('call-2',b),transfer('missing-call',missing)]),
      story(b,'中转测试',[transfer('cycle',a),flag('flag-write','observable')]),
      story(c,'选择目标测试',[flag('new-flag','newflag')]),
    ]})}]);
    await game.workingCopies.flush(copy);
    game.retireLegacyAuthoring();editorLayout.setNeo(true);
    ctrl=new UIController(game,root,undefined,configuration);ctrl.editor.openStoryEditor(true);
    const controller=ctrl;
    await vi.waitFor(()=>expect(controller.editor.openAuthorDeclaration(record,'stories',a)).toBe(true),{timeout:5000});
    const refresh=()=>controller.flushUIUpdates();
    const tab=(id:string)=>{root.querySelector<HTMLButtonElement>('[data-column-action="story-editor-inspector-tab:'+id+'"]')!.click();refresh();};
    expect(root.querySelector('.neo-relations')).toBeNull();
    tab('flags');
    expect(root.querySelector('.neo-flag-table')).not.toBeNull();
    tab('relations');
    expect(root.querySelector('.neo-flag-table')).toBeNull();
    const rows=()=>[...root.querySelectorAll<HTMLButtonElement>('.neo-relations [data-neo-navigation]')].map(element=>({element,location:JSON.parse(element.dataset.neoNavigation!)}));
    await vi.waitFor(()=>{refresh();expect(rows().filter(row=>row.location.target?.id===b&&!row.location.nodeId)).toHaveLength(2);},{timeout:5000});
    const edges=[...root.querySelectorAll<HTMLElement>('.neo-relation-edge')];
    expect(edges.length).toBeGreaterThan(2);
    expect(edges.every(edge=>edge.querySelector('button.neo-relation-locator[data-reference-role="call-source"]'))).toBe(true);
    expect(edges.filter(edge=>edge.querySelector('[data-reference-role="call"] .story-identity-preview')).length).toBeGreaterThan(1);
    const calls=rows().filter(row=>row.location.target?.id===b&&!row.location.nodeId);
    expect(calls.every(row=>row.element.querySelector('.story-identity-preview[data-story-target-id="'+b+'"]'))).toBe(true);
    expect(calls.every(row=>row.element.dataset.referenceRole==='call')).toBe(true);
    const unresolved=rows().find(row=>row.location.target?.id===missing&&!row.location.nodeId);
    expect(unresolved?.element.disabled).toBe(true);
    expect(unresolved?.element.querySelector('.nv-reference-text code')?.textContent).toBe(missing);
    expect(unresolved?.element.closest('.neo-relation-edge')?.querySelector<HTMLButtonElement>('button.neo-relation-locator[data-reference-role=call-source]')?.disabled).toBe(false);
    expect(unresolved?.element.textContent).toContain(missing);
    const origin=controller.editor.browseInstances.activeId;
    // The target was prepared, but its directory placement disappeared.
    const placement=vi.spyOn(controller.editor.workbench,'activePlacement').mockReturnValueOnce(undefined);
    rows().find(row=>row.location.target?.id===b&&!row.location.nodeId)!.element.click();refresh();
    expect(placement).toHaveBeenCalled();
    placement.mockRestore();
    expect(controller.editor.browseInstances.activeId).toBe(origin);
    expect(root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="return-location"]')!.disabled).toBe(true);
    const call=rows().find(row=>row.location.target?.id===b&&!row.location.nodeId)!;
    call.element.click();refresh();
    await vi.waitFor(()=>{refresh();expect(root.querySelector('.story-editor-center')?.textContent).toContain('中转测试');},{timeout:4000});
    expect(controller.editor.browseInstances.activeId).not.toBe(origin);
    tab('relations');
    await vi.waitFor(()=>{refresh();expect(root.querySelector('[data-reference-role="incoming"] .story-identity-preview[data-story-target-id="'+a+'"]')).not.toBeNull();});
    root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="return-location"]')!.click();refresh();
    expect(controller.editor.browseInstances.activeId).toBe(origin);
    const source=rows().find(row=>row.location.target?.id===a&&row.location.nodeId==='call-2');
    expect(source).toBeDefined();expect(source!.element.dataset.referenceRole).toBe('call-source');source!.element.click();refresh();
    expect(root.querySelector('.neo-story-node.is-selected')?.getAttribute('data-neo-node')).toBe('call-2');
    const target = root.querySelector<HTMLInputElement>('[data-nv-key="destination"] input')!;
    expect(target.value).toBe(b);
    const before=game.workingCopies.get(record)!.revision;
    target.click();target.value='选择目标测试';
    target.dispatchEvent(new Event('input',{bubbles:true}));
    expect(game.workingCopies.get(record)!.revision).toBe(before);
    root.querySelector<HTMLButtonElement>('[data-nv-key="destination"] [data-nv-pick]')!.click();
    expect(document.querySelector<HTMLInputElement>('.nv-picker input')?.value).toBe('选择目标测试');
    document.querySelector<HTMLButtonElement>('.nv-picker [data-row="0"]')!.click();
    document.querySelector<HTMLButtonElement>('.nv-picker .modal-close')!.click();
    expect(game.workingCopies.get(record)!.revision).toBe(before);
    expect(target.value).toBe(b);
    target.click();target.value=c;target.dispatchEvent(new Event('input',{bubbles:true}));
    document.querySelector<HTMLButtonElement>('.nv-quick [data-hit="0"]')!.click();refresh();
    expect(game.workingCopies.get(record)!.revision).toBe(before+1);
    const mode = root.querySelector<HTMLSelectElement>('[data-neo-field="transferMode"]')!;
    mode.value='insert';
    mode.dispatchEvent(new Event('change',{bubbles:true}));
    const result=await readWorkingProject(game.workingCopies.get(record)!);
    const updated=result.definitions.find(row=>row.table==='stories'&&row.key===a)!.value as StoryDef;
    expect(updated.nodes).toEqual([transfer('call-1', b), {id:'call-2',type:'transfer',transfer:{mode:'insert',storyId:c}}, transfer('missing-call',missing)]);
  }finally{
    ctrl?.destroy();game.dispose();editorLayout.setNeo(old.neo);root.remove();localStorage.clear();await store.close();vi.unstubAllGlobals();
  }
},35_000);
