import {expect,it} from 'vitest'
import {start,act,restore} from './engine'
import {compile,ordinary,normalCatalog,spotSizes,type SpotSize} from './roaming-catalog'
import {freshRoam,enterRoam,selectStep,complete,roamingTargets,memberFits,sceneEnergy,resumable} from './roaming'
import {advanceRoamClick,playbackToken,setPlayback,playback} from './roaming-play'
import {roamingNavigation} from './roaming-ui'

function fixedScale(site:string,size:SpotSize){
 const p=structuredClone(ordinary),s=p.sites.find(x=>x.id===site)!
 s.sizes=s.sizes!.map(v=>({...v,weight:v.size===size?1:0}))
 return compile(p)
}
it.each(['small','medium','large'] as const)('规模 %s 固定至离场，按现场调整精力与根池上限',size=>{
 const c=fixedScale('office',size),r=freshRoam(2),s=enterRoam(r)
 expect(selectStep(r,c,{site:'office'})).toContain('到达')
 const visit=s.scene!,factor=spotSizes[size].factor
 expect(visit.size).toBe(size);expect(sceneEnergy(visit).max).toBe(Math.round(88*factor))
 expect(visit.limit).toBe(Math.round(7*factor));expect(visit.tags).toContain(c.sites.get('office')!.sizes!.find(v=>v.size===size)!.tags![0])
 const snapshot=JSON.stringify(r);roamingTargets(r,c);expect(JSON.stringify(r)).toBe(snapshot)
 const restored=JSON.parse(snapshot);expect(resumable(restored)).toBe(true)
 selectStep(r,c,{member:'clock'});selectStep(restored,c,{member:'clock'});expect(restored).toEqual(r)
 expect(complete(r,s.action!.serial)).toBe(true)
 expect(s.scene).toBe(visit);expect(visit.size).toBe(size)
 let n=1
 while(s.scene&&n<24){selectStep(r,c);if(s.action){complete(r,s.action.serial);n++}}
 expect(s.scene).toBeNull();expect(n).toBeLessThanOrEqual(visit.limit!);expect(n).toBeGreaterThan(1)
})
it('道中是普通落点，同一个事件池根据道路类型与规模过滤',()=>{
 const r=freshRoam(4),s=enterRoam(r),c=fixedScale('path','small')
 expect(roamingTargets(r,c).map(x=>x.id)).toContain('path')
 expect(selectStep(r,c,{site:'path'})).toContain('校园步道')
 const initial=s.scene!;expect(initial.tags).toEqual(expect.arrayContaining(['道中','步道','窄路']))
 expect(initial.limit).toBe(2);expect(sceneEnergy(initial).max).toBe(24)
 expect(selectStep(r,c,{member:'roadEcho'})).toContain('不可用')
 expect(selectStep(r,c,{member:'roadLongWalk'})).toContain('不可用')
 expect(selectStep(r,c,{member:'roadShortcut'})).toBe('开始经历');complete(r,s.action!.serial)
 expect(selectStep(r,c,{member:'roadShade'})).toBe('开始经历');complete(r,s.action!.serial)
 expect(selectStep(r,c)).toContain('离开');expect(s.scene).toBeNull()
 const large=fixedScale('street','large');expect(selectStep(r,large,{node:'meet',site:'street'})).toContain('沿街道路')
 expect(s.scene!.limit).toBe(6);expect(s.scene!.tags).toContain('密集人群')
 const pool=large.pools.get('road')!
 expect(pool.members.filter(m=>memberFits(m,s.scene!)).map(m=>m.id)).toEqual(expect.arrayContaining(['roadCrowd','roadCrossing','roadLongWalk']))
 expect(pool.members.filter(m=>memberFits(m,s.scene!)).map(m=>m.id)).not.toContain('roadShortcut')
})
it('自然抽取在种子控制下出现道中，规模与现场事件读档不重抽',()=>{
 let seed=1
 for(;seed<=100;seed++){const r=freshRoam(seed);enterRoam(r);selectStep(r);if(r.session!.scene?.relation==='path')break}
 expect(seed).toBeLessThanOrEqual(100)
 const g=start(0),w=g.w[0];w.roam=freshRoam(seed);act(g,'area2',0);setPlayback(w,'start')
 for(let i=0;i<12&&!w.roam.session!.scene;i++)expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 expect(w.roam.session!.scene!.relation).toBe('path')
 const scene=w.roam.session!.scene!;expect(roamingNavigation(w,'')).toContain(spotSizes[scene.size!].label)
 for(let i=0;i<100&&w.roam.completed===0;i++)expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 expect(w.roam.completed).toBe(1)
 expect(normalCatalog.pools.get('road')!.members.map(m=>m.ref)).toContain(w.roam.history[0])
 expect(restore(JSON.stringify(g)).w[0].roam).toEqual(w.roam)
})
it('旧现场保持原有预算、无规模声明不额外抽签；坏规模配置被拦截',()=>{
 const r=freshRoam(42),s=enterRoam(r),p=structuredClone(ordinary)
 delete p.sites[0].sizes
 const c=compile(p);selectStep(r,c,{site:'office'})
 expect(s.scene!.size).toBeUndefined();expect(sceneEnergy(s.scene!).max).toBe(88);expect(resumable(r)).toBe(true)
 expect(r.rng).toBe((Math.imul(42,1664525)+1013904223)>>>0)
 p.sites[0].sizes=[{size:'small',weight:0}];expect(()=>compile(p)).toThrow()
 p.sites[0].sizes=[{size:'small',weight:1},{size:'small',weight:1}];expect(()=>compile(p)).toThrow()
})
