 // @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import { createWorldCommonEdits } from '../../src/ui/runtime-editor/create-world-common-edits';
import type { WorldEditAccess,OpenWorldList } from '../../src/ui/runtime-editor/world-edit-ports';
import type { AuthorFileView } from '../../src/ui/workspace/author-view-contracts';
import type { UIContext } from '../../src/ui/runtime/context';

it('rechecks the author asset at payment commit, without opening a new writer',()=>{
  const credit='base:resource:credit', item='other:item:sample';
  const original=[{id:'buy',costs:[{type:'resource',resourceId:credit,amount:{type:'const',value:2}}]},{id:'alternate',costs:[]}];
  const working={copy:{recordId:'working',revision:4},table:'spots',path:'spot.json',pointer:'/spots/0',value:{id:'base:spot:desk',purchaseOptions:original},hasPending:()=>undefined};
  const mutation=vi.fn();
  const access={workingFields:()=>working,signal:new AbortController().signal,editWorkingDefinitions:mutation,report:()=>{}} as unknown as WorldEditAccess;
  let saved:Parameters<OpenWorldList>[1]|undefined;
  const open:OpenWorldList=(_b,options)=>{saved=options;};
  let available=true,generation=1;
  const view=():AuthorFileView=>({generation,canWrite:()=>true,semanticReference:{resolve:(_tables,id)=>available||id===credit
    ?{kind:'one',content:{mod:'base',type:'items',id},owner:'working'}:{kind:'missing'}}});
  const button=document.body.appendChild(document.createElement('button'));
  button.dataset.neoWorldAmount='';
  button.dataset.workingList=JSON.stringify(['purchaseOptions',0,'costs']);
  try {
    const {editWorkingList}=createWorldCommonEdits({} as UIContext,access,()=> 'spot',undefined,open,view);
    editWorkingList(button);
    expect(saved?.neo).toBe(true);
    const amount=[{type:'item',itemId:item,amount:{type:'const',value:3}}];
    // Dependency changes without altering this Spot's own copy/revision.
    available=false;
    expect(saved?.commit(amount,false)).toContain('无法唯一定位');
    expect(mutation).not.toHaveBeenCalled();
    available=true;generation++;
    expect(saved?.commit(amount,false)).toContain('作者来源已变化');
    expect(mutation).not.toHaveBeenCalled();
    generation--;
    expect(saved?.commit(amount,false)).toBeUndefined();
    const changed=mutation.mock.calls[0][3][0];
    expect(JSON.parse(changed.raw)).toEqual([{id:'buy',costs:amount},original[1]]);
    expect(working.value.purchaseOptions).toEqual(original);
  }finally{button.remove();}
});
