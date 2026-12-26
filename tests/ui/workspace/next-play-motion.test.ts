// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {NextPlayMotion,nextRippleGeometry} from '../../../src/ui/workspace/next-play-motion';

function deferred(){
  let resolve!:()=>void,reject!:(error:unknown)=>void;
  const promise=new Promise<void>((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
}
function fixture(){
  const root=document.createElement('main');document.body.append(root);
  root.innerHTML='<section data-next-motion-clip="left" data-box="0,0,320,520"><article id="old" data-next-motion-piece="old-card">Old student</article><article id="keep" data-next-motion-piece="same-card" style="view-transition-name:none !important"><button id="actual">Keep action</button></article></section><section data-next-motion-clip="center" data-box="320,0,680,520"></section>';
  const rect=vi.spyOn(Element.prototype,'getBoundingClientRect').mockImplementation(function(this:Element){
    if(this===root)return new DOMRect(0,0,window.innerWidth,window.innerHeight);
    const values=this.getAttribute('data-box')?.split(',').map(Number);
    if(values?.length===4)return new DOMRect(...values as [number,number,number,number]);
    return new DOMRect(20,90,140,50);
  });
  const hit=vi.spyOn(document,'elementFromPoint').mockReturnValue(null);
  let reduced=false;
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const match=vi.spyOn(window,'matchMedia').mockImplementation(()=>({...media,get matches(){return reduced;},addEventListener:()=>{},removeEventListener:()=>{}} as MediaQueryList));
  const native=Object.getOwnPropertyDescriptor(document,'startViewTransition');
  const active=Object.getOwnPropertyDescriptor(document,'activeViewTransition');
  const animationPrior=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'animate');
  const runs:{invoke:()=>void;ready:ReturnType<typeof deferred>;finished:ReturnType<typeof deferred>;updateDone:ReturnType<typeof deferred>;skip:ReturnType<typeof vi.fn>}[]=[];
  const start=vi.fn((callback:()=>void)=>{
    const ready=deferred(),finished=deferred(),updateDone=deferred(),skip=vi.fn();
    runs.push({invoke:()=>{try{callback();updateDone.resolve();}catch(error){updateDone.reject(error);}},ready,finished,updateDone,skip});
    return {ready:ready.promise,finished:finished.promise,updateCallbackDone:updateDone.promise,skipTransition:skip} as unknown as ViewTransition;
  });
  Object.defineProperty(document,'startViewTransition',{configurable:true,value:start,writable:true});
  Object.defineProperty(document,'activeViewTransition',{configurable:true,value:null,writable:true});
  const local=deferred(),localCancel=vi.fn();
  Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:vi.fn(()=>({finished:local.promise,cancel:localCancel}))});
  const motion=new NextPlayMotion(root);
  const name=(selector:string)=>root.querySelector<HTMLElement>(selector)?.style.getPropertyValue('view-transition-name');
  const style=()=>document.querySelector<HTMLStyleElement>('[data-next-play-transition-style]');
  const dispose=()=>{
    motion.dispose();root.remove();rect.mockRestore();match.mockRestore();hit.mockRestore();
    if(native)Object.defineProperty(document,'startViewTransition',native);else delete (document as Partial<Document>).startViewTransition;
    if(active)Object.defineProperty(document,'activeViewTransition',active);else Reflect.deleteProperty(document,'activeViewTransition');
    if(animationPrior)Object.defineProperty(HTMLElement.prototype,'animate',animationPrior);else delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  };
  return {root,motion,runs,start,name,style,local,localCancel,dispose,setReduced:(value:boolean)=>reduced=value};
}
const flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
const origin={x:40,y:100};
it('one screen-space circle covers the actual viewport corner',()=>{
  expect(nextRippleGeometry({x:10,y:20},{left:10,top:20,right:610,bottom:420,width:600,height:400})).toEqual({x:0,y:0,radius:724});
});
it('native snapshot precedes the single asynchronous projection; stable piece pairs and changed pieces enter/exit independently',async()=>{
  const f=fixture();
  try{
    const {root,motion,runs,name,style}=f;
    const old=root.querySelector<HTMLElement>('#old')!,keep=root.querySelector<HTMLElement>('#keep')!;
    const update=vi.fn(()=>{
      expect(motion.updating).toBe(true);old.remove();
      const created=document.createElement('article');created.id='new';created.dataset.nextMotionPiece='new-card';created.textContent='New student';
      root.firstElementChild!.append(created);
    });
    expect(motion.runWave(origin,update)).toBe(true);
    expect(motion.pending).toBe(true);expect(update).not.toHaveBeenCalled();
    const oldName=name('#old'),keepName=name('#keep');expect(oldName).toMatch(/^next-play-p\d+-\d+$/);expect(keepName).not.toBe('none');
    expect(root.textContent).toContain('Old student');expect(root.textContent).not.toContain('New student');
    runs[0].invoke();
    expect(update).toHaveBeenCalledOnce();expect(motion.pending).toBe(false);expect(motion.updating).toBe(false);
    expect(name('#keep')).toBe(keepName);const newName=name('#new');expect(newName).not.toBe(oldName);
    expect(style()?.textContent).toContain('next-play-root-reveal 380ms linear 85ms');
    expect(style()?.textContent).toContain('::view-transition-old('+oldName+'){animation:next-play-piece-out 115ms');
    expect(style()?.textContent).toContain('::view-transition-old('+keepName+'){opacity:0}');
    expect(style()?.textContent).toContain('::view-transition-new('+newName+'){animation:next-play-piece-in 145ms');
    expect(root.querySelector('#keep')).toBe(keep);
    runs[0].ready.resolve();runs[0].finished.resolve();await flush();
    expect(document.documentElement.hasAttribute('data-next-play-transition')).toBe(false);expect(style()).toBeNull();
    expect(keep.style.getPropertyValue('view-transition-name')).toBe('none');expect(keep.style.getPropertyPriority('view-transition-name')).toBe('important');
    expect(name('#new')).toBe('');
  }finally{f.dispose();}
});
it('retains the same ledger DOM and snapshot name when only its selected state changes',()=>{
  const f=fixture();
  try{
    const row=f.root.querySelector<HTMLElement>('#keep')!;
    row.setAttribute('data-next-motion-retain','');
    f.motion.runWave(origin,()=>{row.classList.add('is-selected');row.querySelector('button')!.setAttribute('aria-pressed','true');});
    const name=f.name('#keep');expect(name).toMatch(/^next-play-/);
    f.runs[0].invoke();
    expect(f.root.querySelector('#keep')).toBe(row);
    expect(f.name('#keep')).toBe(name);
    expect(f.style()?.textContent).toContain('::view-transition-old('+name+'){opacity:0}');
    expect(f.style()?.textContent).not.toContain('::view-transition-new('+name+'){animation:');
    f.motion.cancel();
    f.motion.runWave(origin,()=>{const replacement=row.cloneNode(true) as HTMLElement;replacement.style.removeProperty('view-transition-name');replacement.textContent='Different card';row.replaceWith(replacement);});
    const old=f.name('#keep');f.runs[1].invoke();
    expect(f.name('#keep')).not.toBe(old);
  }finally{f.dispose();}
});
it('pending cancellation executes one validated projection; late callbacks and old completion cannot clear a new transition',async()=>{
  const f=fixture();
  try{
    const {motion,runs,style}=f;
    const first=vi.fn(),second=vi.fn();let valid=true;
    motion.runWave(origin,first,()=>valid);motion.cancel();
    expect(first).toHaveBeenCalledOnce();expect(runs[0].skip).toHaveBeenCalled();expect(style()).toBeNull();
    motion.runWave(origin,second);
    const marker=document.documentElement.dataset.nextPlayTransition;
    runs[0].invoke();runs[0].ready.reject(Error('skipped'));runs[0].finished.resolve();await flush();
    expect(first).toHaveBeenCalledOnce();expect(second).not.toHaveBeenCalled();expect(document.documentElement.dataset.nextPlayTransition).toBe(marker);
    runs[1].invoke();expect(second).toHaveBeenCalledOnce();runs[1].finished.resolve();await flush();
    motion.runWave(origin,first,()=>valid);valid=false;motion.cancel();runs[2].invoke();
    expect(first).toHaveBeenCalledOnce();
    motion.runWave(origin,second);motion.dispose();runs[3].invoke();expect(second).toHaveBeenCalledOnce();
    expect(style()).toBeNull();
  }finally{f.dispose();}
});
it('complete visible pieces only, duplicate keys and parent-child conflict stay in root; changed content gets another generated name',()=>{
  const f=fixture();
  try{
    const left=f.root.firstElementChild!;
    left.insertAdjacentHTML('beforeend','<article id="parent" data-next-motion-piece="parent"><span id="child" data-next-motion-piece="child">nested</span></article><article id="dup-a" data-next-motion-piece="dup">A</article><article id="dup-b" data-next-motion-piece="dup">B</article><article id="clipped" data-box="300,100,100,40" data-next-motion-piece="clipped">clipped</article><article id="unmarked" class="next-area-facility">not opted in</article>');
    f.motion.runWave(origin,()=>{f.root.querySelector('#keep button')!.textContent='Changed action';});
    const oldKeep=f.name('#keep');
    expect(f.name('#parent')).toMatch(/^next-play-/);expect(f.name('#child')).toBe('');
    for(const id of ['dup-a','dup-b','clipped','unmarked'])expect(f.name('#'+id)).toBe('');
    f.runs[0].invoke();expect(f.name('#keep')).not.toBe(oldKeep);
    expect(f.style()?.textContent).not.toContain('view-transition-new(same-card)');
  }finally{f.dispose();}
});
it('reduced, no API, foreign transition or synchronous startup failure do not run the caller update; local still optional',async()=>{
  const f=fixture();
  try{
    const {motion,root,start,local,localCancel}=f,update=vi.fn();
    f.setReduced(true);expect(motion.runWave(origin,update)).toBe(false);
    f.setReduced(false);
    Object.defineProperty(document,'activeViewTransition',{configurable:true,value:{skipTransition:vi.fn()}});
    expect(motion.runWave(origin,update)).toBe(false);
    Object.defineProperty(document,'activeViewTransition',{configurable:true,value:null});
    Object.defineProperty(document,'startViewTransition',{configurable:true,value:undefined});
    expect(motion.runWave(origin,update)).toBe(false);
    Object.defineProperty(document,'startViewTransition',{configurable:true,value:start});
    start.mockImplementationOnce(()=>{throw Error('cannot start');});
    expect(motion.runWave(origin,update)).toBe(false);expect(update).not.toHaveBeenCalled();expect(f.style()).toBeNull();
    motion.playLocal(root.firstElementChild as HTMLElement);expect(root.dataset.nextMotionActive).toBe('local');
    local.resolve();await flush();expect(localCancel).toHaveBeenCalled();expect(root.hasAttribute('data-next-motion-active')).toBe(false);
  }finally{f.dispose();}
});
it('new input cancels, stable actual action is allowed once, unseen new target is not forwarded through old snapshot',()=>{
  const f=fixture();
  try{
    const {root,motion,runs}=f,oldAction=root.querySelector<HTMLButtonElement>('#actual')!,oldCalls=vi.fn();
    oldAction.addEventListener('click',oldCalls);
    const press=(target:HTMLElement)=>target.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,button:0,pointerId:7,clientX:40,clientY:100}));
    const click=(target:HTMLElement)=>target.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:40,clientY:100}));
    motion.runWave(origin,()=>{});press(oldAction);click(oldAction);
    expect(oldCalls).toHaveBeenCalledOnce();expect(runs[0].skip).toHaveBeenCalled();
    let actual!:HTMLButtonElement;const newCalls=vi.fn();
    motion.runWave(origin,()=>{actual=document.createElement('button');actual.textContent='New purchase';actual.addEventListener('click',newCalls);root.firstElementChild!.append(actual);});
    runs[1].invoke();press(actual);expect(click(actual)).toBe(false);expect(newCalls).not.toHaveBeenCalled();
    press(actual);click(actual);expect(newCalls).toHaveBeenCalledOnce();
  }finally{f.dispose();}
});
