import {afterEach,expect,it,vi} from 'vitest'
import {mountTraining,travelBuild,actorCards,holdings,validItemSource,type TemporaryCards} from './training'

import {generate,endItem} from './roaming-belongings'
import {viewpoint} from './roaming-check'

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
it('1363: independent teacher and an unconfigured student',()=>{
  vi.stubGlobal('localStorage',{getItem:(k:string)=>k.endsWith('.0.0')?
    JSON.stringify(k.includes('attributes')?[700,700,700,700,700,700]:{gear:[],taught:['深度调查']}):null})
  const teacher=actorCards(0,'teacher')
  expect(teacher.stats).toEqual(viewpoint.stats)
  expect(teacher.cards).toHaveLength(5)
  expect(actorCards(0,3).cards.map(c=>c.name)).toEqual(teacher.cards.map(c=>c.name))
  expect(actorCards(0,0).cards).toHaveLength(6)
  expect(holdings(3,{gear:[],taught:['未知卡']}).unknown).toEqual(['未知卡'])
})
it('1364: equipment grants and tags are independent, duplicates retain slot references',()=>{
  const gear=[0,1].map(()=>({name:'步枪',tags:['远射'],grants:['精确射击']}))
  const held=()=>holdings(1,{gear,taught:['精确射击']}).result
  expect(held().get('精确射击')?.sources).toHaveLength(3)
  expect(held().has('瞄准射击')).toBe(false)
  gear.pop()
  expect(held().get('精确射击')?.sources).toHaveLength(2)
  gear.pop()
  expect(held().get('精确射击')).toEqual({sources:[{kind:'taught'}],missing:'远射'})
})
it('1365: same-name lenses and scoped grants never change ownership during preview',()=>{
  const items=['a','b'].map(id=>generate(id,'仓库',0,['lens'],()=>0))
  items[0].used=true
  const card='深度调查'
  const temp:TemporaryCards={items,itemGrants:[{template:'lens',card,requires:{镜框:items[0].fields.镜框}}],
    scope:'story1',grants:[{actor:0,scope:'story1',step:'1',card}]}
  const snapshot=JSON.stringify(items)
  expect(holdings('teacher',undefined,temp).result.get(card)?.sources).toHaveLength(2)
  expect(holdings(0,undefined,{...temp,grants:[]}).result.has(card)).toBe(false)
  expect(holdings(0,undefined,temp).result.get(card)?.sources[0].kind).toBe('story')
  expect(JSON.stringify(items)).toBe(snapshot)
  expect(validItemSource(temp,card,'b')).toBe(true)
  endItem(items[1],'赠送')
  expect(validItemSource(temp,card,'b')).toBe(false)
  expect(validItemSource(temp,card,'a')).toBe(true)
  temp.scope='story2'
  expect(holdings(0,undefined,temp).result.has(card)).toBe(false)
  expect(holdings(0,{gear:[],taught:[card]},temp).result.get(card)?.sources).toEqual([{kind:'taught'}])
})
