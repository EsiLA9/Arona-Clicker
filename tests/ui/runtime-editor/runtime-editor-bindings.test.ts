// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {bindRuntimeSubmitActions} from '../../../src/ui/runtime-editor/action-bindings';
import {createRuntimeDatapackEditorState} from '../../../src/ui/runtime-editor/state';

it('submits a retained form only once and hands it to the latest scope on rebinding',()=>{
  const root=document.body.appendChild(document.createElement('main'));
  root.innerHTML='<button data-runtime-editor-create-spot>保存 Spot</button>';
  const editor=createRuntimeDatapackEditorState('base:area:main');editor.modName='draft';editor.displayName='Draft';
  const saveOld=vi.fn(()=>true),saveCurrent=vi.fn(()=>true);
  const port={editor:()=>editor,writeReady:()=>true,readModFields:()=>false,loadedNames:()=>new Set<string>(),
    runtimeMod:()=>undefined,toast:vi.fn(),openMod:vi.fn(),refreshCreate:vi.fn(),openEditor:vi.fn(),saveSpot:saveOld,saveDefinition:()=>true};
  bindRuntimeSubmitActions(port,root);
  bindRuntimeSubmitActions({...port,saveSpot:saveCurrent},root);
  const button=root.querySelector('button')!;button.click();
  root.remove();button.click();
  expect(saveOld).not.toHaveBeenCalled();expect(saveCurrent).toHaveBeenCalledTimes(1);
});

it('keeps topology owner checks and only appends once after retained-form rebinding',async()=>{
  const {bindRuntimeAreaTopologyActions}=await import('../../../src/ui/runtime-editor/world-form-bindings');
  const root=document.createElement('main');
  root.innerHTML='<input data-runtime-area-topology-area value="base:area:target"><select data-runtime-area-topology-type><option value="twoWay">twoWay</option></select><button data-runtime-area-topology-add>add</button>';
  const editor=createRuntimeDatapackEditorState('base:area:main');editor.modName='draft';editor.selectedContentKind='areas';
  editor.formDraft={idName:'origin',initId:'base:init:a',topology:[]};
  const reopen=vi.fn();
  let owner='base:init:b';
  const port={editor:()=>editor,stashDefinition:vi.fn(),initProblems:()=>[],openDefinition:reopen,
    registryArea:()=>({initId:owner}),authoringAreas:()=>[]};
  bindRuntimeAreaTopologyActions(port,root);bindRuntimeAreaTopologyActions(port,root);
  const button=root.querySelector('button')!;button.click();
  expect(editor.error).toContain('拓扑连接必须属于同一 Init');
  expect(editor.formDraft?.topology).toEqual([]);expect(reopen).toHaveBeenCalledTimes(1);
  owner='base:init:a';button.click();
  expect(editor.formDraft?.topology).toEqual([{areaId:'base:area:target',type:'twoWay'}]);expect(reopen).toHaveBeenCalledTimes(2);
});
