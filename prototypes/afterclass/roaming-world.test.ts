import {it,expect} from 'vitest'
import {compile,ordinary,researchCatalog,catalogFor,composeSite,roamingCatalogs} from './roaming-catalog'
import {start,act,restore} from './engine'
import {freshRoam,enterRoam,selectStep,complete,roamingTargets,draw} from './roaming'
import {setPlayback,profileRequest,advanceRoamClick,playbackToken,playerChoices,choices,playback} from './roaming-play'
import {followUpSource} from './roaming-memories'
const standard=(n:number,p:number)=>5*Math.sqrt(n*p*(1-p))+1
it('20k independent static selections follow exact path ratios, even with 500 leaves',()=>{
 const p=structuredClone(ordinary);p.sites.find(s=>s.id==='office')!.sizes=undefined
 const root=p.pools.find(s=>s.id==='desk')!;root.limit=1;root.mode='classification'
 root.members=[{id:'A',kind:'pool',ref:'a',weight:40},{id:'B',kind:'pool',ref:'b',weight:30},{id:'C',kind:'pool',ref:'c',weight:30}]
 p.pools.push({id:'a',limit:500,members:[{id:'a',kind:'entry',ref:'find',weight:1}]},
 {id:'b',limit:500,members:Array.from({length:500},(_,i)=>({id:'b'+i,kind:'entry',ref:'clock',weight:1}))},
 {id:'c',limit:1,members:[{id:'c',kind:'entry',ref:'stamp',weight:1}]})
 const cat=compile(p),n=20000
 const sample=(unlocked:boolean)=>{
  const seed=freshRoam(0x12345678),counts={A:0,B:0,C:0},counter={members:0,emptyPops:0}
  const elapsed=performance.now()
  for(let i=0;i<n;i++){
   draw(seed);const r=freshRoam(seed.rng);enterRoam(r);selectStep(r,cat,{node:'walk',site:'office'})
   selectStep(r,cat,{},id=>unlocked||id!=='find',counter)
   const key=r.session!.scene!.selection!.path[0].member as keyof typeof counts;counts[key]++
  }
  return {counts,ms:Math.round(performance.now()-elapsed),checks:counter.members}
 }
 const off=sample(false),on=sample(true);expect(off.counts.A).toBe(0)
 expect(Math.abs(off.counts.B-n*.5)).toBeLessThanOrEqual(standard(n,.5))
 expect(Math.abs(on.counts.A-n*.4)).toBeLessThanOrEqual(standard(n,.4))
 expect(Math.abs(on.counts.B-n*.3)).toBeLessThanOrEqual(standard(n,.3))
 expect(Math.abs(on.counts.C-n*.3)).toBeLessThanOrEqual(standard(n,.3))
 console.log('static 20k paths',JSON.stringify({off,on}))
},60000)
it('free/soft preview shares route selection; fixed dead ends never cross locks',()=>{
 const p={...structuredClone(catalogFor('河畔漫游')!.p),route:'soft' as const}
 p.sites=p.sites.slice(0,2);p.sites.forEach(s=>{s.weight=1;s.sizes=undefined})
 p.siteEdges={'river-walk':[{to:'garden',weight:2}]}
 const c=compile(p),r=freshRoam(42),s=enterRoam(r,p.id);s.lastSite='river-walk'
 const frozen=JSON.stringify(r);expect(roamingTargets(r,c).map(x=>x.id)).toEqual(['river-walk','garden']);expect(JSON.stringify(r)).toBe(frozen)
 const counts={garden:0,'river-walk':0};const n=20000;for(let i=0;i<n;i++){
  selectStep(r,c);counts[s.scene!.relation as keyof typeof counts]++;s.scene=null;s.lastSite='river-walk'
 }
 expect(Math.abs(counts.garden-n*2/3)).toBeLessThanOrEqual(standard(n,2/3))
 const f=freshRoam(1);enterRoam(f,researchCatalog.p.id);selectStep(f,researchCatalog,{site:'office'});selectStep(f,researchCatalog,{leave:true})
 expect(roamingTargets(f,researchCatalog).map(x=>x.id)).toEqual(['covered']);selectStep(f,researchCatalog,{site:'covered'})
 expect(roamingTargets(f,researchCatalog).map(x=>x.id)).not.toContain('shed');selectStep(f,researchCatalog,{leave:true});const before=JSON.stringify(f)
 expect(selectStep(f,researchCatalog,{site:'shed'})).not.toContain('到达');expect(JSON.stringify(f)).toBe(before)
})
it('compound tag environments require both; source slots remain independent',()=>{
 const c=catalogFor('河畔漫游')!,s=c.sites.get('river-walk')!
 expect(composeSite(c,s,s.pool,['雨天'])!.pools.find(p=>p.id==='@slot:environment')!.members).toHaveLength(0)
 expect(composeSite(c,s,s.pool,['室外'])!.pools.find(p=>p.id==='@slot:environment')!.members).toHaveLength(0)
 expect(composeSite(c,s,s.pool,['室外','雨天'])!.pools.find(p=>p.id==='@slot:environment')!.members[0].ref).toBe('river-rain')
})
it('actual development visits snapshot weights, progress commits once and changes only on revisit',()=>{
 const g=start(0),w=g.w[0];act(g,'area2',0);setPlayback(w,'start');profileRequest(w,'社团街巡游')
 const c=catalogFor('社团街巡游')!
 function move(){playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'clubroom'}})}
 function finish(id:string){
  playback(w,playbackToken(w),undefined,{manual:true,directive:{member:id}})
  expect(w.roam.session!.action?.id).toBe(id)
  for(let i=0;i<32&&w.roam.session!.action;i++)expect(playback(w,playbackToken(w),undefined,{manual:true})).toBe(true)
  expect(w.roam.session!.action).toBeNull()
 }
 for(let i=0;i<3;i++){
  move();const scene=w.roam.session!.scene!,pool=scene.localPools!.find(p=>p.id==='clubroom')!
  expect(pool.members.find(m=>m.id==='clubDust')!.weight).toBe(4-i);expect(pool.members.find(m=>m.id==='clubVisit')!.weight).toBe(1+i)
  if(i===0)finish('clubLamp')
  finish('clubClean')
  expect(w.roam.development!['club-room'].progress).toBe(i+1);expect(scene.tags).not.toContain('社团开张')
  playback(w,playbackToken(w),undefined,{manual:true,directive:{leave:true}})
 }
 move();expect(w.roam.session!.scene!.name).toBe('社团共同活动室');expect(w.roam.session!.scene!.tags).toContain('社团开张');expect(w.roam.session!.scene!.tags).toContain('灯已修好')
 expect(restore(JSON.stringify(g)).w[0].roam.development).toEqual(w.roam.development)
 expect(g.w[1].roam.development).toBeUndefined();finish('clubPerformance');expect(w.roam.development!['club-room'].progress).toBe(3)
})
it('real Click long journeys, all new district modes, deterministic restoring mid-journey',()=>{
 const results=[]
 for(const [index,c] of roamingCatalogs.slice(1).entries()){
  let g=start(0),w=g.w[0];act(g,'area2',0);w.roam=freshRoam(31337+index*271);setPlayback(w,'start');profileRequest(w,c.p.id)
  let clicks=0,maxDepth=0,restores=0,mirror:ReturnType<typeof start>|undefined,lastId='',seen=new Set<string>(),special=0
  const started=performance.now()
  while(w.roam.completed<1000&&clicks<180000){
   if(w.roam.completed===400&&!mirror){mirror=restore(JSON.stringify(g));restores++}
   const options=playerChoices(w),pick=options.length&&choices(w).length?0:undefined
   const a=w.roam.session?.action
   if(a){lastId=a.id;maxDepth=Math.max(maxDepth,a.branch?.frames.length??0,w.roam.session!.scene?.stack.length??0)}
   const prior=w.roam.completed
   expect(advanceRoamClick(w,playbackToken(w),pick),c.p.id+'/'+clicks+'/'+w.roam.session?.note+'/'+a?.id).toBe(true);clicks++
   if(mirror){
    const mw=mirror.w[0];expect(advanceRoamClick(mw,playbackToken(mw),pick)).toBe(true)
    if(clicks%50===0){expect(mw.roam).toEqual(w.roam);expect(mw.messages).toEqual(w.messages)}
    if(w.roam.completed>=410)mirror=undefined
   }
   if(w.roam.completed>prior){seen.add(lastId);if(lastId.startsWith('later-')||lastId.startsWith('key')&&lastId!=='keyFind'||lastId==='miracleVisitor')special++}
  }
  expect(w.roam.completed).toBe(1000);expect(seen.size).toBeGreaterThan(5)
  if(c.p.id==='社团街巡游')expect(w.roam.development!['club-room'].progress).toBe(3)
  results.push({profile:c.p.id,completed:w.roam.completed,clicks,maxDepth,special,seen:seen.size,unresolved:w.roam.opportunities?.length??0,keys:w.roam.items.filter(x=>x.template==='key'&&x.expectation?.status==='pending').length,restores,ms:Math.round(performance.now()-started)})
 }
 console.log('actual long click journeys',JSON.stringify(results))
},120000)
