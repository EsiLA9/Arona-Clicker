// @vitest-environment happy-dom
import {it,expect,vi} from 'vitest';
import {openMapNodeIdentity} from '../../../src/ui/workspace/neo-map-node-identity';
import {ModalManager} from '../../../src/ui/interaction/modal';
import type {UIContext} from '../../../src/ui/runtime/context';
import type {EntityWorkbenchActions} from '../../../src/ui/workspace/entity-sources';
import type {NeoMapNodeEditor} from '../../../src/ui/workspace/neo-map-node-edit';

it('uses common identity review and refuses changed reference impact before modifying',async()=>{
  const modal=new ModalManager(),trigger=document.createElement('button');document.body.append(trigger);
  const ctx={escapeHtml:(s:string)=>s} as UIContext;
  const ctrl={captureView:()=>()=>true,files:{modal}} as unknown as EntityWorkbenchActions;
  let external:string[]=[];
  const rename=vi.fn(),select=vi.fn();
  const editor={map:{id:'m:graph:x',name:'X',type:'atlas',nodes:[{id:'a',position:{x:0,y:0}}],edges:[]},path:'map.json',
    generation:()=>0,writable:()=>true,referenceImpact:()=>({edges:[],local:[],external}),rename} as unknown as NeoMapNodeEditor;
  openMapNodeIdentity(ctx,ctrl,editor,'rename',trigger,'a',select);
  const input=document.querySelector<HTMLInputElement>('[data-map-node-id]')!;
  const confirm=document.querySelector<HTMLButtonElement>('[data-modal-action="confirm-map-node-id"]')!;
  expect(confirm.disabled).toBe(true);
  input.value='b';input.dispatchEvent(new Event('input'));
  expect(confirm.disabled).toBe(false);
  external=['External declaration'];
  confirm.click();
  await Promise.resolve();await Promise.resolve();
  expect(rename).not.toHaveBeenCalled();expect(select).not.toHaveBeenCalled();
  modal.close();trigger.remove();
});
