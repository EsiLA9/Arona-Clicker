// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {ModalManager} from '../../../src/ui/interaction/modal';
import {NextPipeline} from '../../../src/ui/controller/next-pipeline';
import {compilePlan} from '../../../src/ui/presentation/next-render-plan';
import {makeConsumerTheme} from '../../../src/ui/presentation/next-consumer-bindings';
import type {UIContext} from '../../../src/ui/runtime/context';
function harness(){
 const opener=document.createElement('button');document.body.append(opener);opener.focus();
 const wm=new ModalManager(),writer=new NextPipeline(),ctx={game:{pics:{urlOf:()=>undefined}}} as unknown as UIContext;
 const next=makeConsumerTheme(ctx,{display:{viewId:'tx',contentRevision:'1',sessionRevision:1},groups:new Map()});
 const p=(id:string)=>compilePlan(next.resolveHost({viewId:'tx',hostId:'header.button',instanceId:id},undefined));
 writer.commit(writer.prepare('base',[{host:opener,plan:p('launch')}]));
 let last:HTMLElement|undefined,closed=0,actions=0;
 const open=(fault='')=>wm.open({title:'test',body:'<button data-modal-action="draw">draw</button>',presentationOpener:()=>opener,onAction:()=>{actions++;},onClose:()=>{closed++;},
   mount:staged=>{
     if(fault==='capability'||fault==='binding')throw Error(fault);
     const original=staged.panel.setAttribute.bind(staged.panel);let armed=true;if(fault==='write')staged.panel.setAttribute=(name,value)=>{if(armed){armed=false;throw Error('write');}return original(name,value);};
     const retired=new Set(last?[last]:[]);writer.replace('candidate',[{host:staged.root,plan:p('overlay')},{host:staged.panel,plan:p('panel')}],retired,()=>{staged.publish();if(fault==='publish')throw Error('publish');});last=staged.panel;
   }});
 return {wm,writer,opener,open,stats:()=>({closed,actions}),dispose:()=>{wm.dispose();writer.dispose();opener.remove();}};
}
it.each([false,true])('failed staged mounts restore active panel/stack/focus; retry acts once (replace=%s)',replace=>{
 const h=harness();try{
 const prior=replace?h.open():undefined;const active=document.activeElement;
 for(const failure of ['capability','binding','write','publish']){expect(()=>h.open(failure)).toThrow();expect(h.stats().closed).toBe(0);
 expect(h.wm.isOpen()).toBe(replace);expect(document.activeElement).toBe(active);expect(document.querySelectorAll('.app-modal')).toHaveLength(replace?1:0);
 if(prior){expect(h.writer.receipt(prior)?.plan.key.instanceId).toBe('panel');expect(h.wm.isTop(prior)).toBe(true);}}
 const current=h.open();current.querySelector<HTMLButtonElement>('[data-modal-action]')!.click();expect(h.stats()).toEqual({closed:replace?1:0,actions:1});expect(h.writer.receipt(current)).toBeDefined();
 }finally{h.dispose();}
});
