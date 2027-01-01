import {expect,it} from 'vitest'
import {act,start,restore,type World} from './engine'
import {freshRoam,resumable,type RoamAction} from './roaming'
import {advanceRoamClick,playbackToken,playback,setPlayback,episodes} from './roaming-play'
import {companion,teacher,say,group,stage,reply,type Reply} from './roaming-replies'
import {generate} from './roaming-belongings'
import {separate} from './roaming-events'

function startAt(member='service',seed=3){
 const g=start(0),w=g.w[0]
 act(g,'area2',0);w.roam=freshRoam(seed);setPlayback(w,'start')
 for(const directive of [{site:'office'},{member}]){
  w.roam.rng=seed
  expect(playback(w,playbackToken(w),undefined,{directive})).toBe(true)
 }
 return {g,w,r:w.roam,a:w.roam.session!.action!}
}
function until(w:World,stop:()=>boolean){
 for(let i=0;i<200&&!stop();i++)expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 expect(stop()).toBe(true)
}
it('D01: weighted candidates, bounded avoidance and no writes to gameplay randomness',()=>{
 const r=freshRoam(89),a:RoamAction={id:'clock',serial:0,member:'clock',beat:1}
 const choose=(spec:Reply)=>reply(r,a,'talk',spec,{who:3})?.[0][1]
 expect(choose('固定')).toBe('固定')
 expect(choose(say([{text:'无效',weight:NaN},{text:'零',weight:0}]))).toBeUndefined()
 const seq=Array.from({length:15},()=>choose(say(['甲','乙','丙'],2)))
 for(let i=2;i<seq.length;i++)expect(new Set(seq.slice(i-2,i+1)).size).toBe(3)
 let heavy=0
 for(a.serial=1;a.serial<=1000;a.serial++)if(choose(say(['轻',{text:'重',weight:4}],0))==='重')heavy++
 expect(heavy).toBeGreaterThan(740);expect(heavy).toBeLessThan(860)
 expect(r.rng).toBe(89);expect(r.recentReplies).toHaveLength(48)
 expect(resumable(r)).toBe(true);expect(resumable({...r,recentReplies:[null]})).toBe(false)
})
it('D02: thresholds, recovery, actor energy, usage and per-event peaks',()=>{
 const {r,a}=startAt(),c=a.challenge!,unit=c.units.object
 const choose=(spec:Reply,uses=0)=>reply(r,a,'test',spec,{who:-1,owner:'object',uses})?.[0][1]
 const spec=stage({by:'progress',steps:[{at:0,lines:'初'},{at:.3,lines:'中'},{at:.75,lines:'末'}]})
 unit.hp=c.bound.progress*.7;expect(choose(spec)).toBe('中')
 unit.hp=1;expect(choose({...spec,lock:true})).toBe('末')
 unit.hp=c.bound.progress;expect(choose(spec)).toBe('初');expect(choose({...spec,lock:true})).toBe('末')
 expect(choose({...spec,by:'energy'})).toBe('末')
 expect(choose(stage({by:'uses',steps:[{at:2,lines:'再次'}]}),2)).toBe('再次')
 c.round=3;expect(choose(stage({by:'round',steps:[{at:2,lines:'后来'}]}))).toBe('后来')
 expect(reply(r,{...a,voice:undefined},'test',{...spec,lock:true},{who:-1})?.[0][1]).toBe('初')
})
it('D03: one group, saved partner and zero extra cost, no substitution on departure',()=>{
 const {g,w,r}=startAt('clock'),s=r.session!
 const before=episodes.clock.replies
 s.companions=[1,0]
 episodes.clock.replies={1:group([[teacher('先问'),companion('我来答','joy'),teacher('谢谢')]])}
 try{
  until(w,()=>s.action?.voice?.tail?.length===2)
  const copy=restore(JSON.stringify(g)).w[0]
  const energy=s.scene!.energy!
  separate(copy.roam,1)
  until(copy,()=>copy.roam.completed===1)
  expect(copy.messages.some(m=>m.text==='我来答')).toBe(false)
  until(w,()=>w.messages.at(-1)?.text==='我来答')
  expect(w.messages.at(-1)).toMatchObject({who:1,emotion:'joy'})
  expect(s.cue?.cost).toBe(0)
  until(w,()=>w.roam.completed===1)
  expect(w.roam.session!.scene!.energy).toBe(energy-3)
  expect(copy.roam.rng).toBe(w.roam.rng)
  expect(w.messages.filter(m=>m.text==='谢谢')).toHaveLength(1)
 }finally{episodes.clock.replies=before}
})
it('D04: require matching scene, target, held item, student and recorded result',()=>{
 const {r,a}=startAt(),c=a.challenge!
 const filter=group([{when:{scene:['办公'],target:['机械'],item:'cloth',companion:0,
  past:{event:'service',outcome:'success',target:'printer',site:'office'}},rows:[companion('又见面了。')]}])
 const choose=()=>reply(r,a,'history',filter,{who:3})
 r.items=[generate('x','库房',0,['cloth'],()=>0)]
 r.session!.companions=[1,0]
 const old={at:1,visit:1,site:'office',place:'办公室',title:'维修',items:[],result:'维修结束'}
 r.memories=[old];expect(choose()).toBeUndefined()
 Object.assign(old,{event:'service',outcome:'failure',target:'printer'});expect(choose()).toBeUndefined()
 Object.assign(old,{outcome:'success'});expect(choose()?.[0][0]).toBe(0)
 c.consume.push('x');expect(choose()).toBeUndefined()
 c.consume=[];r.absent.push(0);expect(choose()).toBeUndefined()
})
it('D05: preparing, restoring and executing share a single draw and keep the same gameplay',()=>{
 const run=(alternate:boolean)=>{
  const {w,g,r,a}=startAt()
  const e=episodes.service,old=e.replies,dialogue=e.interaction!.dialogue
  try{
   if(alternate){
    e.replies={0:group([[teacher('先看看。'),teacher('再想想。')]])}
    e.interaction!.dialogue={}
   }
   until(w,()=>r.session!.cue?.phase==='play')
   const pending=structuredClone(w.messages.at(-1)!),id=pending.roamLine
   const copy=restore(JSON.stringify(g)).w[0]
   for(const world of [w,copy])until(world,()=>world.roam.completed===1)
   const past=w.messages.find(m=>m.roamLine===id)
   expect(past?.interaction).toMatchObject({played:true,speech:pending.text})
   expect(copy.roam).toEqual(w.roam);expect(copy.messages).toEqual(w.messages)
   expect(w.roam.memories?.[0].outcome).toBe(a.challenge!.end!.kind)
   return [w.roam.rng,w.roam.teacherGrowth,w.roam.items,w.coins,w.roam.history,w.roam.session!.scene,a.challenge!.uses,a.challenge!.end]
  }finally{e.replies=old;e.interaction!.dialogue=dialogue}
 }
 expect(run(false)).toEqual(run(true))
})
