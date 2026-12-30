import {afterEach,expect,it,vi} from 'vitest'
import {Trip} from './trip'
import {makeUnit} from './scene'
import {behaviorOf,planRound} from './round'
import {resolveRound} from './resolve'

const first=({options}:{options:readonly string[]})=>options[0]
afterEach(()=>vi.unstubAllGlobals())
function at(index:number,ids=[0,1,2]){
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const run=new Trip(0,ids,first);run.index=index;run.enter();return run
}
it('separates terminal information, optional cabinet and the stranger’s actual doubts',()=>{
  const run=at(3)
  expect(run.units.get('e0')?.meter).toBe('待查信息')
  expect(run.targets('p0','近身格斗')).toEqual(['e1'])
  for(const id of [0,1,2])run.swap('p'+id+'-main','搜索物资')
  for(const id of [0,1])run.retarget('p'+id+'-main','e0')
  run.play('p2-main','e1',run.token)
  run.advance();run.advance()
  expect(run.units.get('e0')?.done).toBe('查明')
  expect(run.items).toContainEqual({id:'spare-battery',count:1})
  expect(run.result).toBe('success')
  run.advance()
  expect(run.index).toBe(4)
  expect(run.units.get('e0')?.hp).toBe(8)
  expect(run.messages.at(-1)?.text).toContain('终端记录')
  expect(run.targets('p0','对话')).toEqual(['e0'])
  expect(run.messages.at(-1)?.text).not.toContain('黄色标线')
  for(const id of [0,1,2])run.swap('p'+id+'-main','询问情况')
  run.advance();run.advance()
  expect(run.units.get('e0')?.done).toBe('释疑')
  expect(run.result).toBe('success')
  expect(run.messages.some(m=>m.text.includes('疑虑 −'))).toBe(true)
  expect(run.messages.some(m=>m.text.includes('沿着黄色标线'))).toBe(true)
  run.index=8;run.enter();expect(run.units.get('e1')?.hp).toBe(4)
  const noClue=at(4)
  expect(noClue.units.get('e0')?.hp).toBe(10)
})
it('uses one next-action weakness and a first-hit trait without duplicate triggers',()=>{
  const player=makeUnit({kind:'student',hp:20,sCost:4})
  const enemy=makeUnit({kind:'enemy',hp:15,trait:{name:'应急防护',when:'hit',buff:'shield',amount:2}})
  const units=new Map([['p0',player],['e0',enemy]])
  const goal={kind:'targets',targets:['e0'],limit:4,timeout:'timeout'} as const
  const actions=[['观察力',6],['伤害',4],['伤害',4]] as const
  const log=resolveRound(planRound(actions.map(([effect,amount],i)=>({id:'a'+i,owner:'p0',target:'e0',speed:8-i,behavior:behaviorOf({effect,amount,sCost:0})}))),units,goal,1)
  expect(enemy.hp).toBe(7)
  expect(enemy.weakness).toBe(0)
  expect(enemy.shield).toBe(0)
  expect(log.results.flatMap(r=>r.notes).filter(note=>note.includes('应急防护'))).toHaveLength(1)
  expect(log.results.flatMap(r=>r.notes).filter(note=>note.includes('利用弱点'))).toHaveLength(1)
})
it('keeps real travel health separate from exercises and offers a real retreat path',()=>{
  const run=at(6,[0,1])
  run.party[0].hp=7;run.party[0].sCost=1
  expect(run.units.get('p0')).not.toBe(run.party[0])
  run.units.get('p0')!.hp=0;run.units.get('p1')!.hp=0
  run.advance()
  expect(run.result).toBe('timeout');expect(run.end).toBe(false)
  expect(run.party[0].hp).toBe(7);expect(run.party[0].sCost).toBe(1)
  run.advance();expect(run.index).toBe(7)
  expect(run.units.get('p0')).not.toBe(run.party[0])
  run.index=8;run.enter()
  expect(run.units.get('e0')?.shield).toBe(3)
  const card=run.mounted.find(c=>c.owner==='p0')!
  run.swap(card.id,'挥击');run.retarget(card.id,'e1')
  run.advance()
  expect(run.units.get('e1')?.hp).toBe(0)
  expect(run.units.get('e0')?.hp).toBeGreaterThan(0)
  expect(run.result).toBe('success')
  expect(run.outcomes.at(-1)?.text).toContain('安全门已经开启')
  run.advance();expect(run.index).toBe(9)
  expect(run.messages.at(-1)?.text).toContain('调查总结')
})
