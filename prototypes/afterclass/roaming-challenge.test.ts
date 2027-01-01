import {expect,it} from 'vitest'
import {act,start,restore,type World} from './engine'
import {generate} from './roaming-belongings'
import {separate,valid} from './roaming-events'
import {advanceRoamClick,playback,playbackToken,roamProgress,setPlayback} from './roaming-play'

const click=(w:World)=>advanceRoamClick(w,playbackToken(w))
const step=(w:World)=>playback(w,playbackToken(w),undefined,{manual:true})
function workshop(items=false,seed=3,companions:number[]=[]){
 const g=start(0),w=g.w[0]
 act(g,'area2',0);setPlayback(w,'start')
 const s=w.roam.session!
 s.node='meet';s.companions=companions
 if(items)w.roam.items=['a','b'].map(id=>generate(id,'门廊',0,['cloth'],()=>0))
 expect(playback(w,playbackToken(w),undefined,{directive:{node:'rounds',site:'shed'}})).toBe(true)
 w.roam.rng=seed
 expect(playback(w,playbackToken(w),undefined,{directive:{member:'service'}})).toBe(true)
 return {g,w,s,c:s.action!.challenge!}
}

it('1403: first line binds the actual object, one slot per meter, stale taps and JSON recovery',()=>{
 const {g,w,s,c}=workshop()
 const serial=s.scene!.serial
 expect(click(w)).toBe(true)
 expect(w.messages.at(-1)?.text).toContain(c.bound.name)
 expect(roamProgress(w)?.total).toBeGreaterThan(2);expect(s.cue?.phase).toBe('body')
 let moves=0
 for(let i=0;i<150&&w.roam.session!.action;i++){
  const token=playbackToken(w),copy=restore(JSON.stringify(g)).w[0]
  expect(copy.roam).toEqual(w.roam)
  const left=s.action!.challenge!.remaining
  expect(click(w)).toBe(true)
  expect(advanceRoamClick(w,token)).toBe(false)
  expect(click(copy)).toBe(true)
  expect(copy.roam).toEqual(w.roam)
  expect(copy.messages).toEqual(w.messages)
  if(w.roam.session!.action){
   expect(w.roam.completed).toBe(0)
   const used=left-s.action!.challenge!.remaining
   expect([0,1]).toContain(used);moves+=used
  }
 }
 expect(moves).toBeGreaterThan(1)
 expect(w.roam.history).toEqual(['service'])
 expect(w.roam.session!.scene!.serial).toBe(serial)
 expect(w.roam.session!.scene!.stack[0].visits).toBe(1)
 expect(w.roam.rng).toBe(s.action!.challenge!.rng)
})
it('1404: empty scene finishes its story, failed commit retains exact item, retry exits once',()=>{
 const {g,w,s,c}=workshop(true)
 expect(c.bound.problem).toBe('dusty')
 c.rules.probability=1
 c.units['p:teacher'].sCost=5
 s.scene!.energy=1
 expect(click(w)).toBe(true)
 expect(s.scene!.energy).toBe(1)
 for(let n=0;n<30&&!s.action!.challenge!.end;n++)expect(click(w)).toBe(true)
 expect(s.action!.challenge).toMatchObject({end:{result:'clean'},consume:['a']})
 expect(s.scene).not.toBeNull()
 expect(w.messages.at(-1)?.text).toContain('正常打印')
 const token=playbackToken(w)
 expect(playback(w,token,undefined,{checkCommit(){throw Error('retry')}})).toBe(false)
 expect(s.note).toBe('retry')
 expect(w.roam.items.map(x=>x.state)).toEqual(['携带','携带'])
 expect(w.roam.completed).toBe(0);expect(w.roam.history).toEqual([])
 expect(s.scene!.energy).toBe(0)
 const restored=restore(JSON.stringify(g)).w[0]
 expect(click(restored)).toBe(true)
 expect(advanceRoamClick(restored,token)).toBe(false)
 for(let i=0;i<64&&restored.roam.session?.scene;i++)expect(click(restored)).toBe(true)
 expect(restored.roam.items.map(x=>x.state)).toEqual(['使用','携带'])
 expect(restored.roam.history).toEqual(['service'])
 expect(restored.roam.teacherGrowth[4]).toBe(5)
 expect(restored.roam.session!.scene).toBeNull()
 expect(restored.roam.session!.node).toBe('rounds')
 expect(restored.messages.filter(x=>x.kind==='roamTravel')).toHaveLength(1)
 for(let i=0;i<8&&!restored.roam.session?.scene;i++)expect(click(restored)).toBe(true)
 expect(restored.roam.session!.scene).not.toBeNull()
})
it('1404: teacher exhaustion ends combat first, departure follows the story even with scene energy',()=>{
 const {w,s,c}=workshop()
 c.units['p:teacher'].hp=1
 expect(step(w)).toBe(true)
 for(let i=0;i<4&&!s.action!.challenge!.end;i++)expect(step(w)).toBe(true)
 expect(s.action!.challenge!.end?.kind).toBe('failure')
 expect(s.scene!.energy).toBeGreaterThan(0)
 expect(w.messages.at(-1)?.text).toContain('暂时搁置')
 expect(w.roam.completed).toBe(0)
 for(let i=0;i<15&&w.roam.session?.scene;i++)expect(click(w)).toBe(true)
 expect(w.roam.session?.scene).toBeNull()
 expect(w.roam.completed).toBe(1)
})
it('1404: last energy leaves only after the result',()=>{
 const g=start(0),w=g.w[0]
 act(g,'area2',0);setPlayback(w,'start')
 for(const directive of [{site:'office'},{member:'clock'}])
  expect(playback(w,playbackToken(w),undefined,{directive})).toBe(true)
 click(w)
 const s=w.roam.session!
 while(s.action!.beat===1)expect(click(w)).toBe(true)
 s.scene!.energy=1;s.cue!.done=roamProgress(w)!.total-1
 expect(click(w)).toBe(true)
 expect(w.roam.history).toEqual(['clock'])
 expect(w.roam.session?.leaving).toBe(true)
 for(let i=0;i<40&&w.roam.session?.scene;i++)expect(click(w)).toBe(true)
 expect(w.roam.session!.scene).toBeNull()
})
it('1405: missing participant or obsolete target invalidates only the saved event',()=>{
 const {g,s,c}=workshop(false,3,[0])
 c.bound.ref='obsolete'
 const w=restore(JSON.stringify(g)).w[0]
 expect(valid(w.roam,w.roam.session!.action!)).toBe(false)
 expect(click(w)).toBe(false)
 c.bound.ref='printer'
 expect(c.units['p:0']).toBeDefined()
 separate(g.w[0].roam,0,true)
 expect(valid(g.w[0].roam,s.action!)).toBe(false)
 expect(g.w[0].roam.completed).toBe(0)
})
it('1404: default solo loadout can succeed or exhaust the teacher without editing any meters',()=>{
 const counts:Record<string,number>={}
 for(let seed=1;seed<=100;seed++){
  const {w,s}=workshop(false,seed)
  for(let n=0;n<30&&!s.action!.challenge!.end;n++)step(w)
  const kind=s.action!.challenge!.end!.kind
  counts[kind]=(counts[kind]??0)+1
  expect(step(w)).toBe(true)
  expect(w.roam.session!.scene===null).toBe(kind==='failure')
 }
 console.log('solo workshop',counts)
 expect(counts.failure).toBeGreaterThan(0)
 expect(counts.success).toBeGreaterThan(0)
})

it('1405: pause, reserved item invalidation, cancellation and a teammate surviving departure',()=>{
 const {w,s,c}=workshop(true,3,[0])
 s.paused=true
 expect(playback(w,playbackToken(w))).toBe(false)
 expect(s.action!.beat).toBe(0)
 c.rules.probability=1
 c.units['p:teacher'].sCost=5
 s.scene!.energy=0
 for(let i=0;i<6&&!s.action!.challenge!.end;i++)expect(step(w)).toBe(true)
 expect(s.action!.challenge!.consume).toEqual(['a'])
 const copy=structuredClone(w)
 copy.roam.items.shift()
 expect(step(copy)).toBe(false)
 expect(copy.roam.items[0].state).toBe('携带')
 expect(copy.roam.completed).toBe(0)
 const cancelled=structuredClone(w)
 expect(setPlayback(cancelled,'end')).toBe(true)
 expect(cancelled.roam.items[0].state).toBe('携带')
 expect(step(w)).toBe(true)
 expect(w.roam.session?.companions).toEqual([0])
 expect(w.roam.session?.scene).toBeNull()
})
