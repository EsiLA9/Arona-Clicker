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
  let clicks=0,maxDepth=0,restores=0,checks=0,empty=0,rejected=0;const waits:number[]=[];let mirror:ReturnType<typeof start>|undefined,lastId='',seen=new Set<string>(),special=0
  const started=performance.now()
  while(w.roam.completed<1000&&clicks<180000){
   if(w.roam.completed===400&&!mirror){mirror=restore(JSON.stringify(g));restores++}
   const options=playerChoices(w),pick=options.length&&choices(w).length?0:undefined
   const a=w.roam.session?.action
   if(a){lastId=a.id;maxDepth=Math.max(maxDepth,a.branch?.frames.length??0,w.roam.session!.scene?.stack.length??0)}
   const prior=w.roam.completed,oldAction=a?.serial
   expect(advanceRoamClick(w,playbackToken(w),pick),c.p.id+'/'+clicks+'/'+w.roam.session?.note+'/'+a?.id).toBe(true);clicks++
   if(mirror){
    const mw=mirror.w[0];expect(advanceRoamClick(mw,playbackToken(mw),pick)).toBe(true)
    if(clicks%50===0){expect(mw.roam).toEqual(w.roam);expect(mw.messages).toEqual(w.messages)}
    if(w.roam.completed>=410)mirror=undefined
   }
   if(w.roam.session?.action&&w.roam.session.action.serial!==oldAction)checks+=w.roam.session.scene?.selection?.checked??0
   if(w.roam.session?.blocked)empty++
   if(w.roam.completed>prior){const memory=w.roam.memories?.at(-1);if(memory?.from)waits.push(memory.at-memory.from);if(lastId.startsWith('key')&&w.roam.items.some(x=>x.expectation?.status==='abandoned'))rejected++;seen.add(lastId);if(lastId.startsWith('later-')||lastId.startsWith('key')&&lastId!=='keyFind'||lastId==='miracleVisitor')special++}
  }
  expect(w.roam.completed).toBe(1000);expect(seen.size).toBeGreaterThan(5)
  if(c.p.id==='社团街巡游')expect(w.roam.development!['club-room'].progress).toBe(3)
  waits.sort((a,b)=>a-b);const percentile=(f:number)=>waits[Math.floor((waits.length-1)*f)]??0
  results.push({profile:c.p.id,waitP50:percentile(.5),waitP90:percentile(.9),empty,rejected,checkedCandidates:checks,completed:w.roam.completed,clicks,maxDepth,special,seen:seen.size,unresolved:w.roam.opportunities?.length??0,keys:w.roam.items.filter(x=>x.template==='key'&&x.expectation?.status==='pending').length,restores,ms:Math.round(performance.now()-started)})
 }
 console.log('actual long click journeys',JSON.stringify(results))
},120000)

it('five live source slots keep probability mass when environment pool count grows',()=>{
 const p=structuredClone(researchCatalog.p);const office=p.sites.find(s=>s.id==='office')!
 office.sizes=undefined;p.places.find(x=>x.id==='hall')!.modifiers=[{weight:1,tags:['整理后']}]
 for(let i=0;i<20;i++){
  p.pools.push({id:'environment-'+i,limit:4,members:[{id:'row',kind:'entry',ref:'clock',weight:1}]})
  p.rules!.push({slot:'environment',pool:'environment-'+i,requires:['办公']})
 }
 const c=compile(p),counts:Record<string,number>={},n=20000,seed=freshRoam(0x19283746)
 for(let i=0;i<n;i++){
  draw(seed);const r=freshRoam(seed.rng);enterRoam(r,p.id);selectStep(r,c,{site:'office'});selectStep(r,c)
  const slot=r.session!.scene!.selection!.path[0].member;counts[slot]=(counts[slot]??0)+1
 }
 for(const [id,expected] of Object.entries({region:.3,development:.15,environment:.25,common:.2,chance:.1})){
  expect(Math.abs(counts[id]-n*expected)).toBeLessThanOrEqual(standard(n,expected))
 }
 console.log('five slots 20 added env pools',JSON.stringify(counts))
},60000)
it('unrelated opportunity candidates are indexed; candidates are checked only once',()=>{
 const r=freshRoam(5);enterRoam(r,'放课');selectStep(r,catalogFor('放课')!,{site:'office'});r.completed=6000
 r.opportunities=Array.from({length:5000},(_,i)=>({at:i+1,visit:0,site:'other-'+i,place:'other',title:' seed ',result:'done',items:[],thread:'seed'}))
 r.opportunities.push({at:5001,visit:0,site:'office',place:'office',title:' seed ',result:'done',items:[],thread:'seed'})
 const counter={checked:0};expect(followUpSource(r,counter)?.at).toBe(5001);expect(counter.checked).toBe(1)
})

it('precompile versus runtime scan medians with 5000 unrelated pools',()=>{
 const p=structuredClone(ordinary),defs=new Set(catalogFor('放课')!.entries.keys())
 for(let i=0;i<5000;i++){const ref='irrelevant-'+i;defs.add(ref);p.pools.push({id:ref,limit:1,members:[{id:'leaf',ref,weight:1,kind:'entry'}]})}
 const build:number[]=[],base=catalogFor('放课')!,small:number[]=[],large:number[]=[]
 const run=(cat:typeof base)=>{const r=freshRoam(41),s=enterRoam(r),counter={members:0,emptyPops:0};const start=performance.now();while(r.completed<1000){selectStep(r,cat,{},undefined,counter);if(s.action)complete(r,s.action.serial,cat)}return {counter,ms:performance.now()-start,rng:r.rng}}
 for(let i=0;i<3;i++){const start=performance.now(),c=compile(p,defs);build.push(performance.now()-start);const a=run(base),b=run(c);expect(a.counter).toEqual(b.counter);expect(a.rng).toBe(b.rng);small.push(a.ms);large.push(b.ms)}
 const mid=(values:number[])=>Math.round(values.sort((a,b)=>a-b)[1]*100)/100
 console.log('1k decisions median ms',JSON.stringify({build:mid(build),small:mid(small),large:mid(large)}))
})
