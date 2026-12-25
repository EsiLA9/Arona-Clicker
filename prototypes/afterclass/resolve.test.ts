import {it,expect} from 'vitest'
import {planRound,behaviorOf} from './round'
import {makeUnit} from './scene'
import {resolveRound} from './resolve'

it('falls back once without payment when another action already defeated the target',()=>{
  const fast=makeUnit({kind:'student',hp:10}),slow=makeUnit({kind:'student',hp:10})
  slow.base.maxSCost=10
  slow.sCost=3
  const units=new Map([['p0',fast],['p1',slow],['e0',makeUnit({kind:'enemy',hp:2})],['e1',makeUnit({kind:'enemy',hp:2})]])
  const plan=planRound([1,0].map(i=>({id:'a'+i,owner:'p'+i,speed:8-i,target:'e0',
    behavior:behaviorOf({effect:'伤害',amount:3,sCost:i?-2:0})})))
  const log=resolveRound(plan,units,{kind:'targets',targets:['e0','e1'],limit:3,timeout:'timeout'},1)
  expect(log.results.map(r=>r.id)).toEqual(['a0','a1'])
  expect(log.results[0]).toMatchObject({status:'executed',target:'e0',changes:[{id:'e0',before:{hp:2},after:{hp:0}}]})
  expect(log.results[1]).toMatchObject({status:'standby',target:'p1',changes:[{id:'p1',before:{sCost:3},after:{sCost:4}}]})
  expect(slow.sCost).toBe(4)
  expect(units.get('e1')?.hp).toBe(2)
})
it('applies shield before damage, clamps healing and spends only the actual cost',()=>{
  const p=makeUnit({kind:'student',hp:10})
  p.hp=9
  p.sCost=3
  p.base.defense=1
  const units=new Map([['p0',p],['e0',makeUnit({kind:'enemy',hp:5})]])
  const plan=planRound((['护盾','伤害','治疗量'] as const).map((effect,i)=>({
    id:String(i),owner:i===1?'e0':'p0',target:'p0',speed:7,
    behavior:behaviorOf({effect,amount:[3,6,8][i],sCost:i===2?-2:0})
  })))
  resolveRound(plan,units,{kind:'targets',targets:['e0'],limit:3,timeout:'timeout'},1)
  expect([p.hp,p.sCost,p.shield]).toEqual([10,1,0])
})
