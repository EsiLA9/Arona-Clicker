import {it,expect,vi} from 'vitest'
import {attachAiming,type Aim} from './aiming'

it('expands one actual node anchored to its unchanged slot and safely releases old round identities',()=>{
  document.body.innerHTML='<main><div data-aim="owner"></div><div class="tripCardSlot"><div class="tripCard" data-aim="a">small A</div></div><div class="tripCardSlot"><div class="tripCard" data-aim="b">small B</div></div><div data-aim="target"></div></main>'
  const root=document.querySelector('main')!,a=root.querySelector<HTMLElement>('[data-aim=a]')!,b=root.querySelector<HTMLElement>('[data-aim=b]')!
  const slot=a.parentElement!
  const cards:Aim[]=[{id:'a',owner:'owner',target:'target',movable:true,allowed:['otherActor']},{id:'b',owner:'target',target:'target',movable:false,allowed:['owner']}]
  let retired=false
  const face=vi.fn((id:string,large:boolean)=>{
    if(retired)throw Error('old round no longer has this card')
    return (large?'large ':'small ')+id
  })
  let nearEdge=false
  const rect=vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
    if(this.classList.contains('tripCardSlot'))return nearEdge?new DOMRect(innerWidth-104,innerHeight-124,98,120):new DOMRect(200,200,98,120)
    if(this.dataset.expanded==='true')return new DOMRect(0,0,218,260)
    return new DOMRect(200,200,98,120)
  })
  const commit=vi.fn()
  const stop=attachAiming(root,cards,commit,face)
  const fire=(el:Element,type:string,x:number)=>el.dispatchEvent(new PointerEvent(type,{pointerId:1,bubbles:true,button:0,clientX:x}))
  try{
    fire(a,'pointerdown',10);fire(a,'pointerup',10)
    expect(a.dataset.expanded).toBe('true')
    expect(a.textContent).toBe('large a')
    expect(a.parentElement).toBe(slot)
    expect(a.style.left).toBe('140px');expect(a.style.top).toBe('130px')
    nearEdge=true
    fire(b,'pointerdown',10);fire(b,'pointerup',10)
    const tilt=2.4*Math.PI/180
    expect(parseFloat(b.style.left)+109+(218*Math.cos(tilt)+260*Math.sin(tilt))/2).toBeLessThanOrEqual(innerWidth-8+.01)
    expect(parseFloat(b.style.top)+130+(260*Math.cos(tilt)+218*Math.sin(tilt))/2).toBeLessThanOrEqual(innerHeight-8+.01)
    const ratio=window.devicePixelRatio||1
    for(const position of [b.style.left,b.style.top]){
      const devicePixel=parseFloat(position)*ratio
      expect(devicePixel).toBeCloseTo(Math.round(devicePixel))
    }
    expect(a.dataset.expanded).toBeUndefined()
    expect(a.textContent).toBe('small a')
    expect(b.dataset.expanded).toBe('true')
    expect(root.querySelectorAll('[data-expanded=true]')).toHaveLength(1)
    root.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}))
    expect(b.dataset.expanded).toBeUndefined()
    b.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))
    expect(b.dataset.expanded).toBe('true')
    retired=true
    expect(()=>stop()).not.toThrow()
    expect(b.dataset.expanded).toBeUndefined()
    expect(b.textContent).toBe('small b')
  }finally{rect.mockRestore();stop()}
})

it('folds the expanded card on a confirmed drop, even onto its existing target, but not on a rejected or cancelled drag',()=>{
  document.body.innerHTML='<main><div data-aim="owner"></div><div class="tripCardSlot"><div class="tripCard" data-aim="a">small first</div></div><div data-aim="first"></div><div data-aim="second"></div><div data-aim="invalid"></div></main>'
  const root=document.querySelector('main')!
  const node=(id:string)=>root.querySelector<HTMLElement>('[data-aim='+id+']')!
  const card:Aim={id:'a',owner:'owner',target:'first',movable:true,allowed:['otherActor'],candidates:['first','second']}
  let rejected=false
  const commit=vi.fn((_id:string,target:string)=>{
    if(rejected)return false
    card.target=target
    return '疑虑 −2'
  })
  const stop=attachAiming(root,[card],commit,(_id,large)=>(large?'large ':'small ')+card.target)
  const point=vi.spyOn(document,'elementFromPoint')
  const a=node('a'),slot=a.parentElement
  const fire=(type:string,x=0)=>a.dispatchEvent(new PointerEvent(type,{pointerId:1,bubbles:true,button:0,clientX:x}))
  const expand=()=>{fire('pointerdown');fire('pointerup');expect(a.dataset.expanded).toBe('true')}
  const drop=(target:string)=>{point.mockReturnValue(node(target));fire('pointerdown');fire('pointermove',20);fire('pointerup',20)}
  try{
    for(const target of ['first','second']){
      expand();drop(target)
      expect(commit).toHaveBeenLastCalledWith('a',target)
      expect(a.dataset.expanded).toBeUndefined()
      expect(a.textContent).toBe('small '+target)
      expect(a.parentElement).toBe(slot)
      expect(a.classList.contains('aimDragging')).toBe(false)
      expect(document.querySelector('.tripDragGhost,.aimArrow')).toBeNull()
      expect(document.querySelector('.tripDropReceipt')?.textContent).toContain('待执行')
    }
    expand();commit.mockClear();drop('invalid')
    expect(commit).not.toHaveBeenCalled()
    expect(a.dataset.expanded).toBe('true')
    expect(document.querySelector('.tripDropReceipt')).toBeNull()
    rejected=true;drop('first')
    expect(commit).toHaveBeenCalledWith('a','first')
    expect(a.dataset.expanded).toBe('true')
    expect(a.textContent).toBe('large second')
    point.mockReturnValue(node('second'));fire('pointerdown');fire('pointermove',20);fire('pointercancel',20)
    expect(a.dataset.expanded).toBe('true')
    expect(document.querySelector('.tripDragGhost,.aimArrow')).toBeNull()
  }finally{point.mockRestore();stop()}
})
