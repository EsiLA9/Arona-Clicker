// @vitest-environment happy-dom
import {afterEach,expect,it,vi} from 'vitest';
import type {ThemeInput} from '../../../src/arona-clicker/services/presentation/next-theme-input';
import type {GameReadModel} from '../../../src/arona-clicker/contracts/runtime/runtime';
import {NextThemeSession,type NextThemeSessionHost} from '../../../src/ui/controller/next-theme-session';
import {NextPipeline} from '../../../src/ui/controller/next-pipeline';
import type {RenderPlan} from '../../../src/ui/presentation/next-render-plan';
import {createNextUIContext} from '../../../src/ui/runtime/context';
import {collectNextConsumerPlans,ConsumerThemeCache} from '../../../src/ui/presentation/next-consumer-bindings';

const destroy:Array<()=>void>=[];
afterEach(()=>{while(destroy.length)destroy.pop()!();vi.restoreAllMocks();});
function fixture(){
 const root=document.body.appendChild(document.createElement('main')),canvas=document.body.appendChild(document.createElement('div'));
 canvas.id='ui-background-layer';
 root.innerHTML='<section class="workspace-column" data-column-instance="one" data-column-slot="right" data-next-host-id="same" data-ui-host-intent="structure" style="position:sticky"><div class="presentation-host-content"><div class="workspace-column__slot" data-workspace-surface="none"><input id="input" value="unchanged"><span data-next-host-id="caption" data-ui-host-intent="body" data-next-ink="body">Text</span></div></div></section><article data-next-host-id="other" data-ui-host-intent="card">Neighbour</article>';
 const game={registry:{colorGroups:new Map()},getView:()=>({}),pics:{urlOf:()=>undefined,onChanged:()=>()=>{}}} as unknown as GameReadModel;
 const toast=vi.fn(),ctrl={nextTheme:true};let themeSource='';
 const host:NextThemeSessionHost={root,game,nextActive:()=>ctrl.nextTheme,editorInput:()=>undefined,hasEditorTheme:()=>false,currentScene:()=>({owner:null}),
   selector:()=>({kind:'init'}),isSelectorMounted:()=>false,contentRevision:()=>0,previewInput:()=>undefined,syncEditorControls:()=>{},
   modal:{owns:()=>false,closeIfOriginLost:()=>{},presentationOpener:()=>undefined},
   tool:{panel:()=>undefined,checkpoint:()=>()=>{},publish:()=>{}},getSource:()=>themeSource,setSource:source=>{themeSource=source;},reportError:toast};
 const session=new NextThemeSession(host);
 const input:ThemeInput={display:{viewId:session.viewId,mode:'game',contentRevision:'a',sessionRevision:0},sourceKind:'test',groups:new Map(),issues:[],fieldMaps:[],components:[]};
 vi.spyOn(session,'readScene').mockImplementation(()=>input);session.refresh();
 destroy.push(()=>{session.dispose();root.remove();canvas.remove();document.documentElement.removeAttribute('data-theme-next');});
 const full=()=>collectNextConsumerPlans(root,createNextUIContext(game,input,undefined,undefined,undefined,undefined,new ConsumerThemeCache()),undefined,{root:document.documentElement,canvas,placements:[
  {host:document.documentElement,hostId:'global',instanceId:'root',intent:'scope',kind:'root',independent:true},
  {host:canvas,hostId:'global',instanceId:'canvas',intent:'canvas',kind:'root',logicalParent:document.documentElement}]});
 function compare(){
   for(const expected of full()){
     const actual=session.receipt(expected.host);expect(actual?.control?.key).toEqual(expected.node.key);
     expect(actual?.control?.backingParent).toEqual(expected.node.backingParent);
     expect(actual?.control?.styleParent).toEqual(expected.node.styleParent);
     expect(actual?.samples).toEqual(expected.samples);expect(actual?.hasOutput).toBe(!!expected.plan);
     expect(actual?.plan?.styles).toEqual(expected.plan?.styles);expect(actual?.plan?.vars).toEqual(expected.plan?.vars);
   }
 }
 return {root,canvas,ctrl,toast,session,compare};
}
it('senses changes on the same frame and inner slot, retaining focus, ink and unrelated writer identity',async()=>{
 const {root,toast,session,compare}=fixture();
 const outer=root.querySelector<HTMLElement>('section')!,caption=root.querySelector<HTMLElement>('span')!,other=root.querySelector<HTMLElement>('article')!,input=root.querySelector('input')!;
 const idle=session.receipt(other)!.plan,slot=root.querySelector<HTMLElement>('.workspace-column__slot')!;
 input.focus();input.setSelectionRange(1,4);compare();
 for(let i=0;i<3;i++){
   slot.setAttribute('data-workspace-surface','panel');session.refresh();
   expect(session.receipt(outer)?.hasOutput).toBe(true);expect(session.receipt(caption)?.control?.backingParent).toEqual(session.receipt(outer)?.control.key);
   compare();slot.setAttribute('data-workspace-surface','none');session.refresh();
   expect(session.receipt(outer)?.hasOutput).toBe(false);expect(outer.hasAttribute('data-next-surface')).toBe(false);
   expect(outer.style.position).toBe('sticky');expect(session.receipt(other)?.plan).toBe(idle);compare();
 }
 expect(document.activeElement).toBe(input);expect(input.value).toBe('unchanged');expect(input.selectionStart).toBe(1);
 // Templates rebuild business markup, not the old writer's paint markers and leased rule attributes.
 const newSlot=document.createElement('div');newSlot.className='workspace-column__slot';newSlot.dataset.workspaceSurface='panel';
 newSlot.innerHTML='<input id="input" value="unchanged"><span data-next-host-id="caption" data-ui-host-intent="body" data-next-ink="body">Text</span>';
 slot.replaceWith(newSlot);session.refresh();
 expect(session.receipt(outer)?.hasOutput).toBe(true);expect(session.receipt(caption)).toBeUndefined();
 const replacement=newSlot.querySelector<HTMLElement>('span')!;expect(session.receipt(replacement)?.control?.backingParent).toEqual(session.receipt(outer)?.control.key);compare();
 replacement.setAttribute('data-ui-host-intent','icon');replacement.setAttribute('data-next-ink','icon');session.refresh();
 expect(session.receipt(replacement)?.plan?.authority).toMatchObject({kind:'content',part:'icon'});
 expect(session.receipt(replacement)?.parts).toEqual([]);compare();expect(toast).not.toHaveBeenCalled();
});
it('does not revive removed ownership from a queued refresh after leaving Next',async()=>{
 const {root,session,ctrl,toast}=fixture();const outer=root.querySelector<HTMLElement>('section')!;
 outer.dataset.uiHostIntent='panel';session.handToLegacy(()=>{});ctrl.nextTheme=false;
 await new Promise(r=>setTimeout(r,25));expect(session.receipt(outer)).toBeUndefined();expect(outer.hasAttribute('data-next-rule')).toBe(false);expect(toast).not.toHaveBeenCalled();
 ctrl.nextTheme=true;session.refresh();expect(session.receipt(outer)?.hasOutput).toBe(true);
});
it('restores the previous owner even if a different candidate takes its part and fails before that owner is visited',()=>{
 const a=document.createElement('section'),b=document.createElement('section');let owner:HTMLElement|null=null;
 const p=(id:string)=>({key:{viewId:'v',hostId:id,instanceId:id},fingerprint:id} as RenderPlan);
 const writer=new NextPipeline((host,plan)=>{owner=host;if(plan.fingerprint==='failed')throw Error('after part transfer');},host=>{if(owner===host)owner=null;});
 writer.commit(writer.prepare('old',[{host:a,plan:p('old')}]));
 expect(()=>writer.replace('new',[{host:b,plan:p('failed')}],new Set([a]))).toThrow('after part transfer');
 expect(owner).toBe(a);expect(writer.receipt(a)?.inputRevision).toBe('old');expect(writer.receipt(b)).toBeUndefined();
 expect(writer.replace('retry',[{host:b,plan:p('retry')}],new Set([a]))).toBe(true);expect(owner).toBe(b);writer.dispose();
});

it('leaves ordinary author CSS and class edits alone instead of watching the whole document',async()=>{
 const {root,session,toast}=fixture(),host=root.querySelector<HTMLElement>('section')!;
 const before=session.receipt(host)?.epoch,work={...session.work};
 host.style.setProperty('border-inline-start','3px solid #ff7744','important');host.classList.add('authored-layout');
 await new Promise(r=>setTimeout(r,20));
 expect(host.style.getPropertyPriority('border-inline-start')).toBe('important');
 expect(session.receipt(host)?.epoch).toBe(before);expect(session.work.writerCalls).toBe(work.writerCalls);
 expect(session.work.scheduled).toBe(work.scheduled);expect(toast).not.toHaveBeenCalled();
});
