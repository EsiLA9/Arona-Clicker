import {it,expect,vi} from 'vitest'
import {attachAiming,type Aim} from './aiming'

it('shows a local highlight without an arrow for self or owner, including mid-drag',()=>{
  document.body.innerHTML='<main><div data-aim="owner"></div><div data-aim="card"></div><div data-aim="other"></div></main>'
  const root=document.querySelector('main')!
  const [owner,source,other]=Array.from(root.children)
  const card:Aim={id:'card',owner:'owner',movable:true,allowed:['self','owner','otherActor'],target:'other'}
  const commit=vi.fn()
  const detach=attachAiming(root,[card],commit)
  const point=vi.spyOn(document,'elementFromPoint')
  const fire=(type:string,x=0)=>source.dispatchEvent(new PointerEvent(type,{pointerId:1,bubbles:true,button:0,clientX:x}))
  try{
    for(const target of [source,owner]){
      card.target=target.getAttribute('data-aim')!
      fire('pointerenter')
      expect(target.classList.contains('aimHit')).toBe(true)
      expect(document.querySelector('.aimArrow')).toBeNull()
      fire('pointerdown')
      point.mockReturnValue(other)
      fire('pointermove',20)
      expect(document.querySelector('.aimArrow')).not.toBeNull()
      point.mockReturnValue(target)
      fire('pointermove',40)
      // A confirmed self/owner destination keeps the highlight but does not draw a line.
      expect(document.querySelector('.aimArrow')).toBeNull()
      expect(document.querySelector('.tripDragGhost.aimTargetLocked')).not.toBeNull()
      expect(target.classList.contains('aimHit')).toBe(true)
      fire('pointerup',40)
      expect(commit).toHaveBeenLastCalledWith('card',card.target)
    }
  }finally{point.mockRestore();detach()}
})

it('previews all real candidates on hover, then hands off to dragging without allowing fixed-card drops',()=>{
  document.body.innerHTML='<main><div data-aim="owner"></div><div data-aim="a"></div><div data-aim="b"></div><div data-aim="first"></div><div data-aim="second"></div><div data-aim="invalid"></div></main>'
  const root=document.querySelector('main')!
  const node=(id:string)=>root.querySelector<HTMLElement>('[data-aim='+id+']')!
  const a:Aim={id:'a',owner:'owner',target:'first',movable:true,allowed:['otherActor'],candidates:['first','second']}
  const b:Aim={id:'b',owner:'invalid',target:'second',movable:false,allowed:['otherActor'],candidates:['first','second']}
  const commit=vi.fn(()=> '阻碍 −6')
  const stop=attachAiming(root,[a,b],commit)
  const point=vi.spyOn(document,'elementFromPoint').mockReturnValue(node('second'))
  const fire=(id:string,type:string,x=0)=>node(id).dispatchEvent(new PointerEvent(type,{pointerId:1,bubbles:true,button:0,clientX:x}))
  try{
    fire('a','pointerenter')
    expect(node('first').classList.contains('aimHit')).toBe(true)
    expect(node('first').classList.contains('aimLegal')).toBe(true)
    expect(node('second').classList.contains('aimLegal')).toBe(true)
    expect(node('invalid').classList.contains('aimLegal')).toBe(false)
    fire('a','pointerleave')
    expect(root.querySelector('.aimLegal,.aimHit')).toBeNull()
    expect(a.target).toBe('first')
    fire('a','pointerdown');fire('a','pointermove',20)
    fire('a','pointerleave',20)
    expect(node('a').classList.contains('aimDragging')).toBe(true)
    expect(document.querySelector('.tripDragGhost')?.hasAttribute('data-aim')).toBe(false)
    expect(document.querySelector('.aimArrow.carrying.locked')).not.toBeNull()
    expect(document.querySelector('.tripDragGhost.aimTargetLocked')).not.toBeNull()
    expect(commit).not.toHaveBeenCalled()
    expect(node('first').classList.contains('aimLegal')).toBe(true)
    expect(node('second').classList.contains('aimHit')).toBe(true)
    fire('a','pointerup',20)
    expect(commit).toHaveBeenCalledWith('a','second')
    expect(root.querySelector('.aimLegal,.aimHit,.aimDragging')).toBeNull()
    expect(document.querySelector('.tripDragGhost')).toBeNull()
    expect(document.querySelector('.tripDropReceipt')?.textContent).toContain('阻碍 −6 · 待执行')
    commit.mockClear()
    point.mockReturnValue(node('invalid'))
    fire('a','pointerdown');fire('a','pointermove',20);fire('a','pointerup',20)
    expect(commit).not.toHaveBeenCalled()
    expect(document.querySelector('.tripDragGhost,.tripDropReceipt')).toBeNull()
    point.mockReturnValue(node('second'))
    fire('b','pointerenter')
    expect(node('first').classList.contains('aimLegal')).toBe(true)
    expect(node('second').classList.contains('aimHit')).toBe(true)
    fire('b','pointerdown');fire('b','pointermove',20)
    expect(root.querySelector('.aimLegal')).toBeNull()
    expect(document.querySelector('.tripDragGhost')).toBeNull()
    fire('b','pointerup',20)
    expect(commit).not.toHaveBeenCalled()
    expect(root.querySelector('.aimLegal,.aimHit')).toBeNull()
  }finally{point.mockRestore();stop()}
})

it('connects facing card edges, mirrors them, hides overlapping cables and keeps the carried card on one side of the pointer',()=>{
  document.body.innerHTML='<main><div data-aim="owner"></div><div class="tripCard" data-aim="a" style="--trip-tilt:0deg"></div><div data-aim="target"></div><div data-aim="other"></div><div data-aim="invalid"></div><button class="clickZone">Click</button></main>'
  const root=document.querySelector('main')!,source=root.querySelector<HTMLElement>('[data-aim=a]')!,target=root.querySelector<HTMLElement>('[data-aim=target]')!
  const other=root.querySelector<HTMLElement>('[data-aim=other]')!,invalid=root.querySelector<HTMLElement>('[data-aim=invalid]')!,click=root.querySelector<HTMLElement>('.clickZone')!
  const card:Aim={id:'a',owner:'owner',target:'target',movable:true,allowed:['otherActor'],candidates:['target','other']}
  const commit=vi.fn(),swap=vi.fn()
  const stop=attachAiming(root,[card],commit,undefined,{element:click,accept:()=>true,drop:swap})
  let rect=new DOMRect(151,140,98,120)
  const measure=vi.spyOn(source,'getBoundingClientRect').mockImplementation(()=>rect)
  const targetMeasure=vi.spyOn(target,'getBoundingClientRect').mockReturnValue(new DOMRect(innerWidth-180,180,120,40))
  const otherMeasure=vi.spyOn(other,'getBoundingClientRect').mockReturnValue(new DOMRect(innerWidth-210,280,120,40))
  const clickMeasure=vi.spyOn(click,'getBoundingClientRect').mockReturnValue(new DOMRect(innerWidth/2,350,130,40))
  const point=vi.spyOn(document,'elementFromPoint').mockReturnValue(null)
  const fire=(type:string,x:number,y=200)=>source.dispatchEvent(new PointerEvent(type,{pointerId:1,bubbles:true,button:0,clientX:x,clientY:y}))
  const path=()=>document.querySelector('.aimArrow.carrying g path')!.getAttribute('d')!.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)!.map(Number)
  const ghostLeft=()=>parseFloat(document.querySelector<HTMLElement>('.tripDragGhost')!.style.left)
  const guide=()=>document.querySelector('.aimArrow .aimGuide')!.getAttribute('d')!
  const firstMark=()=>guide().split(' M')[0].match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)!.map(Number)
  let scheduled:FrameRequestCallback|undefined
  const raf=vi.spyOn(window,'requestAnimationFrame').mockImplementation(fn=>{scheduled=fn;return 7})
  const cancel=vi.spyOn(window,'cancelAnimationFrame').mockImplementation(()=>{scheduled=undefined})
  try{
    fire('pointerdown',200);fire('pointermove',330)
    const trackWidth=Number(document.querySelector('.aimArrow.carrying .aimTrackHalo')!.getAttribute('stroke-width'))
    expect(trackWidth).toBe(29)
    expect(path()[0]-trackWidth/2).toBeCloseTo(249)
    expect(path()[6]+trackWidth/2).toBeCloseTo(343)
    expect(path()[1]).toBeCloseTo(200)
    expect(path()[7]).toBeCloseTo(200)
    scheduled!(200)
    const beforeGuide=guide()
    expect(beforeGuide.match(/M/g)?.length).toBeGreaterThanOrEqual(3)
    expect(firstMark()[2]).toBeGreaterThan(firstMark()[0])
    scheduled!(340)
    expect(guide()).not.toBe(beforeGuide)
    // The actual target, not the copy at the pointer, receives the locked arrow.
    const originalSvg=document.querySelector('.aimArrow')
    point.mockReturnValue(target);fire('pointermove',430)
    expect(document.querySelector('.aimArrow.locked')).toBe(originalSvg)
    expect(path()[6]+trackWidth/2).toBeCloseTo(innerWidth-180)
    expect(path()[7]).toBeCloseTo(200)
    point.mockReturnValue(other);fire('pointermove',440,300)
    expect(path()[6]+trackWidth/2).toBeCloseTo(innerWidth-210)
    expect(path()[7]).toBeCloseTo(300)
    point.mockReturnValue(click);fire('pointermove',450,370)
    expect(click.classList.contains('dropOver')).toBe(true)
    expect(path()[6]+trackWidth/2).toBeCloseTo(innerWidth/2)
    expect(path()[7]).toBeCloseTo(370)
    expect(commit).not.toHaveBeenCalled();expect(swap).not.toHaveBeenCalled()
    // An ineligible node immediately returns the guide to the carried card.
    point.mockReturnValue(invalid);fire('pointermove',330)
    expect(document.querySelector('.aimArrow.locked')).toBeNull()
    expect(document.querySelector('.tripDragGhost.aimTargetLocked')).toBeNull()
    expect(path()[6]+trackWidth/2).toBeCloseTo(343)
    point.mockReturnValue(null)
    fire('pointermove',200)
    expect(document.querySelector('.aimArrow')).toBeNull()
    expect(document.querySelector('.tripDragGhost')).not.toBeNull()
    expect(cancel).toHaveBeenCalled()
    expect(scheduled).toBeUndefined()
    fire('pointermove',innerWidth-160)
    const before=ghostLeft()
    fire('pointermove',innerWidth-30)
    expect(ghostLeft()).toBeGreaterThanOrEqual(before)
    expect(ghostLeft()).toBeLessThanOrEqual(innerWidth-98-8)
    fire('pointercancel',innerWidth-30)
    rect=new DOMRect(innerWidth-249,140,98,120)
    fire('pointerdown',innerWidth-200);fire('pointermove',innerWidth-330)
    expect(path()[0]+trackWidth/2).toBeCloseTo(innerWidth-249)
    expect(path()[6]-trackWidth/2).toBeCloseTo(innerWidth-343)
    scheduled!(200)
    expect(firstMark()[2]).toBeLessThan(firstMark()[0])
    fire('pointercancel',innerWidth-330)
    expect(scheduled).toBeUndefined()
    fire('pointerenter',0)
    expect(document.querySelector('.aimArrow:not(.carrying) .aimGuide')).not.toBeNull()
    scheduled!(200)
    expect(guide()).toContain('M')
    expect((document.querySelector('.aimArrow') as SVGElement).style.opacity).toBe('1')
    fire('pointerleave',0)
    expect(scheduled).toBeUndefined()
    expect(document.querySelector('.aimArrow')).toBeNull()
  }finally{stop();measure.mockRestore();targetMeasure.mockRestore();otherMeasure.mockRestore();clickMeasure.mockRestore();point.mockRestore();raf.mockRestore();cancel.mockRestore()}
})
