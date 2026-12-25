import { expect, it, vi, afterEach } from 'vitest'
import { mountAttributes } from './attributes'

afterEach(()=>{vi.unstubAllGlobals()})
it('previews thresholds and stores only explicitly saved values per world and student',()=>{
  const storage = new Map<string,string>()
  vi.stubGlobal("localStorage",{getItem:(k:string)=>storage.get(k) ?? null,setItem:(k:string,v:string)=>storage.set(k,v)})
  function open(world=0,student=0){
    document.body.innerHTML='<section></section>'
    mountAttributes(document.querySelector('section')!,world,student)
    return document.querySelector('form')!
  }
  const form=open()
  const ranks=()=>Array.from(document.querySelectorAll('b'),b=>b.textContent)
  function edit(values:number[]){
    form.querySelectorAll('input').forEach((el,i)=>{
      el.value=String(values[i])
      el.dispatchEvent(new Event('input'))
    })
  }
  edit([0,99,100,200,300,400])
  expect(ranks()).toEqual(['F','F','E','D','C','B'])
  edit([499,500,600,700,800,999])
  const expected=['B','A','S','SS','SSS','SSS']
  expect(ranks()).toEqual(expected)
  form.querySelector('button')!.click()
  edit([-1,0,0,0,0,0])
  expect(form.checkValidity()).toBe(false)
  for(const [w,s] of [[0,1],[1,0]]){
    open(w,s)
    expect(ranks()).toEqual(Array(6).fill('B'))
  }
  open()
  expect(ranks()).toEqual(expected)
})

