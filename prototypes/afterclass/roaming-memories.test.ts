import {it,expect} from 'vitest'
import {start,act,restore} from './engine'
import {freshRoam,resumable,type Directive} from './roaming'
import {playback,playbackToken,setPlayback} from './roaming-play'
import {generate} from './roaming-belongings'
import {bagSheet,memorySheet} from './roaming-journal'
import {memoryLimit} from './roaming-memories'

function walk(){
 const g=start(0)
 let w=g.w[0]
 act(g,'area2',0);w.roam=freshRoam(42);setPlayback(w,'start')
 function step(directive?:Directive){
  expect(playback(w,playbackToken(w),undefined,{manual:true,directive})).toBe(true)
 }
 function site(site:string,node='walk'){
  if(w.roam.session!.scene)step({leave:true})
  step({site,node})
  expect(w.roam.session!.scene?.relation).toBe(site)
 }
 function finish(member:string){
  step({member})
  expect(w.roam.session!.action?.member).toBe(member)
  for(let i=0;i<12&&w.roam.session!.action;i++)step()
  expect(w.roam.session!.action).toBeNull()
 }
 return {site,finish,step,get w(){return w},reload(){w=restore(JSON.stringify(g)).w[0]}}
}

it('钟声只在新场景的高处兑现，提交中断、重读和旧令牌不会多给成长',()=>{
 const t=walk()
 t.site('office');t.finish('clock')
 expect(memorySheet(t.w)).toContain('去高处听钟声')
 t.site('bench');t.finish('cloud')
 expect(t.w.roam.memories![0].resolved).toBeUndefined()
 t.reload()
 t.site('landing','meet');t.finish('sky')
  expect(t.w.roam.memories![0].resolved).toBeUndefined() // unrelated entry does not cash out a later story
  t.step({member:'later-clock'});expect(t.w.roam.session!.action?.followFrom).toBe(1);t.step();t.step();t.step()
 const token=playbackToken(t.w),before=t.w.roam.teacherGrowth[4]
 expect(playback(t.w,token,undefined,{checkCommit(){throw Error('中断')}})).toBe(false)
 expect(t.w.roam.memories).toHaveLength(3)
 expect(t.w.roam.teacherGrowth[4]).toBe(before)
 t.step()
 expect(playback(t.w,token)).toBe(false)
 expect(t.w.roam.memories![0].resolved).toBe(4)
 expect(t.w.roam.teacherGrowth[4]).toBe((before+1)%6)
 t.finish('stairs')
 expect(t.w.roam.memories!.filter(x=>x.echo)).toHaveLength(1)
 expect(memorySheet(t.w)).toContain('接续第 1 次')
})

it('播种后离手，原地点重访发芽，同名物品按实例追溯',()=>{
 const t=walk()
 t.site('bench')
 const seed=generate('a','天台',0,['seed'],()=>0)
 t.w.roam.items=[seed]
 t.finish('cloud');t.finish('itemUse')
 expect(t.w.roam.items[0].holder).toBeNull()
 t.w.roam.items.push({...seed,id:'b'})
 t.reload()
 t.site('office');t.finish('clock')
 expect(t.w.roam.memories![1].resolved).toBeUndefined()
 t.site('bench');t.finish('cloud');expect(t.w.roam.memories![1].resolved).toBeUndefined();t.finish('later-seed')
 const before=JSON.stringify(t.w.roam)
 expect(memorySheet(t.w)).toContain('嫩叶')
 expect(bagSheet(t.w)).toContain('后续见第 5 次')
 expect(bagSheet(t.w).match(/<summary>物品经历/g)).toHaveLength(1)
 expect(JSON.stringify(t.w.roam)).toBe(before)
})

it('旧档不补发，记录有上限，异常记录不能进入视图',()=>{
 const t=walk()
 expect(resumable(t.w.roam)).toBe(true)
 for(let i=0;i<memoryLimit+2;i++){t.site('office');t.finish('clock')}
 expect(t.w.roam.memories).toHaveLength(memoryLimit)
 expect(t.w.roam.memories![0].at).toBe(3)
 expect(resumable({...t.w.roam,memories:[null]})).toBe(false)
})

it('legacy in-progress follow-up migrates once and preserves its exact source across reload',()=>{
 const t=walk();t.site('office');t.finish('clock');t.site('landing','meet')
 t.step({member:'later-clock'});expect(t.w.roam.session!.action?.followFrom).toBe(1)
 delete t.w.roam.opportunities;t.reload();expect(t.w.roam.opportunities?.length).toBe(1);t.reload()
 expect(t.w.roam.opportunities?.length).toBe(1)
 for(let i=0;i<10&&t.w.roam.session!.action;i++)t.step()
 expect(t.w.roam.memories?.at(-1)?.from).toBe(1);expect(t.w.roam.opportunities).toEqual([])
})
