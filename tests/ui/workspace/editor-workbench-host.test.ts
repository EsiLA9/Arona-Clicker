// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {mountEditorWorkbench,type WorkbenchHostPort} from '../../../src/ui/workspace/editor-workbench-host';
it('retires a partially attached workbench shell and permits a fresh mount on the same root',()=>{
  const root=document.createElement('main');root.innerHTML='<div data-editor-workspace><button data-editor-workspace-action="close" data-editor-instance="record">close</button></div>';
  const shell=root.firstElementChild as HTMLElement,button=shell.querySelector('button')!;
  const release=vi.fn(),close=vi.fn();
  const port:WorkbenchHostPort={
    root,reflect:vi.fn(),ownsCommand:()=>false,dispatchCommand:vi.fn(),guardRibbon:()=>true,rememberFocus:vi.fn(),
    observePack:()=>release,observeWorld:()=>{throw new Error('partial observe');},changed:vi.fn(),layoutBinding:()=>({}),
    closeInstance:close,activateInstance:vi.fn(),hasPending:()=>false,pendingAction:vi.fn(),locateInstance:vi.fn(),openDefinitions:vi.fn(),
    directory:vi.fn(),home:vi.fn(),review:vi.fn(),packRecord:vi.fn(),tool:()=>undefined,explorer:()=>undefined,activateExplorer:()=>false,
    restoreExplorerScroll:vi.fn(),exit:vi.fn(),semanticReference:vi.fn(),returnLocation:vi.fn(),duplicateOrLocate:vi.fn(),resource:vi.fn(),
  };
  const first=new AbortController();expect(()=>mountEditorWorkbench(shell,port,first)).toThrow('partial observe');
  expect(first.signal.aborted).toBe(true);expect(release).toHaveBeenCalledTimes(1);
  button.click();expect(close).not.toHaveBeenCalled();
  const second=new AbortController();mountEditorWorkbench(shell,{...port,observeWorld:()=>[],observePack:()=>undefined},second);
  button.click();expect(close).toHaveBeenCalledTimes(1);expect(close).toHaveBeenCalledWith('record');
  second.abort();button.click();expect(close).toHaveBeenCalledTimes(1);
});
