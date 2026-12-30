// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {PackWorkingCopies,workingFileText,type PackWorkingCopy} from '../../../src/data-services/datapack/working-copy';
import {changeWorkingMember} from '../../../src/data-services/datapack/working-members';
import {renderNeoCultivateCurve,bindNeoCultivateCurve} from '../../../src/ui/workspace/neo-cultivate-curve';
import {resolveCurve,expToNext} from '../../../src/arona-clicker/services/progression/cultivate-system';
import type {UIContext} from '../../../src/ui/runtime/context';

it('keeps absent curve defaults distinct from explicit numbers, rejects invalid and stale writes, preserves step order and original expression',async()=>{
 const id='test:cultivatecurve:sample',bonus={type:'add',left:{type:'const',value:1},right:{type:'const',value:2}},initial={id,maxLevel:3,levelBonusPerLevel:bonus};
 const sibling={id:'test:cultivatecurve:other',maxLevel:9,expTable:[20,40]},baseline=[{path:'content.json',content:JSON.stringify({cultivateCurves:[initial,sibling]})}];
 let stored:PackWorkingCopy|undefined;const io={loadWorkingCopies:async()=>[stored??{baseline,originalId:'base',recordId:'edit',source:'generated' as const,revision:1,changes:{}}],saveWorkingCopy:async(c:PackWorkingCopy)=>{stored=c;}};
 const copies=new PackWorkingCopies();await copies.restore(io);const get=()=>copies.get('edit')!;
 const read=(copy=get())=>JSON.parse(workingFileText(copy,baseline[0]));const address={table:'cultivateCurves' as const,id,path:'content.json'};
 const ctx={escapeHtml:(v:unknown)=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')} as UIContext;
 const root=document.body.appendChild(document.createElement('main'));let scope:AbortController|undefined;
 const mount=(editable:boolean)=>{scope?.abort();scope=new AbortController();const copy=get(),row=read(copy).cultivateCurves[0];root.innerHTML=renderNeoCultivateCurve(ctx,row,editable);if(editable)bindNeoCultivateCurve(root,scope.signal,row,(field,value)=>{
   try{changeWorkingMember(copies,copy,address,(value===undefined?{kind:'clear',field}:{kind:'set',field,value}) as never);return undefined;}catch(error){return String(error);}
 });};
 const click=(selector:string)=>root.querySelector<HTMLButtonElement>(selector)!.click();
 const input=(selector:string,value:string,change=true)=>{const node=root.querySelector<HTMLInputElement>(selector)!;node.value=value;if(change)node.dispatchEvent(new Event('change',{bubbles:true}));return node;};
 try{
  mount(true);expect(root.textContent).toContain('运行时默认值');expect(root.querySelector('[data-editor-key="field:levelBonusPerLevel"]')?.getAttribute('data-neo-hint')).toContain('目前仅支持常量编辑');expect(root.querySelector('[data-neo-curve-field="levelBonusPerLevel"]')).toBeNull();
  const before=get();input('[data-neo-curve-field=maxLevel]','0');expect(get()).toBe(before);
  expect(()=>changeWorkingMember(copies,get(),address,{kind:'set',field:'maxLevel',value:0})).toThrow();
  expect(()=>changeWorkingMember(copies,get(),address,{kind:'set',field:'expTable',value:[-1]})).toThrow();
  expect(()=>changeWorkingMember(copies,get(),address,{kind:'set',field:'starCost',value:[1.25]})).toThrow();
  click('[data-neo-curve-define=expTable]');expect(read().cultivateCurves[0].expTable).toEqual(resolveCurve(initial as never).expTable);
  // A stale control must not be able to mutate the accepted newer copy.
  input('[data-neo-curve-field=maxLevel]','4');expect(read().cultivateCurves[0].maxLevel).toBe(3);
  mount(true);input('[data-neo-curve-table=expTable][data-neo-curve-index="0"]','0');expect(read().cultivateCurves[0].expTable[0]).toBe(0);
  mount(true);click('[data-neo-curve-clear=expTable]');expect(read().cultivateCurves[0]).not.toHaveProperty('expTable');
  mount(true);click('[data-neo-curve-define=starCost]');expect(read().cultivateCurves[0].starCost).toEqual([]);
  mount(true);input('[data-neo-curve-append-value=starCost]','3',false);click('[data-neo-curve-append=starCost]');expect(read().cultivateCurves[0].starCost).toEqual([3]);
  mount(true);input('[data-neo-curve-field=starMax]','0');expect(read().cultivateCurves[0].starMax).toBe(0);
  mount(true);click('[data-neo-curve-pop=starCost]');expect(read().cultivateCurves[0].starCost).toEqual([]);
  mount(true);click('[data-neo-curve-clear=starMax]');expect(read().cultivateCurves[0]).not.toHaveProperty('starMax');
  mount(true);click('[data-neo-curve-clear=starCost]');expect(read().cultivateCurves[0]).toEqual(initial);
  mount(false);expect(root.querySelector('[data-neo-curve-clear],[data-neo-curve-append],[data-neo-curve-define]')).toBeNull();expect(root.querySelector<HTMLInputElement>('[data-neo-curve-field=maxLevel]')?.disabled).toBe(true);
  expect(read().cultivateCurves[1]).toEqual(sibling);await copies.flush(get());const reopened=new PackWorkingCopies();await reopened.restore(io);expect(read(reopened.get('edit')!).cultivateCurves).toEqual([initial,sibling]);
  expect(expToNext(resolveCurve({...initial,expTable:[0]} as never),1)).toBe(0);expect(expToNext(resolveCurve({...initial,expTable:[0]} as never),2)).toBe(Infinity);
 }finally{scope?.abort();root.remove();}
});
