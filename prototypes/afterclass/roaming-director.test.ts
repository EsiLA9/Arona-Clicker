import {it,expect} from 'vitest'
import {start,act,restore} from './engine'
import {freshRoam,enterRoam,selectStep} from './roaming'
import {boundary,accountDirector} from './roaming-director'
import {generate,eligibleEnding,endItem} from './roaming-belongings'
import {playback,playbackToken,setPlayback,choices} from './roaming-play'
import {catalogFor,researchCatalog} from './roaming-catalog'
import {followUpSource,migrateOpportunities} from './roaming-memories'
function ready(profile='教学楼巡游'){
 const g=start(0),w=g.w[0];act(g,'area2',0);w.roam=freshRoam(42);setPlayback(w,'start');w.roam.session!.profile=profile
 const step=(member?:string,option?:number)=>playback(w,playbackToken(w),option,{manual:true,directive:member?{member}:undefined})
 return {g,w,step}
}
function finish(t:ReturnType<typeof ready>,member:string,option=0){
 expect(t.step(member)).toBe(true)
 expect(t.w.roam.session!.action?.id).toBe(member)
 for(let i=0;i<40&&t.w.roam.session!.action;i++)expect(t.step(undefined,choices(t.w).length?option:undefined)).toBe(true)
 expect(t.w.roam.session!.action).toBeNull()
}
it('miracle is exclusive, free opportunities do not charge, no candidate retains full value',()=>{
 const t=ready();selectStep(t.w.roam,researchCatalog,{site:'office'})
 const r=t.w.roam;r.director={value:99,last:0,rng:42,cooldown:0};r.completed=1
 accountDirector(r,{id:'rest',serial:1,member:'rest',beat:2});expect(r.director.value).toBe(106)
 const before=JSON.stringify(r);expect(boundary(r)).toMatchObject({extra:undefined,reason:'奇迹值充足，暂无合格候选'});expect(JSON.stringify(r)).toBe(before)
 r.completed=2;accountDirector(r,{id:'miracleVisitor',serial:2,member:'miracleVisitor',beat:3,directed:true});expect(r.director.value).toBe(6)
 accountDirector(r,{id:'miracleVisitor',serial:2,member:'miracleVisitor',beat:3,directed:true});expect(r.director.value).toBe(6)
})
it('old memory migrates once and survives cropped history; matching site is checked once',()=>{
 const t=ready(),r=t.w.roam;delete r.opportunities;r.completed=70
 r.memories=[{at:1,visit:1,site:'office',place:'旧办公室',title:'钟',result:'慢',items:[],thread:'clock'}]
 migrateOpportunities(r);r.memories=[];t.w.roam.session!.profile='放课';selectStep(r,catalogFor('放课')!,{site:'landing',node:'meet'})
 // directly select a legal visit through the original graph first.
 if(!r.session!.scene){selectStep(r,catalogFor('放课')!,{site:'office'});selectStep(r,catalogFor('放课')!,{leave:true});selectStep(r,catalogFor('放课')!,{site:'landing',node:'meet'})}
 const count={checked:0};expect(followUpSource(r,count)?.at).toBe(1);expect(count.checked).toBe(1)
 const restored=restore(JSON.stringify(t.g));expect(restored.w[0].roam.opportunities).toEqual(r.opportunities)
})
it('fixed door cannot be crossed before key, natural use is free and bound to exact instance',()=>{
 const t=ready(),r=t.w.roam;selectStep(r,researchCatalog,{site:'office'});selectStep(r,researchCatalog,{leave:true});selectStep(r,researchCatalog,{site:'covered'})
 const a=generate('first','hall',0,['key'],()=>0),b=generate('second','hall',1,['key'],()=>0);r.items=[a,b];r.completed=2
 expect(eligibleEnding(a,r.completed,[])).toBe(false)
 expect(boundary(r).force).toBe('keyDoor');finish(t,'keyDoor')
 expect(t.w.roam.items.find(i=>i.id==='first')?.expectation?.status).toBe('done');expect(t.w.roam.items.find(i=>i.id==='second')?.state).toBe('携带')
 expect(t.w.roam.facts).toContain('仓库门已打开');expect(t.w.roam.director?.value).toBe(0)
 selectStep(t.w.roam,researchCatalog,{leave:true});expect(selectStep(t.w.roam,researchCatalog,{site:'shed'})).toContain('到达')
})
it('overdue key can be returned with low miracle, refusal postpones, selling cancels exact expectation',()=>{
 const t=ready('河畔漫游'),r=t.w.roam;selectStep(r,catalogFor('河畔漫游')!,{site:'river-walk'})
 const a=generate('one','road',0,['key'],()=>0),b=generate('two','road',1,['key'],()=>0);r.items=[a,b];r.completed=14
 expect(boundary(r).force).toBe('keyReturn');finish(t,'keyReturn',1)
 expect(t.w.roam.items[0].expectation?.status).toBe('pending');expect(t.w.roam.items[0].expectation?.deferUntil).toBe(16)
 endItem(t.w.roam.items[1],'出售');expect(t.w.roam.items[1].expectation?.status).toBe('cancelled')
 selectStep(t.w.roam,catalogFor('河畔漫游')!,{leave:true});selectStep(t.w.roam,catalogFor('河畔漫游')!,{site:'river-walk'});t.w.roam.completed=16;finish(t,'keyReturn')
 expect(t.w.roam.items[0].state).toBe('归还')
})

it('100 older opportunities still occupy only one director type, not 100 lottery shares',()=>{
 const t=ready('放课'),r=t.w.roam;selectStep(r,catalogFor('放课')!,{site:'office'});selectStep(r,catalogFor('放课')!,{leave:true});selectStep(r,catalogFor('放课')!,{site:'landing',node:'meet'});r.completed=100
 r.director={value:110,last:100,rng:9,cooldown:0}
 const one={at:1,visit:0,site:'office',place:'office',title:'钟声',result:'done',thread:'clock',items:[]}
 r.opportunities=[one];const picked=boundary(r).force
 r.opportunities=Array.from({length:100},(_,i)=>({...one,at:i+1}))
 expect(boundary(r).force).toBe(picked)
})

it('key clues consume only real completed attempts, then decline and another same name have separate expectations',()=>{
 const t=ready(),r=t.w.roam;selectStep(r,researchCatalog,{site:'office'});r.completed=3
 const a=generate('first','hall',0,['key'],()=>0);r.items=[a]
 expect(boundary(r,'keyClue').extra?.id).toBe('keyClue')
 finish(t,'keyClue')
 expect(t.w.roam.items[0].expectation?.attempts).toBe(1)
 selectStep(t.w.roam,researchCatalog,{leave:true});selectStep(t.w.roam,researchCatalog,{site:'covered'});selectStep(t.w.roam,researchCatalog,{leave:true});selectStep(t.w.roam,researchCatalog,{site:'office'})
 finish(t,'keyClue');expect(t.w.roam.items[0].expectation?.attempts).toBe(2)
 expect(boundary(t.w.roam,'keyClue').extra?.id).not.toBe('keyClue')
 t.w.roam.completed=13;finish(t,'keyReturn',2)
 expect(t.w.roam.items[0].expectation?.status).toBe('abandoned')
 const current=t.w.roam.items[0];const another=generate('second','hall',13,['key'],()=>0)
 expect(another.name).toBe(current.name);expect(another.expectation?.status).toBe('pending')
})

it('director draws type first, then a bounded waiting-weighted instance without changing the natural oldest source',()=>{
 const t=ready('放课'),r=t.w.roam;selectStep(r,catalogFor('放课')!,{site:'office'});selectStep(r,catalogFor('放课')!,{leave:true});selectStep(r,catalogFor('放课')!,{site:'landing',node:'meet'});r.completed=100
 const one={at:1,visit:0,site:'office',place:'office',title:'clock',result:'done',thread:'clock',items:[]}
 r.opportunities=[one,{...one,at:100}];let seed=123,old=0,fresh=0
 for(let i=0;i<5000;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;r.director={value:110,last:100,rng:seed,cooldown:0}
  const before=JSON.stringify(r),plan=boundary(r)
  expect(JSON.stringify(r)).toBe(before)
  if(plan.force==='later-clock'){expect(plan.naturalSource?.at).toBe(1);if(plan.source?.at===1)old++;else if(plan.source?.at===100)fresh++;else throw Error('unbound opportunity')}
 }
 expect(fresh).toBeGreaterThan(200);expect(old/fresh).toBeGreaterThan(3.3);expect(old/fresh).toBeLessThan(4.7)
})
