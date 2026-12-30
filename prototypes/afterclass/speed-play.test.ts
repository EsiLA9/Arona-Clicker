import {expect,it,afterEach,vi} from 'vitest'
import {Trip} from './trip'

afterEach(()=>vi.unstubAllGlobals())
function setup(index=1){
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const run=new Trip(0,[0,1,2],({options})=>options[0])
  run.index=index
  run.enter()
  return run
}
it('keeps intents fixed through replacement and cancels only the chosen pending action',()=>{
  const run=setup(),old=run.token
  expect(run.threshold).toBe(9)
  expect(run.play('p0-main','e0',old)).toBeUndefined()
  const intent=run.mounted.find(c=>c.id==='e1-main')!
  expect(run.swap('p0-main','紧急干扰')).toBe(true)
  expect(intent.target).toBe('p0-main')
  expect(run.play('p0-main','e0-main',old)).toBeUndefined()
  const energy=run.party[0].sCost
  const result=run.play('p0-main','e0-main',run.token)!
  expect(result.steps[0].interrupted).toBe('e0-main')
  expect(run.party[0].sCost).toBe(energy-2)
  expect(run.mounted.includes(intent)).toBe(true)
  expect(run.reason(intent)).toBe('目标失效')
  expect(run.threshold).toBe(-Infinity)
  expect(run.swap('p0-main','挥击')).toBe(false)
})
it('drops the speed gate, keeps ties playable and never spends on illegal targets',()=>{
  const run=setup()
  run.units.get('e1')!.base.speed=7

  expect(run.next?.id).toBe('e0-main')
  expect(run.play('p1-main','p0',run.token)).toBeUndefined()
  expect(run.swap('p1-main','紧急干扰')).toBe(true)
  const token=run.token
  expect(run.play('p1-main','e0-main',token)?.steps).toHaveLength(1)
  expect(run.threshold).toBe(7)
  expect(run.next?.id).toBe('p0-main')
  expect(run.play('p0-main','e0',token)).toBeUndefined()
  expect(run.play('p0-main','e0',run.token)?.steps[0].status).toBe('executed')
})
it('a normal action can fund a separate skill in the same round',()=>{
  const run=setup(0)
  expect(run.swap('p1-main','观察周围')).toBe(true)
  const skill=run.mounted.find(c=>c.id==='p1-skill')!
  expect(run.reason(skill)).toBe('技力 3/4')
  expect(run.play(skill.id,'e0',run.token)).toBeUndefined()
  expect(run.play('p1-main','e1',run.token)?.steps).toHaveLength(1)
  expect(run.reason(skill)).toBe('')
  expect(run.play(skill.id,'e1',run.token)?.steps).toHaveLength(1)
  expect(run.party[1].sCost).toBe(0)
  expect(run.round).toBe(1)
  expect(run.itemCount).toBe(1)
})
it('plays a low-speed response before faster enemies and advances a single intent per Click',()=>{
  const run=setup()
  expect(run.swap('p2-main','仓促反击')).toBe(true)
  expect(run.play('p2-main','e0',run.token)?.steps[0].status).toBe('executed')
  expect(run.advance()?.steps[0].id).toBe('e0-main')
  expect(run.threshold).toBe(8)
  expect(run.round).toBe(1)
})
