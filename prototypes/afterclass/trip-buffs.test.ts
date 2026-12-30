import {afterEach,expect,it,vi} from 'vitest'
import {Trip} from './trip'
import {attachTripBuffHints} from './trip-buffs'
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();document.querySelector('.tripBuffHint')?.remove()})
const first=({kind,options}:{kind:string;options:readonly string[]})=>kind==='intent'&&options.includes('普通射击')?'普通射击':options[0]
function enter(index:number){
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const run=new Trip(0,[0],first);run.index=index;run.enter();return run
}
it('only shows current buffs beside the name and clears consumed values',()=>{
  const run=enter(1)
  const actor=run.units.get('p0')!
  actor.shield=2;actor.weakness=2
  const root=document.createElement('div')
  root.innerHTML=run.left()+run.right()
  const name=root.querySelector('[data-aim=p0] .tripName')!
  expect(name.nextElementSibling?.className).toBe('tripBuffs')
  expect(name.nextElementSibling?.querySelectorAll('.tripBuffBadge')).toHaveLength(2)
  expect(name.nextElementSibling?.querySelector('[data-trip-buff=weakness]')?.getAttribute('data-buff-name')).toBe('弱点 2')
  expect(root.querySelector('[data-aim=e0] .tripBuffs')).toBeNull()
  expect(root.querySelector('[data-aim=e1] [data-trip-buff=trait]')).not.toBeNull()
  run.advance();run.advance()
  expect(run.retarget('p0-main','e1')).toBe(true)
  run.advance()
  root.innerHTML=run.left()+run.right()
  expect(root.querySelector('[data-aim=p0] .tripBuffs')).toBeNull()
  expect(root.querySelector('[data-aim=e1] [data-trip-buff=trait]')).toBeNull()
  expect(root.querySelector('[data-aim=e1] [data-trip-buff=shield]')).not.toBeNull()
})
it('uses a single unclipped hover/focus hint and closes it on leave or cleanup',()=>{
  const run=enter(8),root=document.createElement('div')
  root.innerHTML=run.right();document.body.append(root)
  const dispose=attachTripBuffHints(root)
  const badge=root.querySelector<HTMLElement>('[data-aim=e0] [data-trip-buff=shield]')!
  expect(root.querySelector('[data-aim=e0] [data-trip-buff=trait]')).toBeNull()
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
    if(this.classList.contains('tripBuffHint'))return new DOMRect(0,0,180,50)
    return new DOMRect(innerWidth-32,80,24,17)
  })
  badge.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))
  const tip=document.querySelector<HTMLElement>('.tripBuffHint')!
  expect(tip.parentElement).toBe(document.body)
  expect(tip.querySelector('strong')?.textContent).toBe('护盾 3')
  expect(tip.textContent).toContain('抵挡')
  expect(parseFloat(tip.style.left)+180).toBeLessThanOrEqual(innerWidth-8)
  expect(tip.style.top).toBe('103px')
  badge.dispatchEvent(new PointerEvent('pointerout',{bubbles:true,relatedTarget:null}))
  expect(document.querySelector('.tripBuffHint')).toBeNull()
  run.index=1;run.enter();root.innerHTML=run.right()
  const trait=root.querySelector<HTMLElement>('[data-aim=e1] [data-trip-buff=trait]')!
  trait.focus()
  expect(document.querySelector('.tripBuffHint')?.textContent).toContain('应急防护')
  expect(document.querySelector('.tripBuffHint')?.textContent).toContain('触发一次')
  dispose()
  expect(document.querySelector('.tripBuffHint')).toBeNull()
  expect(trait.hasAttribute('aria-describedby')).toBe(false)
  root.remove()
})
