import {expect,it} from 'vitest'
import {compile,ordinary,composeSite,researchCatalog} from './roaming-catalog'
import {freshRoam,enterRoam,selectStep,complete} from './roaming'
import {compileLocal,localPlan} from './roaming-local'
import {compileStory,branchNext,startBranch,selectBranch} from './roaming-story'
import {start,act,restore} from './engine'
import {advanceRoamClick,playbackToken,playback,playerChoices,roamProgress,setPlayback} from './roaming-play'
it('classification root ignores locked branches, remembers usage by path, and respects weight not leaf count',()=>{
 const p=structuredClone(ordinary);p.sites.find(s=>s.id==='office')!.sizes=undefined
 const root=p.pools.find(s=>s.id==='desk')!;root.mode='classification';root.limit=3
 root.members=[{kind:'pool',id:'a',ref:'one',weight:40},{kind:'pool',id:'b',ref:'two',weight:30},{kind:'pool',id:'c',ref:'two',weight:30}]
 p.pools.push({id:'one',limit:500,members:[{id:'leaf',kind:'entry',ref:'find',weight:1}]},{id:'two',limit:500,members:[{id:'leaf',kind:'entry',ref:'clock',weight:1,max:1}]})
 const c=compile(p),r=freshRoam(1);enterRoam(r);selectStep(r,c,{site:'office'})
 selectStep(r,c,{member:'a'},id=>id!=='find');expect(r.session!.action).toBeNull()
 selectStep(r,c,{member:'b'},id=>id!=='find');expect(r.session!.action?.id).toBe('clock');complete(r,r.session!.action!.serial,c);expect(r.session!.scene!.stack.length).toBe(1)
 selectStep(r,c,{member:'b'},id=>id!=='find');expect(r.session!.action).toBeNull()
 selectStep(r,c,{member:'c'},id=>id!=='find');expect(r.session!.action?.id).toBe('clock')
})
it('slot composition is stable, deduplicates matching pools, excludes unrelated rule scans',()=>{
 const site=researchCatalog.sites.get('office')!,counter={rules:0}
 const a=composeSite(researchCatalog,site,site.pool,['室内','办公'],counter)!
 const b=composeSite(researchCatalog,site,site.pool,['办公','室内'])!
 expect(a).toEqual(b);expect(counter.rules).toBe(2)
 expect(a.pools.find(x=>x.id==='@slot:environment')!.members).toHaveLength(1)
 const p=structuredClone(researchCatalog.p);for(let i=0;i<5000;i++)p.rules!.push({slot:'environment',pool:'office-environment',requires:['irrelevant'+i]})
 const sparse={rules:0};expect(composeSite(compile(p),site,site.pool,['办公','室内'],sparse)).toEqual(a);expect(sparse.rules).toBe(2)
})
it('conditional local generation excludes dead prefixes without weighting by number of continuations',()=>{
 const t=compileLocal({slots:[{id:'machine',values:[{id:'printer',name:'printer',weight:1},{id:'air',name:'air',weight:1},{id:'dead',name:'dead',weight:100}]},{id:'problem',values:[...Array.from({length:10},(_,i)=>({id:'p'+i,name:'paper',weight:1,requires:{machine:['printer']}})),{id:'filter',name:'filter',weight:1,requires:{machine:['air']}}]}]})
 const plan=localPlan(t,[]);expect(plan.allowed).toBe(true);expect(plan.bind(()=>.49).machine.id).toBe('printer');expect(plan.bind(()=>.50).machine.id).toBe('air')
 expect(plan.bind(()=>.99).problem.id).toBe('filter')
})
it('nested choice returns shared suffix exactly once, no compiled path expansion',()=>{
 const p=compileStory({body:[{kind:'choice',options:[{id:'a',label:'a',say:'a',then:[{kind:'call',fragment:'common'}]},{id:'b',label:'b',say:'b',then:[]}]},{kind:'line',row:[-1,'tail']}],fragments:{common:[{kind:'choice',options:[{id:'c',label:'c',say:'c',then:[{kind:'line',row:[-1,'inner']}]}]}]}})
 const s=startBranch();expect(branchNext(p,s,()=>0)?.kind).toBe('choice');selectBranch(p,s,0);expect(branchNext(p,s,()=>0)?.kind).toBe('choice');selectBranch(p,s,0);expect(branchNext(p,s,()=>0)).toMatchObject({row:[-1,'inner']});expect(branchNext(p,s,()=>0)).toMatchObject({row:[-1,'tail']});expect(branchNext(p,s,()=>0)).toBeUndefined()
 const large=compileStory({body:Array.from({length:20},()=>({kind:'choice',options:[{id:'a',label:'a',say:'a',then:[]},{id:'b',label:'b',say:'b',then:[]}]}))});expect(large.nodes.size).toBe(20)
})
it('real Click runs generated machine with stable binding and converging branch after restore',()=>{
 let g=start(0),w=g.w[0];act(g,'area2',0);setPlayback(w,'start');w.roam.session!.profile=researchCatalog.p.id
 expect(playback(w,playbackToken(w),undefined,{manual:true,catalog:researchCatalog,directive:{site:'office'}})).toBe(true)
 // Choose region then a concrete machine through the same candidate tree using seed search locally.
 for(let seed=0;seed<1000&&!w.roam.session!.action;seed++){
  w.roam.rng=seed;const state=structuredClone(w.roam)
  playback(w,playbackToken(w),undefined,{manual:true,catalog:researchCatalog,directive:{member:'region'}})
  if(w.roam.session!.action?.id!=='machineTrouble'){w.roam=state}
 }
 expect(w.roam.session!.action?.id).toBe('machineTrouble');const binding=structuredClone(w.roam.session!.action!.local)
 let choices=0
 for(let i=0;i<160&&w.roam.completed===0;i++){
  if(i===5){g=restore(JSON.stringify(g));w=g.w[0];expect(w.roam.session!.action!.local).toEqual(binding)}
  const options=playerChoices(w),option=options.length?1:undefined;if(options.length)choices++
  expect(advanceRoamClick(w,playbackToken(w),option)).toBe(true)
 }
 expect(choices).toBeGreaterThan(0);expect(w.roam.completed).toBe(1)
 expect(w.messages.filter(m=>m.text==='机器安静地恢复了运转。')).toHaveLength(1)
})

it('classification re-evaluates cooldown after a different committed path',()=>{
 const p=structuredClone(ordinary);p.sites.find(s=>s.id==='office')!.sizes=undefined
 const root=p.pools.find(x=>x.id==='desk')!;root.mode='classification';root.members=[{id:'child',kind:'pool',ref:'child',weight:5},{id:'other',kind:'entry',ref:'stamp',weight:1}]
 p.pools.push({id:'child',limit:5,members:[{id:'clock',kind:'entry',ref:'clock',weight:1,cooldown:1,max:2}]})
 const c=compile(p),r=freshRoam(10);enterRoam(r);selectStep(r,c,{site:'office'})
 const doEvent=(member:string)=>{selectStep(r,c,{member});expect(r.session!.action).not.toBeNull();complete(r,r.session!.action!.serial,c)}
 doEvent('child');const frozen=JSON.stringify(r);selectStep(r,c,{member:'child'});expect(JSON.stringify(r)).toBe(frozen)
 doEvent('other');doEvent('child');expect(r.session!.scene!.stack[0].used.child).toBe(2)
})

it('paper box branches into a real item or one real challenge, not duplicated full stories',()=>{
 for(const pick of [0,1]){
  let g=start(0),w=g.w[0];act(g,'area2',0);setPlayback(w,'start');w.roam.session!.profile=researchCatalog.p.id
  playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})
  for(let seed=0;seed<1000&&!w.roam.session!.action;seed++){
   w.roam.rng=Math.imul(seed+1,2654435761)>>>0;const state=structuredClone(w.roam)
   playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'region'}})
   if(w.roam.session!.action?.id!=='strangeBox')w.roam=state
  }
  expect(w.roam.session!.action?.id).toBe('strangeBox');let challenged=false
  for(let i=0;i<500&&w.roam.completed===0;i++){
   if(i===10){g=restore(JSON.stringify(g));w=g.w[0]}
   if(w.roam.session!.action?.challenge)challenged=true
   expect(advanceRoamClick(w,playbackToken(w),playerChoices(w).length?pick:undefined)).toBe(true)
  }
  expect(w.roam.completed).toBe(1)
  expect(challenged).toBe(pick===1);expect(w.roam.items.length).toBe(pick===0?1:0)
 }
})
