import {afterEach,expect,it,vi} from 'vitest'
import {Trip} from './trip'
import {makeUnit,outcome} from './scene'

const decide=({options}:{options:readonly string[]})=>options[0]
afterEach(()=>vi.unstubAllGlobals())

it('pries the optional box independently, grants once, then opens the required gate',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const run=new Trip(0,[0],decide)
  expect(run.units.get('e0')).toMatchObject({kind:'openable',hp:10,sCost:2})
  expect(run.units.get('e1')).toMatchObject({kind:'openable',hp:6,sCost:0})
  expect(run.swap('p0-main','搜索物资')).toBe(true)
  expect(run.retarget('p0-main','e1')).toBe(true)
  run.advance()
  expect(run.units.get('e0')?.hp).toBe(10)
  expect(run.units.get('e0')?.sCost).toBe(2)
  expect(run.units.get('e1')?.hp).toBe(0)
  expect(run.items).toEqual([{id:'maintenance-part',count:1}])
  expect(run.resolved).toBe(false)
  expect(run.targets('p0','调查')).toEqual(['e0'])
  expect(run.targets('p0','近身格斗')).toEqual(['e0'])
  expect(run.retarget('p0-main','e1')).toBe(false)
  expect(run.right()).toContain('货箱 · 已打开')
  for(let i=0;i<8*3&&!run.resolved;i++)run.advance()
  expect(run.units.get('e0')?.hp).toBe(0)
  expect(run.result).toBe('success')
  expect(run.itemCount).toBe(1)
  expect(run.messages.filter(m=>m.text.includes('获得 旧维修零件'))).toHaveLength(1)
  // Explicit re-entry cannot duplicate the same scene's one-time find.
  run.enter()
  expect(run.retarget('p0-main','e1')).toBe(true)
  run.advance()
  expect(run.itemCount).toBe(1)
})

it('allows opening the box first, immediately closes play once the exit opens',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const both=new Trip(0,[0,1,2],decide)
  expect(both.retarget('p2-main','e1')).toBe(true)
  const playback=both.play('p2-main','e1',both.token)!
  expect(playback.steps.map(step=>step.id)).toEqual(['p2-main'])
  const find=playback.steps.find(step=>step.changes.some(c=>c.id==='e1'&&c.before.hp>0&&!c.after.hp))!
  expect(find.itemCount).toBe(1)
  expect(both.messages[find.messageEnd-1]).toMatchObject({kind:'find',text:expect.stringContaining('旧维修零件')})
  both.advance();both.advance()
  expect(both.result).toBe('success')
  expect(both.units.get('e0')?.hp).toBe(0)
  expect(both.units.get('e1')?.hp).toBe(0)
  expect(both.itemCount).toBe(1)
  both.advance()
  expect(both.index).toBe(1)
  const gateOnly=new Trip(0,[0,1,2],decide)
  gateOnly.advance();gateOnly.advance()
  expect(gateOnly.play('p2-main','e1',gateOnly.token)).toBeUndefined()
  expect(gateOnly.result).toBe('success')
  expect(gateOnly.units.get('e1')?.hp).toBe(6)
  expect(gateOnly.itemCount).toBe(0)
  gateOnly.advance()
  expect(gateOnly.index).toBe(1)
  const enemy=makeUnit({kind:'enemy',hp:5});enemy.hp=0
  expect(outcome({kind:'targets',targets:['e0'],limit:3,timeout:'failure'},new Map([['p0',makeUnit({kind:'student',hp:5})],['e0',enemy],['e1',makeUnit({kind:'openable',hp:6})]]),1)).toBe('success')
})

it('cannot advance through a gate that never opened',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const run=new Trip(0,[0,1],({kind,options})=>kind==='skill'?'':kind==='normal'&&options.includes('保护队友 B')?'保护队友 B':options[0])
  for(let i=0;i<8*4&&!run.resolved;i++)run.advance()
  expect(run.units.get('e0')?.hp).toBe(10)
  expect(run.result).toBe('failure')
  expect(run.end).toBe(true)
  expect(run.messages.at(-1)?.text).toContain('未能打开通路')
  run.advance()
  expect(run.index).toBe(0)
})
