// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {ModalManager} from '../../../src/ui/interaction/modal';
import {openNeoValueExpression} from '../../../src/ui/workspace/neo-value-expression';
import {PackWorkingCopies,workingFileText,type PackWorkingCopy} from '../../../src/data-services/datapack/working-copy';
import {changeWorkingMember} from '../../../src/data-services/datapack/working-members';
import type {UIContext} from '../../../src/ui/runtime/context';
import type {ValueExpression} from '../../../src/engine/contracts/expression';

it('edits the real expression tree atomically; invalid input, cancel, stale revision and sibling content stay protected',async()=>{
  const id='test:funclet:a',calc:ValueExpression={type:'mul',left:{type:'const',value:2},right:{type:'value',value:{type:'value',source:'res',params:{resource:'credit'}}}};
  const original={id,description:'不相关说明',params:[{name:'n',type:'number'}],calc};
  const other={id:'test:funclet:b',description:'other',params:[],calc:{type:'const',value:10}};
  const file={path:'content.json',content:JSON.stringify({funcletDefs:[original,other]})};
  let stored:PackWorkingCopy|undefined;
  const copies=new PackWorkingCopies();
  const io={loadWorkingCopies:async()=>[stored??{baseline:[file],originalId:'base',recordId:'author',source:'generated' as const,revision:1,changes:{}}],saveWorkingCopy:async(c:PackWorkingCopy)=>{stored=c;}};
  await copies.restore(io);
  const get=()=>copies.get('author')!;
  const read=(copy=get())=>JSON.parse(workingFileText(copy,file)).funcletDefs;
  const addr={table:'funcletDefs' as const,id,path:file.path};
  const ctx={escapeHtml:(s:unknown)=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')} as UIContext;
  const trigger=document.body.appendChild(document.createElement('button'));
  const modal=new ModalManager();
  const opened=get();
  let panel!:HTMLElement;
  const open=()=>{const lease=get();panel=openNeoValueExpression(ctx,trigger,read(lease)[0].calc,{
    modal,choices:table=>table==='resourceDefinitions'?[{value:'credit',label:'信用点'},{value:'gem',label:'青辉石'}]:[],
    funclet:()=>undefined,
    commit(value){try{changeWorkingMember(copies,lease,addr,{kind:'set',field:'calc',value});return undefined;}catch(e){return String(e);}}
  });};
  const input=(path:string,field:string,val:string)=>{
    const el=panel.querySelector<HTMLInputElement|HTMLSelectElement>('[data-neo-expr-path="'+path+'"][data-neo-expr-field="'+field+'"]')!;
    el.value=val;el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  };
  const save=()=>panel.querySelector<HTMLButtonElement>('[data-modal-action="accept-expression"]')!.click();
  try{
    open();input('root.left','value','oops');save();
    expect(panel.querySelector('[data-neo-expr-error]')?.textContent).toContain('无效');expect(get()).toBe(opened);
    input('root.left','value','-3');input('root.right','resource','gem');save();
    expect(read()[0]).toEqual({...original,calc:{type:'mul',left:{type:'const',value:-3},right:{type:'value',value:{type:'value',source:'res',params:{resource:'gem'}}}}});
    expect(read()[1]).toEqual(other);
    open();input('root','type','clamp');input('root.expr','value','4');input('root.min','value','-2');input('root.max','value','7');save();
    expect(read()[0].calc).toEqual({type:'clamp',expr:{type:'const',value:4},min:{type:'const',value:-2},max:{type:'const',value:7}});
    open();input('root','type','value');input('root','source','res');save();
    expect(panel.querySelector('[data-neo-expr-error]')?.textContent).toContain('引用不可用');
    modal.close();expect(read()[0].calc.type).toBe('clamp');
    open();input('root','type','const');input('root','value','0');
    changeWorkingMember(copies,get(),addr,{kind:'set',field:'description',value:'other revision'});save();
    expect(panel.querySelector('[data-neo-expr-error]')?.textContent).toContain('修订');expect(read()[0].calc.type).toBe('clamp');
    modal.close();await copies.flush(get());
    const reopened=new PackWorkingCopies();await reopened.restore(io);
    expect(read(reopened.get('author')!)).toEqual(read());
  }finally{modal.close();trigger.remove();vi.restoreAllMocks();}
});
