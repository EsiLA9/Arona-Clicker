import {afterEach,expect,it,vi} from 'vitest'
import {key} from './engine'
import {Trip} from './trip'
import {demoCarry} from './trip-items'

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()})

it('owns supplies per trip, merges quantities and grants scene finds only once',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const first=({options}:{options:readonly string[]})=>options[0]
  const run=new Trip(0,[0,1,2],first,demoCarry)
  expect(run.itemCount).toBe(2)
  expect(run.acquireItem('medical-kit',2)).toBe(true)
  expect(run.acquireItem('medical-kit',0)).toBe(false)
  expect(run.acquireItem('medical-kit',-1)).toBe(false)
  expect(run.acquireItem('medical-kit',.5)).toBe(false)
  expect(run.acquireItem('medical-kit',Infinity)).toBe(false)
  expect(run.acquireItem('missing' as 'medical-kit',1)).toBe(false)
  const copy=run.items
  copy[0].count=999
  expect(run.itemCount).toBe(4)
  for(let i=0;i<60&&run.index<2&&!run.end;i++)run.advance()
  expect(run.index).toBe(2)
  expect(run.items).toEqual([
    {id:'medical-kit',count:4},{id:'spare-battery',count:1},{id:'warehouse-plan',count:1}
  ])
  expect(run.messages.filter(m=>m.text.startsWith('获得 '))).toHaveLength(1)
  run.advance()
  expect(run.itemCount).toBe(6)
  run.enter()
  expect(run.itemCount).toBe(6)
  expect(run.messages.filter(m=>m.text.startsWith('获得 '))).toHaveLength(1)
  expect(new Trip(0,[0],first).items).toEqual([])
  expect(demoCarry[0].count).toBe(1)
})

it('opens the read-only lower tray without advancing Click and shows actual route finds',async()=>{
  const buf=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>buf.get(k)??null,setItem:(k:string,v:string)=>buf.set(k,v)})
  vi.stubGlobal('matchMedia',()=>({matches:true}))
  vi.spyOn(Math,'random').mockReturnValue(0)
  document.body.innerHTML='<main id="app"></main><div id="overlay"></div><div id="toast"></div><div id="fx"></div>'
  await import('./main')
  const c=(a:string)=>{
    const e=(document.querySelector('[role=dialog]')??document).querySelector<HTMLButtonElement>('[data-act="'+a+'"]')
    expect(e,a).not.toBeNull()
    e!.click()
  }
  c('spot:terminal');c('svc:0:0:terminal:ruins')
  document.querySelector<HTMLInputElement>('[data-trip-carry]')!.checked=false
  c('depart')
  const flow=document.querySelector('#flow')!
  const click=document.querySelector<HTMLButtonElement>('.storyPress')!
  const token=click.dataset.act
  const bag=document.querySelector('[data-act=trip-items]')!
  expect(bag.nextElementSibling).toBe(click)
  expect(bag.querySelector('b')?.textContent).toBe('0')
  c('trip-items')
  expect(document.querySelector('.tripItems')?.textContent).toContain('还没有持有物')
  expect(document.querySelector('.modal')?.querySelectorAll('button')).toHaveLength(1)
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))
  expect(document.querySelector('[role=dialog]')).toBeNull()
  expect(document.querySelector('.storyPress')).toBe(click)
  expect(click.dataset.act).toBe(token)
  expect(document.querySelector('#flow')).toBe(flow)
  for(let j=0;j<60&&!flow.textContent?.includes('临时休息点');j++)document.querySelector<HTMLButtonElement>('.storyPress')!.click()
  expect(flow.textContent).toContain('获得 仓库平面图 ×1、应急医疗包 ×1')
  expect(document.querySelector('[data-act=trip-items] b')?.textContent).toBe('2')
  c('trip-items')
  expect(document.querySelectorAll('.tripItem')).toHaveLength(2)
  expect(document.querySelector('.tripItems')?.textContent).toContain('仓库平面图')
  expect(document.querySelector('.tripItems')?.textContent).toContain('×1')
  c('close');c('hudBack')
  c('svc:0:0:terminal:ruins');c('depart');c('trip-items')
  expect(document.querySelector('.tripItems')?.textContent).toContain('备用电池')
  expect(document.querySelector('.tripItems')?.textContent).not.toContain('仓库平面图')
  expect(JSON.parse(buf.get(key)!).w[0]).not.toHaveProperty('items')
  c('close');c('hudBack')
})
