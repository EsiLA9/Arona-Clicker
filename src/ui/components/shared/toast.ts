// UI notices only: player broadcasts, separate authoring feedback and developer stack.
// Neither surface executes a game command or owns a receipt.
export type ToastLevel = 'success' | 'error' | 'info';
type ToastKind = 'broadcast' | 'editor' | 'debug';
const PALETTE = ['--game-paper','--game-paper-ink','--game-paper-muted','--game-primary','--game-accent','--game-line','--game-shadow'];
const ICONS: Record<ToastLevel,string> = {
  success:'<path d="m5 12 4 4L19 6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  error:'<path d="M12 3 2.5 20h19L12 3ZM12 9v5m0 3h.01"/>',
};
let nextToastHost=0;

/** Render only the emphasis tags already supported by callers. Diagnostics are always text. */
function messageBody(text:string,plain:boolean):HTMLElement {
  const body=document.createElement('span');body.className='toast-copy';
  if(plain){body.textContent=text;return body;}
  const source=document.createElement('template');source.innerHTML=text;
  const append=(parent:Node,child:Node)=>{
    if(child.nodeType===Node.TEXT_NODE){parent.appendChild(document.createTextNode(child.textContent??''));return;}
    if(!(child instanceof HTMLElement))return;
    if(['B','STRONG','SMALL','BR'].includes(child.tagName)){
      const el=document.createElement(child.tagName.toLowerCase());parent.appendChild(el);
      for(const node of child.childNodes)append(el,node);
    } else for(const node of child.childNodes)append(parent,node);
  };
  for(const node of source.content.childNodes)append(body,node);
  return body;
}

export class ToastService {
  private container:HTMLElement|null=null;
  private stack:HTMLElement|null=null;
  private collapseButton:HTMLButtonElement|null=null;
  private collapsed=false;
  private readonly stackId=`toast-stack-${++nextToastHost}`;
  private readonly listeners=new AbortController();
  private readonly timers=new Set<ReturnType<typeof setTimeout>>();
  private owner?:string;

  constructor(private readonly kind:ToastKind='broadcast',private readonly scope?:()=>string,
    private readonly paletteSource?:()=>HTMLElement|null|undefined){}

  /** World-level broadcasts survive ordinary page navigation; never a different game. */
  sync():void{
    if(this.listeners.signal.aborted)return;
    if(this.scope){
      const owner=this.scope();
      if(this.owner!==undefined&&owner!==this.owner)this.clear();
      this.owner=owner;
    }
    if(this.container&&!this.container.hidden&&this.kind==='broadcast'){
      const source=this.paletteSource?.();
      if(source?.isConnected){
        const css=source.ownerDocument.defaultView?.getComputedStyle(source);
        if(css)for(const token of PALETTE){
          const value=css.getPropertyValue(token).trim();
          if(value)this.container.style.setProperty(token,value);else this.container.style.removeProperty(token);
        }
      }else for(const token of PALETTE)this.container.style.removeProperty(token);
    }
  }

  clear():void{
    for(const timer of this.timers)clearTimeout(timer);
    this.timers.clear();this.stack?.replaceChildren();this.updateVisibility();
  }

  dispose():void{
    if(this.listeners.signal.aborted)return;
    this.listeners.abort();this.clear();this.container?.remove();
    this.container=this.stack=this.collapseButton=null;
  }

  private later(run:()=>void,delay:number):void{
    if(this.listeners.signal.aborted)return;
    const timer=setTimeout(()=>{this.timers.delete(timer);if(!this.listeners.signal.aborted)run();},delay);
    this.timers.add(timer);
  }

  show(text:string,level:ToastLevel='info'):void {
    this.sync();
    // Only ordinary broadcast duplicates are merged. Scoped receipts remain independently withdrawable.
    if(this.stack&&[...this.stack.querySelectorAll<HTMLElement>('.toast-message:not(.toast-fade)')]
      .some(row=>row.dataset.notice===text&&row.dataset.level===level))return;
    this.showScoped(text,level);
  }

  showScoped(text:string,level:ToastLevel='info'):()=>void {
    if(this.listeners.signal.aborted)return ()=>{};
    this.sync();this.ensureContainer();
    const el=document.createElement('div');
    el.className=`toast-message toast-${level}`;el.dataset.notice=text;el.dataset.level=level;
    const icon=document.createElement('span');icon.className='toast-icon';
    icon.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[level]}</svg>`;
    el.append(icon,messageBody(text,this.kind==='debug'));
    this.stack!.append(el);this.clamp();this.updateVisibility();this.sync();
    this.later(()=>this.dismiss(el),this.kind==='debug'?6500:3200);
    return ()=>{el.remove();this.updateVisibility();};
  }

  /** Authoring/import operations can have explicit progress; they are not player receipts. */
  showProgress(text:string){
    if(this.listeners.signal.aborted)return {update:(_completed:number,_total:number)=>{},finish:(_message:string,_level:ToastLevel)=>{}};
    this.sync();this.ensureContainer();
    const el=document.createElement('div');el.className='toast-message toast-info toast-progress';
    const label=document.createElement('span');label.textContent=text;label.setAttribute('role','status');
    const progress=document.createElement('progress');progress.setAttribute('aria-label',text);
    el.append(label,progress);this.stack!.append(el);this.updateVisibility();
    return {
      update:(completed:number,total:number)=>{if(this.stack?.contains(progress)){progress.max=total;progress.value=completed;}},
      finish:(message:string,level:ToastLevel)=>{
        if(!this.stack?.contains(progress))return;
        progress.remove();label.textContent=message;el.className=`toast-message toast-${level} toast-progress-result`;
        this.clamp();this.updateVisibility();this.later(()=>this.dismiss(el),3200);
      },
    };
  }

  private ensureContainer():void{
    if(this.container)return;
    const layer=this.container=document.createElement('div');layer.className=`toast-layer toast-layer--${this.kind}`;
    const stack=this.stack=document.createElement('div');stack.id=this.stackId;stack.className='toast-stack';
    stack.setAttribute('role','status');stack.setAttribute('aria-live','polite');
    if(this.kind!=='broadcast'){
      const button=this.collapseButton=document.createElement('button');button.type='button';button.className='toast-collapse';
      button.setAttribute('aria-controls',this.stackId);
      button.addEventListener('click',()=>{this.collapsed=!this.collapsed;this.updateVisibility();},{signal:this.listeners.signal});
      layer.append(button);
    }
    layer.append(stack);document.body.append(layer);this.updateVisibility();
  }

  private dismiss(el:HTMLElement):void{
    if(!el.isConnected)return;
    el.classList.add('toast-fade');
    el.addEventListener('transitionend',()=>{el.remove();this.updateVisibility();},{once:true,signal:this.listeners.signal});
    this.later(()=>{el.remove();this.updateVisibility();},400);
  }

  private clamp():void{
    const items=this.stack?.querySelectorAll('.toast-message:not(.toast-fade,.toast-progress)')??[];
    const max=this.kind==='broadcast'?3:4;
    for(let i=0;i<items.length-max;i++)items[i].remove();
  }

  private updateVisibility():void{
    if(!this.container)return;
    const count=this.stack?.querySelectorAll('.toast-message:not(.toast-fade)').length??0;
    this.container.hidden=!(this.stack?.children.length);
    const button=this.collapseButton;
    if(button){
      this.container.classList.toggle('toast-collapsed',this.collapsed);
      button.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${this.collapsed?'m9 5 7 7-7 7':'m15 5-7 7 7 7'}"/></svg><span>${this.kind==='debug'?'诊断':'编辑反馈'} · ${count}</span>`;
      button.setAttribute('aria-expanded',String(!this.collapsed));
      button.title=this.collapsed?'展开通知':'收起通知';button.setAttribute('aria-label',button.title);
    }
  }
}
