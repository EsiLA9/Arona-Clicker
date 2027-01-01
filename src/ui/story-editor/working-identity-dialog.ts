import type { UIContext } from '../runtime/context';
import type { StoryDocumentSession } from './document-session';
import type { WorkingDeclarationReview } from './working-declaration-dialog';
import { neoLine,neoValue } from '../components/shared/neo-controls';

type WorkingTarget = NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>;
export type IdentityRequest = Readonly<{ name: string; destinationPath?: string }>;
export type IdentityPreview<T> = {state: 'ready'; text: string; plan: T}
  | {state: 'blocked' | 'noop'; text: string};

interface IdentityReview<T,Target extends {path:string}> {
  ctx: UIContext;
  trigger: HTMLElement;
  opened: Target;
  reviewChange: WorkingDeclarationReview<Target>;
  getPanel(): HTMLElement | undefined;
  kind: 'Story' | 'Entry' | 'Pic' | '节点' | 'View' | 'Theme';
  title?: string;
  ownerLabel?: string;
  mod: string;
  name: string;
  nameAttribute: string;
  planAttribute: string;
  actionName: string;
  destinationAttribute?: string;
  help: string;
  prepare(request: IdentityRequest): IdentityPreview<T> | Promise<IdentityPreview<T>>;
  commit(panel: HTMLElement, current: Target, canWrite: () => boolean, plan: T, request: IdentityRequest): Promise<void>;
  onClosed?(): void;
}

/** Shared author rename window: the host retains its own declaration plan and
 * business write port. Input and preview are only local until explicit confirm. */
export function reviewWorkingIdentityChange<T,Target extends {path:string}=WorkingTarget>(o: IdentityReview<T,Target>): void {
  const e=o.ctx.escapeHtml;
  let generation=0, closed=false, busy=false;
  let ready: {request: IdentityRequest; plan:T} | undefined;
  let input: HTMLInputElement | undefined, destination: HTMLInputElement | undefined;
  let confirm: HTMLButtonElement | undefined;
  let feedback: HTMLElement | undefined;
  const request=(): IdentityRequest=>({name:input?.value.trim()??'',destinationPath:destination?.value.trim()||undefined});
  const isCurrent=(panel:HTMLElement)=>!closed&&panel.isConnected&&o.getPanel()===panel;
  const equal=(a:IdentityRequest,b:IdentityRequest)=>a.name===b.name&&a.destinationPath===b.destinationPath;
  o.reviewChange(o.trigger, o.title??`更改 ${o.kind} ID`, `<div class="neo-fields">
      ${neoValue(o.ctx,'mod',o.ownerLabel??'所属 Mod ID',o.mod,'fixed')}
      ${neoLine(o.ctx,'story-id',o.kind+' ID 名称','edit',`<input ${o.nameAttribute} value="${e(o.name)}" autocomplete="off" spellcheck="false">`)}
      ${o.destinationAttribute
        ?neoLine(o.ctx,'destination','目标文件（可选）','edit',`<input ${o.destinationAttribute} placeholder="${e(o.opened.path)}" spellcheck="false">`)
        :neoValue(o.ctx,'destination','声明文件',o.opened.path,'fixed')}
    </div><p class="story-id-help">${e(o.help)}</p>
    <section class="story-id-review"><h3>引用检查</h3><div ${o.planAttribute} role="status">正在检查引用…</div></section>`,
    o.opened, async(panel,current,canWrite)=>{
      if(!ready||!equal(ready.request,request())||!isCurrent(panel))throw new Error('还没有可确认的改名计划。');
      const accepted=ready;
      busy=true;
      if(confirm)confirm.disabled=true;
      if(input)input.disabled=true;
      if(destination)destination.disabled=true;
      try{await o.commit(panel,current,canWrite,accepted.plan,accepted.request);}
      finally{
        busy=false;
        if(isCurrent(panel)){
          if(input)input.disabled=false;
          if(destination)destination.disabled=false;
          if(confirm)confirm.disabled=!ready;
        }
      }
    },o.actionName,()=>{
      closed=true;generation++;ready=undefined;o.onClosed?.();
    },'story-id-dialog');
  const panel=o.getPanel();
  if(!panel)return;
  input=panel.querySelector<HTMLInputElement>('['+o.nameAttribute+']')!;
  destination=o.destinationAttribute?panel.querySelector<HTMLInputElement>('['+o.destinationAttribute+']')!:undefined;
  confirm=panel.querySelector<HTMLButtonElement>('[data-modal-action="'+o.actionName+'"]')!;
  feedback=panel.querySelector<HTMLElement>('['+o.planAttribute+']')!;
  const update=()=>{
    if(busy||!isCurrent(panel))return;
    const ticket=++generation, next=request();
    ready=undefined;confirm!.disabled=true;
    feedback!.dataset.state='checking';feedback!.textContent='正在检查引用…';
    const accept=(result:IdentityPreview<T>)=>{
      if(ticket!==generation||!isCurrent(panel)||!equal(request(),next))return;
      feedback!.dataset.state=result.state;feedback!.textContent=result.text;
      if(result.state==='ready'){ready={request:next,plan:result.plan};confirm!.disabled=false;}
    };
    try{
      const result=o.prepare(next);
      // A synchronous plan remains synchronous for typing and confirmation.
      if(result instanceof Promise)void result.then(accept,error=>accept({state:'blocked',text:error instanceof Error?error.message:String(error)}));
      else accept(result);
    }catch(error){accept({state:'blocked',text:error instanceof Error?error.message:String(error)});}
  };
  input.addEventListener('input',update);
  destination?.addEventListener('input',update);
  input.focus({preventScroll:true});input.select();
  update();
}
