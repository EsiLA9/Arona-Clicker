import {afterEach,expect,it,vi} from 'vitest'
import {mountTraining,travelBuild} from './training'

afterEach(()=>vi.unstubAllGlobals())
it('1362: keeps students distinct and distinguishes ownership from departure',()=>{
  const store=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(key:string)=>store.get(key)??null})
  const names=(student:number,line=0)=>travelBuild(line,student).cards.map(c=>c.name)
  const base=['挥击','观察周围','搜索物资','保护队友','询问情况']
  expect(names(0)).toEqual(base)
  expect(names(1)).toEqual([...base,'深度调查'])
  expect(names(2)).toEqual([...base,'引导话题'])
  const panel=document.createElement('section')
  document.body.append(panel)
  try{
    mountTraining(panel,0,0,s=>s)
    expect(panel.querySelector('[data-card="弱点狙击"]')?.textContent).toContain('缺少 远射')
  }finally{panel.remove()}
  store.set('ac.afterclass.training.v1.0.0',JSON.stringify({gear:[{name:'步枪',tags:['远射'],grants:['瞄准射击']}],taught:['瞄准射击']}))
  expect(names(0)).toEqual(['瞄准射击',...base,'弱点狙击'])
  expect(names(0,1)).toEqual(base)
})
