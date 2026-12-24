// @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import { NextPlayMotion,nextRippleGeometry } from '../../../src/ui/workspace/next-play-motion';

type FakeAnimation={keyframes:Keyframe[];options:KeyframeAnimationOptions;cancel:ReturnType<typeof vi.fn>;finish:()=>void};
function fixture(){
  const root=document.createElement('main');root.dataset.nextAreaPage='';
  root.style.backgroundColor='#a00000';
  root.innerHTML='<header data-next-game-hud style="background:#888">HUD title</header><aside data-next-area-left><div class="next-area-hero" style="background:#777"><span class="next-area-image-slot--area" data-next-image-part="area-cover" data-next-image-entity="area:a"><span data-next-managed-stack style="opacity:.8"><span data-next-managed-layer="a" style="background:blue"> </span></span></span><button id="actual">real action</button></div></aside><section data-next-area-center><div class="next-area-detail-body">business detail</div></section><aside data-next-area-right><button>resource 20</button></aside>';
  document.body.append(root);
  let reduced=false;
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const match=vi.spyOn(window,'matchMedia').mockImplementation(()=>({...media,get matches(){return reduced;},addEventListener:()=>{},removeEventListener:()=>{}} as MediaQueryList));
  const rect=vi.spyOn(Element.prototype,'getBoundingClientRect').mockImplementation(function(this:Element){
    if(this===root)return new DOMRect(10,20,600,400);
    if(this.matches('[data-next-game-hud]'))return new DOMRect(10,20,600,55);
    if(this.matches('[data-next-area-left],.next-area-hero,.next-area-image-slot--area'))return new DOMRect(20,90,150,160);
    if(this.matches('[data-next-area-center],.next-area-detail-body'))return new DOMRect(180,90,250,300);
    return new DOMRect(440,90,160,300);
  });
  const prior=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'animate');
  const animations:FakeAnimation[]=[];
  Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:function(keyframes:Keyframe[],options:KeyframeAnimationOptions){
    let finish!:()=>void;const finished=new Promise<void>(resolve=>finish=resolve),cancel=vi.fn();
    animations.push({keyframes,options,cancel,finish});return {finished,cancel};
  }});
  const motion=new NextPlayMotion(root);
  return{root,motion,animations,setReduced:(value:boolean)=>reduced=value,dispose:()=>{
    motion.dispose();root.remove();match.mockRestore();rect.mockRestore();
    if(prior)Object.defineProperty(HTMLElement.prototype,'animate',prior);else delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  }};
}
it('one shared circle uses clicked client origin, viewport offset and farthest corner',()=>{
  expect(nextRippleGeometry({x:10,y:20},{left:10,top:20,right:610,bottom:420,width:600,height:400})).toEqual({x:0,y:0,radius:724});
  expect(nextRippleGeometry({x:999,y:-999},{left:10,top:20,right:610,bottom:420,width:600,height:400})).toEqual({x:600,y:0,radius:724});
});
it('synchronous before/after paints only scenery, retains actual action, interrupt clears old layer and never repeats click',async()=>{
  const f=fixture();
  try{
    const {motion,root,animations}=f;
    const actual=root.querySelector<HTMLButtonElement>('#actual')!;
    const slot=root.querySelector<HTMLElement>('[data-next-image-part]')!;
    const clicked=vi.fn();actual.addEventListener('click',clicked);
    const old=motion.capture({x:30,y:40});
    expect(old).toBeDefined();
    root.style.backgroundColor='#00a000';slot.querySelector<HTMLElement>('[data-next-managed-layer]')!.style.background='red';
    motion.playWave(old);
    const overlay=root.querySelector<HTMLElement>('[data-next-motion-overlay]')!;
    expect(overlay?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('#actual')).toBe(actual);
    expect(overlay.querySelector('button')).toBeNull();expect(overlay.textContent).not.toContain('business detail');
    expect(overlay.querySelector('[data-next-managed-layer],[data-next-image-part]')).toBeNull();
    expect(overlay.querySelector('[data-next-motion-paint="old"] .next-motion-art-layer')?.getAttribute('style')).toContain('blue');
    expect(overlay.querySelector('[data-next-motion-paint="new"] .next-motion-art-layer')?.getAttribute('style')).toContain('red');
    const incoming=overlay.querySelector('[data-next-motion-paint="new"]')!;
    const previousArt=incoming.querySelector('[data-next-motion-art-part="area-cover"]')!;
    slot.querySelector<HTMLElement>('[data-next-managed-layer]')!.style.background='yellow';
    motion.refreshArtwork(['area-cover']);
    expect(overlay.querySelector('[data-next-motion-paint="new"]')).toBe(incoming);
    expect(incoming.querySelector('[data-next-motion-art-part="area-cover"]')).not.toBe(previousArt);
    expect(incoming.querySelector('.next-motion-art-layer')?.getAttribute('style')).toContain('yellow');
    expect(overlay.querySelector('[data-next-motion-paint="old"] .next-motion-art-layer')?.getAttribute('style')).toContain('blue');
    expect(slot.hasAttribute('data-next-motion-source')).toBe(true);
    expect(animations).toHaveLength(1);expect(animations[0].keyframes[0].clipPath).toBe('circle(0px at 20px 20px)');
    expect(animations[0].keyframes[1].clipPath).toContain(' at 20px 20px)');
    // A newer capture ends prior visuals without mutating the authoritative DOM.
    const next=motion.capture({x:200,y:200});root.style.backgroundColor='#0000a0';motion.playWave(next);
    const second=root.querySelector('[data-next-motion-overlay]')!;
    expect(second).not.toBe(overlay);expect(animations[0].cancel).toHaveBeenCalledOnce();
    animations[0].finish();await Promise.resolve();
    expect(root.querySelector('[data-next-motion-overlay]')).toBe(second);
    // Normal retained patch removes only the temporary marker. Reconciliation
    // restores it without a second animation or a replacement application node.
    slot.removeAttribute('data-next-motion-source');motion.reconcile();
    expect(slot.hasAttribute('data-next-motion-source')).toBe(true);expect(animations).toHaveLength(2);
    actual.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));actual.click();
    expect(clicked).toHaveBeenCalledOnce();
    expect(root.querySelector('[data-next-motion-overlay],[data-next-motion-source]')).toBeNull();
    expect(root.hasAttribute('data-next-motion-source')).toBe(false);
    expect(root.hasAttribute('data-next-motion-active')).toBe(false);
    expect(animations[1].cancel).toHaveBeenCalledOnce();
    animations[1].finish();await Promise.resolve();
    expect(root.querySelector('#actual')).toBe(actual);
  }finally{f.dispose();}
});
it('local entry, normal finish, reduced motion and stale capture all leave a clean terminal view',async()=>{
  const f=fixture();
  try{
    const {motion,root,animations}=f;
    const detail=root.querySelector<HTMLElement>('.next-area-detail-body')!;
    motion.playLocal(detail);
    expect(root.dataset.nextMotionActive).toBe('local');expect(root.querySelector('[data-next-motion-overlay]')).toBeNull();
    animations[0].finish();await Promise.resolve();
    expect(root.hasAttribute('data-next-motion-active')).toBe(false);
    const expired=motion.capture({x:10,y:20});motion.cancel();motion.playWave(expired);
    expect(animations).toHaveLength(1);
    f.setReduced(true);expect(motion.capture({x:10,y:20})).toBeUndefined();motion.playLocal(detail);
    expect(animations).toHaveLength(1);
    f.setReduced(false);motion.playWave(motion.capture({x:10,y:20}));
    expect(root.dataset.nextMotionActive).toBe('wave');
    window.dispatchEvent(new Event('resize'));
    expect(root.hasAttribute('data-next-motion-active')).toBe(false);
    expect(root.querySelector('[data-next-motion-overlay]')).toBeNull();
    motion.playWave(motion.capture({x:10,y:20}));
    const running=root.querySelector('[data-next-motion-paint="new"]')!;
    const oldGroup=root.querySelector('[data-next-motion-paint="old"]')!;
    const count=animations.length;
    const previous=root.querySelector('[data-next-area-center]')!;
    const replacement=previous.cloneNode(true) as HTMLElement;previous.replaceWith(replacement);
    motion.reconcile();
    expect(root.querySelector('[data-next-motion-paint="new"]')).toBe(running);
    expect(root.querySelector('[data-next-motion-paint="old"]')).toBe(oldGroup);
    expect(animations).toHaveLength(count);expect(replacement.hasAttribute('data-next-motion-source')).toBe(true);
    expect(previous.hasAttribute('data-next-motion-source')).toBe(false);
    root.querySelector('[data-next-motion-overlay]')?.remove();motion.reconcile();
    expect(root.hasAttribute('data-next-motion-active')).toBe(false);
    expect(root.querySelector('[data-next-motion-overlay]')).toBeNull();
  }finally{f.dispose();}
});

it('exited facility row artwork and blank card paint are not left as old controls',()=>{
  const f=fixture();
  try{
    const {root,motion,animations}=f,right=root.querySelector('[data-next-area-right]')!;
    function row(id:string){
      const el=document.createElement('article');el.className='next-area-facility';el.dataset.uiKey='spot:'+id;
      el.innerHTML='<span data-next-image-part="spot:'+id+'" data-next-image-entity="spot:'+id+'"><span data-next-managed-stack><span data-next-managed-layer="picture"></span></span></span>';
      right.append(el);return el;
    }
    const retired=row('retired'),kept=row('kept');
    const old=motion.capture({x:30,y:40});retired.remove();motion.playWave(old);
    const oldGroup=root.querySelector<HTMLElement>('[data-next-motion-paint="old"]')!;
    const newGroup=root.querySelector<HTMLElement>('[data-next-motion-paint="new"]')!;
    const owned=(group:HTMLElement,id:string)=>[...group.querySelectorAll<HTMLElement>('[data-next-motion-owner]')].filter(node=>node.dataset.nextMotionOwner?.includes('spot:'+id));
    expect(owned(oldGroup,'retired')).toHaveLength(0);
    expect(owned(oldGroup,'kept')).toHaveLength(2);
    expect(owned(newGroup,'kept')).toHaveLength(2);
    expect(root.contains(kept)).toBe(true);
    expect(animations).toHaveLength(1);
    expect(oldGroup.querySelector('[data-next-motion-piece]:not([data-next-motion-owner])')).toBeTruthy();
  }finally{f.dispose();}
});
