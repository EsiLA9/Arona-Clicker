import {it,expect} from 'vitest'
import {start,restore,act,visit,park} from './engine'
import {setPlayback,playback,playbackToken,choices} from './roaming-play'
import {normalCatalog,compile,ordinary} from './roaming-catalog'
import {enterRoam,selectStep,freshRoam} from './roaming'
import {generate,capacity} from './roaming-belongings'
function pair(){const g=start(0),w=g.w[0];act(g,'area2',0);w.roam=freshRoam(10);setPlayback(w,'start');return {g,w}}
it('每一步刷新与继续：抽出未播、子池、已掷没选、结算前后，结果和下一次随机逐帧相同',()=>{
 const {g,w}=pair();let frames=0
 for(let j=0;j<150;j++){const restored=restore(JSON.stringify(g)).w[0],opt=choices(w).length?0:undefined
  const cloneOpt=choices(restored).length?0:undefined;expect(playback(restored,playbackToken(restored),cloneOpt,{manual:true})).toBe(playback(w,playbackToken(w),opt,{manual:true}))
  expect(restored.roam).toEqual(w.roam);expect(restored.messages).toEqual(w.messages);frames++
 }
 expect(frames).toBe(150)
})
it('满载与双同行刷新不相互污染；读档及切线不发奖励；跨线旧令牌不能在新线上执行',()=>{
 const {g,w}=pair(),r=w.roam,s=r.session!;s.companions=[0,1];s.joined={0:{source:'公园',at:0},1:{source:'广场',at:0}};r.items=Array.from({length:capacity},(_,j)=>generate('x'+j,'办公桌',0,['ticket'],()=>0))
 const before=JSON.stringify(r),old=playbackToken(w);park(g,0);visit(g,1,0);act(g,'area2',0);setPlayback(g.w[1],'start')
 expect(playback(g.w[1],old,undefined,{manual:true})).toBe(false);const back=restore(JSON.stringify(g))
 expect(JSON.stringify(back.w[0].roam)).toBe(before);expect(back.w[1].roam.items.length).toBe(0)
})
it('不允许在错误阶段消耗强制指令；地点根池不因调试指令而改变',()=>{
 const r=freshRoam(1),s=enterRoam(r);expect(selectStep(r,normalCatalog,{member:'drawer'})).toContain('不属于');expect(s.scene).toBeNull()
 selectStep(r,normalCatalog,{site:'office'});const original=s.scene!.stack[0];expect(selectStep(r,normalCatalog,{pool:'festival'})).toContain('不能');expect(s.scene!.stack[0]).toBe(original)
 expect(selectStep(r,normalCatalog,{pool:'sky'})).toContain('不能');expect(s.scene!.stack[0]).toBe(original);expect(s.scene!.stack[0].pool).toBe('desk')
})
it('冷却不会随着查询、重绘流逝，同一关系只有提交后消费冷却；一次定向查询不会虚构资格',()=>{
 const p=structuredClone(ordinary);p.pools[0].members=[{id:'a',kind:'entry',ref:'clock',weight:3,cooldown:1},{id:'b',kind:'entry',ref:'clock',weight:1}];p.pools[0].limit=5
 const cat=compile(p),{w}=pair()
 const tick=(x?:string)=>playback(w,playbackToken(w),undefined,{catalog:cat,manual:true,directive:x?{member:x}:undefined})
 playback(w,playbackToken(w),undefined,{catalog:cat,directive:{site:'office'}});tick('a');tick();tick();tick()
 const done=w.roam.completed;tick('a');expect(w.roam.session!.action).toBeNull();expect(w.roam.completed).toBe(done)
 tick('b');tick();tick();tick();tick('a');expect(w.roam.session!.action?.member).toBe('a')
})
