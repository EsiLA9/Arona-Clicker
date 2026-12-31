import {afterEach,expect,it,vi} from 'vitest'
import {bindChallenge} from './challenge'
import {assembleChallenge} from './challenge-assembly'
import {workshopCatalog as catalog} from './challenge-sample'
import {creditGrowth,enterRoam,freshRoam} from './roaming'
import {generate,endItem} from './roaming-belongings'
import {holdings,orderedAvailable,validItemSource,type TemporaryCards} from './training'

afterEach(()=>vi.unstubAllGlobals())
function bind(event='service',roll=.9){
  const b=bindChallenge(catalog,event,1,['运动'],()=>roll)
  if(b.kind!=='bound')throw Error('missing fixture')
  return b
}
const itemGrants=[{template:'lens',card:'深度调查'}] as const
it('1395: uses live stats, isolated training and only valid companions',()=>{
  vi.stubGlobal('localStorage',{getItem:(k:string)=>k.endsWith('.2.0')?
    JSON.stringify(k.includes('attributes')?[400,400,400,600,700,400]:{gear:[],taught:['深度调查']}):null})
  const b=bind(),r=freshRoam(1,2),other=freshRoam(2,3)
  enterRoam(r).companions=[0,0,1,-1,20]
  r.absent=[1]
  r.teacherStats[3]=399
  const preview=()=>assembleChallenge(catalog,b,r).team
  const before=preview(),untouched=assembleChallenge(catalog,b,other)
  expect(before.map(p=>p.actor)).toEqual(['teacher',0])
  expect(before[0].candidates[0].card.numbers?.amount).toBe(5)
  expect(before[1].candidates[0].card.stage).toBe('敏锐观察')
  expect(before[1].candidates.at(-1)).toMatchObject({card:{name:'深度调查',rank:7},sources:[{kind:'taught'}]})
  creditGrowth(r,3,6)
  expect(preview()[0].candidates[0].card.numbers?.amount).toBe(6)
  expect(preview()[1]).toEqual(before[1])
  expect(assembleChallenge(catalog,b,other)).toEqual(untouched)
  expect(untouched.team).toHaveLength(1)
  expect(untouched.target.candidates.map(x=>x.card.id)).toEqual(['jam','dust'])
  expect(untouched.target.candidates[1].behavior.actions[0]).toMatchObject({type:'damage',amount:1})
})
it('1395: preserves distinct item bindings and scoped grants without sharing them',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const r=freshRoam(1)
  enterRoam(r).companions=[0]
  r.items=['a','b'].map(id=>generate(id,'仓库',0,['lens'],()=>0))
  const temp:TemporaryCards={itemGrants,scope:'here',grants:[{actor:0,scope:'here',step:'1',card:'深度调查'}]}
  const special=()=>assembleChallenge(catalog,bind(),r,temp).team.map(p=>p.candidates.filter(x=>x.card.name==='深度调查'))
  expect(special()[0]).toMatchObject([{sources:[{kind:'item',id:'a'},{kind:'item',id:'b'}]}])
  expect(special()[1]).toMatchObject([{sources:[{kind:'story'}]}])
  temp.scope='gone'
  endItem(r.items[1],'赠送')
  expect(validItemSource({...temp,items:r.items},'深度调查','b')).toBe(false)
  expect(special()[0]).toMatchObject([{sources:[{id:'a'}]}])
  expect(special()[1]).toEqual([])
})
it('1396: uses activity and target only, independent of skin and preview count',()=>{
  const r=freshRoam(1)
  enterRoam(r)
  r.items=[generate('a','仓库',0,['lens'],()=>0)]
  const prior=JSON.stringify(r)
  const cards=(event:string,roll=.9)=>assembleChallenge(catalog,bind(event,roll),r,{itemGrants}).team[0].candidates
  expect(cards('service').map(x=>x.expression.name)).toEqual(['检查结构','查找故障','拆检除尘'])
  expect(cards('service',0).at(-1)?.expression.actions).toEqual(['检修'])
  expect(cards('move').map(x=>x.card.name)).toEqual(['挥击','观察周围'])
  const skinned=assembleChallenge(catalog,bind(),r,{itemGrants},'校园棒球')
  expect(skinned.team[0].candidates.at(-1)).toMatchObject({expression:{name:'破解配球',actions:['清洁']},behavior:{cost:4}})
  expect(skinned.team[0].candidates.some(x=>x.card.name==='挥击')).toBe(false)
  expect(JSON.stringify(r)).toBe(prior)
})
it('1396: lookup count follows holdings while output follows catalog order',()=>{
  const held=holdings('teacher').result
  const expected=[...held.keys()].reverse()
  for(const size of [5,50000]){
    const index=new Map(expected.map((card,order)=>[card,{card,order}]))
    for(let order=index.size;order<size;order++)index.set(String(order),{card:String(order),order})
    const get=vi.spyOn(index,'get')
    expect(orderedAvailable(held,index)).toEqual(expected)
    expect(get).toHaveBeenCalledTimes(5)
  }
})
