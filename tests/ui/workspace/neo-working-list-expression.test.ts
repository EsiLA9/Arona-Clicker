// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {ModalManager} from '../../../src/ui/interaction/modal';
import {openWorkingListDialog} from '../../../src/ui/workspace/working-list-controls';
import type {UIContext} from '../../../src/ui/runtime/context';
const ctx={escapeHtml:(v:unknown)=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')} as UIContext;
const choices=(kind:string)=>kind==='resource'?[{value:'credit',label:'信用点'}]:[];
const cost=(v:number)=>({type:'resource',resourceId:'credit',amount:{type:'const',value:v}});
const button=(panel:HTMLElement,query:string)=>panel.querySelector<HTMLButtonElement>(query)!;
const input=(panel:HTMLElement,query:string,value:string)=>{
 const el=panel.querySelector<HTMLInputElement|HTMLSelectElement>(query)!;el.value=value;el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
};
it('edits a nested amount without closing or committing the parent list; parent cancel/navigation releases the child',()=>{
 const trigger=document.body.appendChild(document.createElement('button')),modal=new ModalManager();let result:unknown;
 const open=()=>openWorkingListDialog(modal,ctx,trigger,{kind:'payment-cost',label:'购买费用',path:'costs',original:[cost(2),cost(3)],choices,neo:true,commit:value=>{result=value;return undefined;}});
 try{
  let panel=open();input(panel,'[data-working-list-row="0"] [data-working-list-field="amount"]','7');
  button(panel,'[data-working-list-row="1"] [data-working-list-expression]').click();
  expect(panel.isConnected).toBe(true);
  const child=[...document.querySelectorAll<HTMLElement>('.modal-panel')].at(-1)!;
  expect(child).not.toBe(panel);
  input(child,'[data-neo-expr-path="root"][data-neo-expr-field="type"]','add');
  input(child,'[data-neo-expr-path="root.left"][data-neo-expr-field="value"]','4');
  input(child,'[data-neo-expr-path="root.right"][data-neo-expr-field="value"]','6');
  button(child,'[data-modal-action="accept-expression"]').click();
  expect(child.isConnected).toBe(false);expect(panel.isConnected).toBe(true);expect(result).toBeUndefined();
  expect(panel.querySelector<HTMLInputElement>('[data-working-list-row="0"] [data-working-list-field="amount"]')?.value).toBe('7');
  button(panel,'[data-modal-action="commit-working-list"]').click();
  expect(result).toEqual([cost(7),{...cost(0),amount:{type:'add',left:{type:'const',value:4},right:{type:'const',value:6}}}]);
  result=undefined;panel=open();button(panel,'[data-working-list-row="1"] [data-working-list-expression]').click();modal.closeForNavigation();
  expect(document.querySelectorAll('.modal-panel')).toHaveLength(0);expect(result).toBeUndefined();
 }finally{modal.dispose();trigger.remove();}
});
it('uses the actual milestone operation ownership table, never allowing unsupported effects to reach commit',()=>{
 const trigger=document.body.appendChild(document.createElement('button')),modal=new ModalManager();let commits=0;
 try{
  const panel=openWorkingListDialog(modal,ctx,trigger,{kind:'effect',label:'监听效果',path:'then',original:[{op:'travelToArea',target:'area',value:0}],choices,neo:true,milestoneOnly:true,commit:()=>{commits++;return undefined;}});
  const op=panel.querySelector<HTMLSelectElement>('[data-working-list-field="op"]')!;
  expect([...op.options].filter(x=>x.value==='travelToArea')).toHaveLength(1);
  expect([...op.options].some(x=>x.value==='setSpotMaxLevel')).toBe(false);
  button(panel,'[data-modal-action="commit-working-list"]').click();expect(commits).toBe(0);
  expect(panel.querySelector('[data-working-list-error]')?.textContent).toContain('该领域');
  input(panel,'[data-working-list-field="op"]','addResource');
  input(panel,'[data-working-list-field="target"]','credit');
  input(panel,'[data-working-list-field="value"]','2');
  button(panel,'[data-modal-action="commit-working-list"]').click();expect(commits).toBe(1);
 }finally{modal.dispose();trigger.remove();}
});
